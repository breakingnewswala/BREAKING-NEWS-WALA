/**
 * BREAKING NEWS WALA (ब्रेकिंग न्यूज़ वाला)
 * Fast Web-to-RSS Converter, Dynamic RSS 2.0 XML Generator & In-Process Cache Service
 * Implements .gemini/rules/web-to-rss-core-rule.md
 */

import crypto from 'node:crypto';
import { SsrfValidator } from './ssrfValidator.js';
import { SafeXmlParser } from './xmlParser.js';
import { isWithinLast48Hours, stripRepeatedDeskDatelines } from './rssFreshness.js';

export const WEB_RSS_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
export const MAX_WEB_RSS_AGE_MS = 72 * 60 * 60 * 1000; // 72 hours max fallback window

// In-memory cache of generated Web-to-RSS feeds: feedId -> { feedId, sourceUrl, channelTitle, category, stateName, districtId, districtName, xmlContent, articles, createdAt, updatedAt }
export const GENERATED_WEB_RSS_FEEDS = new Map();

export function escapeXml(str = '') {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function extractFeedIdFromUrl(rawUrl = '') {
  const str = String(rawUrl || '');
  if (!str.includes('/rss/web-feed')) return null;
  try {
    const parsed = str.startsWith('http')
      ? new URL(str)
      : new URL(str, 'https://breakingnewswala.com');
    const feedId = parsed.searchParams.get('feedId');
    return feedId && /^wf_[a-zA-Z0-9_]+$/.test(feedId) ? feedId : null;
  } catch {
    const m = str.match(/[?&]feedId=(wf_[a-zA-Z0-9_]+)/);
    return m ? m[1] : null;
  }
}

export function isIndividualArticleUrl(rawUrl = '') {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    const pathname = parsed.pathname.toLowerCase();
    const search = parsed.search.toLowerCase();

    if (
      /\/(?:article|articles|story|stories|news-item|detail|full-story)\//i.test(pathname) ||
      /\/\d{4}\/\d{2}\/\d{2}\//.test(pathname) ||
      /\/\d{4}-\d{2}-\d{2}\//.test(pathname) ||
      /\/\d{4}\/\d{2}\//.test(pathname)
    ) {
      return true;
    }

    if (/(?:article_id|story_id|news_id|post_id)=/i.test(search)) {
      return true;
    }

    const fileMatch = pathname.match(/\/([^/]+)\.(html|htm|cms|amp|php)$/i);
    if (fileMatch) {
      const slug = fileMatch[1];
      if (!/^(?:index|home|category|archive|all|default)$/i.test(slug)) {
        const digitCount = (slug.match(/\d/g) || []).length;
        const hyphenCount = (slug.match(/-/g) || []).length;
        if (digitCount >= 4 || hyphenCount >= 3) {
          return true;
        }
      }
    }
    return false;
  } catch {
    return false;
  }
}

export function canonicalizeArticleUrl(rawUrl = '') {
  try {
    const u = new URL(String(rawUrl || '').trim());
    u.hash = '';
    const cleaned = u.toString().replace(/\/+$/, '');
    return cleaned.toLowerCase();
  } catch {
    return String(rawUrl || '').trim().toLowerCase().replace(/\/+$/, '');
  }
}

export function buildTitleDedupKey(title = '') {
  return String(title || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '')
    .slice(0, 40);
}

export function buildWebRssXml({
  channelTitle = 'BREAKING NEWS WALA Feed',
  sourceUrl = 'https://breakingnewswala.com',
  category = 'देश',
  items = [],
} = {}) {
  const safeChannelTitle = escapeXml(channelTitle);
  const safeSourceUrl = escapeXml(sourceUrl);
  const safeCategory = escapeXml(category);
  const nowRfc = new Date().toUTCString();

  const itemsXml = (Array.isArray(items) ? items : [])
    .map((item) => {
      const title = escapeXml(item.title || 'ताज़ा समाचार');
      const link = escapeXml(item.sourceUrl || item.link || sourceUrl);
      const rawDesc = String(item.summary || item.subheadline || item.content || '')
        .replace(/\]\]>/g, ']]&gt;')
        .slice(0, 600);
      const itemCat = escapeXml(item.category || category);
      const pubDateObj = item.publishedAt ? new Date(item.publishedAt) : new Date();
      const pubDate = Number.isNaN(pubDateObj.getTime()) ? nowRfc : pubDateObj.toUTCString();
      const imgUrl = item.imageUrl || item.featuredImage || (Array.isArray(item.mediaUrls) ? item.mediaUrls[0] : '') || '';
      const enclosure = imgUrl
        ? `\n      <enclosure url="${escapeXml(imgUrl)}" type="image/jpeg" />`
        : '';

      return `    <item>
      <title>${title}</title>
      <link>${link}</link>
      <guid isPermaLink="true">${link}</guid>
      <description><![CDATA[${rawDesc}]]></description>
      <category>${itemCat}</category>
      <pubDate>${pubDate}</pubDate>${enclosure}
    </item>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${safeChannelTitle}</title>
    <link>${safeSourceUrl}</link>
    <description>${safeChannelTitle} — ${safeCategory}</description>
    <language>hi</language>
    <lastBuildDate>${nowRfc}</lastBuildDate>
${itemsXml}
  </channel>
</rss>`;
}

export function buildEmptyRssXml(title = 'BREAKING NEWS WALA Feed', link = 'https://breakingnewswala.com') {
  return buildWebRssXml({ channelTitle: title, sourceUrl: link, items: [] });
}

function isWithinHours(dateStr, maxMs) {
  if (!dateStr) return true;
  const ts = Date.parse(String(dateStr));
  if (!Number.isFinite(ts)) return true;
  return Date.now() - ts <= maxMs;
}

export async function probeNewsSitemaps(origin, fetchDocFn, timeoutMs = 4500) {
  const candidates = [
    `${origin}/news-sitemap.xml`,
    `${origin}/sitemap-news.xml`,
    `${origin}/sitemap_news.xml`,
    `${origin}/news_sitemap.xml`,
  ];
  const safeCandidates = candidates.filter((c) => {
    try {
      return SsrfValidator.validateUrl(c).isSafe;
    } catch {
      return false;
    }
  });
  const results = await Promise.allSettled(
    safeCandidates.map((url) => fetchDocFn(url, undefined, timeoutMs))
  );
  const items = [];
  for (const r of results) {
    if (r.status !== 'fulfilled' || !r.value?.ok || !r.value?.text) continue;
    const xml = r.value.text;
    const urlBlocks = xml.match(/<url[\s\S]*?<\/url>/gi) || [];
    for (const block of urlBlocks.slice(0, 40)) {
      const loc = block.match(/<loc[^>]*>([\s\S]*?)<\/loc>/i)?.[1]?.trim() || '';
      const title =
        block.match(/<news:title[^>]*>([\s\S]*?)<\/news:title>/i)?.[1]?.trim() ||
        block.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim() ||
        '';
      const pubDate =
        block.match(/<news:publication_date[^>]*>([\s\S]*?)<\/news:publication_date>/i)?.[1]?.trim() ||
        block.match(/<lastmod[^>]*>([\s\S]*?)<\/lastmod>/i)?.[1]?.trim() ||
        '';
      const imgUrl =
        block.match(/<image:loc[^>]*>([\s\S]*?)<\/image:loc>/i)?.[1]?.trim() || '';
      if (!loc || !title) continue;
      if (pubDate && !isWithinHours(pubDate, MAX_WEB_RSS_AGE_MS)) continue;
      items.push({
        title: SafeXmlParser.htmlToPlainText(title),
        sourceUrl: loc,
        summary: '',
        content: '',
        publishedAt: pubDate || new Date().toISOString(),
        imageUrl: imgUrl,
        mediaUrls: imgUrl ? [imgUrl] : [],
      });
    }
    if (items.length >= 15) break;
  }
  return items;
}

export function dedupeAndSortFreshArticles(articles = [], maxAgeMs = MAX_WEB_RSS_AGE_MS) {
  const seenUrls = new Set();
  const seenTitles = new Set();
  const filtered = [];
  for (const art of articles) {
    if (!art || !art.title) continue;
    const cleanUrl = canonicalizeArticleUrl(art.sourceUrl || art.link || '');
    const titleKey = buildTitleDedupKey(art.title);
    if (cleanUrl && seenUrls.has(cleanUrl)) continue;
    if (titleKey && seenTitles.has(titleKey)) continue;
    if (art.publishedAt && !isWithinHours(art.publishedAt, maxAgeMs)) continue;
    if (cleanUrl) seenUrls.add(cleanUrl);
    if (titleKey) seenTitles.add(titleKey);
    filtered.push({
      ...art,
      title: stripRepeatedDeskDatelines(art.title).trim(),
      summary: stripRepeatedDeskDatelines(art.summary || art.description || '').trim(),
      content: stripRepeatedDeskDatelines(art.content || art.summary || '').trim(),
    });
  }
  // Sort newest first (last 24h naturally floats to top)
  filtered.sort((a, b) => {
    const ta = a.publishedAt ? Date.parse(String(a.publishedAt)) : 0;
    const tb = b.publishedAt ? Date.parse(String(b.publishedAt)) : 0;
    return (Number.isFinite(tb) ? tb : 0) - (Number.isFinite(ta) ? ta : 0);
  });
  return filtered;
}

function extractStrictMetaImageFromHtml(html = '', baseUrl = '') {
  const candidates = [];
  const metaPatterns = [
    /<meta[^>]+property=["']og:image(?::secure_url)?["'][^>]+content=["']([^"']+)["']/gi,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image(?::secure_url)?["']/gi,
    /<meta[^>]+name=["']twitter:image(?::src)?["'][^>]+content=["']([^"']+)["']/gi,
    /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image(?::src)?["']/gi,
    /<link[^>]+rel=["']image_src["'][^>]+href=["']([^"']+)["']/gi,
  ];
  for (const re of metaPatterns) {
    let m;
    while ((m = re.exec(html)) !== null) {
      if (m[1]) candidates.push(m[1].trim());
    }
  }
  // Check JSON-LD NewsArticle image
  const ldMatches = html.match(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) || [];
  for (const block of ldMatches) {
    const raw = block.replace(/^<script[^>]*>/i, '').replace(/<\/script>$/i, '').trim();
    try {
      const parsed = JSON.parse(raw);
      const list = Array.isArray(parsed) ? parsed : [parsed];
      for (const obj of list) {
        const img = obj?.image;
        if (typeof img === 'string') candidates.push(img);
        else if (Array.isArray(img) && typeof img[0] === 'string') candidates.push(img[0]);
        else if (img?.url && typeof img.url === 'string') candidates.push(img.url);
      }
    } catch {
      // ignore malformed ld+json
    }
  }
  for (const raw of candidates) {
    try {
      const abs = new URL(raw, baseUrl).toString();
      const lower = abs.toLowerCase();
      if (
        !lower.startsWith('http') ||
        lower.endsWith('.svg') ||
        lower.endsWith('.ico') ||
        lower.includes('favicon') ||
        lower.includes('sprite') ||
        lower.includes('placeholder') ||
        lower.includes('no-image')
      ) {
        continue;
      }
      return abs;
    } catch {
      // skip invalid url
    }
  }
  return '';
}

function extractMetaCaptionFromHtml(html = '') {
  const ogAlt =
    html.match(/<meta[^>]+property=["']og:image:alt["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image:alt["']/i)?.[1] ||
    html.match(/<figcaption[^>]*>([\s\S]*?)<\/figcaption>/i)?.[1] ||
    '';
  return SafeXmlParser.htmlToPlainText(ogAlt).trim().slice(0, 180);
}

function extractMetaDescriptionFromHtml(html = '') {
  const desc =
    html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:description["']/i)?.[1] ||
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i)?.[1] ||
    '';
  return stripRepeatedDeskDatelines(SafeXmlParser.htmlToPlainText(desc)).trim().slice(0, 320);
}

function cleanDistrictLabel(val = '') {
  const s = String(val || '').trim();
  if (!s || /^(auto|none|null|undefined)$/i.test(s)) return '';
  return s;
}

export async function enrichWebArticlesInParallel(
  articles = [],
  { stateName = 'मध्य प्रदेश', districtId = 'AUTO', districtName = '', category = 'देश' } = {},
  RssManagerClass,
  maxCount = 12
) {
  const safeDist = cleanDistrictLabel(districtName);
  const targets = articles
    .filter((a) => {
      if (!a?.sourceUrl || !a.sourceUrl.startsWith('http')) return false;
      const missingImg = !(a.imageUrl || (Array.isArray(a.mediaUrls) && a.mediaUrls.length > 0));
      const thinBody = String(a.content || '').trim().length < 180;
      return missingImg || thinBody;
    })
    .slice(0, maxCount);

  // Process in parallel chunks of 6 (faster Web-to-RSS conversion with polite timeout)
  const chunkSize = 6;
  for (let i = 0; i < targets.length; i += chunkSize) {
    const chunk = targets.slice(i, i + chunkSize);
    await Promise.allSettled(
      chunk.map(async (item) => {
        try {
          const sub = await RssManagerClass.fetchExternalDocument(item.sourceUrl, 'text/html,application/xhtml+xml', 3800);
          if (!sub?.ok || !sub?.text) return;
          const html = sub.text;

          // 1. Strict own photo
          const ownImg = extractStrictMetaImageFromHtml(html, sub.finalUrl || item.sourceUrl);
          if (ownImg && !item.imageUrl) {
            item.imageUrl = ownImg;
            item.featuredImage = ownImg;
            item.mediaUrls = [ownImg];
          }

          // 2. Own image caption
          const ownCaption = extractMetaCaptionFromHtml(html);
          if (ownCaption && !item.imageCaption) {
            item.imageCaption = ownCaption;
          }

          // 3. Full article body
          const cleanBody = stripRepeatedDeskDatelines(
            SafeXmlParser.extractCleanArticleBodyFromHtml(html) || ''
          ).trim();
          if (cleanBody.length > String(item.content || '').trim().length) {
            item.content = cleanBody;
          }

          // 4. Clean summary / subheadline
          const metaDesc = extractMetaDescriptionFromHtml(html);
          if (metaDesc && (metaDesc.length > String(item.summary || '').trim().length || item.summary === item.title)) {
            item.summary = metaDesc;
            item.subheadline = metaDesc;
          } else if (!item.subheadline || item.subheadline === item.title) {
            const firstPara = (cleanBody.split(/\n{2,}/)[0] || '').trim();
            if (firstPara && firstPara !== item.title) {
              item.subheadline = firstPara.slice(0, 260);
              item.summary = firstPara.slice(0, 260);
            }
          }

          // 5. Never leak literal 'AUTO' or 'NONE' into districtName
          item.districtName = cleanDistrictLabel(item.districtName || safeDist);
          item.district = item.districtName;
          item.stateName = item.stateName || stateName;
          item.category = item.category || category;
        } catch {
          // Skip individual slow/blocked article page
        }
      })
    );
  }

  return articles.map((a) => ({
    ...a,
    districtName: cleanDistrictLabel(a.districtName || safeDist),
    district: cleanDistrictLabel(a.district || a.districtName || safeDist),
    stateName: a.stateName || stateName,
    category: a.category || category,
  }));
}

export async function refreshGeneratedWebRssFeed(feedId, fallbackMeta = {}, RssManagerClass) {
  const existing = GENERATED_WEB_RSS_FEEDS.get(feedId);
  const now = Date.now();
  const sourceUrl = String(fallbackMeta.sourceUrl || existing?.sourceUrl || '').trim();
  const force = Boolean(fallbackMeta.force);

  if (
    existing &&
    !force &&
    (!sourceUrl || existing.sourceUrl === sourceUrl) &&
    now - existing.updatedAt < WEB_RSS_CACHE_TTL_MS
  ) {
    return existing;
  }

  if (!sourceUrl || !sourceUrl.startsWith('http')) {
    return existing || null;
  }

  const ssrf = SsrfValidator.validateUrl(sourceUrl);
  if (!ssrf.isSafe) {
    return existing || null;
  }

  const stateName = fallbackMeta.stateName || existing?.stateName || 'मध्य प्रदेश';
  const districtId = fallbackMeta.districtId ?? existing?.districtId ?? 'AUTO';
  const districtName = fallbackMeta.districtName ?? existing?.districtName ?? '';
  const category = fallbackMeta.category || existing?.category || 'देश';

  const doc = await RssManagerClass.fetchExternalDocument(sourceUrl, undefined, 10000);
  if (!doc?.ok || !doc?.text) {
    return existing || null;
  }

  let channelTitle = fallbackMeta.channelTitle || existing?.channelTitle || 'BREAKING NEWS WALA Feed';
  let articles = [];

  if (RssManagerClass.isXmlFeed(doc.text)) {
    const parsedFeed = SafeXmlParser.parseFeed(doc.text);
    channelTitle = fallbackMeta.channelTitle || parsedFeed.title || channelTitle;
    articles = (parsedFeed.items || []).map((it) => ({
      title: it.title || 'ताज़ा समाचार',
      sourceUrl: it.link || sourceUrl,
      summary: stripRepeatedDeskDatelines(SafeXmlParser.htmlToPlainText(it.description || '')).slice(0, 320),
      content: stripRepeatedDeskDatelines(it.plainContent || SafeXmlParser.htmlToPlainText(it.content || it.description || '')),
      publishedAt: it.publishedAt || new Date().toISOString(),
      category: (it.categories && it.categories[0]) || category,
      imageUrl: Array.isArray(it.mediaUrls) && it.mediaUrls[0] ? it.mediaUrls[0] : '',
      mediaUrls: Array.isArray(it.mediaUrls) ? it.mediaUrls : [],
    }));
    articles = dedupeAndSortFreshArticles(articles, MAX_WEB_RSS_AGE_MS).filter((a) =>
      !a.publishedAt || isWithinLast48Hours(a.publishedAt) || isWithinHours(a.publishedAt, MAX_WEB_RSS_AGE_MS)
    );
  } else {
    const htmlMeta = RssManagerClass.extractHtmlMetadataAndArticles(doc.text, doc.finalUrl || sourceUrl, {
      stateName,
      districtId,
      district: districtName || 'AUTO',
      category,
    });
    channelTitle = fallbackMeta.channelTitle || htmlMeta.pageTitle || htmlMeta.publisher || channelTitle;
    articles = dedupeAndSortFreshArticles(htmlMeta.articles || [], MAX_WEB_RSS_AGE_MS);

    if (articles.length < 25) {
      try {
        const origin = new URL(doc.finalUrl || sourceUrl).origin;
        const sitemapItems = await probeNewsSitemaps(origin, RssManagerClass.fetchExternalDocument, 4500);
        if (sitemapItems.length > 0) {
          articles = dedupeAndSortFreshArticles([...articles, ...sitemapItems], MAX_WEB_RSS_AGE_MS);
        }
      } catch {
        // Non-fatal sitemap probe
      }
    }

    // Enrich top 12 articles in parallel with real own thumbnail, caption, summary, and full body
    articles = await enrichWebArticlesInParallel(
      articles,
      { stateName, districtId, districtName, category },
      RssManagerClass,
      12
    );
  }

  const finalArticles = articles.slice(0, 40);
  const xmlContent = buildWebRssXml({
    channelTitle,
    sourceUrl,
    category,
    items: finalArticles,
  });

  const record = {
    feedId,
    sourceUrl,
    channelTitle,
    category,
    stateName,
    districtId,
    districtName,
    xmlContent,
    articles: finalArticles,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };
  GENERATED_WEB_RSS_FEEDS.set(feedId, record);
  return record;
}

export async function convertWebUrlToRssFeed({
  targetUrl,
  channelName = '',
  stateName = 'मध्य प्रदेश',
  districtId = 'AUTO',
  districtName = '',
  category = 'देश',
  publicOrigin = 'https://breakingnewswala.com',
  RssManagerClass,
}) {
  const parsedUrl = new URL(targetUrl);
  const host = parsedUrl.hostname.toLowerCase().replace(/^www\./, '');

  const doc = await RssManagerClass.fetchExternalDocument(targetUrl, undefined, 10000);
  if (!doc?.ok || !doc?.text) {
    throw new Error('वेबसाइट से सामग्री प्राप्त नहीं हो सकी।');
  }

  // Case A: URL is already an RSS/Atom XML feed
  if (RssManagerClass.isXmlFeed(doc.text)) {
    const parsedFeed = SafeXmlParser.parseFeed(doc.text);
    const items = dedupeAndSortFreshArticles(
      (parsedFeed.items || []).map((it) => ({
        title: it.title || 'ताज़ा समाचार',
        sourceUrl: it.link || targetUrl,
        summary: stripRepeatedDeskDatelines(SafeXmlParser.htmlToPlainText(it.description || '')).slice(0, 320),
        content: stripRepeatedDeskDatelines(it.plainContent || SafeXmlParser.htmlToPlainText(it.content || it.description || '')),
        publishedAt: it.publishedAt || new Date().toISOString(),
        category: (it.categories && it.categories[0]) || category,
        imageUrl: Array.isArray(it.mediaUrls) && it.mediaUrls[0] ? it.mediaUrls[0] : '',
        mediaUrls: Array.isArray(it.mediaUrls) ? it.mediaUrls : [],
      })),
      MAX_WEB_RSS_AGE_MS
    ).slice(0, 25);

    const title = channelName.trim() || parsedFeed.title || host;
    return {
      isNativeFeed: true,
      feedId: null,
      feedUrl: doc.finalUrl || targetUrl,
      originalUrl: targetUrl,
      title,
      publisher: channelName.trim() || parsedFeed.title || host,
      itemsCount: items.length,
      articles: items,
      extractedImages: items.map((a) => a.imageUrl).filter(Boolean).slice(0, 12),
    };
  }

  // Case B: HTML page — try native RSS auto-discovery FIRST (adopt only if >= 10 items)
  const htmlMeta = RssManagerClass.extractHtmlMetadataAndArticles(doc.text, doc.finalUrl || targetUrl, {
    stateName,
    districtId,
    district: districtName || 'AUTO',
    category,
  });

  const rssCandidates = [...new Set([
    ...(htmlMeta.discoveredRssUrls || []),
    `${parsedUrl.origin}/rss.xml`,
    `${parsedUrl.origin}/feed`,
    `${parsedUrl.origin}/rss`,
  ])]
    .slice(0, 4)
    .filter((c) => {
      try {
        return SsrfValidator.validateUrl(c).isSafe;
      } catch {
        return false;
      }
    });

  if (rssCandidates.length > 0) {
    const probeResults = await Promise.allSettled(
      rssCandidates.map((candidateUrl) =>
        RssManagerClass.fetchExternalDocument(candidateUrl, undefined, 4500).then((subDoc) => ({
          candidateUrl,
          subDoc,
        }))
      )
    );
    for (const pr of probeResults) {
      if (pr.status === 'fulfilled' && pr.value.subDoc.ok && RssManagerClass.isXmlFeed(pr.value.subDoc.text)) {
        const parsedFeed = SafeXmlParser.parseFeed(pr.value.subDoc.text);
        if (Array.isArray(parsedFeed.items) && parsedFeed.items.length >= 10) {
          const items = dedupeAndSortFreshArticles(
            parsedFeed.items.map((it) => ({
              title: it.title || 'ताज़ा समाचार',
              sourceUrl: it.link || targetUrl,
              summary: stripRepeatedDeskDatelines(SafeXmlParser.htmlToPlainText(it.description || '')).slice(0, 320),
              content: stripRepeatedDeskDatelines(it.plainContent || SafeXmlParser.htmlToPlainText(it.content || it.description || '')),
              publishedAt: it.publishedAt || new Date().toISOString(),
              category: (it.categories && it.categories[0]) || category,
              imageUrl: Array.isArray(it.mediaUrls) && it.mediaUrls[0] ? it.mediaUrls[0] : '',
              mediaUrls: Array.isArray(it.mediaUrls) ? it.mediaUrls : [],
            })),
            MAX_WEB_RSS_AGE_MS
          ).slice(0, 25);

          return {
            isNativeFeed: true,
            feedId: null,
            feedUrl: pr.value.subDoc.finalUrl || pr.value.candidateUrl,
            originalUrl: targetUrl,
            title: channelName.trim() || parsedFeed.title || htmlMeta.pageTitle || host,
            publisher: channelName.trim() || htmlMeta.publisher || host,
            itemsCount: items.length,
            articles: items,
            extractedImages: items.map((a) => a.imageUrl).filter(Boolean).slice(0, 12),
          };
        }
      }
    }
  }

  // Case C: Deep multi-tier scraping + news sitemap fallback → dynamic RSS 2.0 XML feedId
  let articles = dedupeAndSortFreshArticles(htmlMeta.articles || [], MAX_WEB_RSS_AGE_MS);

  if (articles.length < 25) {
    try {
      const sitemapItems = await probeNewsSitemaps(parsedUrl.origin, RssManagerClass.fetchExternalDocument, 4500);
      if (sitemapItems.length > 0) {
        articles = dedupeAndSortFreshArticles([...articles, ...sitemapItems], MAX_WEB_RSS_AGE_MS);
      }
    } catch {
      // Non-fatal
    }
  }

  if (articles.length < 2) {
    throw new Error('इस वेब पेज से पर्याप्त ताज़ा समाचार (कम से कम 2) नहीं मिले। एकल खबर के लिए स्टेप 1 ("त्वरित वेब लिंक") का उपयोग करें।');
  }

  const finalTitle = channelName.trim() || htmlMeta.pageTitle || htmlMeta.publisher || host;
  const feedId = `wf_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  let finalArticles = articles.slice(0, 30);

  // Immediately enrich top 12 articles with real own photo, caption, summary & full body BEFORE returning!
  finalArticles = await enrichWebArticlesInParallel(
    finalArticles,
    { stateName, districtId, districtName, category },
    RssManagerClass,
    12
  );

  const xmlContent = buildWebRssXml({
    channelTitle: finalTitle,
    sourceUrl: targetUrl,
    category,
    items: finalArticles,
  });

  const now = Date.now();
  GENERATED_WEB_RSS_FEEDS.set(feedId, {
    feedId,
    sourceUrl: targetUrl,
    channelTitle: finalTitle,
    category,
    stateName,
    districtId,
    districtName,
    xmlContent,
    articles: finalArticles,
    createdAt: now,
    updatedAt: now,
  });

  const dynamicFeedUrl = `${publicOrigin}/api/v1/rss/web-feed?feedId=${feedId}`;

  return {
    isNativeFeed: false,
    feedId,
    feedUrl: dynamicFeedUrl,
    originalUrl: targetUrl,
    title: finalTitle,
    publisher: channelName.trim() || htmlMeta.publisher || host,
    itemsCount: finalArticles.length,
    articles: finalArticles.slice(0, 20),
    extractedImages: finalArticles.map((a) => a.imageUrl).filter(Boolean).slice(0, 12),
  };
}
