import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Download,
  Share2,
  Smartphone,
  Square,
  RectangleVertical,
  Image as ImageIcon,
  CheckCircle2,
  Sparkles,
  Upload,
  Palette,
} from 'lucide-react';
import { GraphicRenderer } from '../../services/graphicRenderer';
import {
  WhatsAppCardFormat,
  WhatsAppBrandKey,
  WhatsAppTemplateStyle,
} from '../../types';

interface TemplatePreset {
  id: string;
  titleHi: string;
  subtitleHi: string;
  brand: WhatsAppBrandKey;
  style: WhatsAppTemplateStyle;
  defaultFormat: WhatsAppCardFormat;
  accentColor: string;
  headerBg: string;
  badgeText: string;
}

const WHATSAPP_READY_TEMPLATES: TemplatePreset[] = [
  {
    id: 'wa-tpl-bnw-classic',
    titleHi: 'ग्राउंड रिपोर्ट क्लासिक',
    subtitleHi: 'एकल खबर • स्पष्ट हेडलाइन व संवाददाता परिचय',
    brand: 'BNW',
    style: 'classic',
    defaultFormat: '4:5',
    accentColor: '#ED1727',
    headerBg: '#0F172A',
    badgeText: 'एकल खबर',
  },
  {
    id: 'wa-tpl-bnw-breaking',
    titleHi: 'बड़ी खबर अलर्ट कार्ड',
    subtitleHi: 'आपातकालीन व प्रमुख ताज़ा खबर हेतु प्रभावशाली लाल-पीला डिज़ाइन',
    brand: 'BNW',
    style: 'breaking',
    defaultFormat: '1:1',
    accentColor: '#FDE900',
    headerBg: '#B91C1C',
    badgeText: 'बड़ी खबर',
  },
  {
    id: 'wa-tpl-bnw-modern',
    titleHi: 'आधुनिक विश्लेषण बुलेटिन',
    subtitleHi: 'तथ्य, आंकड़े और शासन-प्रशासन की स्पष्ट रिपोर्ट',
    brand: 'BNW',
    style: 'modern',
    defaultFormat: '4:5',
    accentColor: '#2563EB',
    headerBg: '#1E3A8A',
    badgeText: 'विशेष रिपोर्ट',
  },
  {
    id: 'wa-tpl-bnw-story',
    titleHi: 'स्टोरी एवं स्टेटस कार्ड (9:16)',
    subtitleHi: 'व्हाट्सएप स्टेटस, इंस्टाग्राम स्टोरी व वर्टिकल साझा करने हेतु',
    brand: 'BNW',
    style: 'photo_story',
    defaultFormat: '9:16',
    accentColor: '#ED1727',
    headerBg: '#09090B',
    badgeText: 'स्टोरी विशेष',
  },
  {
    id: 'wa-tpl-kk-weekly',
    titleHi: 'खबरीदास साप्ताहिक विशेष',
    subtitleHi: 'खबरीदास की कलम लोगो सहित पंजीकृत साप्ताहिक कार्ड',
    brand: 'KHABRIDAS',
    style: 'weekly',
    defaultFormat: '4:5',
    accentColor: '#B45309',
    headerBg: '#7F1D1D',
    badgeText: 'साप्ताहिक विशेष',
  },
  {
    id: 'wa-tpl-kk-minimal',
    titleHi: 'खबरीदास स्वच्छ संपादकीय',
    subtitleHi: 'विचार, धर्म-समाज व संपादकीय संदेश हेतु न्यूनतम कार्ड',
    brand: 'KHABRIDAS',
    style: 'minimal',
    defaultFormat: '1:1',
    accentColor: '#0F172A',
    headerBg: '#FFFFFF',
    badgeText: 'साप्ताहिक विचार',
  },
];

const TOPIC_OPTIONS = [
  'मुख्य खबर',
  'शासन-प्रशासन',
  'व्यापार / बिज़नेस',
  'शहर / जिला',
  'संभाग विशेष',
  'धर्म-समाज-संस्था',
  'युवा-शिक्षा-अलर्ट',
  'खेल संसार',
  'संपादकीय',
  'बड़ी खबर',
];

const FORMAT_OPTIONS: Array<{
  id: WhatsAppCardFormat;
  label: string;
  sizeNote: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: '4:5', label: '4:5 पोर्ट्रेट', sizeNote: '1080 × 1350', icon: Smartphone },
  { id: '1:1', label: '1:1 वर्गाकार', sizeNote: '1080 × 1080', icon: Square },
  { id: '9:16', label: '9:16 स्टोरी', sizeNote: '1080 × 1920', icon: RectangleVertical },
];

export const WhatsAppEditionQuickPanel: React.FC = () => {
  const [brand, setBrand] = useState<WhatsAppBrandKey>('BNW');
  const [format, setFormat] = useState<WhatsAppCardFormat>('4:5');
  const [templateStyle, setTemplateStyle] = useState<WhatsAppTemplateStyle>('classic');
  const [activePresetId, setActivePresetId] = useState<string>('wa-tpl-bnw-classic');

  // Single-news editable fields
  const [topic, setTopic] = useState<string>('मुख्य खबर');
  const [editionTitle, setEditionTitle] = useState<string>('व्हाट्सएप एकल खबर संस्करण');
  const [district, setDistrict] = useState<string>('भोपाल');
  const [headline, setHeadline] = useState<string>(
    'मध्य प्रदेश में डिजिटल पत्रकारिता का नया विस्तार, हर जिले से सीधी व प्रामाणिक ग्राउंड रिपोर्ट'
  );
  const [subheadline, setSubheadline] = useState<string>(
    'स्थानीय जनहित के मुद्दों, प्रशासनिक फैसलों और ताज़ा अपडेट्स पर त्वरित कवरेज'
  );
  const [body, setBody] = useState<string>(
    'प्रदेश के सभी 55 जिलों में अब पाठकों तक हर बड़ी व महत्वपूर्ण खबर सीधे व्हाट्सएप संस्करण के माध्यम से पहुंचेगी। स्पष्ट शीर्षक, प्रामाणिक फोटो और सत्यापित तथ्य एक ही आकर्षक कार्ड में प्रस्तुत किए जाएंगे ताकि पाठक कम समय में संपूर्ण जानकारी प्राप्त कर सकें।'
  );
  const [reporterName, setReporterName] = useState<string>('प्रमुख संवाददाता');
  const [photoUrl, setPhotoUrl] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filteredPresets = WHATSAPP_READY_TEMPLATES.filter((p) => p.brand === brand);

  const applyPreset = (preset: TemplatePreset) => {
    setActivePresetId(preset.id);
    setBrand(preset.brand);
    setTemplateStyle(preset.style);
    setFormat(preset.defaultFormat);
    setEditionTitle(
      preset.brand === 'KHABRIDAS' ? 'खबरीदास साप्ताहिक संस्करण' : 'व्हाट्सएप एकल खबर संस्करण'
    );
  };

  const handleBrandSwitch = (nextBrand: WhatsAppBrandKey) => {
    setBrand(nextBrand);
    const firstMatch = WHATSAPP_READY_TEMPLATES.find((p) => p.brand === nextBrand);
    if (firstMatch) {
      setActivePresetId(firstMatch.id);
      setTemplateStyle(firstMatch.style);
      setEditionTitle(
        nextBrand === 'KHABRIDAS' ? 'खबरीदास साप्ताहिक संस्करण' : 'व्हाट्सएप एकल खबर संस्करण'
      );
    }
  };

  const renderCard = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    await GraphicRenderer.renderArticleClipping(canvas, {
      brand,
      templateStyle,
      format,
      category: topic,
      editionTitle,
      district,
      headline,
      subheadline,
      body,
      reporterName,
      reporterBadge: brand === 'KHABRIDAS' ? 'खबरीदास की कलम ब्यूरो' : 'ब्रेकिंग न्यूज़ वाला',
      photoUrl: photoUrl || undefined,
    });
  }, [brand, templateStyle, format, topic, editionTitle, district, headline, subheadline, body, reporterName, photoUrl]);

  useEffect(() => {
    renderCard();
  }, [renderCard]);

  const handleLocalPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const showNotice = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 3500);
  };

  const handleDownload = (mimeType: 'image/png' | 'image/jpeg') => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ext = mimeType === 'image/jpeg' ? 'jpg' : 'png';
    const brandSlug = brand === 'KHABRIDAS' ? 'khabridas' : 'breaking-news-wala';
    const dataUrl = canvas.toDataURL(mimeType, 0.95);
    const link = document.createElement('a');
    link.download = `${brandSlug}-whatsapp-${format.replace(':', 'x')}-${Date.now()}.${ext}`;
    link.href = dataUrl;
    link.click();
    showNotice(`व्हाट्सएप कार्ड (${ext.toUpperCase()}) सफलतापूर्वक डाउनलोड हो गया।`);
  };

  const handleShare = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const brandLabel = brand === 'KHABRIDAS' ? 'खबरीदास की कलम' : 'ब्रेकिंग न्यूज़ वाला';
      const file = new File([blob], `whatsapp-card-${format.replace(':', 'x')}.png`, {
        type: 'image/png',
      });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            title: `${brandLabel} — ${headline}`,
            text: `${brandLabel}: ${headline}`,
            files: [file],
          });
          showNotice('साझा करने की विंडो खुल गई।');
          return;
        } catch {
          // fallback below
        }
      }
      handleDownload('image/jpeg');
      showNotice('सीधा साझा उपलब्ध नहीं है; उच्च गुणवत्ता JPG डाउनलोड कर दी गई है।');
    }, 'image/png');
  };

  return (
    <div className="space-y-5">
      {/* Scope Banner: Pure Hindi */}
      <div className="rounded-2xl border border-emerald-200 bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 text-white p-4 sm:p-5 shadow-md flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[11px] font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>एकल खबर व्हाट्सएप संस्करण स्टूडियो</span>
          </div>
          <h3 className="text-base sm:text-lg font-black">
            ब्रेकिंग न्यूज़ वाला (मुख्य) व खबरीदास की कलम (साप्ताहिक सेगमेंट)
          </h3>
          <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
            ब्रेकिंग न्यूज़ वाला का प्रकाशन केवल व्हाट्सएप संस्करण (एकल खबर कार्ड) के रूप में <strong>4:5</strong>, <strong>1:1</strong> एवं <strong>9:16</strong> आकार में होगा। पूर्ण प्रिंट ई-पेपर केवल <strong>खबरीदास की कलम (साप्ताहिक समाचार पत्र)</strong> के लिए आरक्षित है।
          </p>
        </div>

        {/* Brand Segment Switcher */}
        <div className="flex flex-wrap items-center gap-2 bg-white/10 p-1.5 rounded-xl border border-white/15 shrink-0">
          <button
            type="button"
            onClick={() => handleBrandSwitch('BNW')}
            className={`px-3 py-2 rounded-lg text-xs font-extrabold flex items-center gap-2 transition-all cursor-pointer ${
              brand === 'BNW'
                ? 'bg-[#ED1727] text-white shadow-sm'
                : 'text-slate-200 hover:bg-white/10'
            }`}
          >
            <img
              src="/brand/bnw-logo-transparent.png"
              alt="ब्रेकिंग न्यूज़ वाला"
              className="h-5 w-auto object-contain bg-white rounded px-1 py-0.5"
            />
            <span>ब्रेकिंग न्यूज़ वाला</span>
          </button>

          <button
            type="button"
            onClick={() => handleBrandSwitch('KHABRIDAS')}
            className={`px-3 py-2 rounded-lg text-xs font-extrabold flex items-center gap-2 transition-all cursor-pointer ${
              brand === 'KHABRIDAS'
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : 'text-slate-200 hover:bg-white/10'
            }`}
          >
            <img
              src="/brand/khabridas-logo.png"
              alt="खबरीदास की कलम"
              className="h-5 w-auto object-contain bg-white rounded px-1 py-0.5"
            />
            <span>खबरीदास की कलम</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>{statusMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left Controls (7 cols) */}
        <div className="xl:col-span-7 space-y-4">
          {/* 1. Ready-to-Use Template Presets */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                <Palette className="w-4 h-4 text-red-600" />
                <span>तैयार टेम्पलेट चुनें ({brand === 'BNW' ? 'ब्रेकिंग न्यूज़ वाला' : 'खबरीदास की कलम'})</span>
              </h4>
              <span className="text-[11px] font-bold text-slate-500">
                एक क्लिक में लेआउट बदलें
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredPresets.map((preset) => {
                const isActive = activePresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className={`text-left p-3 rounded-xl border-2 transition-all cursor-pointer ${
                      isActive
                        ? 'border-red-600 bg-red-50/40 shadow-sm'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div
                      className="h-9 rounded-lg mb-2.5 px-2.5 flex items-center justify-between text-[10px] font-black"
                      style={{
                        backgroundColor: preset.headerBg,
                        color: preset.style === 'minimal' ? '#0F172A' : '#FFFFFF',
                        borderBottom: `3px solid ${preset.accentColor}`,
                      }}
                    >
                      <span className="truncate">{preset.titleHi}</span>
                      <span className="px-1.5 py-0.5 rounded bg-black/20 text-[9px] shrink-0">
                        {preset.defaultFormat}
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-900">{preset.titleHi}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                      {preset.subtitleHi}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Aspect Ratio Selector: 4:5, 1:1, 9:16 */}
            <div className="pt-2 border-t border-slate-100">
              <div className="text-[11px] font-bold text-slate-700 mb-2">
                आकार अनुपात चुनें:
              </div>
              <div className="grid grid-cols-3 gap-2">
                {FORMAT_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = format === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFormat(opt.id)}
                      className={`px-3 py-2.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center gap-0.5 ${
                        active
                          ? 'bg-emerald-600 border-emerald-700 text-white shadow-sm'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-black">
                        <Icon className="w-3.5 h-3.5" />
                        <span>{opt.label}</span>
                      </div>
                      <span
                        className={`text-[10px] font-bold ${
                          active ? 'text-emerald-100' : 'text-slate-400'
                        }`}
                      >
                        {opt.sizeNote} पिक्सल
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 2. Single News Content Editor */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3">
            <h4 className="text-xs font-black text-slate-900">
              एकल खबर विवरण भरें
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  विषय / श्रेणी
                </label>
                <select
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full text-xs px-2.5 py-2 border border-slate-300 rounded-lg bg-white text-slate-800 font-bold focus:outline-hidden focus:ring-1 focus:ring-emerald-600"
                >
                  {TOPIC_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  शहर / जिला
                </label>
                <input
                  type="text"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full text-xs px-2.5 py-2 border border-slate-300 rounded-lg text-slate-800 font-bold focus:outline-hidden focus:ring-1 focus:ring-emerald-600"
                  placeholder="जैसे: भोपाल"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  संवाददाता नाम
                </label>
                <input
                  type="text"
                  value={reporterName}
                  onChange={(e) => setReporterName(e.target.value)}
                  className="w-full text-xs px-2.5 py-2 border border-slate-300 rounded-lg text-slate-800 font-bold focus:outline-hidden focus:ring-1 focus:ring-emerald-600"
                  placeholder="संवाददाता का नाम"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                संस्करण पट्टी शीर्षक
              </label>
              <input
                type="text"
                value={editionTitle}
                onChange={(e) => setEditionTitle(e.target.value)}
                className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg text-slate-800 font-semibold focus:outline-hidden focus:ring-1 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                मुख्य शीर्षक
              </label>
              <textarea
                rows={2}
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg text-slate-900 font-bold focus:outline-hidden focus:ring-1 focus:ring-emerald-600"
                placeholder="प्रमुख खबर का सटीक शीर्षक लिखें..."
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                उपशीर्षक (वैकल्पिक)
              </label>
              <input
                type="text"
                value={subheadline}
                onChange={(e) => setSubheadline(e.target.value)}
                className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg text-slate-800 focus:outline-hidden focus:ring-1 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                संक्षिप्त समाचार विवरण
              </label>
              <textarea
                rows={4}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg text-slate-800 leading-relaxed focus:outline-hidden focus:ring-1 focus:ring-emerald-600"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-slate-600 flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-emerald-700" />
                <span>खबर की मुख्य फोटो (लिंक डालें या अपलोड करें)</span>
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  type="url"
                  value={photoUrl.startsWith('data:') ? '' : photoUrl}
                  onChange={(e) => setPhotoUrl(e.target.value)}
                  placeholder="फोटो का पता यहां पेस्ट करें..."
                  className="flex-1 min-w-[200px] text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-hidden focus:ring-1 focus:ring-emerald-600"
                />
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleLocalPhotoUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>फोटो अपलोड</span>
                </button>
                {photoUrl && (
                  <button
                    type="button"
                    onClick={() => setPhotoUrl('')}
                    className="px-3 py-2 bg-red-50 hover:bg-red-100 text-red-700 rounded-lg text-xs font-bold cursor-pointer"
                  >
                    फोटो हटाएं
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right Live Preview & Export (5 cols) */}
        <div className="xl:col-span-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3 sticky top-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-slate-900">
                लाइव कार्ड पूर्वावलोकन
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black">
                {format} • {brand === 'BNW' ? 'ब्रेकिंग न्यूज़ वाला' : 'खबरीदास की कलम'}
              </span>
            </div>

            <div className="bg-slate-100 rounded-xl border border-slate-200 p-3 flex items-center justify-center min-h-[380px]">
              <canvas
                ref={canvasRef}
                className="w-full h-auto max-h-[540px] object-contain rounded-lg shadow-lg border border-slate-200"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleDownload('image/jpeg')}
                className="px-3 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>जेपीजी डाउनलोड</span>
              </button>
              <button
                type="button"
                onClick={() => handleDownload('image/png')}
                className="px-3 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>पीएनजी डाउनलोड</span>
              </button>
              <button
                type="button"
                onClick={handleShare}
                className="px-3 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>व्हाट्सएप साझा</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
