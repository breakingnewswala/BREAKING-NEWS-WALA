/**
 * BREAKING NEWS WALA (ब्रेकिंग न्यूज़ वाला)
 * Safe XML Parser & Feed Sanitizer
 * Grounded in docs/15-Security.md and docs/20-Integrations.md
 * Protects against XML External Entity (XXE) injection, entity expansion bombs,
 * and malicious embedded scripts/HTML.
 */

export class SafeXmlParser {
  static MAX_FEED_BYTES = 5 * 1024 * 1024; // 5 MB ceiling

  /**
   * Strips raw CSS blocks, selectors, style/script/svg noise from extracted text in strictly O(n) linear time.
   */
  static stripCssAndStyleNoise(text = '') {
    if (!text) return '';
    let cleaned = String(text);

    // 1. O(n) balanced-brace removal for @media / @keyframes / @supports / @font-face
    if (/@(?:media|keyframes|supports|font-face)\b/i.test(cleaned)) {
      cleaned = cleaned.replace(/@(?:media|keyframes|supports|font-face)\b/gi, '\u0000AT');
      let out = '';
      let i = 0;
      while (i < cleaned.length) {
        const atIdx = cleaned.indexOf('\u0000AT', i);
        if (atIdx === -1) {
          out += cleaned.slice(i);
          break;
        }
        out += cleaned.slice(i, atIdx);
        const braceStart = cleaned.indexOf('{', atIdx);
        if (braceStart === -1 || braceStart - atIdx > 200) {
          i = atIdx + 3;
          continue;
        }
        let depth = 0;
        let j = braceStart;
        for (; j < cleaned.length; j++) {
          if (cleaned[j] === '{') depth++;
          else if (cleaned[j] === '}') {
            depth--;
            if (depth <= 0) {
              j++;
              break;
            }
          }
        }
        out += ' ';
        i = j;
      }
      cleaned = out;
    }

    // 2. O(n) CSS `{ prop: val }` block + preceding selector removal (never triggers regex backtracking)
    if (cleaned.includes('{')) {
      let out = '';
      let cursor = 0;
      const blockRe = /\{[^{}\u0900-\u097F]{1,800}:[^{}\u0900-\u097F]{1,800}\}/g;
      let match;
      while ((match = blockRe.exec(cleaned)) !== null) {
        let selStart = match.index;
        const minStop = Math.max(cursor, match.index - 220);
        // Walk backwards across ASCII CSS selector chars immediately preceding `{`
        while (selStart > minStop) {
          const ch = cleaned[selStart - 1];
          if (/[\u0900-\u097F।?!\n]/.test(ch)) break;
          selStart--;
        }
        // Only strip selector prefix if it actually looks like CSS selector tokens (dot/hash/bracket/colon/tag)
        const prefix = cleaned.slice(selStart, match.index);
        if (/[.#:\[\]>+~*]/.test(prefix) || /^\s*[a-z0-9_-]+\s*$/i.test(prefix)) {
          out += cleaned.slice(cursor, selStart) + ' ';
        } else {
          out += cleaned.slice(cursor, match.index) + ' ';
        }
        cursor = match.index + match[0].length;
      }
      out += cleaned.slice(cursor);
      cleaned = out;
    }

    // 3. Remove truncated/unbalanced CSS property tails, inline SVG data URLs, and cookie/nav chrome
    cleaned = cleaned
      .replace(/^[^A-Za-z\u0900-\u097F]{0,20}(?:background|color|width|height|position|margin|padding|display|font|border|overflow|transform|animation|z-index|cursor|gap)[a-z-]*\s*:[^}\n]{0,400}\}/gi, ' ')
      .replace(/\bdata:image\/svg\+xml[^)"'\s]*/gi, ' ')
      .replace(/This website uses cookie[^.\n]{0,260}(?:Privacy Policy|Cookie Policy|OK)?/gi, ' ')
      .replace(/(?:Privacy Policy|Cookie Policy)\s*(?:and\s*(?:Privacy Policy|Cookie Policy))?\s*(?:OK|Accept|Got it)?/gi, ' ');

    return cleaned
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  /**
   * Checks if a candidate paragraph/line is CSS, JS, navigation menu, cookie banner, or promo UI noise.
   */
  static isCssOrBoilerplateLine(text = '') {
    const trimmed = String(text || '').trim();
    if (!trimmed) return true;
    // Detect CSS / code leakage
    if (
      /background-repeat\s*:|background-position\s*:|background-image\s*:|webkit-calendar|@media\s*\(|@keyframes\s+|border-radius\s*:|flex-direction\s*:|justify-content\s*:|text-transform\s*:|rgba\s*\(\s*\d+\s*,|var\(--|\.MyAccount_|\.Common_|\.PaidArticle_|\.Bookmark_|\.common-ads|\.preferredSources|svg\s*\{|\{\s*(?:display|width|height|margin|padding|color|font-size)\s*:/i.test(
        trimmed
      )
    ) {
      return true;
    }
    // High brace/semicolon density without real Hindi/English sentences
    const cssTokens = (trimmed.match(/[{};:]/g) || []).length;
    if (cssTokens >= 6 && trimmed.includes('{') && trimmed.includes('}')) {
      return true;
    }
    // Boilerplate navigation / promo / cookie / app download / related-read widget lines
    if (
      /^(?:home|menu|search|login|register|subscribe|advertisement|follow us|copyright|all rights reserved|privacy policy|terms|मेरी खबरें|ताजा खबरें|ई-पेपर|राशिफल|पढ़ें बड़ी खबरें|को पसंदीदा स्रोत बनाएं|move to naidunia app|jagran\.com|jagran josh|her zindagi|onlymyhealth|jagran tv|vishvas news|inextlive|यह\s*भी\s*पढ़ें|ये\s*भी\s*पढ़ें|पढ़ें\s*ये\s*भी|संबंधित\s*खबरें|खबरें\s*और\s*भी|नई\s*बड़ी\s*खबरें|आज\s*का\s*ताजा\s*मंडी\s*भाव|read\s*also|also\s*read|related\s*news|related\s*stories|skip\s*ad|highlights?$)/i.test(
        trimmed
      ) ||
      /को पसंदीदा स्रोत बनाएं|This website uses cookie|cookie and similar technologies|Download .* App|Publish Date:\s*|Updated Date:\s*|all rights reserved|jagran\.com.*jagran josh|^(?:यह|ये)\s*भी\s*पढ़ें\s*[-–—:]/i.test(
        trimmed
      )
    ) {
      return true;
    }
    return false;
  }

  /**
   * Sanitizes HTML strings by stripping scripts, styles, svgs, event handlers, and dangerous tags.
   */
  static sanitizeHtml(html) {
    if (!html) return '';
    return html
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
      .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, ' ')
      .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<\/?(iframe|object|embed|applet|form|input|button|link|meta)[^>]*>/gi, '')
      .replace(/\s+on[a-z]+\s*=\s*(?:'[^']*'|"[^"]*"|[^\s>]+)/gi, '')
      .replace(/(href|src)\s*=\s*(?:'javascript:[^']*'|"javascript:[^"]*"|'data:[^']*'|"data:[^"]*")/gi, '$1="#"')
      .trim();
  }

  /**
   * Converts HTML text to clean plain text — strictly removes <style>, <script>, <svg>, <noscript>, and raw CSS.
   */
  static htmlToPlainText(html) {
    if (!html) return '';
    const withoutCodeBlocks = String(html)
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
      .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, ' ')
      .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<template\b[^>]*>[\s\S]*?<\/template>/gi, ' ');

    const plain = withoutCodeBlocks
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/&#(\d+);/g, (_, num) => {
        const code = parseInt(num, 10);
        return Number.isFinite(code) ? String.fromCharCode(code) : ' ';
      })
      .replace(/https?:\/\/[^\s"'<>]+/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    return this.stripCssAndStyleNoise(plain);
  }

  /**
   * Extracts clean article-only paragraphs from raw webpage HTML, scoping out chrome, ads, and CSS.
   */
  static extractCleanArticleBodyFromHtml(html = '') {
    if (!html) return '';
    let cleanDom = String(html)
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
      .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, ' ')
      .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<ins\b[^>]*>[\s\S]*?<\/ins>/gi, ' ')
      .replace(/<header\b[^>]*>[\s\S]*?<\/header>/gi, ' ')
      .replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/gi, ' ')
      .replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi, ' ')
      .replace(/<aside\b[^>]*>[\s\S]*?<\/aside>/gi, ' ')
      .replace(/<form\b[^>]*>[\s\S]*?<\/form>/gi, ' ')
      .replace(/<(?:div|section)\b[^>]*(?:class|id)\s*=\s*["'][^"']*(?:\bad\b|\bads\b|advert|adsense|adsbygoogle|taboola|outbrain|sponsored|promo-box|related-news|also-read|more-news)[^"']*["'][^>]*>[\s\S]*?<\/(?:div|section)>/gi, ' ');

    // Prefer <article> or <main> container if large enough
    const articleContainer =
      cleanDom.match(/<article\b[^>]*>([\s\S]{300,}?)<\/article>/i)?.[1] ||
      cleanDom.match(/<main\b[^>]*>([\s\S]{300,}?)<\/main>/i)?.[1] ||
      cleanDom;

    const cleanPunctuation = (txt) =>
      String(txt || '')
        .replace(/।\s*,+/g, '।')
        .replace(/([।?!])\s*,/g, '$1')
        .replace(/([\u0900-\u097F]{2,20})।।+/g, '$1। ')
        .replace(/\s+,+$/g, '')
        .replace(/\s{2,}/g, ' ')
        .trim();

    const blocks = [...articleContainer.matchAll(/<(p|h2|h3|blockquote)\b[^>]*>([\s\S]*?)<\/\1>/gi)]
      .map((m) => ({
        tag: m[1].toLowerCase(),
        text: cleanPunctuation(this.htmlToPlainText(m[2])),
      }))
      .filter((b) => {
        const minLen = b.tag === 'h2' || b.tag === 'h3' ? 8 : 22;
        if (b.text.length < minLen || this.isCssOrBoilerplateLine(b.text)) return false;
        // Skip related-article links, ad disclosures & promo boxes embedded inside article body
        if (/^(?:यह|ये)\s*भी\s*पढ़ें|^(?:Read|Also)\s*(?:Also|Read)|^(?:संबंधित|अन्य)\s*(?:खबरें|समाचार)|^(?:आज\s*का\s*ताजा\s*मंडी\s*भाव|ताजा\s*भाव)|^(?:Advertisement|Sponsored|विज्ञापन)\b|(?:Click\s*Here|Download\s*App|Follow\s*us\s*on)/i.test(b.text)) {
          return false;
        }
        // Skip headings that are pure English URL-slug prefixes like "CM Mohan Yadav Gujarat Visit:"
        if ((b.tag === 'h2' || b.tag === 'h3') && /^[A-Za-z0-9\s\-]{6,60}:\s*/.test(b.text)) {
          b.text = b.text.replace(/^[A-Za-z0-9\s\-]{6,60}:\s*/, '').trim();
          if (b.text.length < 8) return false;
        }
        return true;
      });

    const unique = [];
    const seen = new Set();
    for (const b of blocks) {
      const key = b.text.slice(0, 80);
      if (seen.has(key)) continue;
      seen.add(key);
      if (b.tag === 'blockquote') {
        unique.push(`> ${b.text}`);
      } else if (b.tag === 'h2' || b.tag === 'h3') {
        unique.push(`## ${b.text}`);
      } else {
        unique.push(b.text);
      }
    }
    return unique.slice(0, 20).join('\n\n');
  }

  /**
   * Parses raw XML/RSS/Atom content with strict XXE and bomb protections.
   * @param {string} rawXml
   * @returns {{ title: string, description: string, link: string, items: Array }}
   */
  static parseFeed(rawXml) {
    if (!rawXml || typeof rawXml !== 'string') {
      throw new Error('Feed payload is empty or not a string');
    }

    // 1. Payload size check
    const byteLength = Buffer.byteLength(rawXml, 'utf8');
    if (byteLength > this.MAX_FEED_BYTES) {
      throw new Error(`Feed size (${byteLength} bytes) exceeds maximum allowable limit of 5MB`);
    }

    // 2. Strict XXE detection (Entity, System, Public, DTD expansion checks)
    if (
      /<!DOCTYPE\b[^>]*<!ENTITY/i.test(rawXml) ||
      /<!ENTITY\b[^>]*SYSTEM/i.test(rawXml) ||
      /<!ENTITY\b[^>]*PUBLIC/i.test(rawXml)
    ) {
      throw new Error('XXE Injection attempt blocked: External DTD/ENTITY declarations are forbidden');
    }

    // 3. Detect format: Atom vs RSS 2.0
    const isAtom = /<feed\b[^>]*>/i.test(rawXml);
    if (isAtom) {
      return this.parseAtomFeed(rawXml);
    } else {
      return this.parseRss2Feed(rawXml);
    }
  }

  static parseRss2Feed(xml) {
    const channelMatch = xml.match(/<channel[\s\S]*?<\/channel>/i);
    const channelXml = channelMatch ? channelMatch[0] : xml;

    const channelTitle = this.extractTagContent(channelXml, 'title') || 'RSS Wire Feed';
    const channelDesc = this.extractTagContent(channelXml, 'description') || '';
    const channelLink = this.extractTagContent(channelXml, 'link') || '';

    const items = [];
    const itemRegex = /<item[\s\S]*?<\/item>/gi;
    let match;

    while ((match = itemRegex.exec(xml)) !== null) {
      const itemXml = match[0];
      const title = this.htmlToPlainText(this.extractTagContent(itemXml, 'title') || 'Untitled');
      const rawLink = this.extractTagContent(itemXml, 'link') || '';
      const link = this.cleanUrl(rawLink);
      const guid = this.extractTagContent(itemXml, 'guid') || link || title;
      const rawContentEncoded = this.extractTagContent(itemXml, 'content:encoded') || '';
      const rawDescription = this.extractTagContent(itemXml, 'description') || rawContentEncoded || '';
      const fullRawBody = rawContentEncoded && rawContentEncoded.length > rawDescription.length ? rawContentEncoded : rawDescription;
      const description = this.htmlToPlainText(rawDescription);
      const author = this.extractTagContent(itemXml, 'author') || this.extractTagContent(itemXml, 'dc:creator') || '';
      const pubDate = this.extractTagContent(itemXml, 'pubDate') || this.extractTagContent(itemXml, 'dc:date');
      const categories = this.extractAllTagContents(itemXml, 'category');

      const mediaUrls = this.extractMediaUrls(itemXml, `${rawDescription}\n${rawContentEncoded}`);

      items.push({
        guid,
        title,
        link,
        description,
        content: this.sanitizeHtml(fullRawBody),
        plainContent: this.htmlToPlainText(fullRawBody),
        author,
        publishedAt: pubDate ? new Date(pubDate).toISOString() : new Date().toISOString(),
        categories,
        mediaUrls,
      });
    }

    return {
      title: channelTitle,
      description: channelDesc,
      link: channelLink,
      items,
    };
  }

  static parseAtomFeed(xml) {
    const feedTitle = this.extractTagContent(xml, 'title') || 'Atom Wire Feed';
    const feedSubtitle = this.extractTagContent(xml, 'subtitle') || '';
    const feedLinkMatch = xml.match(/<link\b[^>]*href=["']([^"']+)["'][^>]*rel=["']alternate["']/i) ||
      xml.match(/<link\b[^>]*href=["']([^"']+)["']/i);
    const feedLink = feedLinkMatch ? feedLinkMatch[1] : '';

    const items = [];
    const entryRegex = /<entry[\s\S]*?<\/entry>/gi;
    let match;

    while ((match = entryRegex.exec(xml)) !== null) {
      const entryXml = match[0];
      const title = this.htmlToPlainText(this.extractTagContent(entryXml, 'title') || 'Untitled');
      const linkMatch = entryXml.match(/<link\b[^>]*href=["']([^"']+)["']/i);
      const link = linkMatch ? this.cleanUrl(linkMatch[1]) : '';
      const id = this.extractTagContent(entryXml, 'id') || link || title;
      const rawSummary = this.extractTagContent(entryXml, 'summary') || this.extractTagContent(entryXml, 'content') || '';
      const summary = this.htmlToPlainText(rawSummary);
      const authorMatch = entryXml.match(/<author[\s\S]*?<name>([\s\S]*?)<\/name>/i);
      const author = authorMatch ? authorMatch[1].trim() : '';
      const published = this.extractTagContent(entryXml, 'published') || this.extractTagContent(entryXml, 'updated');

      const mediaUrls = this.extractMediaUrls(entryXml, rawSummary);

      items.push({
        guid: id,
        title,
        link,
        description: summary,
        content: this.sanitizeHtml(rawSummary),
        plainContent: summary,
        author,
        publishedAt: published ? new Date(published).toISOString() : new Date().toISOString(),
        categories: this.extractAllTagContents(entryXml, 'category'),
        mediaUrls,
      });
    }

    return {
      title: feedTitle,
      description: feedSubtitle,
      link: feedLink,
      items,
    };
  }

  static extractTagContent(xml, tagName) {
    const cdataRegex = new RegExp(`<${tagName}\\b[^>]*><!\\[CDATA\\[([\\s\\S]*?)\\]\\]><\\/${tagName}>`, 'i');
    const cdataMatch = xml.match(cdataRegex);
    if (cdataMatch) return cdataMatch[1].trim();

    const normalRegex = new RegExp(`<${tagName}\\b[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i');
    const normalMatch = xml.match(normalRegex);
    return normalMatch ? normalMatch[1].trim() : null;
  }

  static extractAllTagContents(xml, tagName) {
    const results = [];
    const regex = new RegExp(`<${tagName}\\b[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'gi');
    let match;
    while ((match = regex.exec(xml)) !== null) {
      const val = match[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, '$1').trim();
      if (val) results.push(val);
    }
    return results;
  }

  static extractMediaUrls(xmlSnippet, htmlBody = '') {
    const urls = [];
    const seen = new Set();
    const pushUrl = (raw) => {
      if (!raw) return;
      const cleaned = this.cleanUrl(raw);
      if (!cleaned.startsWith('http://') && !cleaned.startsWith('https://')) return;
      const lower = cleaned.toLowerCase();
      if (lower.includes('pixel.') || lower.includes('1x1') || lower.endsWith('.svg')) return;
      if (!seen.has(cleaned)) {
        seen.add(cleaned);
        urls.push(cleaned);
      }
    };

    const attrPatterns = [
      /<enclosure[^>]+url=["']([^"']+)["']/gi,
      /<media:content[^>]+url=["']([^"']+)["']/gi,
      /<media:thumbnail[^>]+url=["']([^"']+)["']/gi,
      /<itunes:image[^>]+href=["']([^"']+)["']/gi,
    ];
    for (const pattern of attrPatterns) {
      let m;
      while ((m = pattern.exec(xmlSnippet || '')) !== null) {
        pushUrl(m[1]);
      }
    }

    const imgRegex = /<img[^>]+(?:src|data-src)=["']([^"']+)["']/gi;
    let imgMatch;
    while ((imgMatch = imgRegex.exec(htmlBody || '')) !== null) {
      pushUrl(imgMatch[1]);
    }
    return urls;
  }

  static cleanUrl(url) {
    if (!url) return '';
    return url.replace(/&amp;/g, '&').trim();
  }
}

