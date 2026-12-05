import React, { useState, useEffect, useMemo } from 'react';
import {
  Flame,
  Bookmark,
  Share2,
  Clock,
  MapPin,
  User,
  Download,
  Newspaper,
  Image as ImageIcon,
  ArrowUpRight,
  Eye,
  Radio,
} from 'lucide-react';
import { ArticleItem, GraphicItem, EpaperEditionDoc } from '../../types';
import { apiClient } from '../../services/apiClient';

interface TazaFeedScreenProps {
  articles: ArticleItem[];
  bookmarkedIds?: string[];
  onBookmarkToggle?: (articleId: string) => void;
  onShareArticle?: (article: ArticleItem) => void;
  onEarnCoins?: (amount: number) => void;
  onArticleClick?: (articleId: string) => void;
  onOpenEpaper?: () => void;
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
  onOpenEpaper,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [graphics, setGraphics] = useState<GraphicItem[]>([]);
  const [epaperEditions, setEpaperEditions] = useState<EpaperEditionDoc[]>([]);
  const [loadingExtras, setLoadingExtras] = useState<boolean>(true);
  const [downloadToast, setDownloadToast] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const loadPublicShowcase = async () => {
      setLoadingExtras(true);
      try {
        const [gfxRes, epRes] = await Promise.all([
          apiClient.graphics.fetchGraphics({ status: 'PUBLISHED', limit: 8 }).catch(() => ({ items: [] })),
          apiClient.epaper.getEditions({ status: 'PUBLISHED', limit: 6 }).catch(() => ({ editions: [], items: [] })),
        ]);
        if (!mounted) return;
        setGraphics(Array.isArray(gfxRes?.items) ? gfxRes.items : []);
        const eds = epRes?.editions || epRes?.items || [];
        setEpaperEditions(Array.isArray(eds) ? eds : []);
      } finally {
        if (mounted) setLoadingExtras(false);
      }
    };
    loadPublicShowcase();
    return () => {
      mounted = false;
    };
  }, []);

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
        return cat.includes('entertain') || cat.includes('मनोरंजन') || cat.includes('सिनेमा');
      }
      if (selectedCategory === 'lifestyle') {
        return cat.includes('धर्म') || cat.includes('संस्कृति') || cat.includes('life');
      }
      return false;
    });
  }, [articles, selectedCategory]);

  const handleOpenArticle = (articleId: string) => {
    onEarnCoins?.(1);
    onArticleClick?.(articleId);
  };

  const triggerDownloadUrl = async (url: string, filename: string) => {
    if (!url) return;
    try {
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setDownloadToast(`✓ डाउनलोड प्रारंभ: ${filename}`);
      setTimeout(() => setDownloadToast(null), 3500);
    } catch {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  const handleDownloadNewsCardImage = async (title: string, imageUrl?: string, subtitle?: string) => {
    if (imageUrl && imageUrl.startsWith('data:image/')) {
      triggerDownloadUrl(imageUrl, `bnw-graphic-${Date.now()}.png`);
      return;
    }
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1080;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        // Branded dark newsroom backdrop
        const grad = ctx.createLinearGradient(0, 0, 0, 1080);
        grad.addColorStop(0, '#0f172a');
        grad.addColorStop(1, '#1e293b');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 1080, 1080);

        // Top tri-color ribbon
        ctx.fillStyle = '#ED1727';
        ctx.fillRect(0, 0, 360, 16);
        ctx.fillStyle = '#FDE900';
        ctx.fillRect(360, 0, 360, 16);
        ctx.fillStyle = '#344FD6';
        ctx.fillRect(720, 0, 360, 16);

        ctx.fillStyle = '#ED1727';
        ctx.fillRect(56, 64, 340, 52);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 28px sans-serif';
        ctx.fillText('BREAKING NEWS WALA', 76, 100);

        // Wrap headline lines
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 46px sans-serif';
        const words = (title || 'ताज़ा समाचार').split(' ');
        let line = '';
        let y = 340;
        for (const w of words) {
          const testLine = line ? `${line} ${w}` : w;
          if (ctx.measureText(testLine).width > 950) {
            ctx.fillText(line, 56, y);
            line = w;
            y += 66;
          } else {
            line = testLine;
          }
        }
        if (line) ctx.fillText(line, 56, y);

        if (subtitle) {
          ctx.fillStyle = '#CBD5E1';
          ctx.font = 'normal 28px sans-serif';
          ctx.fillText(subtitle.slice(0, 65), 56, Math.min(y + 85, 860));
        }

        ctx.fillStyle = '#FDE900';
        ctx.font = 'bold 24px sans-serif';
        ctx.fillText('breakingnewswala.com • मध्य प्रदेश डिजिटल नेटवर्क', 56, 995);

        const pngData = canvas.toDataURL('image/png');
        triggerDownloadUrl(pngData, `bnw-card-${Date.now()}.png`);
        return;
      }
    } catch {
      // Fallback to direct image open if canvas blocked
    }
    if (imageUrl) {
      triggerDownloadUrl(imageUrl, `bnw-graphic-${Date.now()}.jpg`);
    }
  };

  return (
    <div className="w-full min-h-[calc(100dvh-56px)] bg-slate-50 text-slate-900 pb-20">
      {/* 1. Sticky Single-Line Category Filter Strip */}
      <div className="sticky top-[56px] z-30 bg-white border-b border-slate-200 shadow-2xs">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 py-2.5 flex items-center gap-2 overflow-x-auto no-scrollbar whitespace-nowrap">
          <div className="flex items-center gap-1.5 px-2.5 py-1 bg-[#ED1727] text-white rounded-full text-[11px] font-black shrink-0 shadow-xs">
            <Flame className="w-3.5 h-3.5 text-yellow-300" />
            <span>ताज़ा बुलेटिन</span>
          </div>

          {TAZA_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3 py-1 rounded-full text-xs font-bold shrink-0 whitespace-nowrap transition-all cursor-pointer ${
                selectedCategory === cat.id
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {cat.nameHi}
            </button>
          ))}
        </div>
      </div>

      {downloadToast && (
        <div className="max-w-7xl mx-auto px-4 pt-3">
          <div className="bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-sm">
            {downloadToast}
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-3 sm:px-4 py-5 space-y-8">
        {/* 2. Small News Cards Collage Grid */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
            <div className="flex items-center gap-2">
              <span className="w-2 h-6 bg-[#ED1727] rounded-full" />
              <h1 className="text-base sm:text-lg font-black text-slate-900 font-news-hero">
                ताज़ा खबरें • न्यूज़ कोलाज
              </h1>
              <span className="px-2 py-0.5 bg-red-50 text-red-700 border border-red-200 rounded-full text-[11px] font-bold">
                {filteredArticles.length} खबरें
              </span>
            </div>
            <span className="text-[11px] text-slate-500 hidden sm:inline">
              पूरी खबर पढ़ने के लिए किसी भी कार्ड पर क्लिक करें
            </span>
          </div>

          {filteredArticles.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-2.5">
              <Flame className="w-10 h-10 text-red-500 mx-auto" />
              <p className="text-sm font-bold text-slate-800">इस श्रेणी में अभी कोई ताज़ा खबर उपलब्ध नहीं है</p>
              <button
                onClick={() => setSelectedCategory('all')}
                className="px-4 py-1.5 bg-[#ED1727] text-white rounded-full text-xs font-bold hover:bg-red-700 transition-colors cursor-pointer"
              >
                सभी ताज़ा खबरें देखें
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
              {filteredArticles.map((article) => {
                const isBookmarked = bookmarkedIds.includes(article.id);
                const imageSrc = article.featuredImage || article.imageUrl;

                return (
                  <article
                    key={article.id}
                    onClick={() => handleOpenArticle(article.id)}
                    className="group bg-white border border-slate-200 hover:border-red-400 rounded-xl overflow-hidden shadow-2xs hover:shadow-md transition-all cursor-pointer flex flex-col justify-between"
                  >
                    <div>
                      <div className="relative h-36 bg-slate-100 overflow-hidden">
                        {imageSrc ? (
                          <img
                            src={imageSrc}
                            alt={article.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-slate-800 to-slate-900 flex items-center justify-center">
                            <Radio className="w-8 h-8 text-red-500" />
                          </div>
                        )}
                        <div className="absolute top-2 left-2 flex items-center gap-1">
                          {article.isBreaking && (
                            <span className="px-1.5 py-0.5 bg-[#ED1727] text-white text-[9px] font-black rounded">
                              ब्रेकिंग
                            </span>
                          )}
                          <span className="px-1.5 py-0.5 bg-slate-950/80 text-white text-[9px] font-bold rounded">
                            {article.categoryName || 'मध्य प्रदेश'}
                          </span>
                        </div>
                      </div>

                      <div className="p-3 space-y-1.5">
                        <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 group-hover:text-red-700 leading-snug line-clamp-3">
                          {article.title}
                        </h2>
                        <p className="text-[11px] text-slate-600 line-clamp-2 leading-relaxed">
                          {article.subheadline || article.summary || ''}
                        </p>
                      </div>
                    </div>

                    <div className="px-3 py-2 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between text-[10px] text-slate-500 gap-1">
                      <div className="flex items-center gap-2 truncate">
                        <span className="flex items-center gap-0.5 font-semibold text-slate-700 truncate">
                          <MapPin className="w-2.5 h-2.5 text-red-600 shrink-0" />
                          {article.districtName || article.stateName || 'म.प्र.'}
                        </span>
                        <span className="flex items-center gap-0.5 truncate">
                          <User className="w-2.5 h-2.5 shrink-0" />
                          {article.authorName || 'संवाददाता'}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onBookmarkToggle?.(article.id);
                          }}
                          className={`p-1 rounded-full hover:bg-slate-200 transition-colors ${
                            isBookmarked ? 'text-amber-600' : 'text-slate-500'
                          }`}
                          title="सहेजें"
                        >
                          <Bookmark className={`w-3 h-3 ${isBookmarked ? 'fill-current' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onShareArticle?.(article);
                          }}
                          className="p-1 rounded-full hover:bg-slate-200 text-slate-500 transition-colors"
                          title="शेयर करें"
                        >
                          <Share2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* 3. News Graphics Gallery Section (with Download Option) */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
            <div className="flex items-center gap-2">
              <ImageIcon className="w-5 h-5 text-amber-600" />
              <h2 className="text-base sm:text-lg font-black text-slate-900">
                न्यूज़ ग्राफिक्स व शेयर करने योग्य कार्ड
              </h2>
            </div>
            <span className="text-[11px] font-semibold text-slate-500">
              सीधे मोबाइल / सिस्टम में डाउनलोड करें
            </span>
          </div>

          {graphics.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
              {graphics.map((gfx) => {
                const imgUrl = gfx.previewUrl || gfx.imageUrl;
                return (
                  <div
                    key={gfx.id}
                    className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs flex flex-col justify-between"
                  >
                    <div className="relative aspect-square bg-slate-900 overflow-hidden">
                      {imgUrl ? (
                        <img src={imgUrl} alt={gfx.title} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center text-white bg-gradient-to-br from-slate-900 to-red-950">
                          <span className="text-[10px] font-black text-amber-400 mb-1">BREAKING NEWS WALA</span>
                          <p className="text-xs font-bold line-clamp-4">{gfx.headline || gfx.title}</p>
                        </div>
                      )}
                    </div>
                    <div className="p-2.5 flex items-center justify-between gap-2 bg-slate-50 border-t border-slate-100">
                      <span className="text-[11px] font-bold text-slate-800 truncate">
                        {gfx.headline || gfx.title}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDownloadNewsCardImage(gfx.headline || gfx.title, imgUrl, gfx.categoryName || gfx.districtName)}
                        className="px-2.5 py-1 bg-slate-900 hover:bg-black text-white rounded-lg text-[10px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        <span>डाउनलोड</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
              {filteredArticles.slice(0, 4).map((art) => (
                <div
                  key={`gfx-${art.id}`}
                  className="bg-slate-900 text-white border border-slate-800 rounded-xl overflow-hidden shadow-sm flex flex-col justify-between"
                >
                  <div className="w-full flex h-[3px]">
                    <div className="flex-1 bg-[#ED1727]" />
                    <div className="flex-1 bg-[#FDE900]" />
                    <div className="flex-1 bg-[#344FD6]" />
                  </div>
                  <div className="p-3.5 space-y-2 flex-1">
                    <span className="inline-block px-2 py-0.5 bg-[#ED1727] text-white rounded text-[9px] font-black">
                      न्यूज़ कार्ड • {art.districtName || 'मध्य प्रदेश'}
                    </span>
                    <h3 className="text-xs font-bold leading-snug line-clamp-3">{art.title}</h3>
                  </div>
                  <div className="px-3 py-2 bg-slate-950 border-t border-slate-800 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenArticle(art.id)}
                      className="text-[10px] font-bold text-amber-300 hover:underline flex items-center gap-0.5 cursor-pointer"
                    >
                      <span>खबर पढ़ें</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleDownloadNewsCardImage(art.title, art.featuredImage || art.imageUrl, art.subheadline)
                      }
                      className="px-2.5 py-1 bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-lg text-[10px] font-black flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3 h-3" />
                      <span>डाउनलोड</span>
                    </button>
                  </div>
                </div>
              ))}
              {filteredArticles.length === 0 && !loadingExtras && (
                <div className="col-span-full bg-white border border-slate-200 rounded-xl p-6 text-center text-xs text-slate-500">
                  प्रकाशन के साथ ही डाउनलोड करने योग्य न्यूज़ ग्राफिक्स यहाँ दिखाई देंगे।
                </div>
              )}
            </div>
          )}
        </section>

        {/* 4. Digital E-Paper Section (View & Download) */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
            <div className="flex items-center gap-2">
              <Newspaper className="w-5 h-5 text-[#344FD6]" />
              <h2 className="text-base sm:text-lg font-black text-slate-900">
                दैनिक डिजिटल ई-पेपर संस्करण
              </h2>
            </div>
            {onOpenEpaper && (
              <button
                type="button"
                onClick={onOpenEpaper}
                className="text-xs font-bold text-[#344FD6] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>पूरा ई-पेपर पोर्टल खोलें</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {epaperEditions.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {epaperEditions.map((ed) => (
                <div
                  key={ed.id}
                  className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 rounded text-[10px] font-bold">
                        {ed.districtName || 'मध्य प्रदेश संस्करण'}
                      </span>
                      <span className="text-[11px] text-slate-500 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {ed.publicationDate || 'आज'}
                      </span>
                    </div>
                    <h3 className="text-sm font-black text-slate-900">{ed.title}</h3>
                    <p className="text-[11px] text-slate-500">
                      कुल पृष्ठ: {ed.totalPages || 12} • {ed.editionType === 'SPECIAL' ? 'विशेषांक' : 'दैनिक संस्करण'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                    {onOpenEpaper && (
                      <button
                        type="button"
                        onClick={onOpenEpaper}
                        className="flex-1 py-1.5 px-3 bg-[#344FD6] hover:bg-blue-700 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>ई-पेपर पढ़ें</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const pdfHref = (ed as any).pdfUrl || `/api/v1/epaper/editions/${encodeURIComponent(ed.id)}/export?format=pdf`;
                        triggerDownloadUrl(pdfHref, `epaper-${ed.id}.pdf`);
                      }}
                      className="py-1.5 px-3 bg-slate-900 hover:bg-black text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>डाउनलोड</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-gradient-to-r from-blue-950 via-slate-900 to-indigo-950 text-white rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-amber-300 uppercase tracking-wider">
                  BREAKING NEWS WALA • डिजिटल ब्रॉडशीट
                </span>
                <h3 className="text-base font-black">मध्य प्रदेश दैनिक डिजिटल ई-पेपर पढ़ें व डाउनलोड करें</h3>
                <p className="text-xs text-slate-300">
                  सभी 55 जिलों के दैनिक समाचार संस्करण एक क्लिक में ऑनलाइन पढ़ें और PDF के रूप में सहेजें।
                </p>
              </div>
              {onOpenEpaper && (
                <button
                  type="button"
                  onClick={onOpenEpaper}
                  className="px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs rounded-xl flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Newspaper className="w-4 h-4" />
                  <span>ई-पेपर देखें व डाउनलोड करें</span>
                </button>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
