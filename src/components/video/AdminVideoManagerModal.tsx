import React, { useState, useRef } from 'react';
import {
  X,
  Trash2,
  Video,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Plus,
  ListVideo,
  Upload,
  Play,
  MapPin,
  Clock,
  Star,
  Zap,
  User,
  Tag,
} from 'lucide-react';
import { VideoPost } from '../../types';
import { parseVideoUrl } from './videoEmbedHelper';
import { loadStoredVideoCategories, VIDEO_CATEGORIES_STORAGE_KEY } from './videoCategories';

interface AdminVideoManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  videoPosts: VideoPost[];
  onSaveVideoPost: (post: VideoPost) => void;
  onDeleteVideoPost: (postId: string) => void;
}

const MP_DISTRICTS_QUICK = [
  'भोपाल', 'इंदौर', 'जबलपुर', 'ग्वालियर', 'उज्जैन', 'सागर', 'रीवा', 'सतना', 'निवाड़ी', 'देवास', 'रतलाम', 'छिंदवाड़ा', 'मुरैना', 'विदिशा', 'सीहोर',
];

export const AdminVideoManagerModal: React.FC<AdminVideoManagerModalProps> = ({
  isOpen,
  onClose,
  videoPosts,
  onSaveVideoPost,
  onDeleteVideoPost,
}) => {
  const [activeTab, setActiveTab] = useState<'NEW' | 'LIST'>('NEW');

  // Form states
  const [urlInput, setUrlInput] = useState<string>('');
  const [platform, setPlatform] = useState<'FACEBOOK' | 'INSTAGRAM' | 'YOUTUBE'>('YOUTUBE');
  const [aspectRatio, setAspectRatio] = useState<'4:5' | '16:9' | '9:16'>('9:16');
  const [title, setTitle] = useState<string>('');
  const [caption, setCaption] = useState<string>('');
  const [category, setCategory] = useState<string>('मध्य प्रदेश');
  const [videoCategories, setVideoCategories] = useState<string[]>(() => loadStoredVideoCategories());
  const [newCategoryInput, setNewCategoryInput] = useState<string>('');
  const [district, setDistrict] = useState<string>('भोपाल');
  const [thumbnailUrl, setThumbnailUrl] = useState<string>('');
  const [reporterName, setReporterName] = useState<string>('एडमिन डेस्क');
  const [durationLabel, setDurationLabel] = useState<string>('');
  const [tagsInput, setTagsInput] = useState<string>('मध्य प्रदेश, वीडियो न्यूज़');
  const [isBreakingVideo, setIsBreakingVideo] = useState<boolean>(false);
  const [isFeaturedVideo, setIsFeaturedVideo] = useState<boolean>(false);
  const [displayOrder, setDisplayOrder] = useState<number>(1);
  const [status, setStatus] = useState<'PUBLISHED' | 'DRAFT'>('PUBLISHED');
  const [formError, setFormError] = useState<string | null>(null);
  const thumbFileRef = useRef<HTMLInputElement | null>(null);

  const [validationResult, setValidationResult] = useState<{
    tested: boolean;
    isValid: boolean;
    platform: string;
    embedUrl: string;
    errorMessage?: string;
  } | null>(null);

  if (!isOpen) return null;

  const platformHindi =
    platform === 'YOUTUBE' ? 'यूट्यूब' : platform === 'INSTAGRAM' ? 'इंस्टाग्राम' : 'फ़ेसबुक';

  const handleThumbFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setFormError('कृपया 4 एमबी से छोटी थंबनेल फ़ोटो चुनें।');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setThumbnailUrl(reader.result);
        setFormError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleValidateUrl = () => {
    setFormError(null);
    const parsed = parseVideoUrl(urlInput);
    if (parsed.isValid && ['FACEBOOK', 'INSTAGRAM', 'YOUTUBE'].includes(parsed.platform)) {
      setPlatform(parsed.platform as 'FACEBOOK' | 'INSTAGRAM' | 'YOUTUBE');
      if (parsed.platform === 'YOUTUBE' && !urlInput.toLowerCase().includes('/shorts/')) {
        setAspectRatio('16:9');
      } else if (parsed.platform === 'INSTAGRAM' || urlInput.toLowerCase().includes('/reel')) {
        setAspectRatio('9:16');
      }
    }
    setValidationResult({
      tested: true,
      isValid: parsed.isValid,
      platform: parsed.platform,
      embedUrl: parsed.embedUrl,
      errorMessage: parsed.errorMessage,
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = parseVideoUrl(urlInput);
    if (!parsed.isValid) {
      setValidationResult({
        tested: true,
        isValid: false,
        platform: parsed.platform,
        embedUrl: '',
        errorMessage: parsed.errorMessage,
      });
      return;
    }

    if (!title.trim()) {
      setFormError('कृपया वीडियो का शीर्षक दर्ज करें।');
      return;
    }

    const enrichedCaption = [
      isBreakingVideo ? 'ब्रेकिंग वीडियो' : '',
      isFeaturedVideo ? 'प्रमुख वीडियो' : '',
      durationLabel.trim() ? `अवधि: ${durationLabel.trim()}` : '',
      caption.trim(),
      tagsInput.trim() ? `टैग्स: ${tagsInput.trim()}` : '',
    ]
      .filter(Boolean)
      .join(' • ');

    const newPost: VideoPost = {
      id: `vid-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      title: title.trim(),
      caption: enrichedCaption || undefined,
      platform: platform || (parsed.platform as any),
      aspectRatio,
      url: urlInput.trim(),
      embedUrl: parsed.embedUrl,
      thumbnailUrl: thumbnailUrl.trim() || parsed.autoThumbnailUrl || undefined,
      category: category.trim(),
      districtId: district ? `dist-${district.toLowerCase()}` : undefined,
      displayOrder: isFeaturedVideo ? 0 : Number(displayOrder) || 1,
      status,
      createdAt: new Date().toISOString(),
      publishedAt: status === 'PUBLISHED' ? new Date().toISOString() : undefined,
      authorName: reporterName.trim() || 'एडमिन डेस्क',
      viewsCount: 0,
    };

    onSaveVideoPost(newPost);

    // Reset form
    setUrlInput('');
    setTitle('');
    setCaption('');
    setThumbnailUrl('');
    setDurationLabel('');
    setIsBreakingVideo(false);
    setIsFeaturedVideo(false);
    setFormError(null);
    setValidationResult(null);
    setActiveTab('LIST');
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="video-manager-modal-title"
    >
      <div className="bg-slate-900 border border-slate-700 w-full sm:max-w-2xl rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[94dvh] sm:max-h-[90dvh]">
        {/* Sticky Header */}
        <div className="shrink-0 bg-gradient-to-r from-slate-950 via-red-950/70 to-slate-950 px-4 py-3.5 border-b border-slate-800 flex items-start sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
            <div className="p-2 bg-red-600 rounded-xl text-white shrink-0 shadow">
              <Video className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0 flex-1">
              <h2
                id="video-manager-modal-title"
                className="text-sm sm:text-base font-black text-white leading-snug"
              >
                वीडियो लिंक प्रबंधन केंद्र
              </h2>
              <p className="text-[11px] text-slate-300 leading-snug mt-0.5">
                यूट्यूब, इंस्टाग्राम व फ़ेसबुक वीडियो कार्ड, प्रीव्यू व सभी प्रकाशन विवरण
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="बंद करें"
            className="p-2 rounded-full bg-slate-800/80 text-slate-200 hover:text-white hover:bg-slate-700 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Clean Numbered Tabs (Pure Hindi) */}
        <div className="shrink-0 bg-slate-950/80 px-4 py-2.5 border-b border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('NEW')}
            className={`px-3 py-2.5 rounded-xl border text-xs font-extrabold flex items-center justify-between gap-2 transition-all cursor-pointer ${
              activeTab === 'NEW'
                ? 'bg-red-600/20 border-red-500 text-red-100'
                : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
            }`}
          >
            <span className="flex items-center gap-2">
              <span
                className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center shrink-0 ${
                  activeTab === 'NEW' ? 'bg-red-600 text-white' : 'bg-slate-800 text-slate-300'
                }`}
              >
                1
              </span>
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>नया वीडियो जोड़ें</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('LIST')}
            className={`px-3 py-2.5 rounded-xl border text-xs font-extrabold flex items-center justify-between gap-2 transition-all cursor-pointer ${
              activeTab === 'LIST'
                ? 'bg-red-600/20 border-red-500 text-red-100'
                : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
            }`}
          >
            <span className="flex items-center gap-2">
              <span
                className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center shrink-0 ${
                  activeTab === 'LIST' ? 'bg-red-600 text-white' : 'bg-slate-800 text-slate-300'
                }`}
              >
                2
              </span>
              <ListVideo className="w-3.5 h-3.5 shrink-0" />
              <span>सक्रिय वीडियो सूची</span>
            </span>
            <span className="px-2 py-0.5 rounded-full bg-slate-800 text-[10px] text-slate-200 font-black">
              {videoPosts.length}
            </span>
          </button>
        </div>

        {/* Scrollable Form / List Body */}
        <form
          id="admin-video-manager-form"
          onSubmit={handleSave}
          className="flex-1 min-h-0 flex flex-col overflow-hidden"
        >
          <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
            {activeTab === 'NEW' ? (
              <>
                {formError && (
                  <div className="p-2.5 rounded-xl bg-red-950/70 border border-red-700 text-red-200 text-xs font-bold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                    <span>{formError}</span>
                  </div>
                )}

                {/* LIVE VIDEO CARD PREVIEW */}
                <div className="p-3 bg-slate-950 border border-slate-800 rounded-2xl space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-300">
                    <span>लाइव कार्ड प्रीव्यू</span>
                    <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-200 font-mono">
                      {aspectRatio}
                    </span>
                  </div>
                  <div
                    className={`relative mx-auto rounded-xl overflow-hidden bg-gradient-to-br from-slate-800 via-slate-900 to-red-950/80 border border-slate-700 ${
                      aspectRatio === '16:9'
                        ? 'aspect-video w-full max-w-sm'
                        : aspectRatio === '4:5'
                          ? 'aspect-[4/5] w-44'
                          : 'aspect-[9/16] w-36'
                    }`}
                  >
                    {thumbnailUrl && (
                      <img
                        src={thumbnailUrl}
                        alt="वीडियो कार्ड प्रीव्यू"
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/45 flex flex-col justify-between p-2">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black bg-red-600 text-white">
                          {platformHindi}
                        </span>
                        {isBreakingVideo && (
                          <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black bg-amber-400 text-slate-950">
                            ब्रेकिंग
                          </span>
                        )}
                      </div>
                      <div className="w-9 h-9 rounded-full bg-red-600/95 text-white flex items-center justify-center mx-auto shadow-lg ring-2 ring-white/30">
                        <Play className="w-4 h-4 fill-current ml-0.5" />
                      </div>
                      <div className="space-y-0.5">
                        {durationLabel.trim() && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 bg-black/75 text-white text-[9px] font-mono rounded">
                            <Clock className="w-2.5 h-2.5" />
                            {durationLabel}
                          </span>
                        )}
                        <p className="text-[10px] font-bold text-white line-clamp-2 leading-tight">
                          {title.trim() || 'वीडियो शीर्षक यहाँ दिखेगा'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 1. URL Input & Verify Button */}
                <div>
                  <label className="block text-xs font-bold text-slate-100 mb-1.5 leading-snug">
                    वीडियो वेब लिंक <span className="text-red-400">*</span>
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="url"
                      required
                      placeholder="यूट्यूब, इंस्टाग्राम रील या फ़ेसबुक वीडियो लिंक पेस्ट करें..."
                      value={urlInput}
                      onChange={(e) => {
                        const nextUrl = e.target.value;
                        setUrlInput(nextUrl);
                        setValidationResult(null);
                        const lower = nextUrl.toLowerCase();
                        if (lower.includes('facebook.com') || lower.includes('fb.watch')) {
                          setPlatform('FACEBOOK');
                        } else if (lower.includes('instagram.com') || lower.includes('instagr.am')) {
                          setPlatform('INSTAGRAM');
                        } else if (lower.includes('youtube.com') || lower.includes('youtu.be')) {
                          setPlatform('YOUTUBE');
                        }
                      }}
                      className="w-full sm:flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-red-500"
                    />
                    <button
                      type="button"
                      onClick={handleValidateUrl}
                      className="w-full sm:w-auto px-4 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-xs font-extrabold rounded-xl transition-colors shrink-0 cursor-pointer"
                    >
                      लिंक सत्यापित करें
                    </button>
                  </div>

                  {validationResult?.tested && (
                    <div
                      className={`mt-2 p-2.5 rounded-xl text-xs flex items-start gap-2 ${
                        validationResult.isValid
                          ? 'bg-emerald-950/60 border border-emerald-700 text-emerald-300'
                          : 'bg-red-950/60 border border-red-700 text-red-300'
                      }`}
                    >
                      {validationResult.isValid ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                          <span>वैध वीडियो लिंक पहचाना गया।</span>
                        </>
                      ) : (
                        <>
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
                          <span>{validationResult.errorMessage}</span>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* 2. Platform & Aspect Ratio */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-100 mb-1.5">
                      प्लेटफ़ॉर्म चुनें <span className="text-red-400">*</span>
                    </label>
                    <select
                      value={platform}
                      onChange={(e) => setPlatform(e.target.value as 'FACEBOOK' | 'INSTAGRAM' | 'YOUTUBE')}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs font-medium text-white focus:outline-none focus:border-red-500"
                    >
                      <option value="YOUTUBE">यूट्यूब वीडियो व शॉर्ट्स</option>
                      <option value="INSTAGRAM">इंस्टाग्राम रील्स व पोस्ट</option>
                      <option value="FACEBOOK">फ़ेसबुक वीडियो व रील्स</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-100 mb-1.5">
                      कार्ड अनुपात चुनें <span className="text-red-400">*</span>
                    </label>
                    <select
                      value={aspectRatio}
                      onChange={(e) => setAspectRatio(e.target.value as '4:5' | '16:9' | '9:16')}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs font-medium text-white focus:outline-none focus:border-red-500"
                    >
                      <option value="9:16">9:16 — लंबा रील कार्ड</option>
                      <option value="16:9">16:9 — चौड़ा वीडियो कार्ड</option>
                      <option value="4:5">4:5 — पोर्ट्रेट कार्ड</option>
                    </select>
                  </div>
                </div>

                {/* 3. Video Title */}
                <div>
                  <label className="block text-xs font-bold text-slate-100 mb-1.5">
                    वीडियो शीर्षक <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="उदा. भोपाल मेट्रो द्वितीय चरण ट्रायल रन कवरेज"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-red-500"
                  />
                </div>

                {/* 4. Caption / Description */}
                <div>
                  <label className="block text-xs font-bold text-slate-100 mb-1.5">
                    विवरण / कैप्शन
                  </label>
                  <textarea
                    rows={3}
                    placeholder="वीडियो समाचार का संक्षिप्त विवरण दर्ज करें..."
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-red-500 leading-relaxed"
                  />
                </div>

                {/* 5. Category & District */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-100 mb-1.5">श्रेणी (नयी कैटेगरी भी जोड़ सकते हैं)</label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-red-500"
                    >
                      {videoCategories.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                    <div className="mt-1.5 flex items-center gap-1.5">
                      <input
                        type="text"
                        placeholder="नई कैटेगरी जोड़ें (उदा. पॉलिटिकल पॉडकास्ट...)"
                        value={newCategoryInput}
                        onChange={(e) => setNewCategoryInput(e.target.value)}
                        className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-[11px] text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const trimmed = newCategoryInput.trim();
                          if (!trimmed) return;
                          const next = Array.from(new Set([...videoCategories, trimmed]));
                          setVideoCategories(next);
                          setCategory(trimmed);
                          setNewCategoryInput('');
                          try {
                            localStorage.setItem(VIDEO_CATEGORIES_STORAGE_KEY, JSON.stringify(next));
                          } catch {
                            // ignore
                          }
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black shrink-0 cursor-pointer"
                      >
                        + जोड़ें
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-100 mb-1.5 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-red-400" />
                      <span>ज़िला</span>
                    </label>
                    <input
                      type="text"
                      list="video-mp-districts"
                      placeholder="उदा. भोपाल / इंदौर"
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-red-500"
                    />
                    <datalist id="video-mp-districts">
                      {MP_DISTRICTS_QUICK.map((d) => (
                        <option key={d} value={d} />
                      ))}
                    </datalist>
                  </div>
                </div>

                {/* 6. Extra Elements: Reporter Credit + Duration + Tags */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-100 mb-1.5 flex items-center gap-1">
                      <User className="w-3.5 h-3.5 text-amber-400" />
                      <span>संवाददाता / स्रोत नाम</span>
                    </label>
                    <input
                      type="text"
                      value={reporterName}
                      onChange={(e) => setReporterName(e.target.value)}
                      placeholder="उदा. भोपाल ब्यूरो"
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-red-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-100 mb-1.5 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-emerald-400" />
                      <span>वीडियो अवधि (वैकल्पिक)</span>
                    </label>
                    <input
                      type="text"
                      value={durationLabel}
                      onChange={(e) => setDurationLabel(e.target.value)}
                      placeholder="उदा. 0:45 या 2:30"
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-red-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-100 mb-1.5 flex items-center gap-1">
                    <Tag className="w-3.5 h-3.5 text-indigo-400" />
                    <span>टैग्स व विषय</span>
                  </label>
                  <input
                    type="text"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    placeholder="उदा. भोपाल मेट्रो, मध्य प्रदेश, ताज़ा वीडियो"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-red-500"
                  />
                </div>

                {/* 7. Custom Thumbnail Upload OR URL */}
                <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-slate-100">
                      कस्टम थंबनेल फ़ोटो
                    </label>
                    <input
                      ref={thumbFileRef}
                      type="file"
                      accept="image/*"
                      onChange={handleThumbFile}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => thumbFileRef.current?.click()}
                      className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 rounded-lg text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>गैलरी से अपलोड करें</span>
                    </button>
                  </div>
                  <input
                    type="url"
                    placeholder="या कवर फ़ोटो का वेब लिंक पेस्ट करें..."
                    value={thumbnailUrl.startsWith('data:') ? '' : thumbnailUrl}
                    onChange={(e) => setThumbnailUrl(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-red-500"
                  />
                </div>

                {/* 8. Breaking & Featured Video Toggles */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="flex items-center justify-between gap-2 p-3 rounded-xl border border-red-800/70 bg-red-950/40 cursor-pointer">
                    <span className="flex items-center gap-2 text-xs font-bold text-red-200">
                      <Zap className="w-4 h-4 text-amber-400" />
                      <span>ब्रेकिंग वीडियो बैज</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={isBreakingVideo}
                      onChange={(e) => setIsBreakingVideo(e.target.checked)}
                      className="w-4 h-4 accent-red-600"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-2 p-3 rounded-xl border border-amber-700/70 bg-amber-950/30 cursor-pointer">
                    <span className="flex items-center gap-2 text-xs font-bold text-amber-200">
                      <Star className="w-4 h-4 text-amber-400" />
                      <span>शीर्ष पर प्रमुख रखें</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={isFeaturedVideo}
                      onChange={(e) => setIsFeaturedVideo(e.target.checked)}
                      className="w-4 h-4 accent-amber-500"
                    />
                  </label>
                </div>

                {/* 9. Display Order & Status */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-2">
                  <div>
                    <label className="block text-xs font-bold text-slate-100 mb-1.5">
                      प्रदर्शन क्रम संख्या
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={999}
                      value={displayOrder}
                      onChange={(e) => setDisplayOrder(parseInt(e.target.value, 10) || 1)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-red-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-100 mb-1.5">
                      प्रकाशन स्थिति
                    </label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as 'PUBLISHED' | 'DRAFT')}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-red-500"
                    >
                      <option value="PUBLISHED">प्रकाशित</option>
                      <option value="DRAFT">प्रारूप</option>
                    </select>
                  </div>
                </div>
              </>
            ) : (
              /* Tab 2: Existing Video Posts List */
              <div className="space-y-3 pb-2">
                {videoPosts.length === 0 ? (
                  <div className="text-center py-10 px-4 bg-slate-950/60 border border-slate-800 rounded-2xl space-y-2">
                    <ListVideo className="w-10 h-10 text-slate-600 mx-auto" />
                    <p className="text-xs font-bold text-slate-200">अभी कोई वीडियो लिंक नहीं जुड़ा है</p>
                    <p className="text-[11px] text-slate-400">
                      नया वीडियो जोड़ने के लिए ऊपर टैब 1 पर टच करें।
                    </p>
                  </div>
                ) : (
                  videoPosts.map((post) => (
                    <div
                      key={post.id}
                      className="p-3 bg-slate-950 border border-slate-800 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-black px-2 py-0.5 rounded bg-slate-800 text-slate-200">
                            {post.platform === 'YOUTUBE' ? 'यूट्यूब' : post.platform === 'INSTAGRAM' ? 'इंस्टाग्राम' : 'फ़ेसबुक'}
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-800">
                            {post.aspectRatio || '9:16'}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                              post.status === 'PUBLISHED'
                                ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                                : 'bg-amber-950 text-amber-400 border border-amber-800'
                            }`}
                          >
                            {post.status === 'PUBLISHED' ? 'प्रकाशित' : 'प्रारूप'}
                          </span>
                          {post.category && (
                            <span className="text-[10px] text-slate-400">• {post.category}</span>
                          )}
                        </div>
                        <h4 className="text-xs font-bold text-white leading-snug break-words">
                          {post.title}
                        </h4>
                        <p className="text-[10px] text-slate-400 truncate">{post.url}</p>
                      </div>

                      <div className="flex items-center justify-end gap-2 shrink-0">
                        <a
                          href={post.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>खोलें</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm(`क्या आप "${post.title}" को हटाना चाहते हैं?`)) {
                              onDeleteVideoPost(post.id);
                            }
                          }}
                          className="px-3 py-1.5 bg-red-950/70 hover:bg-red-900 border border-red-800/70 text-red-300 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>हटाएं</span>
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Sticky Footer */}
          <div className="shrink-0 bg-slate-950 border-t border-slate-800 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold transition-colors cursor-pointer"
            >
              {activeTab === 'NEW' ? 'रद्द करें' : 'बंद करें'}
            </button>
            {activeTab === 'NEW' && (
              <button
                type="submit"
                className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-black transition-colors shadow-lg cursor-pointer"
              >
                वीडियो लिंक सहेजें
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
