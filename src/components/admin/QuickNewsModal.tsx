import React, { useState, useRef } from 'react';
import {
  X,
  Upload,
  Image as ImageIcon,
  FileText,
  Sparkles,
  CheckCircle2,
  Send,
  Save,
  AlertCircle,
  Bold,
  Heading2,
  List,
  Quote,
  Zap,
  ChevronDown,
  ChevronUp,
  Flame,
  MapPin,
  Clock,
} from 'lucide-react';
import { ArticleDetail, ArticlePriority, CategoryItem, DistrictItem } from '../../types';
import { parseMasterNewsScript } from '../../utils/masterInputParser';

interface QuickNewsModalProps {
  isOpen: boolean;
  onClose: () => void;
  variant?: 'home' | 'taza';
  categories: CategoryItem[];
  districts: DistrictItem[];
  authorName?: string;
  onPublishDirect: (article: Partial<ArticleDetail>) => Promise<void> | void;
  onSaveToReview: (article: Partial<ArticleDetail>) => Promise<void> | void;
}

const STATES_LIST = ['मध्य प्रदेश', 'छत्तीसगढ़', 'उत्तर प्रदेश', 'राजस्थान', 'राष्ट्रीय'];

export const QuickNewsModal: React.FC<QuickNewsModalProps> = ({
  isOpen,
  onClose,
  variant = 'home',
  categories,
  districts,
  authorName = 'मास्टर एडमिन डेस्क',
  onPublishDirect,
  onSaveToReview,
}) => {
  const isTaza = variant === 'taza';

  const [title, setTitle] = useState('');
  const [subheadline, setSubheadline] = useState('');
  const [featuredImage, setFeaturedImage] = useState('');
  const [imageCaption, setImageCaption] = useState('');
  const [imageCredit, setImageCredit] = useState('ब्रेकिंग न्यूज़ वाला ब्यूरो');
  const [stateName, setStateName] = useState('मध्य प्रदेश');
  const [districtId, setDistrictId] = useState('dist-bhopal');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || 'cat-mp');
  const [content, setContent] = useState('');
  const [officialStatement, setOfficialStatement] = useState('');
  const [tagsInput, setTagsInput] = useState('मध्य प्रदेश, ताज़ा खबर');
  const [hashtagsInput, setHashtagsInput] = useState('#ब्रेकिंगन्यूज़वाला #मध्यप्रदेश');
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDescription, setSeoDescription] = useState('');
  const [priority, setPriority] = useState<ArticlePriority>(isTaza ? 'HIGH' : 'NORMAL');
  const [isBreaking, setIsBreaking] = useState(isTaza);

  const [showMasterInput, setShowMasterInput] = useState(false);
  const [masterInputText, setMasterInputText] = useState('');
  const [masterFeedback, setMasterFeedback] = useState<string | null>(null);
  const [showSeoSection, setShowSeoSection] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  if (!isOpen) return null;

  const selectedDistrict = districts.find((d) => d.id === districtId);
  const selectedCategory = categories.find((c) => c.id === categoryId);

  const resetForm = () => {
    setTitle('');
    setSubheadline('');
    setFeaturedImage('');
    setImageCaption('');
    setImageCredit('ब्रेकिंग न्यूज़ वाला ब्यूरो');
    setStateName('मध्य प्रदेश');
    setDistrictId('dist-bhopal');
    setCategoryId(categories[0]?.id || 'cat-mp');
    setContent('');
    setOfficialStatement('');
    setTagsInput('मध्य प्रदेश, ताज़ा खबर');
    setHashtagsInput('#ब्रेकिंगन्यूज़वाला #मध्यप्रदेश');
    setSeoTitle('');
    setSeoDescription('');
    setPriority(isTaza ? 'HIGH' : 'NORMAL');
    setIsBreaking(isTaza);
    setMasterInputText('');
    setMasterFeedback(null);
    setErrorMsg(null);
  };

  const applyMasterScript = (raw: string) => {
    if (!raw.trim()) return;
    const parsed = parseMasterNewsScript(raw);
    if (parsed.headline) setTitle(parsed.headline);
    if (parsed.subheadline) setSubheadline(parsed.subheadline);
    if (parsed.content) setContent(parsed.content);
    if (parsed.officialStatement) setOfficialStatement(parsed.officialStatement);
    if (parsed.tags?.length) setTagsInput(parsed.tags.join(', '));
    if (parsed.hashtags?.length) setHashtagsInput(parsed.hashtags.join(' '));
    if (parsed.seoTitle) setSeoTitle(parsed.seoTitle);
    if (parsed.seoDescription) setSeoDescription(parsed.seoDescription);
    setMasterFeedback(`✓ ${parsed.filledFields.length} फ़ील्ड स्वतः भर गए`);
  };

  const handleImageFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setErrorMsg('कृपया 4 एमबी से छोटी फ़ोटो अपलोड करें।');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFeaturedImage(reader.result);
        setErrorMsg(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const insertFormat = (prefix: string, suffix: string) => {
    const el = textareaRef.current;
    if (!el) {
      setContent((prev) => `${prev}${prefix}${suffix}`);
      return;
    }
    const start = el.selectionStart || 0;
    const end = el.selectionEnd || 0;
    const selected = content.slice(start, end);
    const updated = `${content.slice(0, start)}${prefix}${selected}${suffix}${content.slice(end)}`;
    setContent(updated);
    window.setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + prefix.length, end + prefix.length);
    }, 0);
  };

  const buildPayload = (): Partial<ArticleDetail> | null => {
    if (!title.trim()) {
      setErrorMsg('कृपया समाचार का मुख्य शीर्षक दर्ज करें।');
      return null;
    }
    if (!content.trim() || content.trim().length < 15) {
      setErrorMsg('कृपया समाचार का विवरण (कम से कम 15 अक्षर) दर्ज करें।');
      return null;
    }

    const tags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const hashtags = hashtagsInput
      .split(/[\s,]+/)
      .map((h) => h.trim())
      .filter(Boolean)
      .map((h) => (h.startsWith('#') ? h : `#${h}`));

    return {
      title: title.trim(),
      subheadline: subheadline.trim() || undefined,
      summary: subheadline.trim() || content.trim().slice(0, 160),
      content: content.trim(),
      featuredImage: featuredImage.trim() || undefined,
      imageUrl: featuredImage.trim() || undefined,
      imageCaption: imageCaption.trim() || undefined,
      imageCredit: imageCredit.trim() || undefined,
      stateName,
      districtId: districtId === 'NONE' ? '' : districtId,
      districtName: districtId === 'NONE' ? 'मध्य प्रदेश' : selectedDistrict?.nameHi || 'भोपाल',
      categoryId,
      categoryName: selectedCategory?.nameHi || 'मध्य प्रदेश',
      officialStatement: officialStatement.trim() || undefined,
      tags: tags.length > 0 ? tags : ['मध्य प्रदेश', 'ताज़ा खबर'],
      hashtags: hashtags.length > 0 ? hashtags : undefined,
      seoTitle: seoTitle.trim() || title.trim().slice(0, 65),
      seoDescription: seoDescription.trim() || (subheadline.trim() || content.trim()).slice(0, 155),
      priority,
      isBreaking,
      authorName,
      createdAt: new Date().toISOString(),
    };
  };

  const handleSubmit = async (mode: 'PUBLISH' | 'REVIEW') => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const payload = buildPayload();
    if (!payload) return;

    setIsSubmitting(true);
    try {
      if (mode === 'PUBLISH') {
        await onPublishDirect(payload);
        setSuccessMsg('खबर सफलतापूर्वक लाइव प्रकाशित हो गई।');
      } else {
        await onSaveToReview(payload);
        setSuccessMsg('खबर समीक्षा कतार में भेज दी गई।');
      }
      resetForm();
      window.setTimeout(() => {
        setSuccessMsg(null);
        onClose();
      }, 900);
    } catch (err: any) {
      setErrorMsg(err?.message || 'खबर सहेजने में समस्या आई। कृपया पुनः प्रयास करें।');
    } finally {
      setIsSubmitting(false);
    }
  };

  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-news-modal-title"
    >
      <div
        className={`w-full sm:max-w-2xl rounded-t-3xl sm:rounded-2xl shadow-2xl border flex flex-col max-h-[94dvh] sm:max-h-[90dvh] overflow-hidden ${
          isTaza ? 'bg-slate-950 border-orange-500/40 text-white' : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        {/* DISTINCT HEADER: Taza (Fiery Orange Card Composer) vs Home (Editorial Desk Composer) */}
        <div
          className={`shrink-0 px-4 py-3.5 flex items-center justify-between gap-2 border-b ${
            isTaza
              ? 'bg-gradient-to-r from-[#ED1727] via-orange-600 to-amber-500 text-white border-orange-400/40'
              : 'bg-gradient-to-r from-slate-950 via-slate-900 to-red-950 text-white border-slate-800'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow ${
                isTaza ? 'bg-white text-[#ED1727]' : 'bg-[#ED1727] text-white'
              }`}
            >
              {isTaza ? <Flame className="w-5 h-5" /> : <FileText className="w-4.5 h-4.5" />}
            </div>
            <div className="min-w-0">
              <h2
                id="quick-news-modal-title"
                className="text-sm sm:text-base font-black text-white truncate"
              >
                {isTaza ? 'ताज़ा फ़ीड कार्ड जोड़ें' : 'मुख्य होम समाचार जोड़ें'}
              </h2>
              <p className="text-[11px] text-white/90 truncate">
                {isTaza
                  ? 'स्वाइप कार्ड के लिए त्वरित शीर्षक, फ़ोटो व संक्षिप्त सारांश'
                  : 'होम पेज के लिए पूर्ण संपादकीय लेख, फ़ोटो व विवरण'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="बंद करें"
            className="p-2 rounded-full bg-black/20 hover:bg-black/35 text-white shrink-0 cursor-pointer transition-colors"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-4">
          {/* Status Notices */}
          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-300 rounded-xl text-xs font-bold text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <span>{errorMsg}</span>
            </div>
          )}
          {successMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-xl text-xs font-bold text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* TAZA VARIANT: Live Vertical Swipe Card Preview */}
          {isTaza && (
            <div className="bg-white text-slate-900 rounded-2xl overflow-hidden border border-orange-400/50 shadow-lg">
              <div className="relative h-36 bg-gradient-to-br from-slate-900 via-red-950 to-slate-900 overflow-hidden">
                {featuredImage ? (
                  <img
                    src={featuredImage}
                    alt="ताज़ा कार्ड प्रीव्यू"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-white/70 gap-1">
                    <ImageIcon className="w-7 h-7" />
                    <span className="text-[11px] font-bold">ताज़ा कार्ड थंबनेल प्रीव्यू</span>
                  </div>
                )}
                <div className="absolute top-2 left-2 flex items-center gap-1.5">
                  <span className="px-2 py-0.5 bg-[#ED1727] text-white text-[10px] font-black rounded-full">
                    {selectedCategory?.nameHi || 'ताज़ा खबर'}
                  </span>
                  <span className="px-2 py-0.5 bg-black/70 text-white text-[10px] font-bold rounded-full flex items-center gap-1">
                    <MapPin className="w-2.5 h-2.5 text-amber-300" />
                    {districtId === 'NONE' ? 'मध्य प्रदेश' : selectedDistrict?.nameHi || 'भोपाल'}
                  </span>
                </div>
                <div className="absolute bottom-2 right-2 px-2 py-0.5 bg-black/70 text-white text-[10px] font-bold rounded-full flex items-center gap-1">
                  <Clock className="w-2.5 h-2.5" />
                  <span>अभी-अभी</span>
                </div>
              </div>
              <div className="p-3 space-y-1">
                <p className="text-xs font-black text-slate-900 line-clamp-2 leading-snug">
                  {title.trim() || 'आपका ताज़ा समाचार शीर्षक यहाँ दिखाई देगा'}
                </p>
                <p className="text-[11px] text-slate-600 line-clamp-2 leading-relaxed">
                  {subheadline.trim() || content.trim() || 'संक्षिप्त विवरण यहाँ लाइव कार्ड के रूप में दिखेगा।'}
                </p>
              </div>
            </div>
          )}

          {/* HOME VARIANT: Optional Collapsible Master Input */}
          {!isTaza && (
            <div className="border border-amber-300 bg-amber-50/70 rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => setShowMasterInput((v) => !v)}
                className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-extrabold text-amber-950 cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>मास्टर इनपुट — पूरी स्क्रिप्ट से स्वतः भरें</span>
                </span>
                {showMasterInput ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {showMasterInput && (
                <div className="px-3.5 pb-3 space-y-2 border-t border-amber-200 pt-2.5">
                  <textarea
                    value={masterInputText}
                    onChange={(e) => setMasterInputText(e.target.value)}
                    rows={3}
                    placeholder="तैयार की गई पूरी खबर यहाँ पेस्ट करें..."
                    className="w-full text-xs p-2.5 border border-amber-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-emerald-700">
                      {masterFeedback || 'शीर्षक, उप-शीर्षक, विवरण व टैग्स स्वतः भर जाएंगे'}
                    </span>
                    <button
                      type="button"
                      onClick={() => applyMasterScript(masterInputText)}
                      disabled={!masterInputText.trim()}
                      className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-black rounded-lg cursor-pointer"
                    >
                      स्वतः भरें
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 1. Headline & Subheadline */}
          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className={`text-xs font-extrabold ${isTaza ? 'text-slate-100' : 'text-slate-800'}`}>
                  मुख्य शीर्षक <span className="text-red-500">*</span>
                </label>
                <span className={`text-[10px] font-mono ${isTaza ? 'text-slate-400' : 'text-slate-500'}`}>
                  {title.length} अक्षर
                </span>
              </div>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={isTaza ? 'तेज़ और सटीक ताज़ा शीर्षक लिखें...' : 'उदा. भोपाल: मेट्रो द्वितीय चरण का सफल ट्रायल रन संपन्न'}
                className={`w-full text-sm font-bold px-3 py-2.5 border rounded-xl focus:outline-none ${
                  isTaza
                    ? 'bg-slate-900 border-slate-700 text-white placeholder:text-slate-500 focus:border-orange-500'
                    : 'bg-slate-50 border-slate-300 text-slate-900 focus:bg-white focus:border-[#ED1727]'
                }`}
              />
            </div>

            <div>
              <label className={`block text-xs font-extrabold mb-1 ${isTaza ? 'text-slate-100' : 'text-slate-800'}`}>
                {isTaza ? 'कार्ड सार / उप-शीर्षक' : 'उप-शीर्षक'}
              </label>
              <input
                type="text"
                value={subheadline}
                onChange={(e) => setSubheadline(e.target.value)}
                placeholder={isTaza ? 'कार्ड पर दिखने वाली मुख्य लाइन...' : 'संक्षिप्त सारांश या दूसरी प्रमुख पंक्ति दर्ज करें...'}
                className={`w-full text-xs px-3 py-2.5 border rounded-xl focus:outline-none ${
                  isTaza
                    ? 'bg-slate-900 border-slate-700 text-white placeholder:text-slate-500 focus:border-orange-500'
                    : 'bg-slate-50 border-slate-300 text-slate-900 focus:bg-white focus:border-[#ED1727]'
                }`}
              />
            </div>
          </div>

          {/* 2. Thumbnail Upload / URL + Caption + Credit */}
          <div
            className={`p-3.5 border rounded-xl space-y-3 ${
              isTaza ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <label className={`text-xs font-extrabold flex items-center gap-1.5 ${isTaza ? 'text-white' : 'text-slate-800'}`}>
                <ImageIcon className={`w-4 h-4 ${isTaza ? 'text-orange-400' : 'text-[#ED1727]'}`} />
                <span>थंबनेल फ़ोटो</span>
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageFileSelect}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 cursor-pointer shrink-0 ${
                  isTaza ? 'bg-orange-500 hover:bg-orange-400 text-slate-950' : 'bg-slate-900 hover:bg-slate-800 text-white'
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>गैलरी से चुनें</span>
              </button>
            </div>

            <input
              type="url"
              value={featuredImage.startsWith('data:') ? '' : featuredImage}
              onChange={(e) => setFeaturedImage(e.target.value)}
              placeholder="या फ़ोटो लिंक पेस्ट करें..."
              className={`w-full text-xs px-3 py-2 border rounded-lg focus:outline-none ${
                isTaza
                  ? 'bg-slate-950 border-slate-700 text-white placeholder:text-slate-500 focus:border-orange-500'
                  : 'bg-white border-slate-300 text-slate-900 focus:border-[#ED1727]'
              }`}
            />

            {!isTaza && featuredImage && (
              <div className="relative rounded-xl overflow-hidden border border-slate-300 bg-slate-900 aspect-video max-h-44 mx-auto">
                <img src={featuredImage} alt="थंबनेल प्रीव्यू" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => setFeaturedImage('')}
                  className="absolute top-2 right-2 p-1.5 bg-black/70 hover:bg-black text-white rounded-full cursor-pointer"
                  aria-label="थंबनेल हटाएं"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className={`block text-[11px] font-bold mb-1 ${isTaza ? 'text-slate-300' : 'text-slate-700'}`}>
                  फ़ोटो कैप्शन
                </label>
                <input
                  type="text"
                  value={imageCaption}
                  onChange={(e) => setImageCaption(e.target.value)}
                  placeholder="फ़ोटो के नीचे दिखने वाला विवरण"
                  className={`w-full text-xs px-2.5 py-2 border rounded-lg focus:outline-none ${
                    isTaza
                      ? 'bg-slate-950 border-slate-700 text-white placeholder:text-slate-500'
                      : 'bg-white border-slate-300 text-slate-900'
                  }`}
                />
              </div>
              <div>
                <label className={`block text-[11px] font-bold mb-1 ${isTaza ? 'text-slate-300' : 'text-slate-700'}`}>
                  फ़ोटो क्रेडिट
                </label>
                <input
                  type="text"
                  value={imageCredit}
                  onChange={(e) => setImageCredit(e.target.value)}
                  placeholder="ब्रेकिंग न्यूज़ वाला ब्यूरो"
                  className={`w-full text-xs px-2.5 py-2 border rounded-lg focus:outline-none ${
                    isTaza
                      ? 'bg-slate-950 border-slate-700 text-white placeholder:text-slate-500'
                      : 'bg-white border-slate-300 text-slate-900'
                  }`}
                />
              </div>
            </div>
          </div>

          {/* 3. State / District / Category */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className={`block text-xs font-bold mb-1 ${isTaza ? 'text-slate-200' : 'text-slate-700'}`}>राज्य</label>
              <select
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                className={`w-full text-xs font-bold px-2.5 py-2.5 border rounded-xl ${
                  isTaza ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                }`}
              >
                {STATES_LIST.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={`block text-xs font-bold mb-1 ${isTaza ? 'text-slate-200' : 'text-slate-700'}`}>ज़िला</label>
              <select
                value={districtId}
                onChange={(e) => setDistrictId(e.target.value)}
                className={`w-full text-xs font-bold px-2.5 py-2.5 border rounded-xl ${
                  isTaza ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                }`}
              >
                <option value="NONE">पूरा राज्य</option>
                {districts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.nameHi}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={`block text-xs font-bold mb-1 ${isTaza ? 'text-slate-200' : 'text-slate-700'}`}>श्रेणी</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className={`w-full text-xs font-bold px-2.5 py-2.5 border rounded-xl ${
                  isTaza ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                }`}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nameHi}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 4. Body Content (Compact Flash 60-word hint for Taza vs Full Rich Editor for Home) */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className={`text-xs font-extrabold ${isTaza ? 'text-slate-100' : 'text-slate-800'}`}>
                {isTaza ? 'ताज़ा समाचार विवरण (संक्षिप्त)' : 'समाचार विवरण'} <span className="text-red-500">*</span>
              </label>
              <span className={`text-[10px] font-mono ${isTaza && wordCount > 80 ? 'text-amber-400' : isTaza ? 'text-slate-400' : 'text-slate-500'}`}>
                {wordCount} शब्द {isTaza ? '(आदर्श: 40–70)' : ''}
              </span>
            </div>

            {!isTaza && (
              <div className="flex flex-wrap items-center gap-1 p-1.5 bg-slate-100 border border-slate-300 border-b-0 rounded-t-xl text-slate-700">
                <button
                  type="button"
                  onClick={() => insertFormat('**', '**')}
                  className="p-1.5 bg-white hover:bg-slate-200 rounded-lg border border-slate-200 cursor-pointer"
                  title="बोल्ड"
                >
                  <Bold className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => insertFormat('\n## ', '')}
                  className="p-1.5 bg-white hover:bg-slate-200 rounded-lg border border-slate-200 cursor-pointer"
                  title="उप-शीर्षक"
                >
                  <Heading2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => insertFormat('\n- ', '')}
                  className="p-1.5 bg-white hover:bg-slate-200 rounded-lg border border-slate-200 cursor-pointer"
                  title="सूची"
                >
                  <List className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => insertFormat('\n> ', '')}
                  className="p-1.5 bg-white hover:bg-slate-200 rounded-lg border border-slate-200 cursor-pointer"
                  title="उद्धरण"
                >
                  <Quote className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <textarea
              ref={textareaRef}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={isTaza ? 4 : 6}
              placeholder={
                isTaza
                  ? 'स्वाइप कार्ड के लिए 2 से 4 सटीक पंक्तियों में पूरी खबर लिखें...'
                  : 'खबर का विस्तृत विवरण यहाँ लिखें...'
              }
              className={`w-full text-sm px-3 py-2.5 border focus:outline-none leading-relaxed ${
                isTaza
                  ? 'bg-slate-900 border-slate-700 text-white placeholder:text-slate-500 rounded-xl focus:border-orange-500'
                  : 'bg-white border-slate-300 text-slate-900 rounded-b-xl focus:border-[#ED1727]'
              }`}
            />
          </div>

          {/* 5. Official Statement & Tags (Full Home view or compact Tags on Taza) */}
          {!isTaza && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                प्रशासनिक / आधिकारिक बयान
              </label>
              <input
                type="text"
                value={officialStatement}
                onChange={(e) => setOfficialStatement(e.target.value)}
                placeholder="अधिकारी या प्रत्यक्षदर्शी का मुख्य बयान..."
                className="w-full text-xs px-3 py-2 border border-slate-300 rounded-xl bg-white focus:outline-none"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className={`block text-xs font-bold mb-1 ${isTaza ? 'text-slate-200' : 'text-slate-700'}`}>टैग्स</label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                className={`w-full text-xs px-3 py-2 border rounded-xl ${
                  isTaza ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                }`}
              />
            </div>
            <div>
              <label className={`block text-xs font-bold mb-1 ${isTaza ? 'text-slate-200' : 'text-slate-700'}`}>हैशटैग्स</label>
              <input
                type="text"
                value={hashtagsInput}
                onChange={(e) => setHashtagsInput(e.target.value)}
                className={`w-full text-xs px-3 py-2 border rounded-xl ${
                  isTaza ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                }`}
              />
            </div>
          </div>

          {/* 6. Breaking Toggle & Priority */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-stretch">
            <label
              className={`flex items-center justify-between gap-3 p-3 rounded-xl border cursor-pointer ${
                isTaza ? 'border-orange-500/40 bg-orange-950/40 text-orange-100' : 'border-red-200 bg-red-50/70 text-red-900'
              }`}
            >
              <span className="flex items-center gap-2 text-xs font-extrabold">
                <Zap className={`w-4 h-4 ${isTaza ? 'text-amber-400' : 'text-[#ED1727]'}`} />
                <span>ब्रेकिंग अलर्ट के रूप में चिह्नित करें</span>
              </span>
              <input
                type="checkbox"
                checked={isBreaking}
                onChange={(e) => setIsBreaking(e.target.checked)}
                className="w-4 h-4 accent-[#ED1727]"
              />
            </label>

            <div>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as ArticlePriority)}
                className={`w-full h-full text-xs font-bold px-3 py-2.5 border rounded-xl ${
                  isTaza ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                }`}
              >
                <option value="NORMAL">सामान्य प्राथमिकता</option>
                <option value="HIGH">उच्च प्राथमिकता</option>
                <option value="CRITICAL">तत्काल / ब्रेकिंग प्राथमिकता</option>
              </select>
            </div>
          </div>

          {/* 7. Optional SEO Section (Home Variant Only) */}
          {!isTaza && (
            <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50/60">
              <button
                type="button"
                onClick={() => setShowSeoSection((v) => !v)}
                className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-slate-700 cursor-pointer"
              >
                <span>खोज विवरण व मेटा शीर्षक (वैकल्पिक)</span>
                {showSeoSection ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {showSeoSection && (
                <div className="px-3.5 pb-3 pt-2 border-t border-slate-200 space-y-2.5">
                  <input
                    type="text"
                    value={seoTitle}
                    onChange={(e) => setSeoTitle(e.target.value)}
                    placeholder="खोज शीर्षक (60–65 अक्षर)"
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  />
                  <textarea
                    rows={2}
                    value={seoDescription}
                    onChange={(e) => setSeoDescription(e.target.value)}
                    placeholder="संक्षिप्त खोज विवरण (150–160 अक्षर)"
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        <div
          className={`shrink-0 border-t px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] flex flex-wrap items-center justify-between gap-2 ${
            isTaza ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'
          }`}
        >
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className={`px-3.5 py-2.5 border text-xs font-bold rounded-xl cursor-pointer ${
              isTaza
                ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
            }`}
          >
            रद्द करें
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleSubmit('REVIEW')}
              disabled={isSubmitting}
              className={`px-3.5 py-2.5 disabled:opacity-60 text-xs font-extrabold rounded-xl flex items-center gap-1.5 cursor-pointer ${
                isTaza
                  ? 'bg-slate-700 hover:bg-slate-600 text-white'
                  : 'bg-slate-900 hover:bg-slate-800 text-white'
              }`}
            >
              <Save className="w-3.5 h-3.5" />
              <span>समीक्षा कतार में</span>
            </button>
            <button
              type="button"
              onClick={() => handleSubmit('PUBLISH')}
              disabled={isSubmitting}
              className={`px-4 py-2.5 disabled:opacity-60 text-white text-xs font-black rounded-xl flex items-center gap-1.5 shadow-md cursor-pointer ${
                isTaza
                  ? 'bg-gradient-to-r from-[#ED1727] to-orange-500 hover:opacity-95'
                  : 'bg-[#ED1727] hover:bg-red-700'
              }`}
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isSubmitting ? 'सहेजा जा रहा...' : isTaza ? 'ताज़ा में लाइव करें' : 'अभी लाइव करें'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
