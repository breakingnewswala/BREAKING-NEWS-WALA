/**
 * BREAKING NEWS WALA (ब्रेकिंग न्यूज़ वाला)
 * Unified Location, District Ordering (Top-4 + A–Z), Type-to-Search Matching,
 * Single Location Badge Formatting & SEO Category/Location URL Builder/Parser
 */

import type { ArticleItem, DistrictItem } from '../types';

export const PINNED_TOP_DISTRICTS_HI = ['भोपाल', 'इंदौर', 'ग्वालियर', 'जबलपुर'];

const STATE_SHORT_HI: Record<string, string> = {
  'मध्य प्रदेश': 'म.प्र.',
  'madhya pradesh': 'म.प्र.',
  'छत्तीसगढ़': 'छ.ग.',
  'chhattisgarh': 'छ.ग.',
  'उत्तर प्रदेश': 'उ.प्र.',
  'uttar pradesh': 'उ.प्र.',
  'राजस्थान': 'राज.',
  'rajasthan': 'राज.',
  'महाराष्ट्र': 'महा.',
  'maharashtra': 'महा.',
  'गुजरात': 'गुज.',
  'gujarat': 'गुज.',
  'बिहार': 'बिहार',
  'दिल्ली': 'दिल्ली',
  'राष्ट्रीय': 'राष्ट्रीय',
};

const STATE_SLUG_MAP: Record<string, string> = {
  'मध्य प्रदेश': 'mp',
  'madhya pradesh': 'mp',
  'mp': 'mp',
  'छत्तीसगढ़': 'cg',
  'chhattisgarh': 'cg',
  'cg': 'cg',
  'उत्तर प्रदेश': 'up',
  'uttar pradesh': 'up',
  'up': 'up',
  'राजस्थान': 'rj',
  'rajasthan': 'rj',
  'rj': 'rj',
  'महाराष्ट्र': 'mh',
  'maharashtra': 'mh',
  'mh': 'mh',
  'गुजरात': 'gj',
  'gujarat': 'gj',
  'gj': 'gj',
  'बिहार': 'br',
  'bihar': 'br',
  'दिल्ली': 'delhi',
  'delhi': 'delhi',
  'राष्ट्रीय': 'india',
  'national': 'india',
  'india': 'india',
};

const CATEGORY_SLUG_MAP: Record<string, string> = {
  'मध्य प्रदेश': 'madhya-pradesh',
  'टॉप न्यूज़': 'top-news',
  'राजनीति': 'politics',
  'क्राइम / अपराध': 'crime',
  'अपराध एवं कानून': 'crime',
  'अपराध': 'crime',
  'प्रशासन': 'governance',
  'शासन-प्रशासन': 'governance',
  'शासन प्रशासन': 'governance',
  'कृषि एवं मंडी भाव': 'agriculture-mandi',
  'किसान व कृषि': 'agriculture',
  'मंडी भाव': 'mandi',
  'मौसम व पर्यावरण': 'weather',
  'मौसम एवं पर्यावरण': 'weather',
  'व्यापार एवं रोजगार': 'business-jobs',
  'व्यापार व अर्थव्यवस्था': 'business',
  'व्यापार व मंडी': 'business',
  'व्यापार': 'business',
  'शिक्षा व रोजगार': 'education-jobs',
  'शिक्षा एवं रोजगार': 'education-jobs',
  'शिक्षा': 'education',
  'विकास व इंफ्रा': 'development',
  'विकास': 'development',
  'जनसमस्या': 'public-issues',
  'वायरल खबरें': 'viral',
  'देश': 'india',
  'विदेश': 'world',
  'खेल': 'sports',
  'खेल जगत': 'sports',
  'मनोरंजन': 'entertainment',
  'धर्म व संस्कृति': 'religion-culture',
  'स्वास्थ्य': 'health',
  'तकनीक': 'tech',
  'संपादकीय': 'editorial',
};

const DISTRICT_SLUG_MAP: Record<string, string> = {
  'भोपाल': 'bhopal',
  'इंदौर': 'indore',
  'ग्वालियर': 'gwalior',
  'जबलपुर': 'jabalpur',
  'अलीराजपुर': 'alirajpur',
  'अनूपपुर': 'anuppur',
  'अशोकनगर': 'ashoknagar',
  'आगर मालवा': 'agar-malwa',
  'उज्जैन': 'ujjain',
  'उमरिया': 'umaria',
  'कटनी': 'katni',
  'खंडवा': 'khandwa',
  'खंडवा (पूर्वी निमाड़)': 'khandwa',
  'खरगोन': 'khargone',
  'खरगोन (पश्चिम निमाड़)': 'khargone',
  'गुना': 'guna',
  'छतरपुर': 'chhatarpur',
  'छिंदवाड़ा': 'chhindwara',
  'झाबुआ': 'jhabua',
  'टीकमगढ़': 'tikamgarh',
  'डिंडोरी': 'dindori',
  'दतिया': 'datia',
  'दमोह': 'damoh',
  'देवास': 'dewas',
  'धार': 'dhar',
  'नरसिंहपुर': 'narsinghpur',
  'नर्मदापुरम': 'narmadapuram',
  'होशंगाबाद': 'narmadapuram',
  'निवाड़ी': 'niwari',
  'नीमच': 'neemuch',
  'पन्ना': 'panna',
  'पांढुर्णा': 'pandhurna',
  'पांढुर्ना': 'pandhurna',
  'बड़वानी': 'barwani',
  'बालाघाट': 'balaghat',
  'बुरहानपुर': 'burhanpur',
  'बैतूल': 'betul',
  'भिंड': 'bhind',
  'मंडला': 'mandla',
  'मंदसौर': 'mandsaur',
  'मुरैना': 'morena',
  'मऊगंज': 'mauganj',
  'मैहर': 'maihar',
  'रतलाम': 'ratlam',
  'राजगढ़': 'rajgarh',
  'रायसेन': 'raisen',
  'रीवा': 'rewa',
  'विदिशा': 'vidisha',
  'शहडोल': 'shahdol',
  'शाजापुर': 'shajapur',
  'शिवपुरी': 'shivpuri',
  'श्योपुर': 'sheopur',
  'सतना': 'satna',
  'सागर': 'sagar',
  'सिंगरौली': 'singrauli',
  'सिवनी': 'seoni',
  'सीधी': 'sidhi',
  'सीहोर': 'sehore',
  'हरदा': 'harda',
};

const DISTRICT_ENGLISH_MAP: Record<string, string> = Object.fromEntries(
  Object.entries(DISTRICT_SLUG_MAP).map(([hi, slug]) => [
    hi,
    slug
      .split('-')
      .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
      .join(' '),
  ])
);

const KNOWN_RESERVED_ROOT_PATHS = new Set([
  'home',
  'epaper',
  'search',
  'profile',
  'taza',
  'video-feed',
  'videos',
  'reporter',
  'newsroom',
  'admin',
  'graphics',
  'ai-newsroom',
  'privacy',
  'terms',
  'payments',
  'refund',
  'refund-policy',
  'grievance',
  'editorial',
  'editorial-policy',
  'about',
  'contact',
  'disclaimer',
  'advertising',
  'policies',
  'api',
  'assets',
  'brand',
  'testing',
]);

export function sanitizeStateOrDistrict(val?: string | null): string {
  const s = String(val || '').trim();
  if (!s) return '';
  if (/^(?:none|auto|null|undefined|n\/a|कोई\s*नहीं(?:\s*[—\-–].*)?)$/iu.test(s)) {
    return '';
  }
  return s;
}

export function getShortStateLabel(stateName?: string | null): string {
  const clean = sanitizeStateOrDistrict(stateName) || 'मध्य प्रदेश';
  return STATE_SHORT_HI[clean.toLowerCase()] || STATE_SHORT_HI[clean] || clean;
}

/**
 * Formats a single unified location pill:
 * - District selected -> "जबलपुर, म.प्र."
 * - State-only (no district) -> "मध्य प्रदेश"
 */
export function formatLocationBadge(
  districtName?: string | null,
  stateName?: string | null
): string {
  const dist = sanitizeStateOrDistrict(districtName);
  const state = sanitizeStateOrDistrict(stateName) || 'मध्य प्रदेश';
  if (dist) {
    // Strip redundant parenthetical if tiny chip needs compactness? Keep exact Hindi name cleanly.
    const compactDist = dist.replace(/\s*\([^)]*\)\s*/g, '').trim() || dist;
    return `${compactDist}, ${getShortStateLabel(state)}`;
  }
  return state;
}

/**
 * Canonical district English key used for A–Z ordering and keyboard/mobile character lookup.
 */
export function getDistrictEnglishKey(d: string | { nameHi?: string; nameEn?: string; slug?: string }): string {
  if (typeof d === 'string') {
    const clean = d.trim();
    return DISTRICT_ENGLISH_MAP[clean] || DISTRICT_SLUG_MAP[clean] || clean;
  }
  const hi = (d.nameHi || '').trim();
  return d.nameEn || d.slug || DISTRICT_ENGLISH_MAP[hi] || DISTRICT_SLUG_MAP[hi] || hi;
}

export function getDistrictHindiName(d: string | { nameHi?: string; nameEn?: string; slug?: string }): string {
  if (typeof d === 'string') return d.trim();
  return (d.nameHi || d.nameEn || d.slug || '').trim();
}

/**
 * Sorts MP districts:
 * 1) भोपाल, इंदौर, ग्वालियर, जबलपुर pinned strictly at top (indices 0–3)
 * 2) All remaining districts sorted strictly A–Z by English transliteration name
 */
export function sortDistrictsForDisplay<T extends string | { nameHi?: string; nameEn?: string; slug?: string }>(
  list: T[]
): T[] {
  return [...(list || [])].sort((a, b) => {
    const aHi = getDistrictHindiName(a);
    const bHi = getDistrictHindiName(b);
    const aBase = aHi.replace(/\s*\([^)]*\)\s*/g, '').trim();
    const bBase = bHi.replace(/\s*\([^)]*\)\s*/g, '').trim();
    const aPri = PINNED_TOP_DISTRICTS_HI.indexOf(aBase);
    const bPri = PINNED_TOP_DISTRICTS_HI.indexOf(bBase);
    if (aPri !== -1 && bPri !== -1) return aPri - bPri;
    if (aPri !== -1) return -1;
    if (bPri !== -1) return 1;
    return getDistrictEnglishKey(a).localeCompare(getDistrictEnglishKey(b), 'en', {
      sensitivity: 'base',
    });
  });
}

/**
 * Matches a district against either Hindi characters (e.g. "ज", "अशोक") OR
 * English letters / transliteration (e.g. "j" -> जबलपुर, "a" -> अशोकनगर, "p" -> पन्ना).
 */
export function matchesDistrictQuery(
  district: string | DistrictItem | { nameHi?: string; nameEn?: string; slug?: string },
  query: string
): boolean {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return true;
  const hi = getDistrictHindiName(district).toLowerCase();
  const en = getDistrictEnglishKey(district).toLowerCase();
  const slug = (typeof district === 'object' ? district.slug || '' : DISTRICT_SLUG_MAP[getDistrictHindiName(district)] || '').toLowerCase();
  // Prefer prefix match on short 1-char Latin queries so pressing "J" shows Jabalpur, Jhabua cleanly
  if (q.length === 1 && /^[a-z]$/.test(q)) {
    return en.startsWith(q) || slug.startsWith(q);
  }
  return hi.includes(q) || en.includes(q) || slug.includes(q);
}

export function slugifyUrlSegment(raw?: string | null, fallback = ''): string {
  const s = String(raw || '').trim().toLowerCase();
  if (!s) return fallback;
  const ascii = s
    .replace(/[^a-z0-9\s\-_]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
  return ascii || fallback;
}

export function getStateSlug(stateName?: string | null): string {
  const clean = sanitizeStateOrDistrict(stateName) || 'मध्य प्रदेश';
  return (
    STATE_SLUG_MAP[clean.toLowerCase()] ||
    STATE_SLUG_MAP[clean] ||
    slugifyUrlSegment(clean, 'mp')
  );
}

export function getDistrictSlug(districtName?: string | null, districtId?: string | null): string {
  const clean = sanitizeStateOrDistrict(districtName);
  if (clean) {
    const compact = clean.replace(/\s*\([^)]*\)\s*/g, '').trim();
    if (DISTRICT_SLUG_MAP[clean]) return DISTRICT_SLUG_MAP[clean];
    if (DISTRICT_SLUG_MAP[compact]) return DISTRICT_SLUG_MAP[compact];
    const fromText = slugifyUrlSegment(clean);
    if (fromText) return fromText;
  }
  if (districtId && !/^(?:none|auto|null)$/i.test(String(districtId))) {
    const stripped = String(districtId).replace(/^dist-/i, '').trim().toLowerCase();
    const ascii = slugifyUrlSegment(stripped);
    if (ascii) return ascii;
  }
  return '';
}

export function getCategorySlug(categoryName?: string | null, categoryId?: string | null): string {
  const clean = String(categoryName || '').trim();
  if (clean) {
    if (CATEGORY_SLUG_MAP[clean]) return CATEGORY_SLUG_MAP[clean];
    const ascii = slugifyUrlSegment(clean);
    if (ascii) return ascii;
  }
  if (categoryId) {
    const stripped = String(categoryId).replace(/^cat-/i, '').trim().toLowerCase();
    const ascii = slugifyUrlSegment(stripped);
    if (ascii) return ascii;
  }
  return 'news';
}

/**
 * Generates a deterministic, URL-safe, 100% English alphanumeric unique code
 * for any article (never contains Hindi/Devanagari characters).
 * Example: "bnw-k8m2p94x"
 */
export function generateEnglishArticleCode(
  article: { id?: string; slug?: string; title?: string }
): string {
  const seed = String(article.id || article.slug || article.title || 'news').trim();
  // FNV-1a 32-bit hash encoded in base36 for compact, deterministic alphanumeric code
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hashPart = (hash >>> 0).toString(36);
  const trailingDigits = (seed.match(/\d{4,}/g) || []).pop()?.slice(-4) || '';
  return trailingDigits ? `bnw-${hashPart}${trailingDigits}` : `bnw-${hashPart}`;
}

/**
 * Returns true if the given slug matches an article by id, raw slug, or English alphanumeric code.
 */
export function matchesArticleRouteKey(
  article: { id?: string; slug?: string; title?: string },
  routeKey: string
): boolean {
  const key = String(routeKey || '').trim().toLowerCase();
  if (!key) return false;
  if (String(article.id || '').toLowerCase() === key) return true;
  if (String(article.slug || '').toLowerCase() === key) return true;
  if (generateEnglishArticleCode(article).toLowerCase() === key) return true;
  return false;
}

/**
 * Builds canonical 100% English SEO URL path for an article (ZERO Hindi characters):
 * - District news:      /{stateSlug}/{districtSlug}/{categorySlug}/{subcategorySlug?}/{englishCode}
 *   e.g. /mp/agar-malwa/top-news/bnw-8k3p92x1
 * - State-only news:    /{stateSlug}/{categorySlug}/{subcategorySlug?}/{englishCode}
 *   e.g. /mp/politics/bnw-7f2a109c
 */
export function buildArticleSeoPath(
  article: Partial<ArticleItem> & {
    id?: string;
    slug?: string;
    stateName?: string;
    districtName?: string;
    districtId?: string | null;
    categoryName?: string;
    category?: string;
    categoryId?: string;
    subcategoryName?: string;
    subcategory?: string;
    subcategorySlug?: string;
  }
): string {
  const rawSlug = String(article.slug || '').trim().replace(/^\/+|\/+$/g, '').toLowerCase();
  const isPureEnglishSlug = /^[a-z0-9][a-z0-9-]{3,60}$/.test(rawSlug);
  const uniqueCode = isPureEnglishSlug
    ? rawSlug
    : generateEnglishArticleCode(article);

  const stateSlug = getStateSlug(article.stateName);
  const districtSlug = getDistrictSlug(article.districtName, article.districtId);
  const categorySlug = getCategorySlug(
    article.categoryName || article.category,
    article.categoryId
  );
  const subRaw = article.subcategorySlug || article.subcategoryName || article.subcategory || '';
  const subSlug = subRaw
    ? CATEGORY_SLUG_MAP[subRaw.trim()] || slugifyUrlSegment(subRaw)
    : '';

  const segments = [stateSlug];
  if (districtSlug) segments.push(districtSlug);
  if (categorySlug && categorySlug !== stateSlug && categorySlug !== 'madhya-pradesh') {
    segments.push(categorySlug);
  }
  if (subSlug && subSlug !== categorySlug) {
    segments.push(subSlug);
  }
  segments.push(uniqueCode);
  return `/${segments.filter(Boolean).join('/')}`;
}

const ALL_KNOWN_DISTRICT_SLUGS = new Set(Object.values(DISTRICT_SLUG_MAP));
const ALL_KNOWN_CATEGORY_SLUGS = new Set(Object.values(CATEGORY_SLUG_MAP));
const REVERSE_DISTRICT_SLUG_MAP: Record<string, string> = {};
for (const [hi, slug] of Object.entries(DISTRICT_SLUG_MAP)) {
  if (!REVERSE_DISTRICT_SLUG_MAP[slug] && !hi.includes('(')) {
    REVERSE_DISTRICT_SLUG_MAP[slug] = hi;
  }
}

/**
 * Extracts state/district feed target from hierarchical URLs such as `/mp/` or `/mp/bhopal/`.
 * Returns null if the path is an article detail route (e.g. `/mp/bhopal/news/bnw-1cw5vrg8135`).
 */
export function parseDistrictRouteFromLocation(pathname: string): { stateSlug: string; districtSlug?: string; districtNameHi?: string } | null {
  let cleanPath = String(pathname || '').trim();
  if (cleanPath === '/testing') cleanPath = '/';
  else if (cleanPath.startsWith('/testing/')) {
    cleanPath = cleanPath.replace(/^\/testing/, '');
  }
  cleanPath = cleanPath.replace(/^\/+|\/+$/g, '').toLowerCase();
  if (!cleanPath) return null;
  const parts = cleanPath.split('/').filter(Boolean);
  if (parts.length < 1 || parts.length > 2) return null;
  const first = parts[0];
  if (KNOWN_RESERVED_ROOT_PATHS.has(first)) return null;
  const knownStates = new Set(Object.values(STATE_SLUG_MAP));
  if (!knownStates.has(first)) return null;
  if (parts.length === 1) {
    return { stateSlug: first };
  }
  const second = parts[1];
  if (ALL_KNOWN_DISTRICT_SLUGS.has(second)) {
    return {
      stateSlug: first,
      districtSlug: second,
      districtNameHi: REVERSE_DISTRICT_SLUG_MAP[second] || undefined,
    };
  }
  return null;
}

/**
 * Extracts article slug or ID from either legacy URLs (`/article/:slug`, `#article-:slug`)
 * OR canonical hierarchical SEO URLs (`/mp/jabalpur/education-jobs/:slug`).
 */
export function parseArticleSlugFromLocation(pathname: string, hash: string): string | null {
  const cleanHash = String(hash || '').replace(/^#/, '');
  if (cleanHash.toLowerCase().startsWith('article-')) {
    return decodeURIComponent(cleanHash.slice('article-'.length));
  }

  let cleanPath = String(pathname || '').trim();
  if (cleanPath === '/testing') cleanPath = '/';
  else if (cleanPath.startsWith('/testing/')) {
    cleanPath = cleanPath.replace(/^\/testing/, '');
  }
  cleanPath = cleanPath.replace(/^\/+|\/+$/g, '');
  if (!cleanPath) return null;

  if (cleanPath.toLowerCase().startsWith('article/')) {
    return decodeURIComponent(cleanPath.slice('article/'.length));
  }

  const parts = cleanPath.split('/').filter(Boolean);
  if (parts.length < 2) return null;

  const first = parts[0].toLowerCase();
  if (KNOWN_RESERVED_ROOT_PATHS.has(first)) return null;

  const knownStates = new Set(Object.values(STATE_SLUG_MAP));
  if (knownStates.has(first) && parts.length >= 2) {
    const last = parts[parts.length - 1].toLowerCase();
    // Do NOT treat district/category index URLs like `/mp/bhopal/` or `/mp/politics/` as article IDs
    if (parts.length === 2 && (ALL_KNOWN_DISTRICT_SLUGS.has(last) || ALL_KNOWN_CATEGORY_SLUGS.has(last))) {
      return null;
    }
    return decodeURIComponent(parts[parts.length - 1]);
  }

  return null;
}
