import React, { useState, useMemo, useEffect } from 'react';
import {
  Sparkles,
  MapPin,
  Bookmark,
  BookmarkCheck,
  Flame,
  Layers,
  TrendingUp,
  Clock,
  Eye,
  Share2,
  Newspaper,
  ChevronLeft,
  ChevronRight,
  Wheat,
  Search,
  Zap,
  RotateCcw,
  Plus,
} from 'lucide-react';
import { AdBannerItem, ArticleDetail, ArticleItem, CategoryItem, DistrictItem, MandiRateItem } from '../types';
import { NewsCard, formatNewsTimestamp } from '../components/NewsCard';
import { BreakingNewsTicker } from '../components/BreakingNewsTicker';
import { AscAdBanner } from '../components/AscAdBanner';
import { isKhabaridasDomain } from '../utils/domainConfig';
import {
  formatLocationBadge,
  matchesDistrictQuery,
  sortDistrictsForDisplay,
} from '../utils/locationUtils';

interface HomeScreenProps {
  articles: ArticleDetail[];
  categories: CategoryItem[];
  districts: DistrictItem[];
  ads?: AdBannerItem[];
  mandiRates?: MandiRateItem[];
  bookmarkedIds: string[];
  userCoins: number;
  initialCategoryId?: string | null;
  initialDistrictId?: string | null;
  onArticleClick: (articleId: string) => void;
  onBookmarkToggle: (articleId: string, e: React.MouseEvent) => void;
  onShareArticle: (article: ArticleItem, e: React.MouseEvent) => void;
  onEarnCoins: (amount: number, reason: string) => void;
  onNavigateEpaper?: () => void;
  canCreateNews?: boolean;
  onOpenQuickNews?: () => void;
}

const PRIORITY_DISTRICTS = ['भोपाल', 'इंदौर', 'ग्वालियर', 'जबलपुर', 'उज्जैन', 'निवाड़ी', 'सागर', 'रीवा', 'सतना', 'देवास'];

export const HomeScreen: React.FC<HomeScreenProps> = ({
  articles,
  categories,
  districts,
  ads = [],
  mandiRates = [],
  bookmarkedIds,
  userCoins,
  initialCategoryId = null,
  initialDistrictId = null,
  onArticleClick,
  onBookmarkToggle,
  onShareArticle,
  onNavigateEpaper,
  canCreateNews = false,
  onOpenQuickNews,
}) => {
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(initialCategoryId);
  const [selectedDistrictId, setSelectedDistrictId] = useState<string | null>(initialDistrictId);
  const [showOnlyBookmarks, setShowOnlyBookmarks] = useState(false);
  const [searchDistrictQuery, setSearchDistrictQuery] = useState('');

  useEffect(() => {
    if (initialCategoryId !== undefined && initialCategoryId !== null) {
      setSelectedCategoryId(initialCategoryId);
    }
  }, [initialCategoryId]);

  useEffect(() => {
    if (initialDistrictId !== undefined && initialDistrictId !== null) {
      setSelectedDistrictId(initialDistrictId);
    }
  }, [initialDistrictId]);

  // All published articles sorted strictly NEWEST-FIRST (by publishedAt, createdAt, updatedAt)
  const publishedArticles = useMemo(() => {
    const getArticleTs = (a: ArticleDetail) => {
      const raw = a.publishedAt || a.createdAt || a.updatedAt || '';
      const ts = raw ? Date.parse(String(raw)) : NaN;
      return Number.isFinite(ts) ? ts : 0;
    };
    return [...articles]
      .filter((a) => a.status === 'PUBLISHED')
      .sort((a, b) => getArticleTs(b) - getArticleTs(a));
  }, [articles]);

  const formatDisplayAuthor = (name?: string) => {
    const clean = String(name || '').trim();
    if (!clean || clean === 'राजेश पटेल') return 'न्यूज़ रूम डैशबोर्ड';
    return clean;
  };

  // Top Breaking story for the ticker & featured slot
  const topBreaking = useMemo(() => {
    return publishedArticles.find((a) => a.isBreaking) || publishedArticles[0];
  }, [publishedArticles]);

  // Top Breaking stories for the left-to-right scroller
  const breakingTickerItems = useMemo(() => {
    const breaking = publishedArticles.filter((a) => a.isBreaking);
    const source = breaking.length > 0 ? breaking : publishedArticles;
    return source.slice(0, 10).map((a) => ({
      id: a.id,
      headline: a.title,
      districtName: a.districtName,
    }));
  }, [publishedArticles]);

  // District article count map for left MP coverage rail
  const districtArticleCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const art of publishedArticles) {
      if (art.districtId) {
        counts.set(art.districtId, (counts.get(art.districtId) || 0) + 1);
      }
      if (art.districtName) {
        counts.set(art.districtName, (counts.get(art.districtName) || 0) + 1);
      }
    }
    return counts;
  }, [publishedArticles]);

  // Filtered articles
  const filteredArticles = useMemo(() => {
    return publishedArticles.filter((article) => {
      if (showOnlyBookmarks && !bookmarkedIds.includes(article.id)) {
        return false;
      }

      if (selectedCategoryId && article.categoryId !== selectedCategoryId) {
        const selectedCat = categories.find((c) => c.id === selectedCategoryId);
        if (!selectedCat || article.categoryName !== selectedCat.nameHi) {
          return false;
        }
      }

      if (selectedDistrictId) {
        const selectedDist = districts.find((d) => d.id === selectedDistrictId);
        const matchesId = article.districtId === selectedDistrictId;
        const matchesName = selectedDist && article.districtName === selectedDist.nameHi;
        if (!matchesId && !matchesName) {
          return false;
        }
      }

      return true;
    });
  }, [publishedArticles, selectedCategoryId, selectedDistrictId, showOnlyBookmarks, bookmarkedIds, categories, districts]);

  // Editorial distribution — Hero rotates through up to 10 latest stories; Bulletins scroll up every 5s
  const heroSlides = useMemo(() => filteredArticles.slice(0, 10), [filteredArticles]);
  const [heroSlideIdx, setHeroSlideIdx] = useState(0);
  const [isHeroPaused, setIsHeroPaused] = useState(false);

  useEffect(() => {
    setHeroSlideIdx(0);
  }, [selectedCategoryId, selectedDistrictId, showOnlyBookmarks]);

  useEffect(() => {
    if (heroSlides.length <= 1 || isHeroPaused) return;
    const t = window.setInterval(() => {
      setHeroSlideIdx((prev) => (prev + 1) % heroSlides.length);
    }, 5500);
    return () => window.clearInterval(t);
  }, [heroSlides.length, isHeroPaused]);

  const leadStory = heroSlides[heroSlideIdx] || filteredArticles[0];

  // Crimson "ताज़ा व प्रमुख बुलेटिन" — auto-scroll upward every 5 seconds through up to 10 latest stories
  const allHeroBullets = useMemo(() => filteredArticles.slice(0, 10), [filteredArticles]);
  const [bulletinOffset, setBulletinOffset] = useState(0);
  const [isBulletinPaused, setIsBulletinPaused] = useState(false);
  useEffect(() => {
    if (allHeroBullets.length <= 4 || isBulletinPaused) return;
    const t = window.setInterval(() => {
      setBulletinOffset((prev) => (prev + 1) % allHeroBullets.length);
    }, 5000);
    return () => window.clearInterval(t);
  }, [allHeroBullets.length, isBulletinPaused]);
  const heroBullets = useMemo(() => {
    if (allHeroBullets.length <= 5) return allHeroBullets;
    const out: ArticleDetail[] = [];
    for (let i = 0; i < 5; i++) {
      out.push(allHeroBullets[(bulletinOffset + i) % allHeroBullets.length]);
    }
    return out;
  }, [allHeroBullets, bulletinOffset]);

  // Below-hero 4-card stationary strip (user can scroll left-to-right; always shows 4 cards when available)
  const stripFourStories = useMemo(() => {
    if (filteredArticles.length >= 4) {
      const rest = filteredArticles.slice(1);
      return (rest.length >= 4 ? rest : filteredArticles).slice(0, 8);
    }
    return filteredArticles;
  }, [filteredArticles]);
  const centerCollageStories = useMemo(() => {
    const base = filteredArticles.length > 6 ? filteredArticles.slice(6, 10) : filteredArticles;
    return base.slice(0, 4);
  }, [filteredArticles]);
  const centerScrollStripOne = useMemo(() => {
    const base = filteredArticles.length > 10 ? filteredArticles.slice(10, 18) : filteredArticles;
    return base.slice(0, 8);
  }, [filteredArticles]);
  const centerScrollStripTwo = useMemo(() => {
    if (filteredArticles.length > 18) return filteredArticles.slice(18, 26);
    // Rotate order so Strip 2 showcases a fresh visual perspective
    return filteredArticles.length > 1
      ? [...filteredArticles.slice(1), filteredArticles[0]].slice(0, 8)
      : filteredArticles;
  }, [filteredArticles]);
  const centerDigestStories = useMemo(() => {
    return filteredArticles.length > 10 ? filteredArticles.slice(10, 16) : filteredArticles.slice(0, 6);
  }, [filteredArticles]);
  const remainingStories = filteredArticles.slice(22);

  const scrollStripOneRef = React.useRef<HTMLDivElement | null>(null);
  const scrollStripTwoRef = React.useRef<HTMLDivElement | null>(null);
  const digestScrollRef = React.useRef<HTMLDivElement | null>(null);
  const stripFourRef = React.useRef<HTMLDivElement | null>(null);
  const [stripOnePaused, setStripOnePaused] = useState(false);
  const [digestPaused, setDigestPaused] = useState(false);

  const scrollHorizontalStrip = (ref: React.RefObject<HTMLDivElement | null>, dir: -1 | 1) => {
    if (!ref.current) return;
    ref.current.scrollBy({ left: dir * 320, behavior: 'smooth' });
  };

  // Slow-motion continuous auto-scroll for "ताज़ा फ़टाफ़ट" & "प्रमुख रिपोर्ट्स एवं संपादकीय झलक"
  useEffect(() => {
    if (centerScrollStripOne.length <= 1 || stripOnePaused) return;
    const t = window.setInterval(() => {
      const el = scrollStripOneRef.current;
      if (!el) return;
      if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 8) {
        el.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        el.scrollBy({ left: 260, behavior: 'smooth' });
      }
    }, 3800);
    return () => window.clearInterval(t);
  }, [centerScrollStripOne.length, stripOnePaused]);

  useEffect(() => {
    if (centerDigestStories.length <= 1 || digestPaused) return;
    const t = window.setInterval(() => {
      const el = digestScrollRef.current;
      if (!el) return;
      if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 8) {
        el.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        el.scrollBy({ left: 300, behavior: 'smooth' });
      }
    }, 4500);
    return () => window.clearInterval(t);
  }, [centerDigestStories.length, digestPaused]);

  // Trending / Most read stories
  const trendingStories = useMemo(() => {
    return [...publishedArticles]
      .sort((a, b) => (b.viewCount || 0) - (a.viewCount || 0))
      .slice(0, 5);
  }, [publishedArticles]);

  // Ordered districts: भोपाल, इंदौर, ग्वालियर, जबलपुर pinned first, then remaining strictly A–Z
  const orderedDistricts = useMemo(() => {
    const q = searchDistrictQuery.trim();
    const filtered = q
      ? districts.filter((d) => matchesDistrictQuery(d, q))
      : districts;

    return sortDistrictsForDisplay(filtered);
  }, [districts, searchDistrictQuery]);

  const activeAds = useMemo(() => (ads || []).filter((a) => a.isActive !== false), [ads]);
  const leaderboardAd = useMemo(
    () => activeAds.find((a) => a.placement === 'top_leaderboard') || activeAds[0],
    [activeAds]
  );
  const sidebarAd = useMemo(
    () => activeAds.find((a) => a.placement === 'sidebar') || activeAds[1] || activeAds[0],
    [activeAds]
  );
  const activeMandiRates = Array.isArray(mandiRates) ? mandiRates : [];

  const activeDistrictObj = selectedDistrictId ? districts.find((d) => d.id === selectedDistrictId) : null;
  const activeCategoryObj = selectedCategoryId ? categories.find((c) => c.id === selectedCategoryId) : null;

  const handleDistrictSelect = (distId: string | null) => {
    setSelectedDistrictId(distId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="pb-24 md:pb-12 bg-slate-50">
      {/* 1. Top Leaderboard Banner Ad (compact wrapper) — Duplicate top ticker removed per user request; bottom ticker retained */}
      {leaderboardAd && (
        <div className="max-w-7xl mx-auto px-3 sm:px-4 pt-1.5">
          <AscAdBanner
            adId={leaderboardAd.id}
            creativeUrl={leaderboardAd.imageUrl}
            headline={leaderboardAd.title}
            advertiserName={leaderboardAd.advertiserName}
            targetUrl={leaderboardAd.targetUrl}
            isSponsored={true}
          />
        </div>
      )}

      {/* 3. Sticky Category & Header Quick-Utility Bar (Web + Mobile) */}
      <div className="bg-white border-b border-slate-200 sticky top-[56px] z-30 shadow-2xs">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-2 flex-1 min-w-0">
            <button
              onClick={() => setSelectedCategoryId(null)}
              className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                selectedCategoryId === null
                  ? 'bg-[#ED1727] text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              सभी खबरें
            </button>
            {categories.map((cat) => {
              const isSelected = selectedCategoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategoryId(cat.id)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#ED1727] text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {cat.nameHi}
                </button>
              );
            })}
          </div>

          {/* Desktop Quick Coins & Saved Buttons in Header Bar */}
          <div className="hidden md:flex items-center gap-1.5 shrink-0">
            <div
              title="समाचार पढ़ने पर मिले सिक्के"
              className="flex items-center gap-1 px-2.5 py-1 bg-amber-50 border border-amber-200 rounded-full text-amber-900 text-[11px] font-bold"
            >
              <Sparkles className="w-3 h-3 text-amber-500" />
              <span>{userCoins}</span>
            </div>
            <button
              onClick={() => setShowOnlyBookmarks(!showOnlyBookmarks)}
              className={`flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full border transition-colors cursor-pointer ${
                showOnlyBookmarks
                  ? 'bg-red-50 border-red-300 text-red-700 font-bold'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 font-medium'
              }`}
            >
              {showOnlyBookmarks ? <BookmarkCheck className="w-3 h-3" /> : <Bookmark className="w-3 h-3" />}
              <span>सहेजे ({bookmarkedIds.length})</span>
            </button>
          </div>
        </div>

        {/* 4. Compact Header District Strip (Always on Mobile/Tablet + Quick Top Cities on Desktop) */}
        <div className="bg-slate-100/90 border-t border-slate-200">
          <div className="max-w-7xl mx-auto px-3 sm:px-4 py-1.5 flex items-center gap-2 overflow-x-auto no-scrollbar">
            <span className="flex items-center gap-1 text-[11px] font-black text-slate-700 shrink-0 whitespace-nowrap">
              <MapPin className="w-3.5 h-3.5 text-[#ED1727]" />
              <span>म.प्र. ज़िले:</span>
            </span>

            <button
              onClick={() => handleDistrictSelect(null)}
              className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                selectedDistrictId === null
                  ? 'bg-slate-900 text-white shadow-2xs'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              पूरा मध्य प्रदेश
            </button>

            <input
              type="text"
              value={searchDistrictQuery}
              onChange={(e) => setSearchDistrictQuery(e.target.value)}
              placeholder="ज़िला खोजें..."
              aria-label="ज़िला खोजें"
              className="lg:hidden w-24 px-2 py-0.5 text-[11px] bg-white border border-slate-300 rounded-md focus:outline-hidden focus:ring-1 focus:ring-blue-500 shrink-0"
            />

            {/* On Mobile show all filtered districts; on Desktop show top priority quick chips while all 55 live in Left Rail */}
            <div className="flex items-center gap-1.5 lg:hidden">
              {orderedDistricts.map((dist) => {
                const isSelected = selectedDistrictId === dist.id;
                return (
                  <button
                    key={dist.id}
                    onClick={() => handleDistrictSelect(dist.id)}
                    className={`px-2.5 py-0.5 rounded-md text-[11px] whitespace-nowrap transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#344FD6] text-white font-bold shadow-2xs'
                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 font-medium'
                    }`}
                  >
                    {dist.nameHi}
                  </button>
                );
              })}
            </div>

            <div className="hidden lg:flex items-center gap-1.5 flex-1 min-w-0 overflow-x-auto no-scrollbar">
              {orderedDistricts.slice(0, 12).map((dist) => {
                const isSelected = selectedDistrictId === dist.id;
                return (
                  <button
                    key={dist.id}
                    onClick={() => handleDistrictSelect(dist.id)}
                    className={`px-2.5 py-0.5 rounded-md text-[11px] whitespace-nowrap transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#344FD6] text-white font-bold shadow-2xs'
                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 font-medium'
                    }`}
                  >
                    {dist.nameHi}
                  </button>
                );
              })}
              <span className="text-[10px] text-slate-500 font-semibold whitespace-nowrap pl-1">
                (+{Math.max(0, districts.length - 12)} अन्य ज़िले बाईं ओर)
              </span>
            </div>

            {(selectedDistrictId || selectedCategoryId || showOnlyBookmarks) && (
              <button
                onClick={() => {
                  setSelectedDistrictId(null);
                  setSelectedCategoryId(null);
                  setShowOnlyBookmarks(false);
                }}
                className="shrink-0 flex items-center gap-1 text-[#ED1727] text-[11px] font-bold hover:underline cursor-pointer pl-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>रीसेट</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 4b. Breaking News Alert Left-to-Right Scroller */}
      {breakingTickerItems.length > 0 && (
        <BreakingNewsTicker
          items={breakingTickerItems}
          onClick={(articleId) => {
            if (articleId) onArticleClick(articleId);
          }}
        />
      )}

      {/* 5. Active Filter Context Bar */}
      <div className="max-w-7xl mx-auto px-3 sm:px-4 pt-3 pb-1 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-5 bg-[#ED1727] rounded-full inline-block" />
          <h1 className="text-sm sm:text-base font-news-editorial font-bold text-slate-900">
            {showOnlyBookmarks
              ? 'सहेजे गए समाचार (Saved)'
              : activeDistrictObj
              ? `${activeDistrictObj.nameHi} ज़िले की ताज़ा खबरें`
              : activeCategoryObj
              ? `${activeCategoryObj.nameHi} — विशेष कवरेज`
              : isKhabaridasDomain()
              ? 'खबरीदास की कलम — मध्य प्रदेश प्रमुख समाचार डेस्क'
              : 'BREAKING NEWS WALA — प्रमुख समाचार डेस्क'}
          </h1>
          <span className="text-[11px] bg-slate-200 text-slate-800 font-bold px-2 py-0.5 rounded-full whitespace-nowrap shrink-0">
            {filteredArticles.length} खबरें
          </span>
        </div>

        {/* Mobile Saved + Coins */}
        <div className="flex md:hidden items-center gap-1.5">
          <div className="flex items-center gap-1 px-2 py-0.5 bg-amber-50 border border-amber-200 rounded-full text-amber-900 text-[11px] font-bold">
            <Sparkles className="w-3 h-3 text-amber-500" />
            <span>{userCoins}</span>
          </div>
          <button
            onClick={() => setShowOnlyBookmarks(!showOnlyBookmarks)}
            className={`flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full border ${
              showOnlyBookmarks
                ? 'bg-red-50 border-red-300 text-red-700 font-bold'
                : 'bg-white border-slate-200 text-slate-700 font-medium'
            }`}
          >
            <Bookmark className="w-3 h-3" />
            <span>{bookmarkedIds.length}</span>
          </button>
        </div>
      </div>

      {/* 6. MAIN 3-COLUMN NEWSPAPER PORTAL WORKSPACE (Left MP Districts Rail + Center Breaking/Grid + Right Trending/E-Paper) */}
      <div className="max-w-7xl mx-auto px-3 sm:px-4 py-3 space-y-6">
        {filteredArticles.length === 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Keep Left Districts Rail accessible on desktop even when a specific filter returns 0 */}
            <aside className="hidden lg:block lg:col-span-3 xl:col-span-2">
              <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-3 sticky top-[156px] space-y-2.5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <h2 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#ED1727]" />
                    <span>MP 55 ज़िले</span>
                  </h2>
                  <span className="text-[10px] font-bold bg-blue-50 text-[#344FD6] px-1.5 py-0.5 rounded">कवरेज</span>
                </div>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchDistrictQuery}
                    onChange={(e) => setSearchDistrictQuery(e.target.value)}
                    placeholder="ज़िला खोजें..."
                    className="w-full pl-7 pr-2 py-1.5 text-[11px] bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-1 focus:ring-[#344FD6]"
                  />
                </div>
                <div className="max-h-[420px] overflow-y-auto space-y-1 pr-1">
                  <button
                    onClick={() => handleDistrictSelect(null)}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center justify-between cursor-pointer ${
                      selectedDistrictId === null
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span>पूरा मध्य प्रदेश</span>
                    <span className="text-[10px] opacity-80">{publishedArticles.length}</span>
                  </button>
                  {orderedDistricts.map((d) => {
                    const count = districtArticleCounts.get(d.id) || districtArticleCounts.get(d.nameHi) || 0;
                    const isSel = selectedDistrictId === d.id;
                    return (
                      <button
                        key={d.id}
                        onClick={() => handleDistrictSelect(d.id)}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between transition-colors cursor-pointer ${
                          isSel
                            ? 'bg-[#344FD6] text-white font-bold'
                            : 'text-slate-700 hover:bg-red-50 hover:text-[#ED1727] font-medium'
                        }`}
                      >
                        <span className="truncate">{d.nameHi}</span>
                        {count > 0 && (
                          <span className={`text-[10px] px-1.5 rounded-full font-bold ${isSel ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'}`}>
                            {count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </aside>

            <div className="lg:col-span-9 xl:col-span-10">
              <div className="text-center py-14 bg-white rounded-2xl border border-slate-200 p-8 shadow-2xs min-h-[380px] flex flex-col items-center justify-center">
                <Layers className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <h2 className="text-base font-bold text-slate-800">
                  {showOnlyBookmarks
                    ? 'कोई सहेजा गया समाचार नहीं मिला'
                    : 'इस चयन के लिए वर्तमान में समाचार उपलब्ध नहीं हैं'}
                </h2>
                <p className="text-xs text-slate-600 mt-1 max-w-md mx-auto">
                  {showOnlyBookmarks
                    ? 'समाचार कार्ड पर बुकमार्क आइकन दबाकर अपनी पसंदीदा खबरें यहाँ सुरक्षित करें।'
                    : 'कृपया अन्य ज़िला या श्रेणी का चयन करें अथवा फ़िल्टर रीसेट करके सभी लाइव समाचार देखें।'}
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    onClick={() => {
                      setSelectedCategoryId(null);
                      setSelectedDistrictId(null);
                      setShowOnlyBookmarks(false);
                    }}
                    className="px-4 py-2 bg-[#ED1727] text-white text-xs font-bold rounded-lg shadow-xs hover:bg-red-700 transition-colors cursor-pointer"
                  >
                    सभी समाचार देखें
                  </button>
                  {onNavigateEpaper && (
                    <button
                      onClick={onNavigateEpaper}
                      className="px-4 py-2 bg-slate-900 text-amber-300 text-xs font-bold rounded-lg shadow-xs hover:bg-slate-800 transition-colors cursor-pointer flex items-center gap-1.5"
                    >
                      <Newspaper className="w-3.5 h-3.5" />
                      <span>आज का ई-पेपर पढ़ें</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* A. TOP ABP + INDIA TV BREAKING HERO BAND (Lead Photo + Crimson Bullet Panel) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              {/* Left 8 cols: Anchor Lead Story Slider (Up to 10 Latest Stories, Auto-Rotating Left-to-Right) */}
              {leadStory && (
                <div
                  onMouseEnter={() => setIsHeroPaused(true)}
                  onMouseLeave={() => setIsHeroPaused(false)}
                  onTouchStart={() => setIsHeroPaused(true)}
                  onTouchEnd={() => setIsHeroPaused(false)}
                  onClick={() => onArticleClick(leadStory.id)}
                  className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md transition-shadow cursor-pointer group flex flex-col relative"
                >
                  <div className="relative aspect-video w-full overflow-hidden bg-slate-900">
                    <img
                      key={leadStory.id}
                      src={leadStory.featuredImage || leadStory.imageUrl || 'https://images.unsplash.com/photo-1585829365295-ab7cd400c167?w=1200&auto=format&fit=crop&q=80'}
                      alt={leadStory.title}
                      width={1200}
                      height={675}
                      loading="eager"
                      fetchPriority="high"
                      decoding="async"
                      onError={(e) => {
                        e.currentTarget.src = 'https://images.unsplash.com/photo-1585829365295-ab7cd400c167?w=1200&auto=format&fit=crop&q=80';
                      }}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-all duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />

                    {/* Prev / Next Slider Arrows */}
                    {heroSlides.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setHeroSlideIdx((prev) => (prev - 1 + heroSlides.length) % heroSlides.length);
                          }}
                          aria-label="पिछली प्रमुख खबर"
                          className="absolute left-2.5 top-1/2 -translate-y-1/2 z-10 p-1.5 rounded-full bg-black/55 hover:bg-black/80 text-white border border-white/25 cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setHeroSlideIdx((prev) => (prev + 1) % heroSlides.length);
                          }}
                          aria-label="अगली प्रमुख खबर"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 z-10 p-1.5 rounded-full bg-black/55 hover:bg-black/80 text-white border border-white/25 cursor-pointer"
                        >
                          <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
                        </button>
                      </>
                    )}

                    {/* Floating Badges */}
                    <div className="absolute top-3 left-3 flex items-center gap-2 flex-wrap">
                      <span className="bg-[#ED1727] text-white text-xs font-news-stylish px-2.5 py-1 rounded shadow-sm tracking-wide flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                        बड़ी खबर
                      </span>
                      {(leadStory.districtName || leadStory.stateName) && (
                        <span className="bg-black/75 backdrop-blur-xs text-[#FDE900] text-xs font-bold px-2.5 py-0.5 rounded flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-red-400" />
                          {formatLocationBadge(leadStory.districtName, leadStory.stateName)}
                        </span>
                      )}
                      {leadStory.categoryName && (
                        <span className="bg-white/95 text-slate-900 text-[11px] font-bold px-2 py-0.5 rounded">
                          {leadStory.categoryName}
                        </span>
                      )}
                    </div>

                    {/* Slide Counter & Indicator Dots */}
                    {heroSlides.length > 1 && (
                      <div className="absolute top-3 right-3 flex items-center gap-1 bg-black/60 backdrop-blur-xs px-2 py-1 rounded-full">
                        {heroSlides.map((s, sIdx) => (
                          <button
                            key={`hero-dot-${s.id}`}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setHeroSlideIdx(sIdx);
                            }}
                            aria-label={`खबर ${sIdx + 1}`}
                            className={`h-1.5 rounded-full transition-all cursor-pointer ${
                              sIdx === heroSlideIdx ? 'w-4 bg-[#FDE900]' : 'w-1.5 bg-white/50 hover:bg-white/80'
                            }`}
                          />
                        ))}
                      </div>
                    )}

                    {/* Overlay Headline */}
                    <div className="absolute bottom-3 left-3 right-3 sm:bottom-4 sm:left-4 sm:right-4 text-white">
                      <h2 className="font-news-hero text-lg sm:text-2xl md:text-3xl leading-snug drop-shadow-md group-hover:text-[#FDE900] transition-colors">
                        {leadStory.title}
                      </h2>
                      {(leadStory.subheadline || leadStory.summary) && (
                        <p className="hidden sm:block font-news-body text-xs sm:text-sm text-slate-200 mt-1.5 line-clamp-2 drop-shadow-xs">
                          {leadStory.subheadline || leadStory.summary}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Lead Story Meta Bar */}
                  <div className="px-3.5 py-2.5 bg-white flex items-center justify-between text-xs text-slate-600 border-t border-slate-100 mt-auto">
                    <div className="flex items-center gap-3 sm:gap-4 flex-wrap">
                      <span className="font-bold text-slate-900">
                        {formatDisplayAuthor(leadStory.authorName)}
                      </span>
                      <span className="flex items-center gap-1 text-slate-500">
                        <Clock className="w-3.5 h-3.5" />
                        {formatNewsTimestamp(leadStory.publishedAt || leadStory.createdAt)}
                      </span>
                      <span className="hidden sm:flex items-center gap-1 text-slate-500">
                        <Eye className="w-3.5 h-3.5" />
                        {leadStory.viewCount || 0}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={(e) => onBookmarkToggle(leadStory.id, e)}
                        className="p-1.5 text-slate-500 hover:text-[#ED1727] rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
                        title="बुकमार्क"
                      >
                        {bookmarkedIds.includes(leadStory.id) ? (
                          <BookmarkCheck className="w-4 h-4 text-[#ED1727]" />
                        ) : (
                          <Bookmark className="w-4 h-4" />
                        )}
                      </button>
                      <button
                        onClick={(e) => onShareArticle(leadStory, e)}
                        className="p-1.5 text-slate-500 hover:text-[#344FD6] rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
                        title="शेयर करें"
                      >
                        <Share2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Right 4 cols: ABP-style Crimson Top Headlines Bullet Rail (Auto-scrolls up every 5s) */}
              <div
                onMouseEnter={() => setIsBulletinPaused(true)}
                onMouseLeave={() => setIsBulletinPaused(false)}
                onTouchStart={() => setIsBulletinPaused(true)}
                onTouchEnd={() => setIsBulletinPaused(false)}
                className="lg:col-span-4 bg-gradient-to-b from-[#B91C1C] via-[#991B1B] to-[#7F1D1D] text-white rounded-2xl p-4 shadow-md border border-red-800 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between border-b border-red-400/30 pb-2.5 mb-2.5">
                    <h3 className="text-sm font-black tracking-wide flex items-center gap-1.5">
                      <Zap className="w-4 h-4 text-[#FDE900]" />
                      <span>ताज़ा व प्रमुख बुलेटिन</span>
                    </h3>
                    <span className="text-[10px] font-black bg-[#FDE900] text-slate-950 px-2 py-0.5 rounded-full">
                      LIVE DESK
                    </span>
                  </div>

                  {heroBullets.length > 0 ? (
                    <ul className="divide-y divide-red-400/20">
                      {heroBullets.map((item) => (
                        <li
                          key={item.id}
                          onClick={() => onArticleClick(item.id)}
                          className="py-2.5 first:pt-1 last:pb-1 cursor-pointer group flex items-start gap-2.5"
                        >
                          <span className="w-2 h-2 rounded-full bg-[#FDE900] shrink-0 mt-1.5 group-hover:scale-125 transition-transform" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs sm:text-[13px] font-bold leading-snug text-white group-hover:text-[#FDE900] transition-colors line-clamp-2">
                              {item.title}
                            </p>
                            <div className="flex items-center gap-2 text-[10px] text-red-100/80 mt-1">
                              <span>{formatLocationBadge(item.districtName, item.stateName)}</span>
                              <span>•</span>
                              <span>{formatNewsTimestamp(item.publishedAt || item.createdAt)}</span>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-red-100/80 py-6 text-center">
                      अन्य ताज़ा समाचार शीघ्र ही अपडेट होंगे।
                    </p>
                  )}
                </div>

                {onNavigateEpaper && (
                  <button
                    onClick={onNavigateEpaper}
                    className="mt-3 w-full py-2 bg-white/15 hover:bg-white/25 border border-white/20 rounded-xl text-xs font-extrabold text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Newspaper className="w-3.5 h-3.5 text-[#FDE900]" />
                    <span>आज का डिजिटल ई-पेपर देखें →</span>
                  </button>
                )}
              </div>
            </div>

            {/* B. 4-CARD HORIZONTAL NEWS STRIP (Stationary, User Left-to-Right Scrollable) */}
            {stripFourStories.length > 0 && (
              <div className="relative group/strip4">
                <div
                  ref={stripFourRef}
                  className="flex gap-3.5 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-1"
                >
                  {stripFourStories.map((story) => (
                    <div
                      key={story.id}
                      className="snap-start shrink-0 w-[82vw] sm:w-[46%] lg:w-[calc(25%-10.5px)]"
                    >
                      <NewsCard
                        article={story}
                        isBookmarked={bookmarkedIds.includes(story.id)}
                        onArticleClick={onArticleClick}
                        onBookmarkToggle={onBookmarkToggle}
                        onShareClick={onShareArticle}
                      />
                    </div>
                  ))}
                </div>
                {stripFourStories.length > 4 && (
                  <>
                    <button
                      type="button"
                      onClick={() => scrollHorizontalStrip(stripFourRef, -1)}
                      aria-label="पीछे स्क्रॉल करें"
                      className="hidden lg:flex absolute -left-3 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-white shadow-md border border-slate-200 items-center justify-center text-slate-700 hover:bg-red-50 hover:text-[#ED1727] cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollHorizontalStrip(stripFourRef, 1)}
                      aria-label="आगे स्क्रॉल करें"
                      className="hidden lg:flex absolute -right-3 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-white shadow-md border border-slate-200 items-center justify-center text-slate-700 hover:bg-red-50 hover:text-[#ED1727] cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>
            )}

            {/* C. MAIN 3-COLUMN BODY: LEFT (MP 55 DISTRICTS RAIL) + CENTER (FEATURED & FATAFAT) + RIGHT (TRENDING & E-PAPER) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* LEFT RAIL (Desktop 2-3 cols): MP 55 Districts Coverage + Quick Utilities */}
              <aside className="hidden lg:block lg:col-span-3 xl:col-span-2 space-y-4 sticky top-[156px]">
                <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-3 space-y-2.5">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <h2 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#ED1727]" />
                      <span>MP 55 ज़िले</span>
                    </h2>
                    <span className="text-[10px] font-bold bg-blue-50 text-[#344FD6] px-1.5 py-0.5 rounded">कवरेज</span>
                  </div>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchDistrictQuery}
                      onChange={(e) => setSearchDistrictQuery(e.target.value)}
                      placeholder="ज़िला खोजें..."
                      className="w-full pl-7 pr-2 py-1.5 text-[11px] bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-1 focus:ring-[#344FD6]"
                    />
                  </div>

                  <div className="max-h-[380px] overflow-y-auto space-y-1 pr-1">
                    <button
                      onClick={() => handleDistrictSelect(null)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center justify-between cursor-pointer ${
                        selectedDistrictId === null
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span>📍 पूरा म.प्र.</span>
                      <span className="text-[10px] opacity-80">{publishedArticles.length}</span>
                    </button>

                    {orderedDistricts.map((d) => {
                      const count = districtArticleCounts.get(d.id) || districtArticleCounts.get(d.nameHi) || 0;
                      const isSel = selectedDistrictId === d.id;
                      return (
                        <button
                          key={d.id}
                          onClick={() => handleDistrictSelect(d.id)}
                          className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between transition-colors cursor-pointer ${
                            isSel
                              ? 'bg-[#344FD6] text-white font-bold shadow-2xs'
                              : 'text-slate-700 hover:bg-red-50 hover:text-[#ED1727] font-medium'
                          }`}
                        >
                          <span className="truncate">{d.nameHi}</span>
                          {count > 0 && (
                            <span
                              className={`text-[10px] px-1.5 rounded-full font-bold ${
                                isSel ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Quick Utility Box */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-3 space-y-1.5 text-xs font-bold">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider px-1 block">
                    त्वरित अनुभाग
                  </span>
                  {onNavigateEpaper && (
                    <button
                      onClick={onNavigateEpaper}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-blue-50 text-slate-800 hover:text-[#344FD6] flex items-center justify-between cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5">
                        <Newspaper className="w-3.5 h-3.5 text-[#344FD6]" />
                        <span>दैनिक ई-पेपर</span>
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                    </button>
                  )}
                  <button
                    onClick={() => setShowOnlyBookmarks(!showOnlyBookmarks)}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-red-50 text-slate-800 hover:text-[#ED1727] flex items-center justify-between cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5">
                      <Bookmark className="w-3.5 h-3.5 text-[#ED1727]" />
                      <span>सहेजे समाचार ({bookmarkedIds.length})</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                  </button>
                </div>
              </aside>

              {/* CENTER COLUMN (6-7 cols): Rich Multi-Layout Showcase (Collage + 2 Horizontal Scrolls + Compact Digest) */}
              <div className="lg:col-span-6 xl:col-span-7 space-y-5 min-w-0">
                {/* 1. Collage Grid Layout */}
                {centerCollageStories.length > 0 && (
                  <section className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-3.5 sm:p-4 space-y-3">
                    <div className="flex items-center justify-between border-b-2 border-[#ED1727] pb-1.5">
                      <h3 className="font-news-editorial font-bold text-base text-slate-900 flex items-center gap-1.5">
                        <Flame className="w-4 h-4 text-[#ED1727]" />
                        <span>फ़ोटो कोलाज एवं प्रमुख खबरें</span>
                      </h3>
                      <span className="text-[10px] font-black bg-red-50 text-[#ED1727] border border-red-200 px-2 py-0.5 rounded-full">
                        कोलाज व्यू
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                      {/* Collage Primary Large Tile */}
                      {centerCollageStories[0] && (
                        <article
                          onClick={() => onArticleClick(centerCollageStories[0].id)}
                          className="sm:col-span-7 relative rounded-xl overflow-hidden bg-slate-900 min-h-[210px] cursor-pointer group border border-slate-200"
                        >
                          <img
                            src={
                              centerCollageStories[0].featuredImage ||
                              centerCollageStories[0].imageUrl ||
                              'https://images.unsplash.com/photo-1585829365295-ab7cd400c167?w=900&auto=format&fit=crop&q=80'
                            }
                            alt={centerCollageStories[0].title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent" />
                          <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 flex-wrap">
                            <span className="bg-[#ED1727] text-white text-[10px] font-black px-2 py-0.5 rounded">
                              {formatLocationBadge(centerCollageStories[0].districtName, centerCollageStories[0].stateName)}
                            </span>
                          </div>
                          <div className="absolute bottom-3 left-3 right-3 text-white space-y-1">
                            <h4 className="font-news-hero text-sm sm:text-base leading-snug line-clamp-3 group-hover:text-[#FDE900]">
                              {centerCollageStories[0].title}
                            </h4>
                            <span className="text-[10px] text-slate-200 flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {formatNewsTimestamp(centerCollageStories[0].publishedAt || centerCollageStories[0].createdAt)}
                            </span>
                          </div>
                        </article>
                      )}

                      {/* Collage Stacked Side Tiles */}
                      <div className="sm:col-span-5 flex flex-col gap-2.5">
                        {centerCollageStories.slice(1, 4).map((story) => (
                          <article
                            key={`col-${story.id}`}
                            onClick={() => onArticleClick(story.id)}
                            className="flex items-start gap-2.5 p-2 rounded-xl bg-slate-50 hover:bg-red-50/50 border border-slate-200 hover:border-red-300 cursor-pointer transition-all group flex-1"
                          >
                            <div className="w-20 h-16 rounded-lg overflow-hidden bg-slate-200 shrink-0">
                              <img
                                src={
                                  story.featuredImage ||
                                  story.imageUrl ||
                                  'https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=400&auto=format&fit=crop&q=80'
                                }
                                alt={story.title}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <span className="text-[10px] font-bold text-[#344FD6] block truncate">
                                {formatLocationBadge(story.districtName, story.stateName)}
                              </span>
                              <h4 className="text-xs font-bold text-slate-900 group-hover:text-[#ED1727] line-clamp-2 leading-snug mt-0.5">
                                {story.title}
                              </h4>
                            </div>
                          </article>
                        ))}
                      </div>
                    </div>
                  </section>
                )}

                {/* 2. Horizontal Left-to-Right Scroll Strip #1: ताज़ा फ़टाफ़ट बुलेटिन */}
                {centerScrollStripOne.length > 0 && (
                  <section className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white rounded-2xl p-3.5 sm:p-4 shadow-sm space-y-3 border border-slate-700">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-news-editorial font-bold text-sm sm:text-base flex items-center gap-1.5">
                        <Zap className="w-4 h-4 text-[#FDE900]" />
                        <span>ताज़ा फ़टाफ़ट — स्क्रॉल कर देखें</span>
                      </h3>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => scrollHorizontalStrip(scrollStripOneRef, -1)}
                          aria-label="पीछे स्क्रॉल करें"
                          className="p-1.5 rounded-lg bg-white/10 hover:bg-white/25 cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => scrollHorizontalStrip(scrollStripOneRef, 1)}
                          aria-label="आगे स्क्रॉल करें"
                          className="p-1.5 rounded-lg bg-white/10 hover:bg-white/25 cursor-pointer"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div
                      ref={scrollStripOneRef}
                      onMouseEnter={() => setStripOnePaused(true)}
                      onMouseLeave={() => setStripOnePaused(false)}
                      onTouchStart={() => setStripOnePaused(true)}
                      onTouchEnd={() => setStripOnePaused(false)}
                      className="flex gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-1"
                    >
                      {centerScrollStripOne.map((story) => (
                        <article
                          key={`scr1-${story.id}`}
                          onClick={() => onArticleClick(story.id)}
                          className="snap-start shrink-0 w-56 sm:w-60 bg-white text-slate-900 rounded-xl overflow-hidden border border-white/20 shadow hover:shadow-lg cursor-pointer group flex flex-col"
                        >
                          <div className="h-32 bg-slate-200 overflow-hidden relative">
                            <img
                              src={
                                story.featuredImage ||
                                story.imageUrl ||
                                'https://images.unsplash.com/photo-1585829365295-ab7cd400c167?w=500&auto=format&fit=crop&q=80'
                              }
                              alt={story.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                            <span className="absolute bottom-1.5 left-1.5 bg-slate-950/80 text-[#FDE900] text-[10px] font-bold px-2 py-0.5 rounded">
                              {formatLocationBadge(story.districtName, story.stateName)}
                            </span>
                          </div>
                          <div className="p-2.5 flex-1 flex flex-col justify-between gap-1.5">
                            <h4 className="text-xs font-extrabold text-slate-900 group-hover:text-[#ED1727] line-clamp-2 leading-snug">
                              {story.title}
                            </h4>
                            <span className="text-[10px] text-slate-500 flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {formatNewsTimestamp(story.publishedAt || story.createdAt)}
                            </span>
                          </div>
                        </article>
                      ))}
                    </div>
                  </section>
                )}

                {/* 3. Moving Auto-Scroll Editorial Digest Cards */}
                {centerDigestStories.length > 0 && (
                  <section className="space-y-3">
                    <div className="flex items-center justify-between border-b-2 border-[#344FD6] pb-1.5">
                      <h3 className="font-news-editorial font-bold text-base text-slate-900 flex items-center gap-1.5">
                        <Layers className="w-4 h-4 text-[#344FD6]" />
                        <span>प्रमुख रिपोर्ट्स एवं संपादकीय झलक</span>
                      </h3>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-bold text-slate-500">
                          {centerDigestStories.length} खबरें
                        </span>
                        <button
                          type="button"
                          onClick={() => scrollHorizontalStrip(digestScrollRef, -1)}
                          aria-label="पीछे स्क्रॉल करें"
                          className="p-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => scrollHorizontalStrip(digestScrollRef, 1)}
                          aria-label="आगे स्क्रॉल करें"
                          className="p-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div
                      ref={digestScrollRef}
                      onMouseEnter={() => setDigestPaused(true)}
                      onMouseLeave={() => setDigestPaused(false)}
                      onTouchStart={() => setDigestPaused(true)}
                      onTouchEnd={() => setDigestPaused(false)}
                      className="flex gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-1"
                    >
                      {centerDigestStories.map((story) => (
                        <div
                          key={`dig-${story.id}`}
                          className="snap-start shrink-0 w-[85%] sm:w-[48%]"
                        >
                          <NewsCard
                            article={story}
                            compact={true}
                            isBookmarked={bookmarkedIds.includes(story.id)}
                            onArticleClick={onArticleClick}
                            onBookmarkToggle={onBookmarkToggle}
                            onShareClick={onShareArticle}
                          />
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* 4. Horizontal Left-to-Right Scroll Strip #2: ज़िला व राज्य विशेष */}
                {centerScrollStripTwo.length > 0 && (
                  <section className="bg-gradient-to-r from-amber-50 via-white to-red-50 rounded-2xl p-3.5 sm:p-4 border border-amber-200 shadow-2xs space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-news-editorial font-bold text-sm sm:text-base text-slate-900 flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-[#ED1727]" />
                        <span>ज़िला एवं राज्य विशेष कवरेज</span>
                      </h3>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => scrollHorizontalStrip(scrollStripTwoRef, -1)}
                          aria-label="पीछे स्क्रॉल करें"
                          className="p-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => scrollHorizontalStrip(scrollStripTwoRef, 1)}
                          aria-label="आगे स्क्रॉल करें"
                          className="p-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div
                      ref={scrollStripTwoRef}
                      className="flex gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-1"
                    >
                      {centerScrollStripTwo.map((story, sIdx) => (
                        <article
                          key={`scr2-${story.id}`}
                          onClick={() => onArticleClick(story.id)}
                          className={`snap-start shrink-0 w-60 bg-white rounded-xl p-2.5 flex items-center gap-2.5 border-l-4 shadow-2xs hover:shadow cursor-pointer group ${
                            sIdx % 3 === 0
                              ? 'border-[#ED1727]'
                              : sIdx % 3 === 1
                              ? 'border-[#344FD6]'
                              : 'border-emerald-600'
                          }`}
                        >
                          <img
                            src={
                              story.featuredImage ||
                              story.imageUrl ||
                              'https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=300&auto=format&fit=crop&q=80'
                            }
                            alt={story.title}
                            className="w-16 h-16 rounded-lg object-cover shrink-0 bg-slate-100"
                          />
                          <div className="min-w-0 flex-1 space-y-1">
                            <span className="text-[10px] font-bold text-[#344FD6] block truncate">
                              {formatLocationBadge(story.districtName, story.stateName)}
                            </span>
                            <h4 className="text-[11px] font-extrabold text-slate-900 group-hover:text-[#ED1727] line-clamp-2 leading-snug">
                              {story.title}
                            </h4>
                          </div>
                        </article>
                      ))}
                    </div>
                  </section>
                )}
              </div>

              {/* RIGHT COLUMN (3 cols): Trending Stories + E-Paper + Sidebar Ad */}
              <aside className="lg:col-span-3 space-y-5">
                {/* 1. Trending Stories Box */}
                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
                  <h3 className="text-sm font-news-editorial font-bold text-slate-900 flex items-center justify-between pb-2 border-b border-slate-200">
                    <span className="flex items-center gap-1.5">
                      <TrendingUp className="w-4 h-4 text-emerald-600" />
                      <span>सबसे ज्यादा पढ़ी गईं</span>
                    </span>
                    <span className="text-[10px] font-news-stylish bg-red-100 text-red-700 px-2 py-0.5 rounded-full">
                      ट्रेंडिंग
                    </span>
                  </h3>

                  <div className="space-y-2.5">
                    {trendingStories.map((story, idx) => (
                      <div
                        key={story.id}
                        onClick={() => onArticleClick(story.id)}
                        className="flex items-start gap-2.5 p-1.5 rounded-xl hover:bg-slate-50 cursor-pointer transition-colors group"
                      >
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${
                            idx === 0
                              ? 'bg-[#ED1727] text-white shadow-xs'
                              : idx === 1
                              ? 'bg-amber-500 text-white shadow-xs'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <h4 className="font-news-editorial text-xs font-bold text-slate-900 group-hover:text-[#ED1727] line-clamp-2 leading-snug">
                            {story.title}
                          </h4>
                          <div className="flex items-center gap-1.5 text-[10px] text-slate-500 mt-1">
                            <span className="font-semibold text-[#344FD6]">{formatLocationBadge(story.districtName, story.stateName)}</span>
                            <span>•</span>
                            <span>{story.viewCount || 0} व्यूज</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 2. E-Paper Digital Edition Promotion Card */}
                <div className="bg-gradient-to-br from-slate-900 to-blue-950 text-white p-4 rounded-2xl shadow-md space-y-3 border border-slate-800">
                  <div className="flex items-center justify-between">
                    <span className="bg-[#ED1727] text-white text-[10px] font-news-stylish px-2 py-0.5 rounded tracking-wider">
                      दैनिक ई-पेपर
                    </span>
                    <span className="text-[11px] text-[#FDE900] font-bold">आज का डिजिटल संस्करण</span>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="w-14 h-18 rounded bg-slate-800 border border-slate-700 overflow-hidden shrink-0 shadow-sm">
                      <img
                        src="https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=300&auto=format&fit=crop&q=80"
                        alt="Epaper Thumbnail"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="space-y-1">
                      <h4 className="font-news-editorial font-bold text-xs text-white leading-tight">
                        भोपाल, इंदौर, ग्वालियर, जबलपुर व निवाड़ी संस्करण
                      </h4>
                      <p className="text-[11px] text-slate-300">
                        प्रिंट लेआउट में सभी पृष्ठों की प्रामाणिक डिजिटल कॉपी।
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      if (onNavigateEpaper) onNavigateEpaper();
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="w-full py-2 bg-[#FDE900] hover:bg-amber-300 text-slate-950 font-extrabold text-xs rounded-lg transition-colors flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <Newspaper className="w-4 h-4" />
                    <span>डिजिटल ई-पेपर पढ़ें</span>
                  </button>
                </div>

                {/* 3. Hyperlocal Sidebar Ad Banner */}
                {sidebarAd && (
                  <AscAdBanner
                    adId={sidebarAd.id}
                    creativeUrl={sidebarAd.imageUrl}
                    headline={sidebarAd.title}
                    advertiserName={sidebarAd.advertiserName}
                    targetUrl={sidebarAd.targetUrl}
                  />
                )}
              </aside>
            </div>
          </>
        )}
      </div>

      {/* 7. MIDDLE SECTION: Real-time Mandi Rates & Agriculture Desk */}
      <div className="max-w-7xl mx-auto px-3 sm:px-4 py-3">
        {activeMandiRates.length > 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-emerald-100 text-emerald-800 rounded-lg">
                  <Wheat className="w-5 h-5 text-emerald-700" />
                </div>
                <div>
                  <h3 className="font-news-editorial text-base sm:text-lg font-bold text-slate-900">
                    मध्य प्रदेश कृषि उपज मंडी भाव (लाइव ब्यूरो अपडेट)
                  </h3>
                  <p className="text-xs text-slate-500">
                    मध्य प्रदेश की {activeMandiRates.length} प्रमुख कृषि मंडियों के ताज़ा जिंस भाव
                  </p>
                </div>
              </div>

              <span className="text-[11px] font-bold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200 self-start sm:self-auto">
                {activeMandiRates.length} मंडियां सक्रिय
              </span>
            </div>

            <div className="overflow-x-auto max-h-96 overflow-y-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] tracking-wider border-b border-slate-200 sticky top-0">
                  <tr>
                    <th className="py-2.5 px-3">फसल / जिंस</th>
                    <th className="py-2.5 px-3">मंडी का नाम</th>
                    <th className="py-2.5 px-3">ज़िला</th>
                    <th className="py-2.5 px-3">मॉडल भाव (औसत)</th>
                    <th className="py-2.5 px-3">न्यूनतम - अधिकतम</th>
                    <th className="py-2.5 px-3 text-right">अपडेट समय</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeMandiRates.map((mandi) => (
                    <tr key={mandi.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-3 font-bold text-slate-900">{mandi.commodityName}</td>
                      <td className="py-3 px-3 text-slate-700">{mandi.mandiName}</td>
                      <td className="py-3 px-3 font-semibold text-blue-700">{mandi.districtName}</td>
                      <td className="py-3 px-3">
                        <span className="font-extrabold text-emerald-700 text-sm">
                          ₹ {mandi.modalPrice.toLocaleString('hi-IN')}
                        </span>
                        <span className="text-[10px] text-slate-500 ml-1">/ क्विंटल</span>
                      </td>
                      <td className="py-3 px-3 text-slate-600 font-medium">
                        ₹ {mandi.minPrice} - ₹ {mandi.maxPrice}
                      </td>
                      <td className="py-3 px-3 text-right text-slate-400 text-[11px]">
                        {mandi.updatedAt}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-slate-700 font-bold">
              <Wheat className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>मध्य प्रदेश कृषि उपज मंडी भाव डेस्क</span>
            </div>
            <span className="text-[11px] text-slate-500">
              ताज़ा मंडी भाव ब्यूरो अपडेट शीघ्र प्रकाशित होंगे।
            </span>
          </div>
        )}
      </div>

      {/* 8. LOWER SECTION: Extended Categorized Feeds */}
      {remainingStories.length > 0 && (
        <div className="max-w-7xl mx-auto px-3 sm:px-4 py-5 space-y-5">
          <div className="flex items-center justify-between pb-2 border-b-2 border-slate-900">
            <h3 className="font-news-hero text-lg sm:text-xl text-slate-950 flex items-center gap-2">
              <Layers className="w-5 h-5 text-[#ED1727]" />
              <span>ताज़ा डिजिटल ग्राउंड रिपोर्ट्स</span>
            </h3>
            <span className="text-xs text-slate-500 font-bold">
              कुल {filteredArticles.length} खबरें
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {remainingStories.map((story) => (
              <NewsCard
                key={story.id}
                article={story}
                isBookmarked={bookmarkedIds.includes(story.id)}
                onArticleClick={onArticleClick}
                onBookmarkToggle={onBookmarkToggle}
                onShareClick={onShareArticle}
              />
            ))}
          </div>
        </div>
      )}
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
