import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Flame,
  Bookmark,
  BookmarkCheck,
  Share2,
  Clock,
  MapPin,
  User,
  ArrowUpRight,
  ChevronUp,
  ChevronDown,
  Building2,
  Download,
  Heart,
  Loader2,
  MessageCircle,
  Plus,
} from 'lucide-react';
import { getLikedArticleIds, toggleLikedArticle, subscribeLikedArticles } from '../../utils/likedArticles';
import { downloadTazaStoryCardPng } from '../../utils/tazaStoryDownloader';
import { ArticleItem } from '../../types';
import { isKhabaridasDomain } from '../../utils/domainConfig';
import { formatLocationBadge } from '../../utils/locationUtils';
import { TazaWhatsAppStoryModal } from './TazaWhatsAppStoryModal';

interface TazaFeedScreenProps {
  articles: ArticleItem[];
  bookmarkedIds?: string[];
  onBookmarkToggle?: (articleId: string) => void;
  onShareArticle?: (article: ArticleItem) => void;
  onEarnCoins?: (amount: number) => void;
  onArticleClick?: (articleId: string) => void;
  onOpenEpaper?: () => void;
  canCreateNews?: boolean;
  onOpenQuickNews?: () => void;
}

const TAZA_CATEGORIES = [
  { id: 'all', nameHi: 'सभी खबरें' },
  { id: 'madhya-pradesh', nameHi: 'मध्य प्रदेश' },
  { id: 'politics', nameHi: 'राजनीति' },
  { id: 'crime', nameHi: 'क्राइम / अपराध' },
  { id: 'business', nameHi: 'व्यापार व मंडी' },
  { id: 'sports', nameHi: 'खेल जगत' },
  { id: 'entertainment', nameHi: 'मनोरंजन' },
  { id: 'lifestyle', nameHi: 'धर्म व संस्कृति' },
];

const TAZA_CARD_THEMES = [
  {
    name: 'crimson',
    border: 'border-[#ED1727]/60 ring-1 ring-[#ED1727]/15',
    topBar: 'bg-gradient-to-r from-[#ED1727] via-rose-500 to-amber-400',
    badge: 'bg-[#ED1727] text-white',
    quoteBorder: 'border-[#ED1727]/70 bg-red-50/40',
    cta: 'bg-red-50 text-[#ED1727] border border-red-200 hover:bg-red-100',
    footerBorder: 'border-t-2 border-[#ED1727]',
    counter: 'text-[#ED1727] bg-red-50 border-red-200',
  },
  {
    name: 'royal',
    border: 'border-[#344FD6]/60 ring-1 ring-[#344FD6]/15',
    topBar: 'bg-gradient-to-r from-[#344FD6] via-blue-500 to-cyan-400',
    badge: 'bg-[#344FD6] text-white',
    quoteBorder: 'border-[#344FD6]/70 bg-blue-50/40',
    cta: 'bg-blue-50 text-[#344FD6] border border-blue-200 hover:bg-blue-100',
    footerBorder: 'border-t-2 border-[#344FD6]',
    counter: 'text-[#344FD6] bg-blue-50 border-blue-200',
  },
  {
    name: 'emerald',
    border: 'border-emerald-600/55 ring-1 ring-emerald-500/15',
    topBar: 'bg-gradient-to-r from-emerald-600 via-teal-500 to-lime-400',
    badge: 'bg-emerald-700 text-white',
    quoteBorder: 'border-emerald-600/70 bg-emerald-50/40',
    cta: 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100',
    footerBorder: 'border-t-2 border-emerald-500',
    counter: 'text-emerald-800 bg-emerald-50 border-emerald-200',
  },
  {
    name: 'saffron',
    border: 'border-amber-500/70 ring-1 ring-amber-400/20',
    topBar: 'bg-gradient-to-r from-amber-500 via-orange-500 to-yellow-400',
    badge: 'bg-amber-600 text-white',
    quoteBorder: 'border-amber-500/80 bg-amber-50/50',
    cta: 'bg-amber-50 text-amber-900 border border-amber-300 hover:bg-amber-100',
    footerBorder: 'border-t-2 border-amber-500',
    counter: 'text-amber-900 bg-amber-50 border-amber-300',
  },
  {
    name: 'purple',
    border: 'border-purple-600/55 ring-1 ring-purple-500/15',
    topBar: 'bg-gradient-to-r from-purple-700 via-indigo-500 to-pink-400',
    badge: 'bg-purple-700 text-white',
    quoteBorder: 'border-purple-600/70 bg-purple-50/40',
    cta: 'bg-purple-50 text-purple-800 border border-purple-200 hover:bg-purple-100',
    footerBorder: 'border-t-2 border-purple-500',
    counter: 'text-purple-800 bg-purple-50 border-purple-200',
  },
  {
    name: 'teal',
    border: 'border-teal-600/55 ring-1 ring-teal-500/15',
    topBar: 'bg-gradient-to-r from-teal-700 via-cyan-600 to-sky-400',
    badge: 'bg-teal-700 text-white',
    quoteBorder: 'border-teal-600/70 bg-teal-50/40',
    cta: 'bg-teal-50 text-teal-800 border border-teal-200 hover:bg-teal-100',
    footerBorder: 'border-t-2 border-teal-500',
    counter: 'text-teal-800 bg-teal-50 border-teal-200',
  },
];

function cleanPlainNewsText(raw?: string): string {
  return String(raw || '')
    .replace(/\[INLINE_IMAGE:[^\]]+\]/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\bhttps?:\/\/[^\s]+/gi, ' ')
    .replace(/^#{1,4}\s*/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/^>\s*/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripRepeatedDatelines(raw: string): string {
  let text = String(raw || '').trim();
  // Strip stray leading English SEO slug prefixes like "CM Mohan Yadav Gujarat Visit:"
  text = text.replace(/^(?:[A-Za-z0-9 ,.&'-]{6,70}:\s*)+/, '');
  // Collapse repeated "(बीएनडब्ल्यू न्यूज़ डेस्क)" datelines
  text = text.replace(
    /((?:[\u0900-\u097F]+\s*)?\(\s*(?:बीएनडब्ल्यू|BNW)\s*न्यूज़\s*डेस्क\s*\)\s*[।|:\-–—]?\s*){2,}/gi,
    '$1'
  );
  // Strip stray secondary "डिजिटल डेस्क, भोपाल/भीलड़ी।" stopping strictly at the first delimiter
  text = text.replace(
    /डिजिटल\s*डेस्क\s*,?\s*[\u0900-\u097F/\s,-]{1,30}[।|]/gi,
    ''
  );
  return text.replace(/\s+/g, ' ').trim();
}

function buildDirectCardBody(art: ArticleItem, maxChars = 620): string {
  const titleClean = cleanPlainNewsText(art.title).toLowerCase();
  const contentRaw = stripRepeatedDatelines(cleanPlainNewsText((art as any).content || ''));
  const fallbackSummary = stripRepeatedDatelines(cleanPlainNewsText(art.subheadline || art.summary || ''));
  let body = contentRaw.length >= fallbackSummary.length ? contentRaw : fallbackSummary;
  if (titleClean && body.toLowerCase().startsWith(titleClean)) {
    body = body.slice(titleClean.length).trim();
  }
  body = stripRepeatedDatelines(body);
  // Deduplicate repeated leading sentence (e.g. summary repeated again after desk dateline)
  const sentences = body.split(/(?<=[।!?])\s+/).map((s) => s.trim()).filter(Boolean);
  if (sentences.length >= 2) {
    const seen = new Set<string>();
    const unique: string[] = [];
    for (const s of sentences) {
      const key = s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '').slice(0, 36);
      if (key.length >= 16 && seen.has(key)) continue;
      if (key.length >= 16) seen.add(key);
      unique.push(s);
    }
    body = unique.join(' ');
  }
  // Prefer clean Hindi purna viram (।) so we never stop awkwardly on "डॉ." or "श्री."
  if (body.length > maxChars) {
    const cut = body.slice(0, maxChars);
    const lastPurna = cut.lastIndexOf('।');
    const lastQ = cut.lastIndexOf('?');
    const bestStop = Math.max(lastPurna, lastQ);
    if (bestStop > 180) {
      body = cut.slice(0, bestStop + 1).trim();
    } else {
      const lastSpace = cut.lastIndexOf(' ');
      body = `${(lastSpace > 180 ? cut.slice(0, lastSpace) : cut).trim()}…`;
    }
  }
  return body || 'पूरी जानकारी के लिए नीचे "पूरी खबर पढ़ें" पर टैप करें।';
}

function isRedundantStateCategory(categoryName?: string, stateName?: string): boolean {
  const cat = String(categoryName || '').trim().toLowerCase();
  const st = String(stateName || 'मध्य प्रदेश').trim().toLowerCase();
  if (!cat) return true;
  if (cat === st) return true;
  if (
    (cat === 'मध्य प्रदेश' || cat === 'madhya pradesh' || cat === 'mp') &&
    (st === 'मध्य प्रदेश' || st === 'madhya pradesh' || st === 'mp' || !st)
  ) {
    return true;
  }
  return false;
}

export const TazaFeedScreen: React.FC<TazaFeedScreenProps> = ({
  articles,
  bookmarkedIds = [],
  onBookmarkToggle,
  onShareArticle,
  onEarnCoins,
  onArticleClick,
  canCreateNews = false,
  onOpenQuickNews,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [whatsAppStoryArticle, setWhatsAppStoryArticle] = useState<ArticleItem | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [likedIds, setLikedIds] = useState<string[]>(() => getLikedArticleIds());

  useEffect(() => {
    return subscribeLikedArticles((ids) => setLikedIds(ids));
  }, []);
  const [showSwipeHint, setShowSwipeHint] = useState<boolean>(() => {
    try {
      return localStorage.getItem('bnw_taza_swipe_hint_seen') !== '1';
    } catch {
      return true;
    }
  });
  const feedContainerRef = useRef<HTMLDivElement | null>(null);
  const isKhabridas = isKhabaridasDomain();

  const dismissSwipeHint = () => {
    if (!showSwipeHint) return;
    setShowSwipeHint(false);
    try {
      localStorage.setItem('bnw_taza_swipe_hint_seen', '1');
    } catch {}
  };

  useEffect(() => {
    if (!showSwipeHint) return;
    const t = setTimeout(dismissSwipeHint, 6500);
    return () => clearTimeout(t);
  }, [showSwipeHint]);

  const filteredArticles = useMemo(() => {
    const published = articles.filter(
      (a) => !a.status || a.status === 'PUBLISHED' || a.status === 'APPROVED'
    );
    if (selectedCategory === 'all') return published;
    return published.filter((a) => {
      const cat = (a.categoryName || a.category || a.categoryId || '').toLowerCase();
      if (selectedCategory === 'madhya-pradesh') {
        return cat.includes('mp') || cat.includes('मध्य') || cat.includes('प्रदेश');
      }
      if (selectedCategory === 'politics') {
        return cat.includes('politi') || cat.includes('राजनीति') || cat.includes('शासन');
      }
      if (selectedCategory === 'crime') {
        return cat.includes('crime') || cat.includes('अपराध') || cat.includes('हादसा');
      }
      if (selectedCategory === 'business') {
        return cat.includes('business') || cat.includes('व्यापार') || cat.includes('मंडी');
      }
      if (selectedCategory === 'sports') {
        return cat.includes('sport') || cat.includes('खेल');
      }
      if (selectedCategory === 'entertainment') {
        return cat.includes('entertain') || cat.includes('मनोरंजन');
      }
      if (selectedCategory === 'lifestyle') {
        return cat.includes('life') || cat.includes('धर्म') || cat.includes('संस्कृति');
      }
      return true;
    });
  }, [articles, selectedCategory]);

  const handleScroll = () => {
    const el = feedContainerRef.current;
    if (!el || el.clientHeight === 0) return;
    const idx = Math.round(el.scrollTop / el.clientHeight);
    if (el.scrollTop > 30 && showSwipeHint) {
      dismissSwipeHint();
    }
    if (idx !== activeIndex) {
      setActiveIndex(idx);
    }
  };

  const scrollToCard = (idx: number) => {
    const el = feedContainerRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(idx, filteredArticles.length - 1));
    el.scrollTo({ top: clamped * el.clientHeight, behavior: 'smooth' });
    setActiveIndex(clamped);
  };

  const handleOpenArticle = (articleId: string) => {
    onEarnCoins?.(2);
    onArticleClick?.(articleId);
  };

  const getAttribution = (art: ArticleItem) => {
    const rawAuthor = (art.authorName || (art as any).reporterName || '').trim();
    const isGenericDesk =
      !rawAuthor ||
      rawAuthor.toLowerCase().includes('newsroom') ||
      rawAuthor.includes('संपादकीय डेस्क') ||
      rawAuthor.includes('न्यूज़ रूम');

    if (!isGenericDesk) {
      return {
        isReporter: true,
        label: `संवाददाता: ${rawAuthor}`,
        sub: art.districtName ? `${art.districtName} ब्यूरो` : 'फ़ील्ड रिपोर्टर',
      };
    }

    return {
      isReporter: false,
      label: isKhabridas ? 'खबरीदास की कलम' : 'केंद्रीय न्यूज़ रूम',
      sub: art.districtName ? `${art.districtName} डेस्क` : 'संपादकीय डेस्क',
    };
  };

  const formatDateLabel = (art: ArticleItem) => {
    const raw = art.publishedAt || art.createdAt;
    if (!raw) return 'ताज़ा अपडेट';
    try {
      const d = new Date(raw);
      return d.toLocaleDateString('hi-IN', { day: 'numeric', month: 'short' });
    } catch {
      return 'ताज़ा अपडेट';
    }
  };

  return (
    <div className="w-full h-[calc(100dvh-112px)] md:h-[calc(100dvh-56px)] bg-slate-100 text-slate-900 flex flex-col overflow-hidden">
      {/* 1. Top Category Selector Strip */}
      <div className="bg-white border-b border-slate-200 px-3 py-2 shrink-0 shadow-2xs z-20">
        <div className="max-w-7xl mx-auto flex items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#ED1727] text-white rounded-full text-[11px] font-black shrink-0">
            <Flame className="w-3.5 h-3.5 text-yellow-300" />
            ताज़ा
          </span>
          {TAZA_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat.id);
                  setActiveIndex(0);
                  feedContainerRef.current?.scrollTo({ top: 0 });
                }}
                className={`px-3 py-1 rounded-full text-[11px] font-bold transition-colors cursor-pointer shrink-0 ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                {cat.nameHi}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Web 2-Column Layout (Left: Compact Story List | Right: Main Full-Story Card) & Mobile Vertical Snap Feed */}
      <div className="flex-1 min-h-0 relative max-w-7xl w-full mx-auto px-2 sm:px-4 py-2 sm:py-3">
        {filteredArticles.length === 0 ? (
          <div className="h-full bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col items-center justify-center p-6 text-center space-y-2">
            <Flame className="w-10 h-10 text-[#ED1727]" />
            <h3 className="text-sm font-black text-slate-900">
              इस श्रेणी में अभी कोई ताज़ा खबर उपलब्ध नहीं है
            </h3>
            <p className="text-xs text-slate-500 max-w-xs">
              जैसे ही न्यूज़ रूम या संवाददाताओं द्वारा वेब आर्टिकल प्रकाशित होंगे, वे यहाँ अप-टू-डाउन फ़ीड में दिखेंगे।
            </p>
            {selectedCategory !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className="mt-2 px-4 py-2 bg-[#ED1727] text-white text-xs font-bold rounded-full cursor-pointer"
              >
                सभी खबरें देखें
              </button>
            )}
          </div>
        ) : (
          <div className="h-full w-full flex flex-col lg:grid lg:grid-cols-[360px_1fr] xl:grid-cols-[390px_1fr] lg:gap-4 min-h-0">
            {/* LEFT SIDEBAR (Desktop Web Only): Full Scrollable List of Compact News Boxes */}
            <aside className="hidden lg:flex flex-col h-full min-h-0 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-3.5 py-2.5 bg-slate-950 text-white flex items-center justify-between shrink-0">
                <div className="flex items-center gap-1.5 text-xs font-black">
                  <Flame className="w-4 h-4 text-[#FDE900]" />
                  <span>सभी ताज़ा खबरें ({filteredArticles.length})</span>
                </div>
                <span className="text-[10px] font-semibold text-slate-300">टैप कर देखें</span>
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-100 p-2 space-y-1.5">
                {filteredArticles.map((sideArt, sIdx) => {
                  const isActive = sIdx === activeIndex;
                  const sThumb = sideArt.featuredImage || sideArt.imageUrl || (sideArt as any).thumbnailUrl;
                  return (
                    <button
                      key={`taza-side-${sideArt.id}`}
                      type="button"
                      onClick={() => scrollToCard(sIdx)}
                      className={`w-full flex items-start gap-2.5 p-2 rounded-xl border text-left transition-all cursor-pointer ${
                        isActive
                          ? 'bg-red-50/80 border-[#ED1727] shadow-xs ring-1 ring-red-400/30'
                          : 'bg-slate-50/70 border-slate-200/80 hover:bg-white hover:border-slate-300'
                      }`}
                    >
                      {sThumb ? (
                        <img
                          src={sThumb}
                          alt={sideArt.title}
                          className="w-20 h-16 rounded-lg object-cover shrink-0 bg-slate-200"
                        />
                      ) : (
                        <div className="w-20 h-16 rounded-lg bg-slate-900 shrink-0 flex items-center justify-center text-[10px] font-black text-amber-300">
                          BNW
                        </div>
                      )}
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-1 text-[10px]">
                          <span className={`font-extrabold truncate ${isActive ? 'text-[#ED1727]' : 'text-[#344FD6]'}`}>
                            {formatLocationBadge(sideArt.districtName, (sideArt as any).stateName)}
                          </span>
                          <span className="text-slate-400 font-semibold shrink-0">
                            {formatDateLabel(sideArt)}
                          </span>
                        </div>
                        <p className={`text-xs font-extrabold leading-snug line-clamp-2 ${isActive ? 'text-slate-950' : 'text-slate-800'}`}>
                          {sideArt.title}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* RIGHT MAIN AREA (Desktop: compact balanced story card with zero bloated whitespace) / FULL SCREEN VERTICAL SNAP FEED (Mobile) */}
            <div
              ref={feedContainerRef}
              onScroll={handleScroll}
              className="h-full w-full min-w-0 overflow-y-scroll snap-y snap-mandatory no-scrollbar space-y-3"
            >
            {filteredArticles.map((art, idx) => {
              const thumbUrl = art.featuredImage || art.imageUrl || (art as any).thumbnailUrl;
              const isBookmarked = bookmarkedIds.includes(art.id);
              const attr = getAttribution(art);
              const theme = TAZA_CARD_THEMES[idx % TAZA_CARD_THEMES.length];
              const directBody = buildDirectCardBody(art, 900);
              const hasDistrict = Boolean(art.districtName && !/^(?:none|auto|null)$/i.test(String(art.districtName)));
              const hideCategoryBecauseStateDuplicate =
                hasDistrict && isRedundantStateCategory(art.categoryName, (art as any).stateName);
              const showLocationBadge = Boolean(hasDistrict || (art as any).stateName);

              return (
                <article
                  key={art.id}
                  className={`snap-start w-full h-full lg:h-auto lg:min-h-[600px] lg:max-h-full max-w-[440px] lg:max-w-[540px] mx-auto bg-white rounded-2xl border-2 ${theme.border} shadow-md overflow-hidden flex flex-col justify-between shrink-0 relative`}
                >
                  {/* Multi-Color Top Editorial Accent Bar */}
                  <div className={`h-1 w-full shrink-0 ${theme.topBar}`} />

                  {/* Top Primary Thumbnail Image (balanced 9:16-inspired vertical story proportions on mobile & web) */}
                  <div
                    onClick={() => handleOpenArticle(art.id)}
                    className="relative h-[40%] sm:h-[44%] lg:h-auto lg:aspect-[16/10] bg-slate-900 shrink-0 cursor-pointer overflow-hidden"
                  >
                    {thumbUrl ? (
                      <img
                        src={thumbUrl}
                        alt={art.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-slate-900 via-red-950 to-slate-900 flex items-center justify-center p-6">
                        <img
                          src={isKhabridas ? '/brand/khabridas-logo.png' : '/brand/bnw-logo-transparent.png'}
                          alt="News Thumbnail"
                          className="h-20 w-auto object-contain opacity-90"
                        />
                      </div>
                    )}

                    {/* Top Overlay Badges — Balanced Single Name Rule (Never repeat MP when district + MP category overlap) */}
                    <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {!hideCategoryBecauseStateDuplicate && art.categoryName && (
                          <span className={`px-2.5 py-0.5 text-[10px] font-black rounded-full shadow ${theme.badge}`}>
                            {art.categoryName}
                          </span>
                        )}
                        {showLocationBadge && (
                          <span className="px-2.5 py-0.5 bg-black/75 backdrop-blur-xs text-white text-[10px] font-bold rounded-full flex items-center gap-1 shadow">
                            <MapPin className="w-3 h-3 text-amber-300" />
                            {hideCategoryBecauseStateDuplicate
                              ? String(art.districtName).replace(/\s*\([^)]*\)\s*/g, '').trim()
                              : formatLocationBadge(art.districtName, (art as any).stateName)}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onBookmarkToggle?.(art.id);
                          }}
                          aria-label="बुकमार्क करें"
                          className="p-1.5 rounded-full bg-black/65 hover:bg-black text-white cursor-pointer"
                        >
                          {isBookmarked ? (
                            <BookmarkCheck className="w-4 h-4 text-amber-300" />
                          ) : (
                            <Bookmark className="w-4 h-4" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleLikedArticle(art.id);
                          }}
                          aria-label="खबर पसंद करें"
                          title="पसंदीदा खबरों में जोड़ें"
                          className={`p-1.5 rounded-full backdrop-blur-xs transition-colors cursor-pointer ${
                            likedIds.includes(art.id)
                              ? 'bg-[#ED1727] text-white'
                              : 'bg-black/65 hover:bg-black text-white'
                          }`}
                        >
                          <Heart className={`w-4 h-4 ${likedIds.includes(art.id) ? 'fill-current' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onShareArticle?.(art);
                          }}
                          aria-label="शेयर करें"
                          className="p-1.5 rounded-full bg-black/65 hover:bg-black text-white cursor-pointer"
                        >
                          <Share2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Branding Pill Strip overlapping bottom of image */}
                    <div className="absolute bottom-2 left-2.5 flex items-center gap-1.5 bg-white/95 backdrop-blur-xs px-2.5 py-1 rounded-full shadow border border-slate-200">
                      <img
                        src={isKhabridas ? '/brand/khabridas-favicon.png' : '/brand/favicon.png'}
                        alt="Brand"
                        className="w-4 h-4 object-contain"
                      />
                      <span className="text-[10px] font-black text-slate-900">
                        {isKhabridas ? 'खबरीदास की कलम' : 'BREAKING NEWS WALA'}
                      </span>
                      <span className="text-[10px] text-slate-400">•</span>
                      <span className="text-[10px] font-semibold text-slate-600 flex items-center gap-0.5">
                        <Clock className="w-3 h-3" />
                        {formatDateLabel(art)}
                      </span>
                    </div>

                    {/* Subtle Indirect Swipe Hint Pill for First-Time Readers */}
                    {showSwipeHint && idx === 0 && filteredArticles.length > 1 && (
                      <div
                        onClick={(e) => {
                          e.stopPropagation();
                          dismissSwipeHint();
                        }}
                        className="absolute bottom-2 right-2.5 bg-slate-950/85 text-amber-300 text-[10px] font-black px-2.5 py-1 rounded-full flex items-center gap-1 shadow-lg border border-amber-300/40 animate-bounce"
                      >
                        <ChevronUp className="w-3 h-3" />
                        <ChevronDown className="w-3 h-3" />
                        <span>ऊपर-नीचे स्वाइप</span>
                      </div>
                    )}
                  </div>

                  {/* Middle Story Headline & Direct Story Body — NO Inner Scroll, NO Sub-headline, 1 Single Clean Frame */}
                  <div
                    onClick={() => handleOpenArticle(art.id)}
                    className="flex-1 px-4 py-3 flex flex-col justify-start min-h-0 overflow-hidden cursor-pointer bg-white"
                  >
                    <div className="min-h-0 flex-1 overflow-hidden space-y-2.5">
                      <h2 className="font-news-hero text-[18px] sm:text-[20px] md:text-[22px] text-slate-900 leading-[1.32] line-clamp-3">
                        {art.title}
                      </h2>

                      <p className="font-news-body text-[13.5px] sm:text-[14.5px] md:text-[15.5px] text-slate-700 leading-[1.68]">
                        {directBody}
                      </p>
                    </div>
                  </div>

                  {/* Unified Compact Single-Line Footer (Mobile & Desktop) */}
                  <div className={`bg-slate-950 text-white flex items-center justify-between gap-1.5 sm:gap-2 px-1.5 sm:px-0 shrink-0 ${theme.footerBorder}`}>
                    {/* Left: Compact RED Desk / Reporter Badge (Single-line on mobile) */}
                    <div className="bg-[#ED1727] px-2 sm:px-3.5 py-1.5 sm:py-2 rounded-md sm:rounded-none flex items-center gap-1.5 min-w-0 max-w-[36%] sm:max-w-[32%] shrink-0">
                      <div className="w-5 h-5 sm:w-7 sm:h-7 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                        {attr.isReporter ? (
                          <User className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-white" />
                        ) : (
                          <Building2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-white" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[9.5px] sm:text-xs font-black text-white truncate leading-tight">
                          {attr.label === 'संवाददाता: राजेश पटेल' ? 'न्यूज़ रूम डैशबोर्ड' : attr.label}
                        </p>
                        <p className="text-[8.5px] sm:text-[10px] text-red-100 font-semibold truncate leading-tight">{attr.sub}</p>
                      </div>
                    </div>

                    {/* Right: Single-Line Actions — पूरी खबर पढ़ें | WhatsApp | स्टोरी */}
                    <div className="flex-1 py-1.5 sm:py-2 pr-1 sm:pr-3 flex items-center justify-end sm:justify-between gap-1 sm:gap-1.5 min-w-0">
                      <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenArticle(art.id);
                          }}
                          className="inline-flex items-center gap-0.5 sm:gap-1 px-1.5 sm:px-2.5 py-1 sm:py-1.5 rounded-full text-[9.5px] sm:text-xs font-extrabold bg-white/15 hover:bg-white/25 text-white border border-white/20 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                        >
                          <span>पूरी खबर पढ़ें</span>
                          <ArrowUpRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setWhatsAppStoryArticle(art);
                          }}
                          className="inline-flex items-center gap-0.5 sm:gap-1 px-1.5 sm:px-2.5 py-1 sm:py-1.5 rounded-full text-[9.5px] sm:text-xs font-extrabold bg-emerald-600 hover:bg-emerald-500 text-white shadow-2xs whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                          title="9:16 WhatsApp स्टेटस / स्टोरी शेयर करें"
                        >
                          <MessageCircle className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                          <span>WhatsApp</span>
                        </button>
                        <button
                          type="button"
                          disabled={downloadingId === art.id}
                          onClick={async (e) => {
                            e.stopPropagation();
                            setDownloadingId(art.id);
                            await downloadTazaStoryCardPng(art, buildDirectCardBody(art, 850));
                            setDownloadingId(null);
                          }}
                          className="inline-flex items-center gap-0.5 sm:gap-1 px-1.5 sm:px-2.5 py-1 sm:py-1.5 rounded-full text-[9.5px] sm:text-xs font-extrabold bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-2xs whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-60"
                          title="डिफ़ॉल्ट डुअल-लोगो फुटर के साथ 9:16 स्टोरी डाउनलोड करें"
                        >
                          {downloadingId === art.id ? (
                            <Loader2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 animate-spin shrink-0" />
                          ) : (
                            <Download className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                          )}
                          <span>स्टोरी</span>
                        </button>
                      </div>

                      <div className="hidden sm:flex items-center gap-1 shrink-0">
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-white/10 text-amber-300 border border-white/15 whitespace-nowrap">
                          {idx + 1} / {filteredArticles.length}
                        </span>
                        {filteredArticles.length > 1 && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-0.5 bg-white/10 border border-white/15 rounded-full px-1 py-0.5 shrink-0"
                            title="ऊपर या नीचे स्वाइप करके अन्य खबरें पढ़ें"
                          >
                            <button
                              type="button"
                              onClick={() => scrollToCard(idx - 1)}
                              disabled={idx === 0}
                              aria-label="पिछली खबर"
                              className="p-0.5 text-slate-200 hover:text-white disabled:opacity-30 cursor-pointer"
                            >
                              <ChevronUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => scrollToCard(idx + 1)}
                              disabled={idx === filteredArticles.length - 1}
                              aria-label="अगली खबर"
                              className="p-0.5 text-slate-200 hover:text-white disabled:opacity-30 cursor-pointer"
                            >
                              <ChevronDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
            </div>
          </div>
        )}
      </div>
      {/* WhatsApp 9:16 Dual-Brand Promotional Story Share Modal */}
      <TazaWhatsAppStoryModal
        article={whatsAppStoryArticle}
        onClose={() => setWhatsAppStoryArticle(null)}
      />

      {/* Floating Circular + Action Button for Quick News (floats cleanly above footer & bottom nav) */}
      {canCreateNews && onOpenQuickNews && (
        <button
          type="button"
          onClick={onOpenQuickNews}
          aria-label="त्वरित नई खबर जोड़ें"
          title="त्वरित नई खबर जोड़ें"
          className="fixed bottom-[122px] md:bottom-6 right-3.5 md:right-6 z-40 w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#ED1727]/95 hover:bg-red-700 active:scale-95 text-white shadow-xl ring-2 ring-white/90 flex items-center justify-center transition-all cursor-pointer"
        >
          <Plus className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.75]" />
        </button>
      )}
    </div>
  );
};
