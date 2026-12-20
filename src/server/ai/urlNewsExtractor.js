/**
 * BREAKING NEWS WALA (ब्रेकिंग न्यूज़ वाला)
 * Smart Web URL News Extractor & Devanagari AI Transform Engine
 * Grounded in docs/17-Agents.md, docs/19-API-Pool.md, docs/15-Security.md
 */

import { SafeXmlParser } from '../integrations/xmlParser.js';
import { RssManager } from '../integrations/rssManager.js';
import { rewriteExtractedNewsItem, resolveDistrictObjFromText } from './editorialRewriterAgent.js';
import { SsrfValidator } from '../integrations/ssrfValidator.js';
import { MP_55_DISTRICTS } from '../../shared/mpHyperlocalSeed.js';

// Strip news publication branding suffixes from titles
function cleanExtractedTitle(rawTitle) {
  if (!rawTitle) return '';
  return rawTitle
    .replace(/\s*[-–—|•]\s*(?:Nai\s*Dunia|Dainik\s*Bhaskar|Patrika|Amar\s*Ujala|NDTV(?:\s*India|\s*Hindi)?|BBC(?:\s*News)?(?:\s*Hindi)?|Live\s*Hindustan|Aaj\s*Tak|Zee\s*News|Navbharat\s*Times|Jagran|News18(?:\s*Hindi)?|ABP(?:\s*News)?).*$/iu, '')
    .replace(/<[^>]+>/g, '')
    .trim();
}

// Exact weighted district detection is delegated to editorialRewriterAgent.resolveDistrictObjFromText

// Detect category from text or URL
function detectCategory(text, fallback = 'मध्य प्रदेश') {
  if (!text) return fallback;
  if (/दुर्घटना|हादसा|मौत|घायल|पलट|टक्कर|ट्रैक्टर|मृतक|अस्पताल|crash|accident|killed|injured/i.test(text)) {
    return 'अपराध एवं कानून';
  }
  if (/हत्या|चोरी|डकैती|पुलिस|गिरफ्तार|एफआईआर|थाना|क्राइम|दुष्कर्म|पॉक्सो|बाल\s*विवाह|crime|arrest|police/i.test(text)) {
    return 'अपराध एवं कानून';
  }
  if (/किसान|मंडी|भाव|सोयाबीन|गेहूं|फसल|खाद|कृषि|farmer|crop|mandi/i.test(text)) {
    return 'कृषि एवं मंडी भाव';
  }
  if (/चुनाव|मंत्री|मुख्यमंत्री|विधायक|कांग्रेस|भाजपा|विधानसभा|पार्टी|election|minister|bjp|congress/i.test(text)) {
    return 'राजनीति';
  }
  if (/सड़क|फ्लाईओवर|परियोजना|विकास|शिलान्यास|लोकार्पण|मेट्रो|infrastructure|project|development/i.test(text)) {
    return 'विकास व इंफ्रा';
  }
  if (/मौसम|बारिश|ओलावृष्टि|ठंड|तापमान|गर्मी|कोहरा|weather|rain|temperature/i.test(text)) {
    return 'मौसम व पर्यावरण';
  }
  if (/क्रिकेट|मैच|टूर्नामेंट|खिलाड़ी|गोल्ड|मेडल|खेल|sports|cricket/i.test(text)) {
    return 'खेल';
  }
  return fallback;
}

/**
 * Extracts news content from an external web URL and generates an authentic Hindi draft
 * using the Senior News Editor AI + clean article-scoped HTML/JSON-LD extractor.
 */
export async function extractNewsFromUrl({
  url = '',
  stateName = 'मध्य प्रदेश',
  district = '',
  districtId = undefined,
  category = '',
  userId = 'system',
  userRole = 'EDITOR',
}) {
  const trimmedUrl = (url || '').trim();
  if (!trimmedUrl || (!trimmedUrl.startsWith('http://') && !trimmedUrl.startsWith('https://'))) {
    throw new Error('मान्य http:// अथवा https:// URL दर्ज करें।');
  }

  const ssrf = SsrfValidator.validateUrl(trimmedUrl);
  if (!ssrf.isSafe) {
    throw new Error(`सुरक्षा प्रतिबंध: ${ssrf.reason}`);
  }

  const parsedUrl = new URL(trimmedUrl);

  // 1. Fetch external web page
  let html = '';
  let finalUrl = trimmedUrl;
  try {
    const response = await fetch(trimmedUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'hi,en-US,en;q=0.9',
      },
      signal: AbortSignal.timeout(12000),
    });

    if (!response.ok) {
      throw new Error(`वेबसाइट से सामग्री प्राप्त करने में विफल (HTTP ${response.status})`);
    }
    html = await response.text();
    finalUrl = response.url || trimmedUrl;
  } catch (err) {
    throw new Error(`वेबसाइट से सामग्री प्राप्त नहीं हो सकी: ${err.message}`);
  }

  // 2. Extract clean article-scoped images, JSON-LD, and clean body paragraphs
  const ogTitleMatch = html.match(/<meta\s+(?:property|name)=["'](?:og:title|twitter:title)["']\s+content=["']([^"']+)["']/i);
  const titleTagMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const ogDescMatch = html.match(/<meta\s+(?:property|name)=["'](?:og:description|twitter:description|description)["']\s+content=["']([^"']+)["']/i);

  const ldDocs = RssManager.extractJsonLdArticles(html, finalUrl, parsedUrl.hostname);
  const ldPrimary = ldDocs.find((d) => (d.content || '').length > 150) || ldDocs[0];
  const articleScopedImages = RssManager.extractHtmlImages(html, finalUrl, {
    allowBrandFallback: false,
    scopeToArticle: true,
  });

  const cleanTitle = cleanExtractedTitle(
    SafeXmlParser.htmlToPlainText(h1Match?.[1] || ldPrimary?.title || ogTitleMatch?.[1] || titleTagMatch?.[1] || '')
  );
  const cleanSummary = SafeXmlParser.htmlToPlainText(ogDescMatch?.[1] || ldPrimary?.summary || '').trim();
  const cleanHtmlBody = SafeXmlParser.extractCleanArticleBodyFromHtml(html);
  const bestBody =
    cleanHtmlBody.length >= (ldPrimary?.content || '').length
      ? cleanHtmlBody
      : ldPrimary?.content || cleanSummary;
  const mergedImages = [...new Set([...(ldPrimary?.mediaUrls || []), ...articleScopedImages])].slice(0, 8);

  const combinedText = `${cleanTitle}\n${cleanSummary}\n${bestBody}`;
  const isExplicitNone =
    districtId === 'NONE' ||
    districtId === null ||
    district === 'NONE' ||
    district === 'कोई नहीं';
  const isAutoDistrict =
    !isExplicitNone &&
    (districtId === 'AUTO' || district === 'AUTO' || (!district && !districtId));
  const detectedDistObj =
    MP_55_DISTRICTS.find(
      (d) =>
        !isExplicitNone &&
        !isAutoDistrict &&
        (d.nameHi === district || d.id === districtId)
    ) || resolveDistrictObjFromText(combinedText, {
      title: cleanTitle,
      subheadline: cleanSummary,
      body: bestBody,
    });
  const detectedDist = isExplicitNone
    ? ''
    : (isAutoDistrict ? (detectedDistObj?.nameHi || '') : (district || detectedDistObj?.nameHi || ''));
  const resolvedDistId = isExplicitNone
    ? 'NONE'
    : (isAutoDistrict ? (detectedDistObj?.id || 'AUTO') : (districtId || detectedDistObj?.id || 'AUTO'));
  const detectedCat =
    !category || category === 'AUTO' || category === 'मध्य प्रदेश'
      ? detectCategory(combinedText, ldPrimary?.category || 'मध्य प्रदेश')
      : category;

  // 3. Run Senior News Editor AI + BNW Rewriter
  const rewritten = await rewriteExtractedNewsItem(
    {
      title: cleanTitle || 'ताज़ा समाचार',
      summary: cleanSummary.slice(0, 240),
      content: bestBody || cleanSummary || cleanTitle,
      mediaUrls: mergedImages,
      imageUrl: mergedImages[0] || '',
      sourceUrl: finalUrl,
      category: detectedCat,
    },
    {
      stateName: stateName || 'मध्य प्रदेश',
      districtId: resolvedDistId,
      districtName: detectedDist,
      categoryName: detectedCat,
      userId,
      userRole,
    }
  );

  const wordCount = (rewritten.content || '').split(/\s+/).filter(Boolean).length;
  const leadParagraph = (rewritten.content || '').split('\n\n')[0] || rewritten.summary;

  return {
    success: true,
    data: {
      headline: rewritten.title,
      title: rewritten.title,
      subHeadline: rewritten.subheadline,
      subheadline: rewritten.subheadline,
      summary: rewritten.summary,
      leadParagraph,
      bodyParagraphs: (rewritten.content || '').split('\n\n').slice(1),
      fullContent: rewritten.content,
      content: rewritten.content,
      officialStatement: rewritten.officialStatement || null,
      suggestedTags: rewritten.tags || [detectedDist || stateName, detectedCat, 'ताज़ा खबर'],
      tags: rewritten.tags || [detectedDist || stateName, detectedCat, 'ताज़ा खबर'],
      hashtags: rewritten.hashtags || ['#BreakingNewsWala', '#MPNews', ...(detectedDist ? [`#${detectedDist.replace(/\s+/g, '')}`] : [])],
      seoTitle: rewritten.seoTitle || (rewritten.title || '').slice(0, 65),
      seoDescription: rewritten.seoDescription || (rewritten.subheadline || rewritten.summary || '').slice(0, 160),
      imageUrl: rewritten.featuredImage || mergedImages[0] || '',
      featuredImage: rewritten.featuredImage || mergedImages[0] || '',
      imageCaption: rewritten.imageCaption || '',
      imageCredit: rewritten.imageCredit || 'बीएनडब्ल्यू न्यूज़ डेस्क',
      galleryImages: rewritten.galleryImages || [],
      extractedImages: mergedImages,
      mediaUrls: mergedImages,
      stateName: rewritten.stateName || stateName || 'मध्य प्रदेश',
      districtId: rewritten.districtId,
      district: rewritten.districtName || detectedDist || '',
      districtName: rewritten.districtName || detectedDist || '',
      category: rewritten.category || detectedCat,
      isAiAssisted: Boolean(rewritten.isAiAssisted),
      aiRewriteStatus: rewritten.aiRewriteStatus || (rewritten.isAiAssisted ? 'AI_REWRITTEN' : 'FALLBACK_CLEANED'),
      aiFallbackReason: rewritten.aiFallbackReason || '',
      isParaphrased: true,
      isExclusive: Boolean(rewritten.isExclusive),
      exclusiveNote: rewritten.exclusiveNote || '',
      isInsufficientInfo: Boolean(rewritten.isInsufficientInfo),
      insufficientInfoReason: rewritten.insufficientInfoReason || '',
      provider: rewritten.aiProvider || (rewritten.isAiAssisted ? 'gemini' : 'bnw_newsroom_editor'),
      model: rewritten.aiModel || (rewritten.isAiAssisted ? 'gemini-2.5-flash' : 'bnw-smart-extractor-v2'),
      sourceUrl: finalUrl,
      publisher: parsedUrl.hostname.replace('www.', ''),
      wordCount,
      estimatedReadTimeMinutes: Math.max(1, Math.ceil(wordCount / 180)),
      suggestedStatus: 'DRAFT',
      requiresEditorReview: true,
    },
  };
}
