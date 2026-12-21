import React, { useEffect, useState } from 'react';
import { Share2, Bookmark, BookmarkCheck, CheckCircle2, Clock, Heart } from 'lucide-react';
import { isArticleLiked, toggleLikedArticle, subscribeLikedArticles } from '../utils/likedArticles';
import { ArticleItem } from '../types';
import { formatLocationBadge } from '../utils/locationUtils';

export function formatNewsTimestamp(raw?: string): string {
  if (!raw) return 'ताज़ा अपडेट';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  const diffMin = Math.floor((Date.now() - d.getTime()) / 60000);
  if (diffMin >= 0 && diffMin < 60) {
    return diffMin <= 1 ? 'अभी-अभी' : `${diffMin} मिनट पहले`;
  }
  if (diffMin >= 60 && diffMin < 1440) {
    return `${Math.floor(diffMin / 60)} घंटे पहले`;
  }
  return d.toLocaleDateString('hi-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

interface NewsCardProps {
  article: ArticleItem;
  isBookmarked?: boolean;
  onArticleClick: (id: string) => void;
  onBookmarkToggle?: (id: string, e: React.MouseEvent) => void;
  onShareClick?: (article: ArticleItem, e: React.MouseEvent) => void;
  featured?: boolean;
  compact?: boolean;
}

export const NewsCard: React.FC<NewsCardProps> = ({
  article,
  isBookmarked = false,
  onArticleClick,
  onBookmarkToggle,
  onShareClick,
  featured = false,
  compact = false,
}) => {
  const [liked, setLiked] = useState<boolean>(() => isArticleLiked(article.id));

  useEffect(() => {
    setLiked(isArticleLiked(article.id));
    return subscribeLikedArticles((ids) => setLiked(ids.includes(article.id)));
  }, [article.id]);

  const imageSrc = article.featuredImage || article.imageUrl;

  if (compact) {
    return (
      <article
        onClick={() => onArticleClick(article.id)}
        className="group bg-white rounded-xl border border-slate-200/90 hover:border-red-300 shadow-2xs hover:shadow-sm transition-all duration-200 cursor-pointer p-3 flex gap-3 items-start"
      >
        {imageSrc && (
          <div className="relative w-24 h-20 sm:w-28 sm:h-20 rounded-lg overflow-hidden bg-slate-100 shrink-0">
            <img
              src={imageSrc}
              alt={article.title}
              width={112}
              height={80}
              loading="lazy"
              decoding="async"
              onError={(e) => {
                (e.currentTarget.parentElement as HTMLElement | null)?.classList.add('hidden');
              }}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
          </div>
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-600 mb-1 flex-wrap">
            <span className="text-[#344FD6] uppercase">
              {formatLocationBadge(article.districtName, (article as any).stateName)}
            </span>
            {article.categoryName && article.districtName && (
              <>
                <span>•</span>
                <span className="text-slate-600">{article.categoryName}</span>
              </>
            )}
            <span>•</span>
            <time dateTime={article.publishedAt || article.createdAt || undefined} className="text-slate-600 font-medium">
              {formatNewsTimestamp(article.publishedAt || article.createdAt)}
            </time>
          </div>
          <h3 className="font-news-ui font-bold text-xs sm:text-sm text-slate-900 group-hover:text-[#ED1727] transition-colors line-clamp-2 leading-snug">
            {article.title}
          </h3>
        </div>
      </article>
    );
  }

  return (
    <article
      onClick={() => onArticleClick(article.id)}
      className={`group bg-white rounded-xl border border-slate-200/90 shadow-2xs hover:shadow-md transition-all duration-200 cursor-pointer overflow-hidden flex flex-col ${
        featured ? 'ring-1 ring-red-500/20' : ''
      }`}
    >
      {/* Featured Image */}
      {imageSrc && (
        <div className={`relative w-full overflow-hidden bg-slate-100 ${featured ? 'h-52 md:h-60' : 'h-44'}`}>
          <img
            src={imageSrc}
            alt={article.title}
            width={640}
            height={360}
            loading="lazy"
            decoding="async"
            onError={(e) => {
              (e.currentTarget.parentElement as HTMLElement | null)?.classList.add('hidden');
            }}
            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
          />

          {/* Breaking News Ribbon */}
          {article.isBreaking && (
            <div className="absolute top-2.5 left-2.5 bg-[#ED1727] text-white text-[11px] font-news-stylish px-2.5 py-1 rounded shadow-md tracking-wider flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
              ब्रेकिंग न्यूज़
            </div>
          )}

          {/* State / District Tag Overlay on bottom right of image */}
          {(article.districtName || (article as any).stateName) && (
            <span className="absolute bottom-2 right-2 bg-slate-900/80 backdrop-blur-xs text-white text-[11px] font-semibold px-2 py-0.5 rounded">
              📍 {formatLocationBadge(article.districtName, (article as any).stateName)}
            </span>
          )}
        </div>
      )}

      {/* Card Body */}
      <div className="p-3.5 md:p-4 flex flex-col flex-1 justify-between">
        <div>
          {/* Metadata Row: Category • District • Time */}
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-medium mb-1.5 flex-wrap">
            {article.categoryName && (
              <span className="font-bold text-[#344FD6] uppercase tracking-wide">
                {article.categoryName}
              </span>
            )}
            {article.categoryName && (article.publishedAt || article.createdAt) && <span>•</span>}
            {(article.publishedAt || article.createdAt) && (
              <time
                dateTime={article.publishedAt || article.createdAt || undefined}
                className="flex items-center gap-1"
              >
                <Clock className="w-3 h-3 text-slate-400" />
                {formatNewsTimestamp(article.publishedAt || article.createdAt)}
              </time>
            )}
          </div>

          {/* Title / Headline */}
          <h3
            className={`text-slate-900 leading-snug group-hover:text-[#ED1727] transition-colors line-clamp-3 ${
              featured
                ? 'font-news-editorial font-bold text-base md:text-lg'
                : 'font-news-ui font-bold text-sm md:text-base'
            }`}
          >
            {article.title}
          </h3>

          {/* Summary / Excerpt */}
          {article.summary && (
            <p className="mt-1.5 font-news-body text-xs md:text-sm text-slate-600 line-clamp-2 leading-relaxed">
              {article.summary}
            </p>
          )}
        </div>

        {/* Footer Actions: Reporter Info & Buttons */}
        <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <div className="flex items-center gap-1.5 truncate max-w-[65%]">
            <span className="w-5 h-5 rounded-full bg-red-100 text-red-700 font-bold flex items-center justify-center text-[10px] shrink-0">
              {article.authorName && article.authorName !== 'राजेश पटेल' ? article.authorName[0] : 'बी'}
            </span>
            <span className="truncate text-slate-700 font-medium">
              {!article.authorName || article.authorName === 'राजेश पटेल' ? 'न्यूज़ रूम डैशबोर्ड' : article.authorName}
              <span className="text-slate-500 font-normal"> • {(article as any).sourceName || 'ब्रेकिंग न्यूज़ वाला'}</span>
            </span>
            <span title="सत्यापित संवाददाता">
              <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            </span>
          </div>

          <div className="flex items-center gap-0.5">
            {/* Heart / Like button (syncs to Profile -> पसंदीदा खबरें) */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLiked(toggleLikedArticle(article.id));
              }}
              aria-label={liked ? 'पसंद हटाएं' : 'खबर पसंद करें'}
              title={liked ? 'पसंद हटाएं' : 'पसंदीदा खबरों में जोड़ें'}
              className={`p-1.5 rounded-full hover:bg-rose-50 transition-colors cursor-pointer ${
                liked ? 'text-[#ED1727]' : 'text-slate-400 hover:text-rose-500'
              }`}
            >
              <Heart className={`w-4 h-4 ${liked ? 'fill-current' : ''}`} />
            </button>

            {/* Bookmark button */}
            {onBookmarkToggle && (
              <button
                type="button"
                onClick={(e) => onBookmarkToggle(article.id, e)}
                aria-label="बुकमार्क करें"
                className={`p-1.5 rounded-full hover:bg-slate-100 transition-colors ${
                  isBookmarked ? 'text-[#ED1727]' : 'text-slate-400 hover:text-slate-700'
                }`}
              >
                {isBookmarked ? <BookmarkCheck className="w-4 h-4 fill-current" /> : <Bookmark className="w-4 h-4" />}
              </button>
            )}

            {/* Share button */}
            {onShareClick && (
              <button
                type="button"
                onClick={(e) => onShareClick(article, e)}
                aria-label="शेयर करें"
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition-colors"
              >
                <Share2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
};
