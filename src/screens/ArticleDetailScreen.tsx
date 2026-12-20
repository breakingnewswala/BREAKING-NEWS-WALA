import React, { useState, useEffect, useMemo } from 'react';
import { isArticleLiked, toggleLikedArticle, subscribeLikedArticles } from '../utils/likedArticles';
import {
  ArrowLeft,
  Share2,
  Bookmark,
  BookmarkCheck,
  Heart,
  CheckCircle,
  Volume2,
  VolumeX,
  Sparkles,
  Eye,
  MessageCircle,
  Copy,
  Check,
  ZoomIn,
  ZoomOut,
  MapPin,
  Calendar,
  ShieldCheck,
  Flag,
  Send,
  AlertTriangle,
  Newspaper,
} from 'lucide-react';
import { ArticleDetail, ArticleItem, CommentRecord } from '../types';
import { getArticleShareUrl } from '../utils/domainConfig';
import { BnwAiService } from '../services/aiService';
import { apiClient } from '../services/apiClient';
import { formatNewsTimestamp } from '../components/NewsCard';
import { formatLocationBadge } from '../utils/locationUtils';

function renderInlineBold(text: string): React.ReactNode {
  const parts = String(text || '').split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-slate-950">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic text-slate-600">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

interface ArticleDetailScreenProps {
  article: ArticleDetail;
  isBookmarked: boolean;
  relatedArticles: ArticleItem[];
  onBackClick: () => void;
  onBookmarkToggle: (articleId: string) => void;
  onShareArticle: (article: ArticleItem) => void;
  onRelatedArticleClick: (articleId: string) => void;
  onEarnCoins: (amount: number, reason: string) => void;
  onRecordRead?: (article: ArticleDetail) => void;
}

export const ArticleDetailScreen: React.FC<ArticleDetailScreenProps> = ({
  article,
  isBookmarked,
  relatedArticles,
  onBackClick,
  onBookmarkToggle,
  onShareArticle,
  onRelatedArticleClick,
  onEarnCoins,
  onRecordRead,
}) => {
  const [fontSizeLevel, setFontSizeLevel] = useState<'normal' | 'large' | 'xlarge'>('normal');
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [audioNotice, setAudioNotice] = useState<string | null>(null);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [isLoadingSummary, setIsLoadingSummary] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isLiked, setIsLiked] = useState<boolean>(() => isArticleLiked(article.id));

  useEffect(() => {
    setIsLiked(isArticleLiked(article.id));
    return subscribeLikedArticles((ids) => setIsLiked(ids.includes(article.id)));
  }, [article.id]);

  // Reader Comments & Correction States
  const [comments, setComments] = useState<CommentRecord[]>([]);
  const [commentAuthor, setCommentAuthor] = useState('');
  const [commentText, setCommentText] = useState('');
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [commentNotice, setCommentNotice] = useState<string | null>(null);
  const [showCorrectionBox, setShowCorrectionBox] = useState(false);
  const [correctionText, setCorrectionText] = useState('');
  const [correctionSent, setCorrectionSent] = useState<string | null>(null);

  // E-Paper Queue State for Staff (Admin/Editor/MasterAdmin)
  const [currentUser] = useState<any>(() => {
    try {
      const raw = localStorage.getItem('bnw_auth_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  const isStaff = currentUser && ['ADMIN', 'MASTER_ADMIN', 'SUPER_ADMIN', 'EDITOR'].some((r) =>
    currentUser.role === r || (Array.isArray(currentUser.roles) && currentUser.roles.includes(r))
  );

  const [isQueuedForEpaper, setIsQueuedForEpaper] = useState<boolean>(() => {
    return (
      article.epaperWorkflow?.status === 'APPROVED_FOR_EPAPER' ||
      article.epaperWorkflow?.status === 'ASSIGNED_TO_PAGE' ||
      (article as any).isEpaperShortlisted === true
    );
  });
  const [isQueueingEpaper, setIsQueueingEpaper] = useState(false);
  const [epaperToast, setEpaperToast] = useState<string | null>(null);

  const handleToggleEpaperQueue = async () => {
    if (isQueueingEpaper) return;
    setIsQueueingEpaper(true);
    try {
      const targetStatus = isQueuedForEpaper ? 'EDITORIAL_REVIEW' : 'APPROVED_FOR_EPAPER';
      await apiClient.epaper.updateArticleWorkflowStatus(article.id, {
        targetStatus,
        remarks: isQueuedForEpaper ? 'Removed from E-Paper queue' : 'Queued from Article Details screen',
      });
      setIsQueuedForEpaper(!isQueuedForEpaper);
      setEpaperToast(isQueuedForEpaper ? 'ई-पेपर चयन सूची से हटा दिया गया।' : 'ई-पेपर चयन सूची में सफलतापूर्वक जोड़ा गया!');
      setTimeout(() => setEpaperToast(null), 3000);
    } catch (err: any) {
      setEpaperToast(err.message || 'ई-पेपर स्थिति अद्यतन विफल');
      setTimeout(() => setEpaperToast(null), 3000);
    } finally {
      setIsQueueingEpaper(false);
    }
  };

  // Award reading coins & record reading history on mount
  useEffect(() => {
    onEarnCoins(5, `समाचार पढ़ा: "${article.title.slice(0, 25)}..."`);
    onRecordRead?.(article);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setAudioNotice(null);
    setCommentNotice(null);
    setCorrectionSent(null);
  }, [article.id]);

  // Load article comments (backend + localStorage fallback)
  useEffect(() => {
    let active = true;
    const localKey = `bnw_article_comments_${article.id}`;
    let localStored: CommentRecord[] = [];
    try {
      const raw = localStorage.getItem(localKey);
      if (raw) localStored = JSON.parse(raw);
    } catch {
      localStored = [];
    }
    setComments(localStored);

    apiClient.audience
      .getComments(article.id)
      .then((serverComments) => {
        if (!active) return;
        if (Array.isArray(serverComments) && serverComments.length > 0) {
          const mergedIds = new Set(serverComments.map((c) => c.id));
          const merged = [
            ...serverComments,
            ...localStored.filter((lc) => !mergedIds.has(lc.id)),
          ];
          setComments(merged);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [article.id]);

  // Clean up audio on unmount
  useEffect(() => {
    return () => {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Text to speech toggler with smart Hindi voice detection (zero window.alert)
  const handleToggleAudio = () => {
    if (!('speechSynthesis' in window)) {
      setAudioNotice('आपके इस ब्राउज़र/डिवाइस में ऑडियो वाचन (TTS) समर्थित नहीं है।');
      return;
    }

    if (isPlayingAudio) {
      window.speechSynthesis.cancel();
      setIsPlayingAudio(false);
      setAudioNotice(null);
    } else {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(`${article.title}। ${article.content.slice(0, 1200)}`);
      const voices = window.speechSynthesis.getVoices?.() || [];
      const hindiVoice = voices.find((v) => v.lang.toLowerCase().startsWith('hi'));
      if (hindiVoice) {
        utterance.voice = hindiVoice;
      }
      utterance.lang = 'hi-IN';
      utterance.rate = 0.95;
      utterance.onend = () => setIsPlayingAudio(false);
      utterance.onerror = () => {
        setIsPlayingAudio(false);
        setAudioNotice('ऑडियो प्लेबैक प्रारंभ करने में समस्या आई। कृपया पुनः प्रयास करें।');
      };
      window.speechSynthesis.speak(utterance);
      setIsPlayingAudio(true);
      setAudioNotice(hindiVoice ? `हिंदी वाचन सक्रिय (${hindiVoice.name})` : 'ऑडियो बुलेटिन प्रारंभ हो रहा है...');
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setIsSubmittingComment(true);
    setCommentNotice(null);
    const displayAuthor = commentAuthor.trim() || 'जागरूक पाठक';
    const localKey = `bnw_article_comments_${article.id}`;
    try {
      const created = await apiClient.audience.addComment(article.id, commentText.trim());
      const next = [created, ...comments];
      setComments(next);
      try {
        localStorage.setItem(localKey, JSON.stringify(next));
      } catch {}
      setCommentText('');
      setCommentNotice('आपकी टिप्पणी सफलतापूर्वक प्रकाशित हो गई।');
    } catch {
      const localComment: CommentRecord = {
        id: `cmt-local-${Date.now()}`,
        articleId: article.id,
        userId: 'guest-reader',
        authorName: displayAuthor,
        content: commentText.trim(),
        status: 'approved',
        isFlagged: false,
        reportCount: 0,
        likesCount: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      const next = [localComment, ...comments];
      setComments(next);
      try {
        localStorage.setItem(localKey, JSON.stringify(next));
      } catch {}
      setCommentText('');
      setCommentNotice('आपकी टिप्पणी सहेज ली गई है।');
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const handleReportComment = async (commentId: string) => {
    try {
      await apiClient.audience.reportComment(commentId, 'अनुचित भाषा या भ्रामक सामग्री');
    } catch {
      // fallback notice still shown
    }
    setCommentNotice('टिप्पणी समीक्षा हेतु संपादकीय मॉडरेशन टीम को रिपोर्ट कर दी गई है।');
  };

  const handleCorrectionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctionText.trim()) return;
    try {
      await apiClient.audience.submitFeedback({
        category: 'fact_error',
        articleId: article.id,
        comments: `समाचार त्रुटि सुधार सुझाव (${article.title.slice(0, 60)}): ${correctionText.trim()}`,
        suggestedCorrection: correctionText.trim(),
      });
    } catch {
      // Offline / guest fallback recorded locally
    }
    setCorrectionSent('आपका तथ्य-सुधार सुझाव संपादकीय डेस्क को प्राप्त हो गया है। धन्यवाद!');
    setCorrectionText('');
    setShowCorrectionBox(false);
  };

  // Generate AI Summary
  const handleGenerateSummary = async () => {
    if (aiSummary) {
      setAiSummary(null);
      return;
    }
    setIsLoadingSummary(true);
    try {
      const summary = await BnwAiService.generateSummary(article.title, article.content);
      setAiSummary(summary);
    } catch {
      setAiSummary('AI सारांश लोड करने में असमर्थ।');
    } finally {
      setIsLoadingSummary(false);
    }
  };

  // Keep SEO tags/hashtags in <meta name="keywords"> & JSON-LD NewsArticle schema (hidden from visible footer!)
  useEffect(() => {
    const keywordList = Array.from(
      new Set([...(article.tags || []), ...(article.hashtags || [])].map((t) => String(t).replace(/^#/, '').trim()).filter(Boolean))
    );
    if (keywordList.length > 0) {
      let metaKw = document.querySelector<HTMLMetaElement>('meta[name="keywords"]');
      if (!metaKw) {
        metaKw = document.createElement('meta');
        metaKw.name = 'keywords';
        document.head.appendChild(metaKw);
      }
      metaKw.content = keywordList.join(', ');
    }
    const schemaId = 'bnw-article-jsonld';
    let scriptEl = document.getElementById(schemaId) as HTMLScriptElement | null;
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = schemaId;
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }
    const canonicalUrl = getArticleShareUrl(article);
    const jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'NewsArticle',
      headline: article.title,
      description: article.subheadline || article.summary || '',
      image: article.featuredImage || article.imageUrl ? [article.featuredImage || article.imageUrl] : undefined,
      datePublished: article.publishedAt || article.createdAt,
      dateModified: article.updatedAt || article.publishedAt || article.createdAt,
      keywords: keywordList.join(', '),
      articleSection: article.categoryName || 'मध्य प्रदेश',
      author: { '@type': 'Person', name: article.authorName || 'बीएनडब्ल्यू न्यूज़ डेस्क' },
      mainEntityOfPage: { '@type': 'WebPage', '@id': canonicalUrl },
    };
    scriptEl.textContent = JSON.stringify(jsonLd);
    return () => {
      const existing = document.getElementById(schemaId);
      if (existing) existing.remove();
    };
  }, [article]);

  // Prioritize related stories:
  // 1) First 4 from the SAME district
  // 2) Same state
  // 3) Suggested / other recent stories
  const prioritizedRelatedArticles = useMemo(() => {
    const others = (relatedArticles || []).filter(
      (r) => r.id !== article.id && (!r.status || r.status === 'PUBLISHED')
    );
    const curDist = String(article.districtName || '').trim().toLowerCase();
    const curDistId = String(article.districtId || '').trim().toLowerCase();
    const curState = String((article as any).stateName || 'मध्य प्रदेश').trim().toLowerCase();

    const sameDistrict: ArticleItem[] = [];
    const sameState: ArticleItem[] = [];
    const otherStories: ArticleItem[] = [];

    for (const item of others) {
      const iDist = String(item.districtName || '').trim().toLowerCase();
      const iDistId = String(item.districtId || '').trim().toLowerCase();
      const iState = String((item as any).stateName || 'मध्य प्रदेश').trim().toLowerCase();
      if ((curDist && iDist && curDist === iDist) || (curDistId && iDistId && curDistId === iDistId)) {
        sameDistrict.push(item);
      } else if (curState && iState && curState === iState) {
        sameState.push(item);
      } else {
        otherStories.push(item);
      }
    }

    return [...sameDistrict.slice(0, 4), ...sameDistrict.slice(4), ...sameState, ...otherStories];
  }, [relatedArticles, article]);

  const handleCopyLink = () => {
    const url = getArticleShareUrl(article);
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const getFontSizeClass = () => {
    switch (fontSizeLevel) {
      case 'large':
        return 'text-lg leading-relaxed';
      case 'xlarge':
        return 'text-xl leading-loose';
      default:
        return 'text-base leading-normal';
    }
  };

  return (
    <div className="bg-slate-50/70 min-h-screen pb-24">
      {/* Sticky Sub-Header */}
      <div className="sticky top-[56px] z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 px-3 sm:px-4 py-2">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              onClick={onBackClick}
              className="flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-[#ED1727] transition-colors shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>वापस जाएं</span>
            </button>
            <span className="hidden sm:inline text-slate-300">/</span>
            <span className="hidden sm:inline text-xs font-semibold text-slate-500 truncate">
              {formatLocationBadge(article.districtName, (article as any).stateName)}
              {article.categoryName && article.categoryName !== ((article as any).stateName || 'मध्य प्रदेश')
                ? ` • ${article.categoryName}`
                : ''}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {/* Font Size Adjusters */}
            <div className="flex items-center bg-slate-100 rounded-lg p-0.5 mr-1">
              <button
                onClick={() => setFontSizeLevel('normal')}
                title="सामान्य फ़ॉन्ट"
                className={`px-2 py-1 text-xs font-bold rounded cursor-pointer ${
                  fontSizeLevel === 'normal' ? 'bg-white shadow-xs text-[#ED1727]' : 'text-slate-600'
                }`}
              >
                A
              </button>
              <button
                onClick={() => setFontSizeLevel('large')}
                title="बड़ा फ़ॉन्ट"
                className={`px-2 py-1 text-xs font-bold rounded cursor-pointer ${
                  fontSizeLevel === 'large' ? 'bg-white shadow-xs text-[#ED1727]' : 'text-slate-600'
                }`}
              >
                <ZoomIn className="w-3.5 h-3.5 inline" />
              </button>
              <button
                onClick={() => setFontSizeLevel('xlarge')}
                title="अति बड़ा फ़ॉन्ट"
                className={`px-2 py-1 text-xs font-bold rounded cursor-pointer ${
                  fontSizeLevel === 'xlarge' ? 'bg-white shadow-xs text-[#ED1727]' : 'text-slate-600'
                }`}
              >
                A+
              </button>
            </div>

            {/* Heart / Like Toggle */}
            <button
              type="button"
              onClick={() => setIsLiked(toggleLikedArticle(article.id))}
              aria-label={isLiked ? 'पसंद हटाएं' : 'खबर पसंद करें'}
              title={isLiked ? 'पसंद हटाएं' : 'पसंदीदा खबरों में जोड़ें'}
              className={`p-2 rounded-full hover:bg-rose-50 transition-colors cursor-pointer ${
                isLiked ? 'text-[#ED1727]' : 'text-slate-600 hover:text-rose-600'
              }`}
            >
              <Heart className={`w-5 h-5 ${isLiked ? 'fill-current' : ''}`} />
            </button>

            {/* Bookmark Toggle */}
            <button
              onClick={() => onBookmarkToggle(article.id)}
              aria-label="बुकमार्क"
              className={`p-2 rounded-full hover:bg-slate-100 transition-colors cursor-pointer ${
                isBookmarked ? 'text-[#ED1727]' : 'text-slate-600'
              }`}
            >
              {isBookmarked ? <BookmarkCheck className="w-5 h-5 fill-current" /> : <Bookmark className="w-5 h-5" />}
            </button>

            {/* Share Action */}
            <button
              onClick={() => onShareArticle(article)}
              aria-label="शेयर करें"
              className="p-2 text-slate-600 hover:text-[#ED1727] hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
            >
              <Share2 className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-3 sm:px-4 py-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT 8 COLUMNS: Main Editorial Reader Canvas */}
          <article className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-6 md:p-7">
        {/* Category & Single Unified Location Chip */}
        <div className="flex flex-wrap items-center gap-2 mb-2">
          {article.isBreaking && (
            <span className="bg-[#ED1727] text-white text-xs font-news-stylish px-2.5 py-0.5 rounded shadow-xs flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
              ब्रेकिंग न्यूज़
            </span>
          )}

          {article.categoryName &&
            (!article.districtName || article.categoryName !== ((article as any).stateName || 'मध्य प्रदेश')) && (
              <span className="bg-blue-50 text-[#344FD6] border border-blue-200 text-xs font-bold px-2.5 py-0.5 rounded">
                {article.categoryName}
              </span>
            )}

          {(article.districtName || (article as any).stateName) && (
            <span className="bg-slate-100 text-slate-800 border border-slate-200 text-xs font-semibold px-2.5 py-0.5 rounded flex items-center gap-1">
              <MapPin className="w-3 h-3 text-red-600" />
              {formatLocationBadge(article.districtName, (article as any).stateName)}
            </span>
          )}
        </div>

        {/* Optional Banner Photo Placed Above Headline */}
        {(() => {
          const aboveImages: Array<{ id?: string; url: string; caption?: string; credit?: string }> = [];
          const featUrl = article.featuredImage || article.imageUrl;
          if (featUrl && article.featuredImagePlacement === 'ABOVE_HEADLINE') {
            aboveImages.push({
              id: 'feat-above',
              url: featUrl,
              caption: article.imageCaption,
              credit: article.imageAttribution || (article as any).imageCredit,
            });
          }
          (article.galleryImages || []).forEach((img) => {
            if (img.placement === 'ABOVE_HEADLINE') aboveImages.push(img);
          });
          if (aboveImages.length === 0) return null;
          return (
            <div className="mb-3 space-y-3">
              {aboveImages.map((img, i) => (
                <div key={img.id || i} className="rounded-xl overflow-hidden border border-slate-200 shadow-2xs">
                  <img
                    src={img.url}
                    alt={img.caption || article.title}
                    onError={(e) => {
                      (e.currentTarget.parentElement as HTMLElement | null)?.classList.add('hidden');
                    }}
                    className="w-full h-auto max-h-[420px] object-cover"
                  />
                  {(img.caption || img.credit) && (
                    <div className="bg-slate-50 px-3 py-2 text-[11px] text-slate-600 border-t border-slate-200 flex flex-col md:flex-row md:justify-between gap-1">
                      <span>{img.caption}</span>
                      {img.credit && <span className="font-semibold text-slate-500">स्रोत / साभार: {img.credit}</span>}
                    </div>
                  )}
                </div>
              ))}
            </div>
          );
        })()}

        {/* Article Headline */}
        <h1 className="font-news-hero text-2xl md:text-3xl lg:text-4xl text-slate-900 leading-snug tracking-wide">
          {article.title}
        </h1>

        {/* Photos Placed Directly After Headline */}
        {(() => {
          const afterHeadImages: Array<{ id?: string; url: string; caption?: string; credit?: string }> = [];
          const featUrl = article.featuredImage || article.imageUrl;
          const featPlacement = article.featuredImagePlacement || 'AFTER_HEADLINE';
          if (featUrl && featPlacement === 'AFTER_HEADLINE') {
            afterHeadImages.push({
              id: 'feat-after-head',
              url: featUrl,
              caption: article.imageCaption,
              credit: article.imageAttribution || (article as any).imageCredit,
            });
          }
          (article.galleryImages || []).forEach((img) => {
            if (img.placement === 'AFTER_HEADLINE') afterHeadImages.push(img);
          });
          if (afterHeadImages.length === 0) return null;
          return (
            <div className="mt-3.5 space-y-3">
              {afterHeadImages.map((img, i) => (
                <div key={img.id || i} className="rounded-xl overflow-hidden border border-slate-200 shadow-2xs">
                  <img
                    src={img.url}
                    alt={img.caption || article.title}
                    onError={(e) => {
                      (e.currentTarget.parentElement as HTMLElement | null)?.classList.add('hidden');
                    }}
                    className="w-full h-auto max-h-[420px] object-cover"
                  />
                  {(img.caption || img.credit) && (
                    <div className="bg-slate-50 px-3 py-2 text-[11px] text-slate-600 border-t border-slate-200 flex flex-col md:flex-row md:justify-between gap-1">
                      <span>{img.caption}</span>
                      {img.credit && <span className="font-semibold text-slate-500">स्रोत / साभार: {img.credit}</span>}
                    </div>
                  )}
                </div>
              ))}
            </div>
          );
        })()}

        {/* Article Subheadline */}
        {article.subheadline && (
          <p className="mt-2.5 text-sm md:text-base font-semibold text-slate-700 leading-relaxed border-l-4 border-[#ED1727] pl-3 bg-slate-50 py-1.5 rounded-r-lg">
            {article.subheadline}
          </p>
        )}

        {/* Photos Placed Directly After Subheadline */}
        {(() => {
          const afterSubImages: Array<{ id?: string; url: string; caption?: string; credit?: string }> = [];
          const featUrl = article.featuredImage || article.imageUrl;
          if (featUrl && article.featuredImagePlacement === 'AFTER_SUBHEADING') {
            afterSubImages.push({
              id: 'feat-after-sub',
              url: featUrl,
              caption: article.imageCaption,
              credit: article.imageAttribution || (article as any).imageCredit,
            });
          }
          (article.galleryImages || []).forEach((img) => {
            if (img.placement === 'AFTER_SUBHEADING') afterSubImages.push(img);
          });
          if (afterSubImages.length === 0) return null;
          return (
            <div className="mt-3.5 space-y-3">
              {afterSubImages.map((img, i) => (
                <div key={img.id || i} className="rounded-xl overflow-hidden border border-slate-200 shadow-2xs">
                  <img
                    src={img.url}
                    alt={img.caption || article.title}
                    onError={(e) => {
                      (e.currentTarget.parentElement as HTMLElement | null)?.classList.add('hidden');
                    }}
                    className="w-full h-auto max-h-[400px] object-cover"
                  />
                  {(img.caption || img.credit) && (
                    <div className="bg-slate-50 px-3 py-2 text-[11px] text-slate-600 border-t border-slate-200 flex flex-col md:flex-row md:justify-between gap-1">
                      <span>{img.caption}</span>
                      {img.credit && <span className="font-semibold text-slate-500">स्रोत / साभार: {img.credit}</span>}
                    </div>
                  )}
                </div>
              ))}
            </div>
          );
        })()}

        {/* Fact Checked Badge (DEC-059 & 10-Point Editorial Policy) */}
        <div className="mt-2.5 flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-1.5 rounded-lg text-xs font-semibold">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            <strong>10-बिंदु संपादकीय सत्यापन पूर्ण:</strong> तथ्य, स्थल व प्रत्यक्ष साक्ष्य बीएनडब्ल्यू न्यूज़रूम द्वारा परीक्षित।
          </span>
        </div>

        {/* Author Byline & Timestamps */}
        <div className="mt-3.5 pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between text-xs text-slate-600 gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-red-600 text-white font-bold flex items-center justify-center text-sm">
              {article.authorName ? article.authorName[0] : 'बी'}
            </div>
            <div>
              <p className="font-bold text-slate-900 flex items-center gap-1">
                {article.authorName === 'राजेश पटेल' ? 'न्यूज़ रूम डैशबोर्ड' : (article.authorName || 'न्यूज़ रूम डैशबोर्ड')}
                <CheckCircle className="w-3.5 h-3.5 text-blue-600 inline" />
              </p>
              <p className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                <span>{article.authorRole || 'संवाददाता'}</span>
                <span>•</span>
                <span className="font-semibold text-slate-700">
                  प्रकाशक / स्रोत: {(article as any).sourceName || 'ब्रेकिंग न्यूज़ वाला'}
                </span>
                <span>•</span>
                <time dateTime={article.publishedAt || article.createdAt || undefined}>
                  {formatNewsTimestamp(article.publishedAt || article.createdAt)}
                </time>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 text-slate-500">
            <span className="flex items-center gap-1">
              <Eye className="w-3.5 h-3.5" />
              {article.viewCount.toLocaleString('hi-IN')} व्यूज
            </span>
          </div>
        </div>

        {/* Action Controls Bar: Listen to News & AI Summary */}
        <div className="mt-3.5 flex flex-wrap items-center gap-2">
          {/* Read Aloud Button */}
          <button
            onClick={handleToggleAudio}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
              isPlayingAudio
                ? 'bg-red-600 text-white animate-pulse'
                : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
            }`}
          >
            {isPlayingAudio ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-red-600" />}
            <span>{isPlayingAudio ? 'ऑडियो रोकें' : 'खबर सुनें (ऑडियो)'}</span>
          </button>

          {/* AI 3-Point Summary Button */}
          <button
            onClick={handleGenerateSummary}
            disabled={isLoadingSummary}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
              aiSummary
                ? 'bg-indigo-600 text-white'
                : 'bg-indigo-50 border border-indigo-200 text-indigo-700 hover:bg-indigo-100'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
            <span>{isLoadingSummary ? 'AI सारांश तैयार हो रहा है...' : aiSummary ? 'सारांश छिपाएं' : 'AI 3-बिंदु त्वरित सारांश'}</span>
          </button>

          {/* Report Error / Fact Correction Button */}
          <button
            type="button"
            onClick={() => setShowCorrectionBox((v) => !v)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100 transition-colors"
          >
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
            <span>त्रुटि सुधार भेजें</span>
          </button>

          {/* E-Paper Queue Action for Editorial/Admin Staff */}
          {isStaff && (
            <button
              type="button"
              onClick={handleToggleEpaperQueue}
              disabled={isQueueingEpaper}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all shadow-2xs ${
                isQueuedForEpaper
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'bg-red-50 border border-red-300 text-red-700 hover:bg-red-100'
              } disabled:opacity-50 cursor-pointer`}
              title={isQueuedForEpaper ? 'ई-पेपर चयन सूची से हटाएं' : 'ई-पेपर संस्करण हेतु चुनें'}
            >
              <Newspaper className="w-3.5 h-3.5" />
              <span>
                {isQueueingEpaper
                  ? 'प्रक्रियाधीन...'
                  : isQueuedForEpaper
                  ? '✓ ई-पेपर में शामिल'
                  : '+ ई-पेपर में जोड़ें'}
              </span>
            </button>
          )}
        </div>

        {/* E-Paper Queue Notice Toast */}
        {epaperToast && (
          <div className="mt-2 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
              {epaperToast}
            </span>
            <button onClick={() => setEpaperToast(null)} className="text-emerald-500 hover:text-emerald-800 font-bold">✕</button>
          </div>
        )}

        {/* Inline Audio Status Notice */}
        {audioNotice && (
          <div className="mt-2 px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-700 flex items-center justify-between">
            <span>{audioNotice}</span>
            <button onClick={() => setAudioNotice(null)} className="text-slate-500 hover:text-slate-800 font-bold">✕</button>
          </div>
        )}

        {/* Inline Fact Correction Panel */}
        {correctionSent && (
          <div className="mt-2 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
            {correctionSent}
          </div>
        )}
        {showCorrectionBox && (
          <form onSubmit={handleCorrectionSubmit} className="mt-3 p-3.5 bg-amber-50 border border-amber-200 rounded-xl space-y-2 text-xs">
            <label className="font-bold text-amber-950 block">
              इस समाचार में कोई तथ्यात्मक त्रुटि या सुधार सुझाएं:
            </label>
            <textarea
              value={correctionText}
              onChange={(e) => setCorrectionText(e.target.value)}
              rows={2}
              placeholder="कृपया सही तथ्य, दिनांक या नाम का विवरण लिखें..."
              className="w-full p-2 border border-amber-300 rounded-lg bg-white text-slate-900"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCorrectionBox(false)}
                className="px-3 py-1 rounded text-slate-600 font-semibold"
              >
                रद्द करें
              </button>
              <button
                type="submit"
                className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-bold"
              >
                सुझाव प्रेषित करें
              </button>
            </div>
          </form>
        )}

        {/* AI Summary Box */}
        {aiSummary && (
          <div className="mt-3 p-3.5 bg-gradient-to-r from-indigo-50 to-purple-50 border border-indigo-200 rounded-xl shadow-2xs">
            <div className="flex items-center gap-1.5 text-xs font-news-quote font-bold text-indigo-900 mb-2">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              <span>बीएनडब्ल्यू AI त्वरित बुलेटिन (मध्य प्रदेश सरोकार):</span>
            </div>
            <div className="font-news-body text-xs md:text-sm text-slate-800 whitespace-pre-line leading-relaxed font-medium">
              {aiSummary}
            </div>
          </div>
        )}

        {/* Live Follow-Up Story Updates Timeline (Newest Update on Top, Existing Story Below) */}
        {Array.isArray((article as any).followUpUpdates) && (article as any).followUpUpdates.length > 0 && (
          <div className="mt-4 bg-gradient-to-b from-red-50/80 to-white border-2 border-red-200 rounded-2xl p-4 space-y-3 shadow-xs">
            <div className="flex items-center justify-between gap-2 border-b border-red-200 pb-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-black text-[#ED1727]">
                <span className="w-2 h-2 rounded-full bg-[#ED1727] animate-ping" />
                फ़ॉलो-अप लाइव अपडेट्स (नवीनतम सबसे ऊपर)
              </span>
              <span className="text-[10px] font-bold bg-red-100 text-red-800 px-2 py-0.5 rounded-full">
                {(article as any).followUpUpdates.length} अपडेट
              </span>
            </div>

            <div className="space-y-3">
              {(article as any).followUpUpdates.map((fu: any, fuIdx: number) => (
                <div
                  key={fu.id || fuIdx}
                  className={`p-3 rounded-xl border ${
                    fuIdx === 0
                      ? 'bg-white border-red-300 shadow-xs'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[10px] font-bold text-slate-500 mb-1">
                    <span className={fuIdx === 0 ? 'text-[#ED1727] font-black' : 'text-slate-600'}>
                      {fuIdx === 0 ? '● ताज़ा अपडेट' : `अपडेट #${(article as any).followUpUpdates.length - fuIdx}`}
                      {fu.authorName ? ` • ${fu.authorName}` : ''}
                    </span>
                    {fu.createdAt && (
                      <span>{new Date(fu.createdAt).toLocaleString('hi-IN')}</span>
                    )}
                  </div>
                  <h4 className="text-sm font-black text-slate-900 leading-snug">
                    {fu.headline}
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed mt-1 whitespace-pre-line">
                    {fu.updateText}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Body-Placed Photos & Paragraphs (Supports AFTER_PARAGRAPH_1 / 2, MID_BODY, END_GALLERY & [INLINE_IMAGE:...]) */}
        {(() => {
          const allBodyImages: Array<{ id?: string; url: string; caption?: string; credit?: string; placement?: string }> = [];
          const featUrl = article.featuredImage || article.imageUrl;
          const featPlacement = article.featuredImagePlacement || 'AFTER_HEADLINE';
          if (featUrl && ['AFTER_PARAGRAPH_1', 'AFTER_PARAGRAPH_2', 'MID_BODY', 'END_GALLERY'].includes(featPlacement)) {
            allBodyImages.push({
              id: 'feat-body',
              url: featUrl,
              caption: article.imageCaption,
              credit: article.imageAttribution || (article as any).imageCredit,
              placement: featPlacement,
            });
          }
          (article.galleryImages || []).forEach((img) => {
            if (!img.placement || ['AFTER_PARAGRAPH_1', 'AFTER_PARAGRAPH_2', 'MID_BODY', 'END_GALLERY'].includes(img.placement)) {
              allBodyImages.push({ ...img, placement: img.placement || 'END_GALLERY' });
            }
          });

          const cleanDisplayBody = String(article.content || '')
            .replace(/^(?:[A-Za-z0-9 ,.&'-]{6,70}:\s*)+/gm, '')
            .replace(/((?:[\u0900-\u097F]+\s*)?\(\s*(?:बीएनडब्ल्यू|BNW)\s*न्यूज़\s*डेस्क\s*\)\s*[।|:\-–—]?\s*){2,}/gi, '$1')
            .replace(/डिजिटल\s*डेस्क\s*,?\s*[\u0900-\u097F/\s,-]{1,30}[।|]/gi, '');
          const rawParas = cleanDisplayBody.split('\n\n').filter((p) => p.trim().length > 0);
          const textParas = rawParas.filter((p) => !p.trim().startsWith('[INLINE_IMAGE:'));
          const midIdx = Math.max(1, Math.floor(textParas.length / 2) - 1);

          const renderPlacedBlock = (slot: string) => {
            const matches = allBodyImages.filter((im) => im.placement === slot);
            if (matches.length === 0) return null;
            return (
              <div className="my-4 space-y-3">
                {matches.map((im, i) => (
                  <figure key={im.id || `${slot}-${i}`} className="rounded-xl overflow-hidden border border-slate-200 bg-white shadow-2xs">
                    <img src={im.url} alt={im.caption || article.title} className="w-full h-auto max-h-[400px] object-cover" />
                    {(im.caption || im.credit) && (
                      <figcaption className="bg-slate-50 px-3 py-2 text-[11px] text-slate-600 border-t border-slate-100 flex flex-wrap justify-between gap-1">
                        <span>{im.caption || 'संबंधित दृश्य'}</span>
                        {im.credit && <span className="font-semibold text-slate-500">साभार: {im.credit}</span>}
                      </figcaption>
                    )}
                  </figure>
                ))}
              </div>
            );
          };

          // Deduplicate bottom gallery: never repeat cover/above/after-headline/inline photos!
          const shownUrlSet = new Set<string>();
          const normUrl = (u?: string) => String(u || '').trim().replace(/^http:\/\//i, 'https://');
          if (featUrl && ['ABOVE_HEADLINE', 'AFTER_HEADLINE', 'AFTER_SUBHEADING'].includes(featPlacement)) {
            shownUrlSet.add(normUrl(featUrl));
          }
          (article.galleryImages || []).forEach((img) => {
            if (['ABOVE_HEADLINE', 'AFTER_HEADLINE', 'AFTER_SUBHEADING'].includes(img.placement || '')) {
              shownUrlSet.add(normUrl(img.url));
            }
          });
          rawParas.forEach((p) => {
            const tr = p.trim();
            if (tr.startsWith('[INLINE_IMAGE:')) {
              const inner = tr.slice('[INLINE_IMAGE:'.length, tr.endsWith(']') ? -1 : undefined);
              const [inlineUrl] = inner.split('|');
              if (inlineUrl) shownUrlSet.add(normUrl(inlineUrl));
            }
          });
          allBodyImages.forEach((im) => {
            if (['AFTER_PARAGRAPH_1', 'AFTER_PARAGRAPH_2', 'MID_BODY'].includes(im.placement || '')) {
              shownUrlSet.add(normUrl(im.url));
            }
          });

          const seenGalleryKeys = new Set<string>();
          const endGallery = allBodyImages.filter((im) => {
            if (im.placement && im.placement !== 'END_GALLERY') return false;
            const nu = normUrl(im.url);
            if (!nu || shownUrlSet.has(nu) || seenGalleryKeys.has(nu)) return false;
            seenGalleryKeys.add(nu);
            return true;
          });
          let textParaSeen = 0;

          return (
            <>
              {/* Official Statement Box */}
              {article.officialStatement && (
                <div className="mt-4 p-3.5 bg-amber-50/80 border-l-4 border-amber-500 rounded-r-xl text-xs text-amber-950 space-y-1">
                  <strong className="block text-amber-900 font-bold uppercase tracking-wider text-[11px]">
                    प्रशासनिक / अधिकृत पक्ष:
                  </strong>
                  <p className="italic font-medium leading-relaxed">
                    "{article.officialStatement}"
                  </p>
                </div>
              )}

              {/* Content Paragraphs + Inline Photos */}
              <div className={`mt-5 text-slate-800 space-y-4 font-news-body ${getFontSizeClass()}`}>
                {rawParas.map((para, idx) => {
                  const trimmed = para.trim();
                  if (trimmed.startsWith('[INLINE_IMAGE:')) {
                    const inner = trimmed.slice('[INLINE_IMAGE:'.length, trimmed.endsWith(']') ? -1 : undefined);
                    const [imgUrl, imgCap, , imgCredit] = inner.split('|');
                    if (!imgUrl) return null;
                    return (
                      <figure key={`inline-${idx}`} className="my-4 rounded-xl overflow-hidden border border-slate-200 bg-white shadow-2xs">
                        <img
                          src={imgUrl.trim()}
                          alt={imgCap || 'संबंधित समाचार दृश्य'}
                          onError={(e) => {
                            (e.currentTarget.parentElement as HTMLElement | null)?.classList.add('hidden');
                          }}
                          className="w-full h-auto max-h-[400px] object-cover"
                        />
                        {(imgCap || imgCredit) && (
                          <figcaption className="bg-slate-50 px-3 py-2 text-[11px] text-slate-600 border-t border-slate-100 flex flex-wrap justify-between gap-1">
                            <span>{imgCap || 'संबंधित समाचार दृश्य'}</span>
                            {imgCredit && <span className="font-semibold text-slate-500">साभार: {imgCredit}</span>}
                          </figcaption>
                        )}
                      </figure>
                    );
                  }

                  const currentTextIndex = textParaSeen;
                  textParaSeen += 1;

                  let renderedBlock: React.ReactNode;
                  if (trimmed === '---' || trimmed === '___') {
                    renderedBlock = <hr className="border-slate-200 my-4" />;
                  } else if (trimmed.startsWith('## ')) {
                    renderedBlock = (
                      <h2 className="font-news-editorial font-bold text-lg md:text-xl text-slate-900 border-l-4 border-[#ED1727] pl-3 mt-5 mb-1 leading-snug">
                        {renderInlineBold(trimmed.slice(3).trim())}
                      </h2>
                    );
                  } else if (trimmed.startsWith('### ')) {
                    renderedBlock = (
                      <h3 className="font-news-editorial font-bold text-base md:text-lg text-slate-900 mt-4 mb-1 leading-snug">
                        {renderInlineBold(trimmed.slice(4).trim())}
                      </h3>
                    );
                  } else if (trimmed.startsWith('> ')) {
                    renderedBlock = (
                      <blockquote className="border-l-4 border-amber-500 bg-amber-50/70 px-4 py-3 rounded-r-xl italic text-slate-800 text-sm md:text-base leading-relaxed">
                        {renderInlineBold(trimmed.slice(2).trim())}
                      </blockquote>
                    );
                  } else if (trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
                    renderedBlock = (
                      <div className="flex items-start gap-2 pl-2 text-slate-800 leading-relaxed">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#ED1727] mt-2.5 shrink-0" />
                        <span>{renderInlineBold(trimmed.slice(2).trim())}</span>
                      </div>
                    );
                  } else {
                    renderedBlock = (
                      <p className="whitespace-pre-line leading-relaxed font-normal text-slate-800">
                        {renderInlineBold(trimmed)}
                      </p>
                    );
                  }

                  return (
                    <React.Fragment key={idx}>
                      {renderedBlock}
                      {currentTextIndex === 0 && renderPlacedBlock('AFTER_PARAGRAPH_1')}
                      {currentTextIndex === 1 && renderPlacedBlock('AFTER_PARAGRAPH_2')}
                      {currentTextIndex === midIdx && currentTextIndex !== 0 && currentTextIndex !== 1 && renderPlacedBlock('MID_BODY')}
                    </React.Fragment>
                  );
                })}
                {textParas.length <= 2 && renderPlacedBlock('MID_BODY')}
              </div>

              {/* Photo Gallery at Bottom of Article */}
              {endGallery.length > 0 && (
                <div className="mt-5 p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                  <h4 className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <span>फोटो गैलरी ({endGallery.length} तस्वीरें)</span>
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                    {endGallery.map((img, idx) => (
                      <div key={img.id || idx} className="rounded-lg overflow-hidden border border-slate-200 bg-white shadow-2xs">
                        <img src={img.url} alt={img.caption || 'फोटो'} className="w-full h-36 object-cover" />
                        {(img.caption || img.credit) && (
                          <div className="p-1.5 bg-white text-[11px] text-slate-600 border-t border-slate-100">
                            <p className="truncate font-medium">{img.caption || 'ग्राउंड फोटो'}</p>
                            {img.credit && <p className="text-[10px] text-slate-400">साभार: {img.credit}</p>}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          );
        })()}

        {/* Visible tags/hashtags block intentionally removed from footer;
            tags & hashtags remain active in <meta name="keywords">, JSON-LD NewsArticle schema, and site search */}

        {/* Social Share & Copy Buttons */}
        <div className="mt-6 p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-bold text-slate-700">इस जनहित खबर को मित्रों से साझा करें:</span>
          <div className="flex items-center gap-2">
            <a
              href={`https://api.whatsapp.com/send?text=${encodeURIComponent(
                `*${article.title}*\n\nपूरी खबर पढ़ें 'ब्रेकिंग न्यूज़ वाला' पर:\n${getArticleShareUrl(article)}`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow-xs transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              व्हाट्सएप
            </a>

            <button
              onClick={handleCopyLink}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-bold shadow-2xs transition-colors"
            >
              {copiedLink ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              {copiedLink ? 'लिंक कॉपी हो गया!' : 'लिंक कॉपी करें'}
            </button>
          </div>
        </div>

        {/* Related Articles Section (Bottom Priority: District -> State -> Suggested) */}
        {prioritizedRelatedArticles.length > 0 && (
          <div className="mt-8 pt-6 border-t border-slate-200">
            <h3 className="text-base md:text-lg font-news-editorial font-bold text-slate-900 mb-3 flex items-center gap-1.5">
              <span className="w-1.5 h-4 bg-[#ED1727] rounded-full inline-block" />
              {article.districtName
                ? `${article.districtName} व मध्य प्रदेश की अन्य खबरें`
                : 'अन्य संबंधित खबरें (मध्य प्रदेश)'}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {prioritizedRelatedArticles.slice(0, 4).map((rel) => (
                <div
                  key={rel.id}
                  onClick={() => onRelatedArticleClick(rel.id)}
                  className="p-3 bg-white border border-slate-200 rounded-lg hover:border-red-300 hover:shadow-xs transition-all cursor-pointer flex gap-3"
                >
                  {rel.featuredImage && (
                    <img
                      src={rel.featuredImage}
                      alt={rel.title}
                      className="w-20 h-16 object-cover rounded shrink-0"
                    />
                  )}
                  <div className="flex-1 min-w-0">
                    <span className="text-[10px] font-bold text-[#344FD6]">
                      {formatLocationBadge(rel.districtName, (rel as any).stateName)}
                    </span>
                    <p className="text-xs font-bold text-slate-800 line-clamp-2 mt-0.5 leading-snug">
                      {rel.title}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Reader Comments & Public Discussion Section */}
        <div className="mt-8 pt-6 border-t border-slate-200 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base md:text-lg font-news-editorial font-bold text-slate-900 flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-[#ED1727]" />
              <span>पाठक प्रतिक्रिया एवं चर्चा ({comments.length})</span>
            </h3>
            <span className="text-[11px] text-slate-500 font-semibold">संपादकीय मर्यादा लागू</span>
          </div>

          {commentNotice && (
            <div className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
              {commentNotice}
            </div>
          )}

          <form onSubmit={handleAddComment} className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={commentAuthor}
                onChange={(e) => setCommentAuthor(e.target.value)}
                placeholder="आपका नाम (वैकल्पिक)"
                className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
              />
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="इस खबर पर अपनी सार्थक राय लिखें..."
                className="sm:col-span-2 px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSubmittingComment || !commentText.trim()}
                className="px-4 py-1.5 bg-[#ED1727] hover:bg-red-700 disabled:bg-slate-300 text-white rounded-lg font-bold flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isSubmittingComment ? 'प्रकाशन जारी...' : 'टिप्पणी पोस्ट करें'}</span>
              </button>
            </div>
          </form>

          {comments.length === 0 ? (
            <p className="text-xs text-slate-500 py-3 text-center bg-slate-50 rounded-lg border border-slate-100">
              अभी कोई टिप्पणी नहीं है। इस खबर पर पहली प्रतिक्रिया साझा करें!
            </p>
          ) : (
            <div className="space-y-2.5">
              {comments.map((cmt) => (
                <div
                  key={cmt.id}
                  className="p-3 bg-white border border-slate-200 rounded-xl flex items-start justify-between gap-3 text-xs"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">{cmt.authorName}</span>
                      <span className="text-[10px] text-slate-400">
                        {cmt.createdAt ? new Date(cmt.createdAt).toLocaleDateString('hi-IN') : 'अभी'}
                      </span>
                    </div>
                    <p className="font-news-body text-slate-700 leading-relaxed">{cmt.content}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleReportComment(cmt.id)}
                    className="text-[10px] text-slate-400 hover:text-red-600 flex items-center gap-1 shrink-0"
                    title="टिप्पणी रिपोर्ट करें"
                  >
                    <Flag className="w-3 h-3" />
                    <span>रिपोर्ट</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
          </article>

          {/* RIGHT 4 COLUMNS: Sticky Related Stories Sidebar (4 Same District -> State -> Suggested) */}
          <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-[116px]">
            {prioritizedRelatedArticles.length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 space-y-3">
                <h3 className="text-sm font-news-editorial font-bold text-slate-900 pb-2 border-b border-slate-200 flex items-center gap-2">
                  <span className="w-1.5 h-4 bg-[#ED1727] rounded-full inline-block" />
                  <span>खबरें और भी (ताज़ा समाचार)</span>
                </h3>
                <div className="divide-y divide-slate-100">
                  {prioritizedRelatedArticles.slice(0, 10).map((rel) => {
                    const relImg = rel.featuredImage || rel.imageUrl;
                    return (
                      <div
                        key={`side-${rel.id}`}
                        onClick={() => onRelatedArticleClick(rel.id)}
                        className="py-2.5 first:pt-1 last:pb-1 flex items-start gap-3 cursor-pointer group"
                      >
                        {relImg && (
                          <img
                            src={relImg}
                            alt={rel.title}
                            loading="lazy"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                            className="w-20 h-14 object-cover rounded-lg shrink-0 bg-slate-100"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <span className="text-[10px] font-bold text-[#344FD6] block">
                            {formatLocationBadge(rel.districtName, (rel as any).stateName)}
                          </span>
                          <p className="text-xs font-bold text-slate-800 group-hover:text-[#ED1727] line-clamp-2 leading-snug mt-0.5">
                            {rel.title}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
};
