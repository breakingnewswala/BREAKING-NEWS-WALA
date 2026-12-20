/**
 * BREAKING NEWS WALA (ब्रेकिंग न्यूज़ वाला)
 * Strict 48-Hour RSS Freshness Filter & Dateline Deduplication Helpers
 */

export const MAX_RSS_AGE_HOURS = 48;
export const MAX_RSS_AGE_MS = MAX_RSS_AGE_HOURS * 60 * 60 * 1000;
const MAX_FUTURE_SKEW_MS = 2 * 60 * 60 * 1000; // allow up to 2h TZ skew

/**
 * Extracts publication timestamp ISO string from raw article HTML.
 */
export function extractPublishedDateFromHtml(html = '') {
  if (!html || typeof html !== 'string') return '';

  const patterns = [
    /<meta[^>]+property=["']article:published_time["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']article:published_time["']/i,
    /<meta[^>]+name=["'](?:publish-date|pubdate|datePublished|date|DC\.date\.issued)["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+name=["'](?:publish-date|pubdate|datePublished|date|DC\.date\.issued)["']/i,
    /"datePublished"\s*:\s*"([^"]+)"/i,
    /"uploadDate"\s*:\s*"([^"]+)"/i,
    /PUBLISH\s*DATE\s*:\s*(?:[A-Za-z]+,\s*)?([0-9]{1,2}\s+[A-Za-z]{3,9}\s+[0-9]{4}(?:\s+[0-9:]{4,8}(?:\s*[AP]M)?)?)/i,
    /<time[^>]+datetime=["']([^"']+)["']/i,
  ];

  for (const re of patterns) {
    const match = html.match(re);
    if (match && match[1]) {
      const candidate = match[1].trim().replace(/\s*\(IST\)\s*/gi, ' +0530');
      const ms = Date.parse(candidate);
      if (Number.isFinite(ms) && ms > 946684800000) {
        return new Date(ms).toISOString();
      }
    }
  }
  return '';
}

/**
 * Returns true if the given timestamp is within the last 48 hours.
 * If allowUnknown is false (default), missing or unparseable dates are treated as stale
 * when strictly filtering scraped web lists.
 */
export function isWithinLast48Hours(publishedAt, nowMs = Date.now(), allowUnknown = false) {
  if (!publishedAt) return Boolean(allowUnknown);
  const raw = String(publishedAt).trim().replace(/\s*\(IST\)\s*/gi, ' +0530');
  const ts = Date.parse(raw);
  if (!Number.isFinite(ts)) return Boolean(allowUnknown);
  if (ts > nowMs + MAX_FUTURE_SKEW_MS) return false;
  return nowMs - ts <= MAX_RSS_AGE_MS;
}

/**
 * Filters an array of RSS/HTML news items to strictly keep only stories from the last 48 hours.
 */
export function filterArticlesLast48Hours(items = [], nowMs = Date.now()) {
  if (!Array.isArray(items)) return { fresh: [], skippedStaleCount: 0 };
  const fresh = [];
  let skippedStaleCount = 0;

  for (const item of items) {
    const rawDate = item?.publishedAt || item?.pubDate || item?.isoDate || item?.datePublished || '';
    if (rawDate && !isWithinLast48Hours(rawDate, nowMs, false)) {
      skippedStaleCount += 1;
      continue;
    }
    fresh.push(item);
  }

  return { fresh, skippedStaleCount };
}

/**
 * Cleans duplicate BNW/Digital desk datelines and stray English SEO lead prefixes
 * (e.g. "भोपाल (बीएनडब्ल्यू न्यूज़ डेस्क)। भोपाल (बीएनडब्ल्यू न्यूज़ डेस्क)। सौरभ सोनी, भोपाल।").
 * Preserves paragraph breaks (\n\n).
 */
export function stripRepeatedDeskDatelines(rawText = '') {
  let text = String(rawText || '').trim();
  if (!text) return '';

  // Remove repeated leading English slug prefixes like "CM Mohan Yadav Gujarat Visit:"
  text = text.replace(/^(?:[A-Za-z0-9 ,.&'-]{6,70}:\s*)+/, '');

  // Collapse repeated BNW desk datelines at the start or inline (with or without markdown ** bold)
  text = text.replace(
    /(\*{0,2}(?:[\u0900-\u097F]+\s*)?\(\s*(?:बीएनडब्ल्यू|BNW)\s*न्यूज़\s*डेस्क\s*\)\s*[।|:\-–—]?\*{0,2})(?:\s*\*{0,2}(?:[\u0900-\u097F]+\s*)?\(\s*(?:बीएनडब्ल्यू|BNW)\s*न्यूज़\s*डेस्क\s*\)\s*[।|:\-–—]?\*{0,2})+/giu,
    '$1'
  );
  // Remove stray secondary "डिजिटल डेस्क, भोपाल/भीलड़ी।" stopping strictly at the first delimiter
  text = text.replace(
    /डिजिटल\s*डेस्क\s*,?\s*[\u0900-\u097F/\s,-]{1,30}[।|]/giu,
    ''
  );
  // Remove bare journalist byline directly following a BNW desk dateline (e.g. "सौरभ सोनी, भोपाल।")
  text = text.replace(
    /(\(\s*(?:बीएनडब्ल्यू|BNW)\s*न्यूज़\s*डेस्क\s*\)\s*[।|]\*{0,2})\s*[\u0900-\u097F]{2,18}(?:\s+[\u0900-\u097F]{2,18}){1,2}\s*,\s*[\u0900-\u097F]{2,20}\s*[।|]/giu,
    '$1'
  );
  // Deduplicate exact consecutive sentences/dateline tokens
  text = text.replace(
    /([\u0900-\u097F]{2,20}\s*\([^)]{3,30}\)[।|])\s*\1+/gu,
    '$1 '
  );

  return text
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
