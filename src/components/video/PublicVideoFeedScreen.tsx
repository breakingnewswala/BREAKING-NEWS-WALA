import React, { useState, useMemo, useEffect } from 'react';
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
  Settings2,
  Pencil,
  Trash2,
  Check,
} from 'lucide-react';
import { VideoPost, AppRole } from '../../types';
import { loadStoredVideoCategories, VIDEO_CATEGORIES_STORAGE_KEY } from './videoCategories';
import { getStoredAccessToken } from '../../services/apiClient';
import { getAutoVideoThumbnail, isDirectVideoUrl, parseVideoUrl } from './videoEmbedHelper';

interface PublicVideoFeedScreenProps {
  videoPosts: VideoPost[];
  currentRole: AppRole;
  isAuthenticated?: boolean;
  onOpenVideoManager?: () => void;
  onDeleteVideoPost?: (postId: string) => void;
  onShareVideo?: (post: VideoPost) => void;
}

export const PublicVideoFeedScreen: React.FC<PublicVideoFeedScreenProps> = ({
  videoPosts,
  currentRole,
  isAuthenticated = false,
  onOpenVideoManager,
  onDeleteVideoPost,
  onShareVideo,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [sortOrder, setSortOrder] = useState<'NEWEST' | 'MOST_VIEWED'>('NEWEST');
  const [activeReelIndex, setActiveReelIndex] = useState<number | null>(null);
  const [managedCategories, setManagedCategories] = useState<string[]>(() => loadStoredVideoCategories());
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [editingCat, setEditingCat] = useState<string | null>(null);
  const [editingCatValue, setEditingCatValue] = useState('');
  const [resolvedMeta, setResolvedMeta] = useState<Record<string, { resolvedUrl?: string; thumbnailUrl?: string }>>({});

  const canManageVideos = Boolean(isAuthenticated) && ['MASTER_ADMIN', 'ADMIN'].includes(currentRole);

  // Auto-resolve missing thumbnails & shortlink redirects (fb.watch / share/r) for Facebook/Instagram posts
  useEffect(() => {
    const missing = videoPosts.filter(
      (p) =>
        p?.id &&
        p?.url &&
        !resolvedMeta[p.id] &&
        !getAutoVideoThumbnail(p) &&
        (p.platform === 'FACEBOOK' || p.platform === 'INSTAGRAM')
    );
    if (missing.length === 0) return;
    let cancelled = false;
    missing.slice(0, 8).forEach((post) => {
      fetch(`/api/v1/video-posts/resolve-meta?url=${encodeURIComponent(post.url)}`)
        .then((r) => r.json())
        .then((json) => {
          if (cancelled || !json?.success || !json.data) return;
          setResolvedMeta((prev) => ({
            ...prev,
            [post.id]: {
              resolvedUrl: json.data.resolvedUrl || post.url,
              thumbnailUrl: json.data.thumbnailUrl || '',
            },
          }));
        })
        .catch(() => {});
    });
    return () => {
      cancelled = true;
    };
  }, [videoPosts]);

  const handleConfirmDeleteVideo = (post: VideoPost, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!onDeleteVideoPost) return;
    const ok = window.confirm(`क्या आप यह वीडियो स्थायी रूप से हटाना चाहते हैं?\n\n"${post.title}"`);
    if (!ok) return;
    onDeleteVideoPost(post.id);
    if (activeReelIndex !== null) setActiveReelIndex(null);
  };

  // Sync video categories from Firestore on mount so admin edits survive deploys across all devices
  useEffect(() => {
    fetch('/api/v1/video-categories')
      .then((r) => r.json())
      .then((json) => {
        if (json?.success && Array.isArray(json.data) && json.data.length > 0) {
          setManagedCategories(json.data);
          try {
            localStorage.setItem(VIDEO_CATEGORIES_STORAGE_KEY, JSON.stringify(json.data));
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {});
  }, []);

  const persistCategories = async (next: string[]) => {
    setManagedCategories(next);
    try {
      localStorage.setItem(VIDEO_CATEGORIES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    try {
      const token = getStoredAccessToken();
      await fetch('/api/v1/admin/video-categories', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ categories: next }),
      });
    } catch {
      // ignore network error
    }
  };

  const publishedPosts = useMemo(() => {
    return videoPosts.filter((post) => post.status === 'PUBLISHED' || canManageVideos);
  }, [videoPosts, canManageVideos]);

  const availableCategories = useMemo(() => {
    const fromPosts = publishedPosts.map((p) => String(p.category || '').trim()).filter(Boolean);
    const merged = Array.from(new Set([...managedCategories, ...fromPosts]));
    // Sort categories with active video count descending first, then alphabetically in Hindi
    return merged.sort((a, b) => {
      const ca = publishedPosts.filter((p) => (p.category || '').trim() === a).length;
      const cb = publishedPosts.filter((p) => (p.category || '').trim() === b).length;
      if (cb !== ca) return cb - ca;
      return a.localeCompare(b, 'hi');
    });
  }, [managedCategories, publishedPosts]);

  const filteredPosts = useMemo(() => {
    const base = publishedPosts.filter((post) => {
      if (categoryFilter !== 'ALL' && (post.category || '').trim() !== categoryFilter) return false;
      return true;
    });
    return [...base].sort((a, b) => {
      if (sortOrder === 'MOST_VIEWED') {
        return (b.viewsCount || 0) - (a.viewsCount || 0);
      }
      const ta = a.publishedAt || a.createdAt ? Date.parse(String(a.publishedAt || a.createdAt)) : 0;
      const tb = b.publishedAt || b.createdAt ? Date.parse(String(b.publishedAt || b.createdAt)) : 0;
      return (Number.isFinite(tb) ? tb : 0) - (Number.isFinite(ta) ? ta : 0);
    });
  }, [publishedPosts, categoryFilter, sortOrder]);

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

  const getAspectClass = (ratio?: string) => {
    switch (ratio) {
      case '16:9':
        return 'aspect-video';
      case '4:5':
        return 'aspect-[4/5]';
      case '9:16':
      default:
        return 'aspect-[9/16]';
    }
  };

  return (
    <div className="w-full min-h-[calc(100dvh-56px)] bg-slate-50 text-slate-900 pb-20">
      {/* 1. Compact Light Theme Sticky Video Filter Bar (Categories Only — No Platform Filter Strip) */}
      <div className="sticky top-[56px] z-30 bg-white/95 border-b border-slate-200 backdrop-blur-md shadow-2xs">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 py-2.5 flex items-center gap-2">
          {/* Category Filter Pills (Default "सभी वीडियो" = Mixed Feed) */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap flex-1">
            <button
              type="button"
              onClick={() => setCategoryFilter('ALL')}
              className={`px-3 py-1.5 rounded-full text-xs font-black transition-all shrink-0 cursor-pointer ${
                categoryFilter === 'ALL'
                  ? 'bg-[#ED1727] text-white shadow-xs'
                  : 'text-slate-700 bg-slate-100 hover:bg-slate-200'
              }`}
            >
              सभी वीडियो ({publishedPosts.length})
            </button>
            {availableCategories.map((cat) => {
              const count = publishedPosts.filter((p) => (p.category || '').trim() === cat).length;
              const isActive = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-700 bg-slate-100 hover:bg-slate-200'
                  }`}
                >
                  {cat}{count > 0 ? ` (${count})` : ''}
                </button>
              );
            })}
          </div>

          <select
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as 'NEWEST' | 'MOST_VIEWED')}
            aria-label="वीडियो क्रम"
            className="px-2 py-1.5 rounded-lg text-[11px] font-bold bg-slate-100 border border-slate-200 text-slate-800 shrink-0 focus:outline-none focus:border-red-500"
          >
            <option value="NEWEST">ताज़ा पहले</option>
            <option value="MOST_VIEWED">सर्वाधिक देखे गए</option>
          </select>

          {canManageVideos && (
            <button
              type="button"
              onClick={() => setShowCategoryModal(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-black bg-slate-900 hover:bg-slate-800 text-white shrink-0 cursor-pointer"
              title="वीडियो कैटेगरी जोड़ें, संपादित करें या हटाएँ"
            >
              <Settings2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">कैटेगरी</span>
            </button>
          )}
        </div>
      </div>

      {/* Master Admin Video Categories Manager Modal (Add / Edit / Delete) */}
      {showCategoryModal && canManageVideos && (
        <div className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black">वीडियो कैटेगरी प्रबंधन</h3>
                <p className="text-[11px] text-slate-300">नई श्रेणी जोड़ें, नाम बदलें या हटाएँ (Firestore में सुरक्षित)</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowCategoryModal(false);
                  setEditingCat(null);
                }}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const trimmed = newCatName.trim();
                  if (!trimmed || managedCategories.includes(trimmed)) return;
                  persistCategories([...managedCategories, trimmed]);
                  setNewCatName('');
                }}
                className="flex items-center gap-2"
              >
                <input
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="नई कैटेगरी का नाम..."
                  className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-red-500"
                />
                <button
                  type="submit"
                  className="px-3 py-2 rounded-lg bg-[#ED1727] hover:bg-red-700 text-white text-xs font-black shrink-0 cursor-pointer"
                >
                  + जोड़ें
                </button>
              </form>

              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl">
                {managedCategories.map((cat) => (
                  <div key={cat} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                    {editingCat === cat ? (
                      <div className="flex items-center gap-1.5 flex-1">
                        <input
                          value={editingCatValue}
                          onChange={(e) => setEditingCatValue(e.target.value)}
                          className="flex-1 px-2 py-1 border border-slate-300 rounded text-xs"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const trimmed = editingCatValue.trim();
                            if (!trimmed) return;
                            const next = managedCategories.map((c) => (c === cat ? trimmed : c));
                            persistCategories(Array.from(new Set(next)));
                            if (categoryFilter === cat) setCategoryFilter(trimmed);
                            setEditingCat(null);
                          }}
                          className="p-1 rounded bg-emerald-600 text-white cursor-pointer"
                          title="सहेजें"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <span className="font-bold text-slate-800 truncate flex-1">{cat}</span>
                    )}
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCat(cat);
                          setEditingCatValue(cat);
                        }}
                        className="p-1.5 rounded hover:bg-slate-100 text-slate-600 cursor-pointer"
                        title="नाम बदलें"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = managedCategories.filter((c) => c !== cat);
                          persistCategories(next);
                          if (categoryFilter === cat) setCategoryFilter('ALL');
                        }}
                        className="p-1.5 rounded hover:bg-rose-50 text-rose-600 cursor-pointer"
                        title="हटाएँ"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. Responsive Mixed-Ratio Video Cards Feed Grid */}
      <div className="max-w-7xl mx-auto px-3 sm:px-4 py-5">
        {filteredPosts.length === 0 ? (
          <div className="max-w-lg mx-auto text-center py-16 px-4 bg-white border border-slate-200 rounded-2xl shadow-xs">
            <Film className="w-12 h-12 text-slate-400 mx-auto mb-3" />
            <h3 className="text-base font-bold text-slate-900 mb-1">कोई वीडियो रील उपलब्ध नहीं है</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto mb-4 leading-relaxed">
              ब्रेकिंग न्यूज़ वाला की सत्यापित रील्स एवं ग्राउंड वीडियो रिपोर्ट्स जुड़ते ही यहाँ वीडियो कार्ड ग्रिड में दिखाई देंगी।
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
          <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-4 space-y-4">
            {filteredPosts.map((post, idx) => {
              const badge = getPlatformBadge(post.platform);
              const ratioClass = getAspectClass(post.aspectRatio);
              return (
                <article
                  key={post.id}
                  onClick={() => setActiveReelIndex(idx)}
                  className="break-inside-avoid group rounded-2xl overflow-hidden bg-white border border-slate-200 hover:border-red-400 shadow-sm hover:shadow-lg cursor-pointer transition-all"
                >
                  {/* Video Frame Container honoring 4:5 / 16:9 / 9:16 ratio with Auto/First-Frame Thumbnails */}
                  <div className={`relative w-full ${ratioClass} bg-slate-900 overflow-hidden flex flex-col justify-between`}>
                    {(() => {
                      const autoThumb = getAutoVideoThumbnail(post) || resolvedMeta[post.id]?.thumbnailUrl || '';
                      if (autoThumb) {
                        return (
                          <img
                            src={autoThumb}
                            alt={post.title}
                            loading="lazy"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                            className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                        );
                      }
                      if (isDirectVideoUrl(post.url)) {
                        return (
                          <video
                            src={`${post.url}#t=0.1`}
                            preload="metadata"
                            muted
                            playsInline
                            className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                          />
                        );
                      }
                      const grad =
                        post.platform === 'FACEBOOK'
                          ? 'from-blue-900 via-slate-900 to-blue-950'
                          : post.platform === 'INSTAGRAM'
                          ? 'from-purple-900 via-pink-900/80 to-amber-900/70'
                          : 'from-slate-800 via-slate-900 to-red-950/70';
                      return (
                        <div className={`absolute inset-0 bg-gradient-to-br ${grad} flex flex-col items-center justify-center p-4 text-center gap-2`}>
                          <VideoIcon className="w-10 h-10 text-white/40" />
                          <span className="text-[11px] font-bold text-white/80 line-clamp-2 max-w-[85%]">{post.title}</span>
                        </div>
                      );
                    })()}

                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-black/45" />

                    {/* Top Badges + Admin Delete */}
                    <div className="relative z-10 p-2.5 flex items-center justify-between gap-1.5">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black truncate max-w-[65%] ${badge.bg}`}>
                        {badge.label}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <span className="px-1.5 py-0.5 bg-black/70 rounded-full text-[10px] text-slate-200 font-mono">
                          {post.aspectRatio || '9:16'}
                        </span>
                        {canManageVideos && onDeleteVideoPost && (
                          <button
                            type="button"
                            onClick={(e) => handleConfirmDeleteVideo(post, e)}
                            title="वीडियो हटाएँ"
                            aria-label="वीडियो हटाएँ"
                            className="p-1 rounded-full bg-red-600/90 hover:bg-red-700 text-white shadow cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Center Play Button */}
                    <div className="relative z-10 flex items-center justify-center my-auto">
                      <div className="w-12 h-12 rounded-full bg-red-600/95 group-hover:bg-red-600 text-white flex items-center justify-center shadow-xl group-hover:scale-110 transition-all ring-4 ring-white/25">
                        <Play className="w-5 h-5 fill-current ml-0.5" />
                      </div>
                    </div>

                    {post.viewsCount ? (
                      <div className="relative z-10 px-2.5 pb-2 flex justify-end">
                        <span className="px-2 py-0.5 bg-black/70 rounded-full text-[10px] text-slate-100 font-mono flex items-center gap-1">
                          <Eye className="w-3 h-3" />
                          {post.viewsCount.toLocaleString('hi-IN')}
                        </span>
                      </div>
                    ) : null}
                  </div>

                  {/* Clean Light Card Details Body */}
                  <div className="p-3 space-y-1.5 bg-white">
                    {post.category && (
                      <span className="inline-block px-2 py-0.5 bg-red-50 text-red-700 border border-red-200 rounded text-[10px] font-black">
                        {post.category}
                      </span>
                    )}
                    <h2 className="text-xs sm:text-sm font-bold text-slate-900 leading-snug line-clamp-2">
                      {post.title}
                    </h2>
                    <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1.5 border-t border-slate-100">
                      <span className="truncate flex items-center gap-1">
                        {post.districtId ? (
                          <>
                            <MapPin className="w-2.5 h-2.5 text-red-600 shrink-0" />
                            <span>{post.districtId.replace('dist-', '')}</span>
                          </>
                        ) : (
                          <span>{post.authorName || 'ब्रेकिंग न्यूज़ वाला'}</span>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => handleShare(post, e)}
                        className="p-1 hover:bg-slate-100 rounded-full text-slate-600 transition-colors shrink-0"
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

      {/* 3. Fullscreen Video Player Modal honoring Aspect Ratio */}
      {activePost && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4">
          <div
            className={`relative w-full ${
              activePost.aspectRatio === '16:9' ? 'max-w-2xl' : 'max-w-md'
            } bg-slate-900 border border-slate-700 rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]`}
          >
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

            {/* Embed Frame (Uses normalized/resolved URL + native video tag for direct MP4) */}
            <div className={`relative ${getAspectClass(activePost.aspectRatio)} max-h-[68vh] w-full bg-black flex items-center justify-center`}>
              {(() => {
                if (isDirectVideoUrl(activePost.url)) {
                  return (
                    <video
                      src={activePost.url}
                      controls
                      autoPlay
                      playsInline
                      className="w-full h-full object-contain bg-black"
                    />
                  );
                }
                const targetOriginal = resolvedMeta[activePost.id]?.resolvedUrl || activePost.url;
                const reparsed = targetOriginal ? parseVideoUrl(targetOriginal) : null;
                const finalEmbedUrl = reparsed?.isValid && reparsed.embedUrl ? reparsed.embedUrl : activePost.embedUrl;
                if (!finalEmbedUrl) {
                  return (
                    <div className="p-6 text-center space-y-3">
                      <VideoIcon className="w-12 h-12 text-slate-500 mx-auto" />
                      <p className="text-xs text-slate-300">सीधा एम्बेड उपलब्ध नहीं है, मूल लिंक खोलें।</p>
                    </div>
                  );
                }
                return (
                  <iframe
                    src={finalEmbedUrl}
                    title={activePost.title}
                    className="w-full h-full border-0 bg-white"
                    allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share; fullscreen"
                    allowFullScreen
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                );
              })()}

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
              <div className="flex items-center justify-between gap-2 text-xs flex-wrap">
                <a
                  href={activePost.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-lg transition-colors"
                >
                  <span>मूल ऐप में खोलें</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <div className="flex items-center gap-1.5">
                  {canManageVideos && onDeleteVideoPost && (
                    <button
                      type="button"
                      onClick={(e) => handleConfirmDeleteVideo(activePost, e)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white font-bold rounded-lg transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>डिलीट करें</span>
                    </button>
                  )}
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
        </div>
      )}
      {/* Floating Circular + Action Button (Master Admin & Admin only) */}
      {canManageVideos && onOpenVideoManager && (
        <button
          type="button"
          onClick={onOpenVideoManager}
          aria-label="नया वीडियो जोड़ें"
          title="नया वीडियो लिंक जोड़ें"
          className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-30 w-14 h-14 rounded-full bg-[#ED1727] hover:bg-red-700 active:scale-95 text-white shadow-xl ring-4 ring-white/80 flex items-center justify-center transition-all cursor-pointer"
        >
          <Plus className="w-7 h-7 stroke-[2.75]" />
        </button>
      )}
    </div>
  );
};
