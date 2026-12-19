import React, { useState, useMemo, useRef } from 'react';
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
  Plus,
} from 'lucide-react';
import { ArticleItem } from '../../types';
import { isKhabaridasDomain } from '../../utils/domainConfig';
import { formatLocationBadge } from '../../utils/locationUtils';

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
  const feedContainerRef = useRef<HTMLDivElement | null>(null);
  const isKhabridas = isKhabaridasDomain();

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
      label: isKhabridas ? 'खबरीदास की कलम न्यूज़ रूम' : 'केंद्रीय न्यूज़ रूम • BREAKING NEWS WALA',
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
        <div className="max-w-3xl mx-auto flex items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap">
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

      {/* 2. Vertical Snap-Scroll News Cards (Up-to-Down Swipe / Scroll) */}
      <div className="flex-1 min-h-0 relative max-w-xl w-full mx-auto px-2 sm:px-4 py-2">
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
          <div
            ref={feedContainerRef}
            onScroll={handleScroll}
            className="h-full w-full overflow-y-scroll snap-y snap-mandatory no-scrollbar space-y-3"
          >
            {filteredArticles.map((art, idx) => {
              const thumbUrl = art.featuredImage || art.imageUrl || (art as any).thumbnailUrl;
              const isBookmarked = bookmarkedIds.includes(art.id);
              const attr = getAttribution(art);
              const desc = (art.summary || art.subheadline || art.content || '')
                .replace(/<[^>]+>/g, ' ')
                .replace(/\s+/g, ' ')
                .trim();

              return (
                <article
                  key={art.id}
                  className="snap-start h-full w-full bg-white rounded-2xl border border-slate-200 shadow-md overflow-hidden flex flex-col justify-between shrink-0"
                >
                  {/* Top Primary Thumbnail Image */}
                  <div
                    onClick={() => handleOpenArticle(art.id)}
                    className="relative h-[42%] sm:h-[45%] bg-slate-900 shrink-0 cursor-pointer overflow-hidden"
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

                    {/* Top Overlay Badges */}
                    <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-2.5 py-0.5 bg-[#ED1727] text-white text-[10px] font-black rounded-full shadow">
                          {art.categoryName || 'ताज़ा खबर'}
                        </span>
                        {(art.districtName || (art as any).stateName) && (
                          <span className="px-2 py-0.5 bg-black/70 backdrop-blur-xs text-white text-[10px] font-bold rounded-full flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-amber-300" />
                            {formatLocationBadge(art.districtName, (art as any).stateName)}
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
                  </div>

                  {/* Middle Story Headline & Concise Description */}
                  <div
                    onClick={() => handleOpenArticle(art.id)}
                    className="flex-1 px-4 py-3 flex flex-col justify-between min-h-0 cursor-pointer"
                  >
                    <div className="space-y-2 overflow-hidden">
                      <h2 className="text-base sm:text-lg font-black text-slate-900 leading-snug line-clamp-3">
                        {art.title}
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed line-clamp-4 sm:line-clamp-5">
                        {desc || 'विस्तृत समाचार पढ़ने के लिए नीचे दिए गए बटन पर क्लिक करें।'}
                      </p>
                    </div>

                    <div className="pt-2 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#ED1727]">
                        <span>पूरी खबर पढ़ें</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </span>
                      <span className="text-[10px] font-bold text-slate-400">
                        {idx + 1} / {filteredArticles.length} • ऊपर स्क्रॉल करें
                      </span>
                    </div>
                  </div>

                  {/* Card Footer: Reporter or Newsroom Attribution */}
                  <div className="px-4 py-2.5 bg-slate-950 text-white flex items-center justify-between gap-2 shrink-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center shrink-0">
                        {attr.isReporter ? (
                          <User className="w-3.5 h-3.5 text-amber-300" />
                        ) : (
                          <Building2 className="w-3.5 h-3.5 text-red-400" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-extrabold text-white truncate">
                          {attr.label}
                        </p>
                        <p className="text-[10px] text-slate-400 truncate">{attr.sub}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => scrollToCard(idx - 1)}
                        disabled={idx === 0}
                        aria-label="पिछली खबर"
                        className="p-1 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-30 cursor-pointer"
                      >
                        <ChevronUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => scrollToCard(idx + 1)}
                        disabled={idx === filteredArticles.length - 1}
                        aria-label="अगली खबर"
                        className="p-1 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-30 cursor-pointer"
                      >
                        <ChevronDown className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
      {/* Floating Circular + Action Button for Quick News (Master Admin & Admin only) */}
      {canCreateNews && onOpenQuickNews && (
        <button
          type="button"
          onClick={onOpenQuickNews}
          aria-label="त्वरित नई खबर जोड़ें"
          title="त्वरित नई खबर जोड़ें"
          className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-30 w-14 h-14 rounded-full bg-[#ED1727] hover:bg-red-700 active:scale-95 text-white shadow-xl ring-4 ring-white/80 flex items-center justify-center transition-all cursor-pointer"
        >
          <Plus className="w-7 h-7 stroke-[2.75]" />
        </button>
      )}
    </div>
  );
};
