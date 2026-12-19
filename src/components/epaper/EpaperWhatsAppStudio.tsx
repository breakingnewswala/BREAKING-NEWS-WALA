/**
 * BREAKING NEWS WALA — WhatsApp Edition Generator & News Cards Studio (STEP 8)
 * 
 * Production-ready, dedicated WhatsApp Edition Studio providing:
 * 1. Multi-Story WhatsApp Edition Package Generation (1:1 & 4:5 formats).
 * 2. News Selection Desk with strict server-side eligibility (approved/published only) and reporter isolation.
 * 3. Daily quota tracker with IST midnight reset indicator, concurrency protection, and zero deduction on failed attempts.
 * 4. High-resolution canvas renderer with Devanagari typography, anti-overflow shaping, and elegant missing-image fallback.
 * 5. Single card regeneration without altering rest of edition package.
 * 6. User-controlled download (PNG/JPG) and Web Share API (navigator.share) sharing workflow.
 * 7. History of generated editions and private storage download security.
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Share2,
  Download,
  RefreshCw,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  Clock,
  ArrowUp,
  ArrowDown,
  Trash2,
  Plus,
  Layers,
  Sparkles,
  Smartphone,
  Square,
  RectangleVertical,
  Search,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  FileText,
} from 'lucide-react';
import { apiClient, getStoredUser } from '../../services/apiClient';
import { GraphicRenderer } from '../../services/graphicRenderer';
import { resolveClippingHeaderFooterAttribution } from '../../utils/clippingAttribution';
import {
  WhatsAppCardFormat,
  WhatsAppBrandKey,
  WhatsAppTemplateStyle,
  WhatsAppEligibleArticleItem,
  EpaperWhatsAppEditionPackageDoc,
  EpaperWhatsAppEditionCardItem,
  EpaperWhatsAppQuotaResponse,
} from '../../types';

interface EpaperWhatsAppStudioProps {
  reporterId?: string;
  onClose?: () => void;
  isAdminMode?: boolean;
}

export const EpaperWhatsAppStudio: React.FC<EpaperWhatsAppStudioProps> = ({
  reporterId,
  onClose,
  isAdminMode = false,
}) => {
  // 1. Quota & State
  const [quota, setQuota] = useState<EpaperWhatsAppQuotaResponse | null>(null);
  const [loadingQuota, setLoadingQuota] = useState<boolean>(true);

  // 2. Eligible Articles & Filters
  const [eligibleArticles, setEligibleArticles] = useState<WhatsAppEligibleArticleItem[]>([]);
  const [loadingArticles, setLoadingArticles] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedDistrict, setSelectedDistrict] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  // 3. Multi-Story Selection & Modes
  const [studioMode, setStudioMode] = useState<'stories' | 'raw_script'>('stories');
  const [brand, setBrand] = useState<WhatsAppBrandKey>('BNW');
  const [templateStyle, setTemplateStyle] = useState<WhatsAppTemplateStyle>('classic');
  const [selectedStories, setSelectedStories] = useState<WhatsAppEligibleArticleItem[]>([]);
  const [editionTitle, setEditionTitle] = useState<string>('व्हाट्सएप एकल खबर बुलेटिन');
  const [cardFormat, setCardFormat] = useState<WhatsAppCardFormat>('4:5');
  const [activePreviewIndex, setActivePreviewIndex] = useState<number>(0);

  // Raw Script & Multi-Photo Input States
  const [rawHeadline, setRawHeadline] = useState<string>('');
  const [rawScript, setRawScript] = useState<string>('');
  const [rawDistrict, setRawDistrict] = useState<string>('भोपाल');
  const [rawCategory, setRawCategory] = useState<string>('STATE');
  const [rawPhotos, setRawPhotos] = useState<string[]>([]);
  const [rawPhotoInput, setRawPhotoInput] = useState<string>('');
  const [rawIsGenerating, setRawIsGenerating] = useState<boolean>(false);
  const [rawAiAnalyzing, setRawAiAnalyzing] = useState<boolean>(false);

  // 4. Generation & Actions
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [isRegenerating, setIsRegenerating] = useState<boolean>(false);
  const [generatedPackage, setGeneratedPackage] = useState<EpaperWhatsAppEditionPackageDoc | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  // 5. History
  const [historyPackages, setHistoryPackages] = useState<EpaperWhatsAppEditionPackageDoc[]>([]);
  const [loadingHistory, setLoadingHistory] = useState<boolean>(false);

  // 6. Canvas Ref for Live Preview
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Load Quota
  const loadQuota = useCallback(async () => {
    setLoadingQuota(true);
    try {
      if (reporterId && isAdminMode) {
        const q = await apiClient.epaper.getReporterWhatsAppQuota(reporterId);
        setQuota(q);
      } else {
        const q = await apiClient.epaper.getWhatsAppQuota();
        setQuota(q);
      }
    } catch (err: any) {
      console.warn('[EpaperWhatsAppStudio] Quota load error:', err.message);
    } finally {
      setLoadingQuota(false);
    }
  }, [reporterId, isAdminMode]);

  // Load Eligible Articles
  const loadEligibleArticles = useCallback(async () => {
    setLoadingArticles(true);
    try {
      const res = await apiClient.epaper.getWhatsAppEligibleArticles({
        search: searchQuery || undefined,
        district: selectedDistrict !== 'all' ? selectedDistrict : undefined,
        category: selectedCategory !== 'all' ? selectedCategory : undefined,
        reporterId: reporterId && isAdminMode ? reporterId : undefined,
      });
      setEligibleArticles(res.items || []);
    } catch (err: any) {
      console.warn('[EpaperWhatsAppStudio] Articles load error:', err.message);
    } finally {
      setLoadingArticles(false);
    }
  }, [searchQuery, selectedDistrict, selectedCategory, reporterId, isAdminMode]);

  // Load History
  const loadHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const list = await apiClient.epaper.getWhatsAppEditionPackages({
        reporterId: reporterId && isAdminMode ? reporterId : undefined,
      });
      setHistoryPackages(list || []);
    } catch (err: any) {
      console.warn('[EpaperWhatsAppStudio] History load error:', err.message);
    } finally {
      setLoadingHistory(false);
    }
  }, [reporterId, isAdminMode]);

  useEffect(() => {
    loadQuota();
    loadEligibleArticles();
    loadHistory();
  }, [loadQuota, loadEligibleArticles, loadHistory]);

  // Handle Live Canvas Rendering for the Focused Story
  const renderPreview = useCallback(async () => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;

    if (studioMode === 'raw_script') {
      try {
        await GraphicRenderer.renderArticleClipping(canvas, {
          headline: rawHeadline || 'कच्ची स्क्रिप्ट समाचार शीर्षक',
          body: rawScript || 'संपादक अथवा संवाददाता द्वारा दर्ज की गई कच्ची स्क्रिप्ट यहाँ प्रदर्शित होगी...',
          reporterName: 'अधिकृत संवाददाता',
          reporterBadge: brand === 'KHABRIDAS' ? 'खबरीदास ब्यूरो' : 'ब्रेकिंग न्यूज़ वाला',
          photoUrl: rawPhotos[0] || undefined,
          district: rawDistrict || 'मध्य प्रदेश',
          category: rawCategory || undefined,
          editionTitle: editionTitle || (brand === 'KHABRIDAS' ? 'खबरीदास साप्ताहिक संस्करण' : 'व्हाट्सएप एकल खबर बुलेटिन'),
          format: cardFormat,
          brand,
          templateStyle,
        });
      } catch (err) {
        console.warn('[EpaperWhatsAppStudio] Canvas preview render failed:', err);
      }
      return;
    }

    const currentStory = selectedStories[activePreviewIndex];
    if (!currentStory) {
      // Clear canvas if no story selected
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      return;
    }

    const storedUser = getStoredUser();
    const effectiveUser = reporterId && !isAdminMode
      ? { id: reporterId, role: 'REPORTER', fullName: storedUser?.fullName }
      : storedUser;
    const attribution = resolveClippingHeaderFooterAttribution({
      story: {
        id: currentStory.id,
        reporterId: currentStory.reporterId || currentStory.authorId,
        authorId: currentStory.authorId || currentStory.reporterId,
        reporterName: currentStory.reporterName || currentStory.authorName,
        authorName: currentStory.authorName || currentStory.reporterName,
        reporterBadge: currentStory.reporterBadge,
        districtName: currentStory.districtName || currentStory.district,
      },
      currentUser: isAdminMode ? { role: 'MASTER_ADMIN' } : effectiveUser,
      brand,
    });

    try {
      await GraphicRenderer.renderArticleClipping(canvas, {
        headline: currentStory.title,
        body: currentStory.summary || currentStory.content || '',
        reporterName: attribution.reporterName,
        reporterBadge: attribution.reporterBadge,
        reporterAvatar: attribution.reporterAvatar,
        showReporterPersonalCard: attribution.showReporterPersonalCard,
        attributionLabel: attribution.attributionLabel,
        photoUrl: currentStory.featuredImage || currentStory.imageUrl || undefined,
        district: currentStory.districtName || currentStory.district || 'मध्य प्रदेश',
        category: currentStory.category || undefined,
        editionTitle: editionTitle || (brand === 'KHABRIDAS' ? 'खबरीदास साप्ताहिक संस्करण' : 'व्हाट्सएप एकल खबर बुलेटिन'),
        format: cardFormat,
        brand,
        templateStyle,
      });
    } catch (err) {
      console.warn('[EpaperWhatsAppStudio] Canvas preview render failed:', err);
    }
  }, [
    studioMode,
    brand,
    templateStyle,
    rawHeadline,
    rawScript,
    rawPhotos,
    rawDistrict,
    rawCategory,
    selectedStories,
    activePreviewIndex,
    cardFormat,
    editionTitle,
  ]);

  useEffect(() => {
    renderPreview();
  }, [renderPreview]);

  // Story Selection Handlers
  const handleToggleSelectStory = (article: WhatsAppEligibleArticleItem) => {
    const exists = selectedStories.find((s) => s.id === article.id);
    if (exists) {
      const updated = selectedStories.filter((s) => s.id !== article.id);
      setSelectedStories(updated);
      if (activePreviewIndex >= updated.length) {
        setActivePreviewIndex(Math.max(0, updated.length - 1));
      }
    } else {
      setSelectedStories([...selectedStories, article]);
    }
  };

  const handleMoveStory = (index: number, direction: 'up' | 'down') => {
    const newIdx = direction === 'up' ? index - 1 : index + 1;
    if (newIdx < 0 || newIdx >= selectedStories.length) return;
    const items = [...selectedStories];
    const [moved] = items.splice(index, 1);
    items.splice(newIdx, 0, moved);
    setSelectedStories(items);
    setActivePreviewIndex(newIdx);
  };

  const handleRemoveStory = (index: number) => {
    const items = selectedStories.filter((_, i) => i !== index);
    setSelectedStories(items);
    if (activePreviewIndex >= items.length) {
      setActivePreviewIndex(Math.max(0, items.length - 1));
    }
  };

  // Generate Multi-Story Edition Package
  const handleGenerateEdition = async () => {
    if (selectedStories.length === 0) {
      setStatusMessage({ type: 'error', text: 'कृपया कम से कम एक समाचार चुनें।' });
      return;
    }

    const requiredQuota = selectedStories.length;
    if (quota && quota.remaining < requiredQuota) {
      setStatusMessage({
        type: 'error',
        text: `दैनिक कोटा अपर्याप्त है। आवश्यक: ${requiredQuota}, शेष: ${quota.remaining}। कृपया कुछ खबरें हटाएं या एडमिन से कोटा बढ़वाएं।`,
      });
      return;
    }

    setIsGenerating(true);
    setStatusMessage({ type: 'info', text: 'व्हाट्सएप एडिशन पैकेज तैयार किया जा रहा है...' });

    try {
      const pkg = await apiClient.epaper.generateWhatsAppEdition({
        editionTitle,
        format: cardFormat,
        articleIds: selectedStories.map((s) => s.id),
      });

      setGeneratedPackage(pkg);
      setStatusMessage({
        type: 'success',
        text: `व्हाट्सएप एडिशन पैकेज सफलतापूर्वक जनरेट हो गया! ${pkg.cardCount} कार्ड्स तैयार किए गए हैं।`,
      });

      // Reload quota and history
      loadQuota();
      loadHistory();
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: `जनरेशन त्रुटि: ${err.message || 'पैकेज निर्माण में विफल।'}`
      });
    } finally {
      setIsGenerating(false);
    }
  };

  // Regenerate Single Card
  const handleRegenerateCard = async (cardItem: EpaperWhatsAppEditionCardItem) => {
    if (quota && quota.remaining < 1) {
      setStatusMessage({
        type: 'error',
        text: 'दैनिक कोटा समाप्त हो चुका है। कार्ड पुनः निर्माण हेतु 1 कोटा आवश्यक है।',
      });
      return;
    }

    setIsRegenerating(true);
    setStatusMessage({ type: 'info', text: `कार्ड ${cardItem.cardIndex} को पुनः तैयार किया जा रहा है...` });

    try {
      const res = await apiClient.epaper.regenerateWhatsAppCard({
        packageId: cardItem.packageId,
        cardId: cardItem.id,
        format: cardFormat,
      });

      if (generatedPackage && res.package) {
        setGeneratedPackage(res.package);
      }

      setStatusMessage({
        type: 'success',
        text: `कार्ड #${cardItem.cardIndex} सफलतापूर्वक पुनः निर्मित किया गया (वर्जन ${res.card.version || 2})। 1 कोटा प्रयुक्त हुआ।`,
      });

      loadQuota();
      loadHistory();
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: `कार्ड रीजेनरेशन त्रुटि: ${err.message}`,
      });
    } finally {
      setIsRegenerating(false);
    }
  };

  // AI Script & Layout Analyzer
  const handleAnalyzeRawScript = () => {
    if (!rawScript.trim()) {
      setStatusMessage({ type: 'error', text: 'कृपया विश्लेषण हेतु कच्ची स्क्रिप्ट दर्ज करें।' });
      return;
    }
    setRawAiAnalyzing(true);
    try {
      const words = rawScript.trim().split(/\s+/).length;
      // Auto-suggest format: > 140 words fits best on 4:5; shorter on 1:1
      if (words > 140 && cardFormat !== '4:5') {
        setCardFormat('4:5');
      } else if (words <= 140 && cardFormat !== '1:1') {
        setCardFormat('1:1');
      }

      // Auto-generate headline if missing
      if (!rawHeadline.trim()) {
        const firstSentence = rawScript.split(/[।\.\n]/)[0].trim();
        const suggested = firstSentence.length > 80 ? firstSentence.slice(0, 75) + '...' : firstSentence;
        setRawHeadline(suggested);
      }

      setStatusMessage({
        type: 'success',
        text: `एआई विश्लेषण संपन्न: ${words} शब्द। अनुकूलित प्रारूप: ${words > 140 ? '4:5 पोर्ट्रेट' : '1:1 स्क्वायर'}।`,
      });
    } finally {
      setRawAiAnalyzing(false);
    }
  };

  // Generate Single WhatsApp Card from Raw Script
  const handleGenerateRawScriptCard = async () => {
    if (!rawScript.trim()) {
      setStatusMessage({ type: 'error', text: 'कृपया कच्ची स्क्रिप्ट दर्ज करें।' });
      return;
    }
    if (quota && quota.remaining <= 0) {
      setStatusMessage({ type: 'error', text: 'दैनिक कोटा समाप्त हो चुका है (20/20 प्रयुक्त)। कल IST मध्यरात्रि पर रीसेट होगा।' });
      return;
    }

    setRawIsGenerating(true);
    setStatusMessage({ type: 'info', text: 'स्क्रिप्ट से व्हाट्सएप कार्ड तैयार किया जा रहा है...' });

    try {
      const res = await apiClient.epaper.generateWhatsAppCard({
        format: cardFormat,
        headline: rawHeadline || 'कच्ची स्क्रिप्ट मुख्य समाचार',
        body: rawScript,
        imageUrl: rawPhotos[0] || undefined,
        districtName: rawDistrict,
        category: rawCategory,
      });

      setStatusMessage({
        type: 'success',
        text: `व्हाट्सएप कार्ड सफलतापूर्वक तैयार हुआ! 1 दैनिक कोटा प्रयुक्त हुआ।`,
      });

      loadQuota();
      loadHistory();
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: `कार्ड निर्माण विफल: ${err.message}`,
      });
    } finally {
      setRawIsGenerating(false);
    }
  };

  // Download Action for Canvas (PNG / JPG)
  const handleDownloadActiveCard = (mimeType: 'image/png' | 'image/jpeg' = 'image/png') => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    try {
      const ext = mimeType === 'image/jpeg' ? 'jpg' : 'png';
      const brandSlug = brand === 'KHABRIDAS' ? 'khabridas' : 'bnw';
      const dataUrl = canvas.toDataURL(mimeType, 0.95);
      const link = document.createElement('a');
      link.download = `${brandSlug}-whatsapp-${cardFormat.replace(':', 'x')}-${Date.now()}.${ext}`;
      link.href = dataUrl;
      link.click();
      setStatusMessage({ type: 'success', text: `कार्ड (${ext.toUpperCase()}) सफलतापूर्वक डाउनलोड हो गया।` });
    } catch {
      setStatusMessage({ type: 'error', text: 'डाउनलोड विफल रहा।' });
    }
  };

  // User-Controlled Web Share API
  const handleShareActiveCard = async () => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;

    try {
      canvas.toBlob(async (blob) => {
        if (!blob) return;
        const file = new File([blob], `BNW-News-Card-${Date.now()}.png`, { type: 'image/png' });

        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: selectedStories[activePreviewIndex]?.title || 'ब्रेकिंग न्यूज़ वाला',
            text: 'ब्रेकिंग न्यूज़ वाला — मध्य प्रदेश की विश्वसनीय डिजिटल अख़बार कतरन',
            files: [file],
          });
          setStatusMessage({ type: 'success', text: 'शेयर विंडो सफलतापूर्वक खुल गई।' });
        } else {
          // Fallback: Copy to clipboard or trigger direct download
          const link = document.createElement('a');
          link.download = `BNW-News-Card-${Date.now()}.png`;
          link.href = URL.createObjectURL(blob);
          link.click();
          setStatusMessage({
            type: 'info',
            text: 'आपके ब्राउज़र में डायरेक्ट फाइल शेयरिंग उपलब्ध नहीं है; कार्ड डाउनलोड हो गया है, इसे व्हाट्सएप पर अटैच करें।',
          });
        }
      }, 'image/png');
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        setStatusMessage({ type: 'info', text: 'शेयर रद्द किया गया अथवा समर्थित नहीं है।' });
      }
    }
  };

  const currentPreviewStory = selectedStories[activePreviewIndex] || null;

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl overflow-hidden shadow-sm">
      {/* 1. Header with Official Branding & Quota Indicator */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white p-5 border-b border-slate-700">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-red-600 flex items-center justify-center font-bold text-xl font-serif text-white shadow-md">
              ब
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-bold text-lg text-white">व्हाट्सएप संस्करण एवं एकल खबर कार्ड स्टूडियो</h3>
                {isAdminMode && (
                  <span className="text-[10px] bg-amber-500 text-slate-950 font-bold px-2 py-0.5 rounded">
                    मास्टर एडमिन मोड
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-300">
                ब्रेकिंग न्यूज़ वाला (मुख्य) व खबरीदास की कलम (साप्ताहिक सेगमेंट) हेतु 4:5, 1:1 एवं 9:16 एकल खबर कार्ड
              </p>
            </div>
          </div>

          {/* Quota Badges */}
          <div className="flex items-center gap-3 bg-slate-800/80 border border-slate-700 px-4 py-2 rounded-lg">
            <Clock className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="text-xs space-y-0.5">
              <div className="flex items-center gap-2">
                <span className="text-slate-400">दैनिक कोटा (IST):</span>
                {loadingQuota ? (
                  <span className="text-slate-400 text-xs">लोड हो रहा है...</span>
                ) : (
                  <span className="font-bold text-white">
                    {quota?.used || 0} / {quota?.maxDaily || 20} प्रयुक्त
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-slate-400">शेष कोटा:</span>
                <span
                  className={`font-bold px-1.5 py-0.2 rounded text-[11px] ${
                    (quota?.remaining || 0) > 5
                      ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                      : 'bg-red-950 text-red-400 border border-red-800'
                  }`}
                >
                  {quota?.remaining ?? 20} कार्ड्स शेष
                </span>
              </div>
            </div>
            {onClose && (
              <button
                onClick={onClose}
                className="ml-3 text-slate-400 hover:text-white text-xs px-2 py-1 rounded bg-slate-700/50"
              >
                बंद करें
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Status Alert Banner */}
      {statusMessage && (
        <div
          className={`px-4 py-2.5 text-xs font-medium flex items-center justify-between border-b ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : statusMessage.type === 'error'
              ? 'bg-red-50 text-red-800 border-red-200'
              : 'bg-blue-50 text-blue-800 border-blue-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {statusMessage.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
            {statusMessage.type === 'error' && <AlertCircle className="w-4 h-4 text-red-600" />}
            {statusMessage.type === 'info' && <RefreshCw className="w-4 h-4 text-blue-600 animate-spin" />}
            <span>{statusMessage.text}</span>
          </div>
          <button
            onClick={() => setStatusMessage(null)}
            className="text-[11px] font-bold text-slate-500 hover:text-slate-800"
          >
            ✕
          </button>
        </div>
      )}

      {/* 2. Main Studio Workspace Layout */}
      <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: News Selection & Multi-Story Package Config (7 Cols) */}
        <div className="lg:col-span-7 space-y-5">
          {/* Studio Mode Selector */}
          <div className="flex items-center gap-2 p-1.5 bg-slate-200/70 rounded-xl">
            <button
              type="button"
              onClick={() => setStudioMode('stories')}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                studioMode === 'stories'
                  ? 'bg-white text-teal-800 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>स्वीकृत समाचारों से बनाएं</span>
            </button>
            <button
              type="button"
              onClick={() => setStudioMode('raw_script')}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                studioMode === 'raw_script'
                  ? 'bg-white text-teal-800 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>त्वरित स्क्रिप्ट व फोटो इनपुट</span>
            </button>
          </div>

          {/* Controls Bar: Format Switcher & Edition Title */}
          <div className="bg-white p-4 rounded-lg border border-slate-200 space-y-3">
            <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-teal-700" />
              1. एडिशन व कार्ड प्रारूप चयन
            </h4>

            <div className="space-y-3 pt-1">
              {/* Brand Segment Selection */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setBrand('BNW');
                    setTemplateStyle('classic');
                    setEditionTitle('व्हाट्सएप एकल खबर बुलेटिन');
                  }}
                  className={`flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-extrabold border-2 transition cursor-pointer ${
                    brand === 'BNW'
                      ? 'bg-red-50 border-[#ED1727] text-red-900 shadow-2xs'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <img src="/brand/bnw-logo-transparent.png" alt="ब्रेकिंग न्यूज़ वाला" className="h-5 w-auto object-contain" />
                  <span>ब्रेकिंग न्यूज़ वाला</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBrand('KHABRIDAS');
                    setTemplateStyle('weekly');
                    setEditionTitle('खबरीदास साप्ताहिक संस्करण');
                  }}
                  className={`flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-extrabold border-2 transition cursor-pointer ${
                    brand === 'KHABRIDAS'
                      ? 'bg-amber-50 border-amber-600 text-amber-950 shadow-2xs'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <img src="/brand/khabridas-logo.png" alt="खबरीदास की कलम" className="h-5 w-auto object-contain" />
                  <span>खबरीदास की कलम</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    संस्करण शीर्षक (हेडर पट्टी):
                  </label>
                  <input
                    type="text"
                    value={editionTitle}
                    onChange={(e) => setEditionTitle(e.target.value)}
                    placeholder="उदा. विशेष रिपोर्ट • एकल खबर"
                    className="w-full text-xs border border-slate-300 rounded px-3 py-2 text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-600"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    कार्ड शैली चुनें:
                  </label>
                  <select
                    value={templateStyle}
                    onChange={(e) => setTemplateStyle(e.target.value as WhatsAppTemplateStyle)}
                    className="w-full text-xs border border-slate-300 rounded px-3 py-2 bg-white text-slate-900 font-bold focus:outline-none focus:ring-1 focus:ring-teal-600"
                  >
                    <option value="classic">पारंपरिक रिपोर्ट</option>
                    <option value="breaking">बड़ी खबर अलर्ट</option>
                    <option value="modern">आधुनिक विश्लेषण</option>
                    <option value="weekly">खबरीदास साप्ताहिक विशेष</option>
                    <option value="minimal">स्वच्छ संपादकीय</option>
                    <option value="photo_story">फोटो स्टोरी (गहरा थीम)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  आकार अनुपात चुनें:
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setCardFormat('4:5')}
                    className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded text-xs font-semibold border transition cursor-pointer ${
                      cardFormat === '4:5'
                        ? 'bg-teal-50 border-teal-600 text-teal-800 shadow-sm'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    4:5 पोर्ट्रेट
                  </button>
                  <button
                    type="button"
                    onClick={() => setCardFormat('1:1')}
                    className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded text-xs font-semibold border transition cursor-pointer ${
                      cardFormat === '1:1'
                        ? 'bg-teal-50 border-teal-600 text-teal-800 shadow-sm'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Square className="w-3.5 h-3.5" />
                    1:1 वर्गाकार
                  </button>
                  <button
                    type="button"
                    onClick={() => setCardFormat('9:16')}
                    className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded text-xs font-semibold border transition cursor-pointer ${
                      cardFormat === '9:16'
                        ? 'bg-teal-50 border-teal-600 text-teal-800 shadow-sm'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <RectangleVertical className="w-3.5 h-3.5" />
                    9:16 स्टोरी
                  </button>
                </div>
              </div>
            </div>
          </div>

          {studioMode === 'stories' ? (
            <>
              {/* Selected Stories Queue (Reorder, Remove, Card Count) */}
          <div className="bg-white p-4 rounded-lg border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                2. चयनित खबरें ({selectedStories.length})
              </h4>
              <span className="text-[11px] font-semibold text-slate-500">
                कोटा लागत: <strong className="text-slate-900">{selectedStories.length} कार्ड्स</strong>
              </span>
            </div>

            {selectedStories.length === 0 ? (
              <div className="p-4 bg-slate-50 border border-dashed border-slate-300 rounded text-center text-xs text-slate-500">
                नीचे दी गई सूची में से खबरें जोड़ें। आप खबरों का क्रम बदल सकते हैं।
              </div>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {selectedStories.map((story, idx) => (
                  <div
                    key={story.id}
                    onClick={() => setActivePreviewIndex(idx)}
                    className={`p-2.5 rounded border text-xs flex items-center justify-between cursor-pointer transition ${
                      activePreviewIndex === idx
                        ? 'bg-teal-50/70 border-teal-500 shadow-xs'
                        : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate mr-2">
                      <span className="w-5 h-5 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center text-[10px] font-bold shrink-0">
                        {idx + 1}
                      </span>
                      <div className="truncate">
                        <p className="font-semibold text-slate-900 truncate">{story.title}</p>
                        <p className="text-[10px] text-slate-500">
                          {story.districtName || story.district || 'मध्य प्रदेश'} • {story.category || 'समाचार'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        title="ऊपर करें"
                        disabled={idx === 0}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleMoveStory(idx, 'up');
                        }}
                        className="p-1 hover:bg-slate-200 rounded disabled:opacity-30"
                      >
                        <ArrowUp className="w-3.5 h-3.5 text-slate-600" />
                      </button>
                      <button
                        title="नीचे करें"
                        disabled={idx === selectedStories.length - 1}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleMoveStory(idx, 'down');
                        }}
                        className="p-1 hover:bg-slate-200 rounded disabled:opacity-30"
                      >
                        <ArrowDown className="w-3.5 h-3.5 text-slate-600" />
                      </button>
                      <button
                        title="हटाएं"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveStory(idx);
                        }}
                        className="p-1 hover:bg-red-100 rounded text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Action Bar */}
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-100">
              <span className="text-[11px] text-slate-500">
                कुल कार्ड: <strong>{selectedStories.length}</strong> | कोटा उपलब्ध: <strong>{quota?.remaining ?? 20}</strong>
              </span>

              <button
                type="button"
                disabled={isGenerating || selectedStories.length === 0 || (quota?.remaining ?? 20) < selectedStories.length}
                onClick={handleGenerateEdition}
                className="w-full sm:w-auto px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white rounded text-xs font-bold flex items-center justify-center gap-2 shadow disabled:opacity-50"
              >
                {isGenerating ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    पैकेज तैयार हो रहा है...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    व्हाट्सएप एडिशन पैकेज जनरेट करें ({selectedStories.length})
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Eligible Articles Desk (Search & Filter) */}
          <div className="bg-white p-4 rounded-lg border border-slate-200 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-teal-700" />
                3. पात्र स्वीकृत समाचार (केवल Approved/Published)
              </h4>
              <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-medium">
                {eligibleArticles.length} उपलब्ध
              </span>
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="शीर्षक अथवा स्थान से खोजें..."
                className="w-full text-xs pl-8 pr-3 py-2 border border-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-teal-600"
              />
            </div>

            {/* Articles List */}
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {loadingArticles ? (
                <div className="p-4 text-center text-xs text-slate-400">समाचार लोड हो रहे हैं...</div>
              ) : eligibleArticles.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-400">
                  कोई स्वीकृत अथवा प्रकाशित समाचार उपलब्ध नहीं है।
                </div>
              ) : (
                eligibleArticles.map((art) => {
                  const isSelected = selectedStories.some((s) => s.id === art.id);
                  return (
                    <div
                      key={art.id}
                      className={`p-3 rounded border text-xs flex items-start justify-between gap-3 transition ${
                        isSelected ? 'bg-teal-50/50 border-teal-300' : 'bg-white border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="space-y-1 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-bold px-1.5 py-0.2 bg-emerald-100 text-emerald-800 rounded">
                            {art.status || 'APPROVED'}
                          </span>
                          <span className="text-[11px] font-medium text-slate-500">
                            {art.districtName || art.district || 'मध्य प्रदेश'} • {art.category || 'समाचार'}
                          </span>
                        </div>
                        <p className="font-semibold text-slate-900 leading-snug">{art.title}</p>
                        <p className="text-[11px] text-slate-500 line-clamp-1">{art.summary || art.content}</p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleSelectStory(art)}
                        className={`px-2.5 py-1 rounded text-[11px] font-bold shrink-0 flex items-center gap-1 transition ${
                          isSelected
                            ? 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100'
                            : 'bg-teal-700 text-white hover:bg-teal-800 shadow-xs'
                        }`}
                      >
                        {isSelected ? (
                          <>
                            <Trash2 className="w-3 h-3" />
                            हटाएं
                          </>
                        ) : (
                          <>
                            <Plus className="w-3 h-3" />
                            जोड़ें
                          </>
                        )}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
            </>
          ) : (
            /* Mode 2: Raw Script & Multi-Photo Input Desk */
            <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-purple-600" />
                  2. कच्ची स्क्रिप्ट व समाचार विवरण
                </h4>
                <button
                  type="button"
                  onClick={handleAnalyzeRawScript}
                  disabled={rawAiAnalyzing || !rawScript.trim()}
                  className="px-2.5 py-1 bg-purple-50 text-purple-700 hover:bg-purple-100 rounded text-[11px] font-bold border border-purple-200 flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>{rawAiAnalyzing ? 'विश्लेषण...' : 'एआई विश्लेषण व लेआउट चयन'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    शीर्षक (वैकल्पिक, खाली छोड़ने पर एआई बनाएगा):
                  </label>
                  <input
                    type="text"
                    value={rawHeadline}
                    onChange={(e) => setRawHeadline(e.target.value)}
                    placeholder="उदा. भोपाल में विकास योजनाओं का शिलान्यास"
                    className="w-full text-xs border border-slate-300 rounded-lg p-2 text-slate-900 focus:ring-1 focus:ring-teal-600"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">संबंधित जिला:</label>
                  <input
                    type="text"
                    value={rawDistrict}
                    onChange={(e) => setRawDistrict(e.target.value)}
                    placeholder="उदा. भोपाल, जबलपुर"
                    className="w-full text-xs border border-slate-300 rounded-lg p-2 text-slate-900 focus:ring-1 focus:ring-teal-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  कच्ची स्क्रिप्ट / समाचार पाठ (Raw Script):
                </label>
                <textarea
                  rows={4}
                  value={rawScript}
                  onChange={(e) => setRawScript(e.target.value)}
                  placeholder="संवाददाता द्वारा मौके से भेजी गई स्क्रिप्ट, तथ्य, अधिकारी का नाम, पुलिस बयान, घटना का समय व स्थान दर्ज करें..."
                  className="w-full text-xs border border-slate-300 rounded-xl p-2.5 text-slate-900 focus:ring-1 focus:ring-teal-600 focus:outline-none"
                />
              </div>

              {/* Multi-Photo Attachment Desk (Up to 4 Photos) */}
              <div className="space-y-2 pt-1 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
                    <ImageIcon className="w-3.5 h-3.5 text-teal-700" />
                    फोटोग्राफ संलग्न करें (अधिकतम 4 फोटो):
                  </label>
                  <span className="text-[10px] text-slate-500 font-semibold">{rawPhotos.length} / 4 जुड़ी हैं</span>
                </div>

                <div className="flex gap-2">
                  <input
                    type="url"
                    value={rawPhotoInput}
                    onChange={(e) => setRawPhotoInput(e.target.value)}
                    placeholder="फोटो यूआरएल (https://...) पेस्ट करें"
                    className="flex-1 text-xs border border-slate-300 rounded-lg p-2 text-slate-900 focus:ring-1 focus:ring-teal-600"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (rawPhotoInput.trim() && rawPhotos.length < 4) {
                        setRawPhotos([...rawPhotos, rawPhotoInput.trim()]);
                        setRawPhotoInput('');
                      }
                    }}
                    disabled={!rawPhotoInput.trim() || rawPhotos.length >= 4}
                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-bold disabled:opacity-50 cursor-pointer"
                  >
                    + फोटो जोड़ें
                  </button>
                </div>

                {rawPhotos.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {rawPhotos.map((url, i) => (
                      <div key={i} className="relative group w-16 h-16 rounded-lg overflow-hidden border border-slate-300 shadow-2xs">
                        <img src={url} alt={`Photo ${i + 1}`} className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setRawPhotos(rawPhotos.filter((_, idx) => idx !== i))}
                          className="absolute inset-0 bg-black/60 text-white text-[10px] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                        >
                          हटाएं
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Generate Action Button */}
              <div className="pt-2 flex items-center justify-between border-t border-slate-100">
                <span className="text-[11px] text-slate-500">
                  कोटा लागत: <strong>1 कार्ड</strong> | शेष: <strong>{quota?.remaining ?? 20}</strong>
                </span>

                <button
                  type="button"
                  disabled={rawIsGenerating || !rawScript.trim() || (quota?.remaining ?? 20) <= 0}
                  onClick={handleGenerateRawScriptCard}
                  className="px-5 py-2.5 bg-teal-700 hover:bg-teal-800 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  {rawIsGenerating ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>कार्ड तैयार हो रहा है...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>व्हाट्सएप कार्ड जनरेट करें (1 कोटा)</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Live High-Resolution Preview & Share Actions (5 Cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white p-4 rounded-lg border border-slate-200 space-y-3 sticky top-4">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-teal-700" />
                लाइव कार्ड पूर्वावलोकन
              </h4>
              <span className="text-[11px] font-semibold text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                प्रारूप: {cardFormat}
              </span>
            </div>

            {/* Carousel Navigation if multiple stories selected */}
            {selectedStories.length > 1 && (
              <div className="flex items-center justify-between text-xs bg-slate-50 p-2 rounded border border-slate-200">
                <button
                  type="button"
                  disabled={activePreviewIndex === 0}
                  onClick={() => setActivePreviewIndex(activePreviewIndex - 1)}
                  className="p-1 hover:bg-slate-200 rounded disabled:opacity-30"
                >
                  <ChevronLeft className="w-4 h-4 text-slate-700" />
                </button>

                <span className="font-semibold text-slate-700">
                  कार्ड {activePreviewIndex + 1} / {selectedStories.length}
                </span>

                <button
                  type="button"
                  disabled={activePreviewIndex === selectedStories.length - 1}
                  onClick={() => setActivePreviewIndex(activePreviewIndex + 1)}
                  className="p-1 hover:bg-slate-200 rounded disabled:opacity-30"
                >
                  <ChevronRight className="w-4 h-4 text-slate-700" />
                </button>
              </div>
            )}

            {/* Live Canvas View */}
            <div className="relative bg-slate-100 rounded-lg overflow-hidden border border-slate-300 flex items-center justify-center p-2 min-h-[360px]">
              {studioMode === 'stories' && selectedStories.length === 0 ? (
                <div className="text-center p-6 text-slate-400 space-y-2">
                  <Smartphone className="w-10 h-10 mx-auto opacity-40" />
                  <p className="text-xs font-medium">कोई खबर चयनित नहीं है</p>
                  <p className="text-[11px] opacity-75">बाईं सूची से खबर जोड़ें और पूर्वावलोकन देखें</p>
                </div>
              ) : (
                <canvas
                  ref={previewCanvasRef}
                  className="w-full h-auto max-h-[480px] object-contain rounded shadow border border-slate-200"
                />
              )}
            </div>

            {/* Card Information Badges */}
            {currentPreviewStory && (
              <div className="text-[11px] bg-slate-50 p-2.5 rounded border border-slate-200 space-y-1 text-slate-600">
                <div className="flex justify-between">
                  <span>संवाददाता: <strong>{currentPreviewStory.reporterName || currentPreviewStory.authorName || 'अधिकृत संवाददाता'}</strong></span>
                  <span>स्थान: <strong>{currentPreviewStory.districtName || currentPreviewStory.district || 'मध्य प्रदेश'}</strong></span>
                </div>
                <div className="flex justify-between">
                  <span>फोटो स्थिति: {currentPreviewStory.featuredImage || currentPreviewStory.imageUrl ? '✓ अधिकृत चित्र संलग्न' : '⚡ संपादकीय विभाजक (No Fake Image)'}</span>
                </div>
              </div>
            )}

            {/* User-Controlled Download & Sharing Actions */}
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={studioMode === 'stories' && selectedStories.length === 0}
                onClick={() => handleDownloadActiveCard('image/jpeg')}
                className="px-2.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded text-xs font-bold flex items-center justify-center gap-1 transition disabled:opacity-40 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                जेपीजी
              </button>

              <button
                type="button"
                disabled={studioMode === 'stories' && selectedStories.length === 0}
                onClick={() => handleDownloadActiveCard('image/png')}
                className="px-2.5 py-2 bg-indigo-700 hover:bg-indigo-800 text-white rounded text-xs font-bold flex items-center justify-center gap-1 transition disabled:opacity-40 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                पीएनजी
              </button>

              <button
                type="button"
                disabled={studioMode === 'stories' && selectedStories.length === 0}
                onClick={handleShareActiveCard}
                className="px-2.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-bold flex items-center justify-center gap-1 transition disabled:opacity-40 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                शेयर
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Generated Edition Package & Single-Card Regeneration Desk */}
      {generatedPackage && generatedPackage.cards && generatedPackage.cards.length > 0 && (
        <div className="p-5 border-t border-slate-200 bg-white space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-teal-700" />
                सफलतापूर्वक जनरेटेड पैकेज: {generatedPackage.editionTitle} ({generatedPackage.cardCount} कार्ड्स)
              </h4>
              <p className="text-xs text-slate-500">
                प्रारूप: {generatedPackage.format} • पैकेज ID: {generatedPackage.id}
              </p>
            </div>
            <span className="text-xs bg-emerald-100 text-emerald-800 font-bold px-2.5 py-1 rounded">
              कुल प्रयुक्त कोटा: {generatedPackage.quotaConsumed || generatedPackage.cardCount}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {generatedPackage.cards.map((card) => (
              <div key={card.id} className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-700">कार्ड #{card.cardIndex}</span>
                  <span className="text-[10px] bg-slate-200 text-slate-700 px-1.5 py-0.2 rounded font-semibold">
                    v{card.version || 1}
                  </span>
                </div>

                <p className="font-semibold text-slate-900 line-clamp-2">{card.headline}</p>
                <p className="text-[10px] text-slate-500">{card.districtName || 'मध्य प्रदेश'}</p>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-200">
                  <button
                    type="button"
                    disabled={isRegenerating || (quota?.remaining ?? 20) < 1}
                    onClick={() => handleRegenerateCard(card)}
                    className="flex-1 px-2 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded text-[11px] font-semibold flex items-center justify-center gap-1 disabled:opacity-40"
                  >
                    <RefreshCw className="w-3 h-3" />
                    रीजेनरेट करें (1 कोटा)
                  </button>

                  <a
                    href={`/api/v1/storage/download?path=${encodeURIComponent(card.storagePath)}`}
                    download={`BNW-Card-${card.cardIndex}.png`}
                    className="px-2 py-1 bg-slate-800 hover:bg-slate-900 text-white rounded text-[11px] font-semibold flex items-center justify-center gap-1"
                  >
                    <Download className="w-3 h-3" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. Generation History Desk */}
      <div className="p-5 border-t border-slate-200 bg-slate-50/50 space-y-3">
        <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
          <Clock className="w-4 h-4 text-slate-500" />
          पूर्व जनरेटेड व्हाट्सएप एडिशन पैकेज इतिहास
        </h4>

        {loadingHistory ? (
          <div className="text-xs text-slate-400 p-3">इतिहास लोड हो रहा है...</div>
        ) : historyPackages.length === 0 ? (
          <div className="text-xs text-slate-400 p-3 bg-white rounded border border-slate-200">
            अभी तक कोई पूर्व पैकेज जनरेट नहीं किया गया है।
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {historyPackages.map((pkg) => (
              <div key={pkg.id} className="p-3 bg-white border border-slate-200 rounded-lg text-xs space-y-1.5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 truncate">{pkg.editionTitle}</span>
                  <span className="text-[10px] bg-teal-50 text-teal-800 font-semibold px-1.5 py-0.2 rounded border border-teal-200">
                    {pkg.format}
                  </span>
                </div>
                <div className="flex justify-between text-[11px] text-slate-500">
                  <span>{pkg.cardCount} कार्ड्स (प्रयुक्त कोटा: {pkg.quotaConsumed})</span>
                  <span>{new Date(pkg.createdAt).toLocaleDateString('hi-IN')}</span>
                </div>
                <p className="text-[10px] text-slate-400 font-mono truncate">ID: {pkg.id}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
