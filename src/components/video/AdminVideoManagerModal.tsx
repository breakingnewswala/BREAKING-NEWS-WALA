import React, { useState } from 'react';
import {
  X,
  Trash2,
  Video,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Plus,
  ListVideo,
} from 'lucide-react';
import { VideoPost } from '../../types';
import { parseVideoUrl } from './videoEmbedHelper';

interface AdminVideoManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  videoPosts: VideoPost[];
  onSaveVideoPost: (post: VideoPost) => void;
  onDeleteVideoPost: (postId: string) => void;
}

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
  const [district, setDistrict] = useState<string>('भोपाल');
  const [thumbnailUrl, setThumbnailUrl] = useState<string>('');
  const [displayOrder, setDisplayOrder] = useState<number>(1);
  const [status, setStatus] = useState<'PUBLISHED' | 'DRAFT'>('PUBLISHED');
  const [formError, setFormError] = useState<string | null>(null);

  const [validationResult, setValidationResult] = useState<{
    tested: boolean;
    isValid: boolean;
    platform: string;
    embedUrl: string;
    errorMessage?: string;
  } | null>(null);

  if (!isOpen) return null;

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
      setFormError('कृपया वीडियो का शीर्षक (Title) दर्ज करें।');
      return;
    }

    const newPost: VideoPost = {
      id: `vid-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      title: title.trim(),
      caption: caption.trim() || undefined,
      platform: platform || (parsed.platform as any),
      aspectRatio,
      url: urlInput.trim(),
      embedUrl: parsed.embedUrl,
      thumbnailUrl: thumbnailUrl.trim() || undefined,
      category: category.trim(),
      districtId: district ? `dist-${district.toLowerCase()}` : undefined,
      displayOrder: Number(displayOrder) || 1,
      status,
      createdAt: new Date().toISOString(),
      publishedAt: status === 'PUBLISHED' ? new Date().toISOString() : undefined,
      authorName: 'एडमिन डेस्क',
      viewsCount: 0,
    };

    onSaveVideoPost(newPost);

    // Reset form
    setUrlInput('');
    setTitle('');
    setCaption('');
    setThumbnailUrl('');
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
      <div className="bg-slate-900 border border-slate-700 w-full sm:max-w-2xl rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh] sm:max-h-[88dvh]">
        {/* Sticky Header */}
        <div className="shrink-0 bg-slate-950 px-4 py-3.5 border-b border-slate-800 flex items-start sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
            <div className="p-2 bg-red-600 rounded-xl text-white shrink-0">
              <Video className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <h2
                id="video-manager-modal-title"
                className="text-sm sm:text-base font-black text-white leading-snug"
              >
                वीडियो URL प्रबंधन
              </h2>
              <p className="text-[11px] text-slate-400 leading-snug mt-0.5">
                Facebook, Instagram एवं YouTube लिंक और कार्ड अनुपात (4:5, 16:9, 9:16) जोड़ें
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="बंद करें"
            className="p-2 rounded-full bg-slate-800/80 text-slate-300 hover:text-white hover:bg-slate-700 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Vertical / Clean Numbered Step Tabs (Mobile-Friendly, Zero Truncation) */}
        <div className="shrink-0 bg-slate-950/70 px-4 py-2.5 border-b border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('NEW')}
            className={`px-3 py-2 rounded-xl border text-xs font-extrabold flex items-center justify-between gap-2 transition-all cursor-pointer ${
              activeTab === 'NEW'
                ? 'bg-red-600/20 border-red-500 text-red-200'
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
              <span>नया वीडियो लिंक जोड़ें</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('LIST')}
            className={`px-3 py-2 rounded-xl border text-xs font-extrabold flex items-center justify-between gap-2 transition-all cursor-pointer ${
              activeTab === 'LIST'
                ? 'bg-red-600/20 border-red-500 text-red-200'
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
            <span className="px-1.5 py-0.5 rounded-full bg-slate-800 text-[10px] text-slate-200 font-black">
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

                {/* 1. URL Input & Verify Button (Stacks cleanly on narrow phones) */}
                <div>
                  <label className="block text-xs font-bold text-slate-200 mb-1.5 leading-snug">
                    Facebook / Instagram / YouTube वीडियो लिंक (URL) <span className="text-red-400">*</span>
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="url"
                      required
                      placeholder="https://youtube.com/... या instagram.com/reel/..."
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
                          <span>वैध {validationResult.platform} वीडियो लिंक पहचाना गया।</span>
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

                {/* 2. Platform & Aspect Ratio (Stacked on mobile so zero truncation) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-200 mb-1.5">
                      प्लेटफ़ॉर्म चुनें (Platform) <span className="text-red-400">*</span>
                    </label>
                    <select
                      value={platform}
                      onChange={(e) => setPlatform(e.target.value as 'FACEBOOK' | 'INSTAGRAM' | 'YOUTUBE')}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs font-medium text-white focus:outline-none focus:border-red-500"
                    >
                      <option value="YOUTUBE">YouTube (वीडियो / शॉर्ट्स)</option>
                      <option value="INSTAGRAM">Instagram (रील्स / पोस्ट)</option>
                      <option value="FACEBOOK">Facebook (वीडियो / रील्स)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-200 mb-1.5">
                      कार्ड अनुपात (Aspect Ratio) <span className="text-red-400">*</span>
                    </label>
                    <select
                      value={aspectRatio}
                      onChange={(e) => setAspectRatio(e.target.value as '4:5' | '16:9' | '9:16')}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs font-medium text-white focus:outline-none focus:border-red-500"
                    >
                      <option value="9:16">9:16 (रील्स / शॉर्ट्स - वर्टिकल)</option>
                      <option value="16:9">16:9 (वाइडस्क्रीन - लैंडस्केप)</option>
                      <option value="4:5">4:5 (पोर्ट्रेट सोशल कार्ड)</option>
                    </select>
                  </div>
                </div>

                {/* 3. Video Title */}
                <div>
                  <label className="block text-xs font-bold text-slate-200 mb-1.5">
                    वीडियो शीर्षक (Title / Headline) <span className="text-red-400">*</span>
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
                  <label className="block text-xs font-bold text-slate-200 mb-1.5">
                    विवरण / कैप्शन (वैकल्पिक)
                  </label>
                  <textarea
                    rows={3}
                    placeholder="समाचार का संक्षिप्त विवरण दर्ज करें..."
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-red-500 leading-relaxed"
                  />
                </div>

                {/* 5. Category & District */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-200 mb-1.5">
                      श्रेणी (Category)
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-red-500"
                    >
                      <option value="मध्य प्रदेश">मध्य प्रदेश</option>
                      <option value="राजनीति">राजनीति</option>
                      <option value="अपराध">अपराध</option>
                      <option value="व्यापार">व्यापार</option>
                      <option value="खेल">खेल</option>
                      <option value="पर्यटन">पर्यटन</option>
                      <option value="धर्म-संस्कृति">धर्म-संस्कृति</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-200 mb-1.5">
                      ज़िला (District)
                    </label>
                    <input
                      type="text"
                      placeholder="उदा. भोपाल / इंदौर"
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-red-500"
                    />
                  </div>
                </div>

                {/* 6. Custom Thumbnail URL + Live Preview */}
                <div>
                  <label className="block text-xs font-bold text-slate-200 mb-1.5">
                    कस्टम थंबनेल फोटो URL (वैकल्पिक)
                  </label>
                  <input
                    type="url"
                    placeholder="https://... (यदि कवर फोटो उपलब्ध हो)"
                    value={thumbnailUrl}
                    onChange={(e) => setThumbnailUrl(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-red-500"
                  />
                  {thumbnailUrl.trim() && (
                    <div className="mt-2 rounded-xl overflow-hidden border border-slate-700 bg-slate-950 aspect-video max-h-36">
                      <img
                        src={thumbnailUrl}
                        alt="थंबनेल प्रीव्यू"
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    </div>
                  )}
                </div>

                {/* 7. Display Order & Status */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-2">
                  <div>
                    <label className="block text-xs font-bold text-slate-200 mb-1.5">
                      प्रदर्शन क्रम (Display Order)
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
                    <label className="block text-xs font-bold text-slate-200 mb-1.5">
                      प्रकाशन स्थिति (Status)
                    </label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as 'PUBLISHED' | 'DRAFT')}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-red-500"
                    >
                      <option value="PUBLISHED">प्रकाशित (PUBLISHED)</option>
                      <option value="DRAFT">ड्राफ्ट (DRAFT)</option>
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
                    <p className="text-xs font-bold text-slate-300">अभी कोई वीडियो लिंक नहीं जुड़ा है</p>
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
                            {post.platform}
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
                            {post.status}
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
                          title="लिंक खोलें"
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
                          title="हटाएं"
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

          {/* Sticky Footer (Always clear above Android navigation bar) */}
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
