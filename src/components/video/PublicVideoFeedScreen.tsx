import React, { useState, useMemo } from 'react';
import {
  Video as VideoIcon,
  Play,
  ExternalLink,
  Share2,
  Plus,
  Eye,
  MapPin,
  Film,
  X,
  ChevronLeft,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import { VideoPost, AppRole } from '../../types';

interface PublicVideoFeedScreenProps {
  videoPosts: VideoPost[];
  currentRole: AppRole;
  isAuthenticated?: boolean;
  onOpenVideoManager?: () => void;
  onShareVideo?: (post: VideoPost) => void;
}

export const PublicVideoFeedScreen: React.FC<PublicVideoFeedScreenProps> = ({
  videoPosts,
  currentRole,
  isAuthenticated = false,
  onOpenVideoManager,
  onShareVideo,
}) => {
  const [platformFilter, setPlatformFilter] = useState<'ALL' | 'FACEBOOK' | 'INSTAGRAM' | 'YOUTUBE'>('ALL');
  const [activeReelIndex, setActiveReelIndex] = useState<number | null>(null);

  const canManageVideos = Boolean(isAuthenticated) && ['MASTER_ADMIN', 'ADMIN'].includes(currentRole);

  const publishedPosts = useMemo(() => {
    return videoPosts.filter((post) => post.status === 'PUBLISHED' || canManageVideos);
  }, [videoPosts, canManageVideos]);

  const filteredPosts = useMemo(() => {
    if (platformFilter === 'ALL') return publishedPosts;
    return publishedPosts.filter((post) => post.platform === platformFilter);
  }, [publishedPosts, platformFilter]);

  const activePost = activeReelIndex !== null ? filteredPosts[activeReelIndex] || null : null;

  const getPlatformBadge = (platform: string) => {
    switch (platform) {
      case 'FACEBOOK':
        return { label: 'Facebook रील्स', bg: 'bg-blue-600 text-white' };
      case 'INSTAGRAM':
        return {
          label: 'Instagram रील्स',
          bg: 'bg-gradient-to-r from-purple-600 via-pink-600 to-amber-500 text-white',
        };
      case 'YOUTUBE':
        return { label: 'YouTube शॉर्ट्स', bg: 'bg-red-600 text-white' };
      default:
        return { label: 'वीडियो रील', bg: 'bg-slate-700 text-white' };
    }
  };

  const handleShare = (post: VideoPost, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (onShareVideo) {
      onShareVideo(post);
    } else if (navigator.share) {
      navigator.share({ title: post.title, text: post.caption, url: post.url }).catch(() => {});
    }
  };

  return (
    <div className="w-full min-h-[calc(100dvh-56px)] bg-slate-950 text-white pb-20">
      {/* 1. Branded Header with Official Breaking News Wala Logo + Tri-Color Bar */}
      <div className="sticky top-[56px] z-30 bg-slate-900/95 border-b border-slate-800 backdrop-blur-md">
        <div className="w-full flex h-[3px]">
          <div className="flex-1 bg-[#ED1727]" />
          <div className="flex-1 bg-[#FDE900]" />
          <div className="flex-1 bg-[#344FD6]" />
        </div>

        <div className="max-w-7xl mx-auto px-3 sm:px-4 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/brand/logo.png"
              alt="BREAKING NEWS WALA"
              className="h-8 w-auto object-contain shrink-0 rounded bg-white/95 px-1.5 py-0.5"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-black text-white font-news-hero tracking-tight truncate">
                  ब्रेकिंग न्यूज़ वाला • वीडियो व रील्स
                </h1>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-red-600/20 text-red-400 border border-red-500/30 rounded-full text-[10px] font-black shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                  LIVE
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate">
                मध्य प्रदेश के 55 जिलों की सत्यापित वीडियो रिपोर्ट्स और शॉर्ट रील्स कोलाज
              </p>
            </div>
          </div>

          {/* Authenticated Admin / Master Admin only */}
          {canManageVideos && onOpenVideoManager && (
            <button
              onClick={onOpenVideoManager}
              className="px-3 py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs rounded-lg flex items-center gap-1.5 transition-colors shadow-sm shrink-0 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 stroke-[3]" />
              <span className="hidden sm:inline">नया वीडियो लिंक जोड़ें</span>
              <span className="sm:hidden">जोड़ें</span>
            </button>
          )}
        </div>

        {/* Single-Line Scrollable Platform Filter Strip */}
        <div className="max-w-7xl mx-auto px-3 sm:px-4 pb-2.5 pt-1 border-t border-slate-800/70 flex items-center gap-2 overflow-x-auto no-scrollbar whitespace-nowrap">
          {(
            [
              { key: 'ALL', label: `सभी रील्स (${publishedPosts.length})`, activeClass: 'bg-white text-slate-950' },
              {
                key: 'INSTAGRAM',
                label: `Instagram रील्स (${publishedPosts.filter((p) => p.platform === 'INSTAGRAM').length})`,
                activeClass: 'bg-gradient-to-r from-purple-600 to-pink-600 text-white',
              },
              {
                key: 'FACEBOOK',
                label: `Facebook रील्स (${publishedPosts.filter((p) => p.platform === 'FACEBOOK').length})`,
                activeClass: 'bg-blue-600 text-white',
              },
              {
                key: 'YOUTUBE',
                label: `YouTube वीडियो (${publishedPosts.filter((p) => p.platform === 'YOUTUBE').length})`,
                activeClass: 'bg-red-600 text-white',
              },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              onClick={() => setPlatformFilter(item.key)}
              className={`px-3 py-1 rounded-full text-xs font-bold transition-all shrink-0 whitespace-nowrap cursor-pointer ${
                platformFilter === item.key
                  ? `${item.activeClass} shadow-xs`
                  : 'text-slate-400 hover:text-white bg-slate-800/70 hover:bg-slate-800'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* 2. Responsive Multi-Video Reels Collage Grid */}
      <div className="max-w-7xl mx-auto px-3 sm:px-4 py-5">
        {filteredPosts.length === 0 ? (
          <div className="max-w-lg mx-auto text-center py-16 px-4 bg-slate-900/60 border border-slate-800 rounded-2xl">
            <Film className="w-12 h-12 text-slate-600 mx-auto mb-3" />
            <h3 className="text-base font-bold text-white mb-1">कोई वीडियो रील उपलब्ध नहीं है</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto mb-4 leading-relaxed">
              ब्रेकिंग न्यूज़ वाला की सत्यापित रील्स एवं ग्राउंड वीडियो रिपोर्ट्स प्रकाशित होते ही यहाँ कोलाज ग्रिड में दिखाई देंगी।
            </p>
            {canManageVideos && onOpenVideoManager && (
              <button
                onClick={onOpenVideoManager}
                className="px-4 py-2 bg-red-600 text-white rounded-lg text-xs font-bold hover:bg-red-700 transition-colors cursor-pointer"
              >
                + पहला वीडियो लिंक जोड़ें
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {filteredPosts.map((post, idx) => {
              const badge = getPlatformBadge(post.platform);
              return (
                <article
                  key={post.id}
                  onClick={() => setActiveReelIndex(idx)}
                  className="group relative aspect-[9/16] rounded-2xl overflow-hidden bg-slate-900 border border-slate-800 hover:border-red-500/70 shadow-lg cursor-pointer transition-all hover:-translate-y-0.5 flex flex-col justify-between"
                >
                  {/* Thumbnail Backdrop */}
                  {post.thumbnailUrl ? (
                    <img
                      src={post.thumbnailUrl}
                      alt={post.title}
                      className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : (
                    <div className="absolute inset-0 bg-gradient-to-br from-slate-800 via-slate-900 to-red-950/60 flex items-center justify-center">
                      <VideoIcon className="w-12 h-12 text-slate-600" />
                    </div>
                  )}

                  {/* Readability Gradient Overlay */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/30 to-black/60" />

                  {/* Top Badges */}
                  <div className="relative z-10 p-2.5 flex items-center justify-between gap-1.5">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black truncate max-w-[75%] ${badge.bg}`}>
                      {badge.label}
                    </span>
                    {post.viewsCount ? (
                      <span className="px-1.5 py-0.5 bg-black/70 rounded-full text-[10px] text-slate-200 font-mono flex items-center gap-1 shrink-0">
                        <Eye className="w-3 h-3" />
                        {post.viewsCount.toLocaleString('hi-IN')}
                      </span>
                    ) : null}
                  </div>

                  {/* Center Play Button */}
                  <div className="relative z-10 flex items-center justify-center my-auto">
                    <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-red-600/90 group-hover:bg-red-600 text-white flex items-center justify-center shadow-xl group-hover:scale-110 transition-all ring-4 ring-white/15">
                      <Play className="w-5 h-5 sm:w-6 sm:h-6 fill-current ml-0.5" />
                    </div>
                  </div>

                  {/* Bottom Title, District & Share */}
                  <div className="relative z-10 p-3 space-y-1.5">
                    {post.category && (
                      <span className="inline-block px-2 py-0.5 bg-amber-400/90 text-slate-950 rounded text-[10px] font-black">
                        {post.category}
                      </span>
                    )}
                    <h2 className="text-xs sm:text-sm font-bold text-white leading-snug line-clamp-2 drop-shadow-sm">
                      {post.title}
                    </h2>
                    <div className="flex items-center justify-between text-[10px] text-slate-300 pt-1 border-t border-white/15">
                      <span className="truncate flex items-center gap-1">
                        {post.districtId ? (
                          <>
                            <MapPin className="w-2.5 h-2.5 text-amber-400 shrink-0" />
                            <span>{post.districtId.replace('dist-', '')}</span>
                          </>
                        ) : (
                          <span>{post.authorName || 'ब्रेकिंग न्यूज़ वाला'}</span>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => handleShare(post, e)}
                        className="p-1 hover:bg-white/20 rounded-full text-white transition-colors shrink-0"
                        title="शेयर करें"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. Fullscreen Reel Player Modal (Swipe / Prev-Next Navigation) */}
      {activePost && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-2 sm:p-4">
          <div className="relative w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]">
            {/* Modal Header */}
            <div className="px-3.5 py-2.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="text-xs font-bold text-white truncate">{activePost.title}</span>
              </div>
              <button
                onClick={() => setActiveReelIndex(null)}
                className="p-1.5 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-200 shrink-0 cursor-pointer"
                aria-label="बंद करें"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Embed Frame */}
            <div className="relative aspect-[9/16] max-h-[65vh] w-full bg-black flex items-center justify-center">
              {activePost.embedUrl ? (
                <iframe
                  src={activePost.embedUrl}
                  title={activePost.title}
                  className="w-full h-full border-0"
                  allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                  allowFullScreen
                  sandbox="allow-scripts allow-same-origin allow-presentation allow-popups allow-forms"
                />
              ) : (
                <div className="p-6 text-center space-y-3">
                  <VideoIcon className="w-12 h-12 text-slate-500 mx-auto" />
                  <p className="text-xs text-slate-300">सीधा एम्बेड उपलब्ध नहीं है, मूल लिंक खोलें।</p>
                </div>
              )}

              {activeReelIndex !== null && activeReelIndex > 0 && (
                <button
                  onClick={() => setActiveReelIndex((i) => (i !== null && i > 0 ? i - 1 : i))}
                  className="absolute left-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/70 hover:bg-black text-white border border-white/20 cursor-pointer"
                  aria-label="पिछली रील"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}
              {activeReelIndex !== null && activeReelIndex < filteredPosts.length - 1 && (
                <button
                  onClick={() => setActiveReelIndex((i) => (i !== null && i < filteredPosts.length - 1 ? i + 1 : i))}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/70 hover:bg-black text-white border border-white/20 cursor-pointer"
                  aria-label="अगली रील"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              )}
            </div>

            {/* Footer Controls */}
            <div className="p-3 bg-slate-950 border-t border-slate-800 space-y-2">
              {activePost.caption && (
                <p className="text-xs text-slate-300 line-clamp-2">{activePost.caption}</p>
              )}
              <div className="flex items-center justify-between gap-2 text-xs">
                <a
                  href={activePost.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-lg transition-colors"
                >
                  <span>मूल ऐप में खोलें</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <button
                  onClick={(e) => handleShare(activePost, e)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-lg transition-colors cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>शेयर करें</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
