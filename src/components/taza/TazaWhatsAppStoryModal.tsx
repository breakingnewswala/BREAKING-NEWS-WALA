import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Loader2,
  MessageCircle,
  Share2,
  X,
} from 'lucide-react';
import { ArticleItem } from '../../types';
import { getArticleShareUrl } from '../../utils/domainConfig';
import { formatLocationBadge } from '../../utils/locationUtils';

interface TazaWhatsAppStoryModalProps {
  article: ArticleItem | null;
  onClose: () => void;
}

function cleanText(raw?: string): string {
  return String(raw || '')
    .replace(/\[INLINE_IMAGE:[^\]]+\]/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\bhttps?:\/\/[^\s]+/gi, ' ')
    .replace(/^#{1,4}\s*/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/^>\s*/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = cleanText(text).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < words.length; i++) {
    const candidate = current ? `${current} ${words[i]}` : words[i];
    if (ctx.measureText(candidate).width > maxWidth && current) {
      lines.push(current);
      if (lines.length === maxLines) {
        const last = lines[maxLines - 1];
        lines[maxLines - 1] = last.length > 3 ? `${last.replace(/[।,.;:\s]+$/, '')}…` : last;
        return lines;
      }
      current = words[i];
    } else {
      current = candidate;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function loadCorsSafeImage(url?: string): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function formatHindiDate(raw?: string): string {
  if (!raw) return new Date().toLocaleDateString('hi-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw);
  return d.toLocaleDateString('hi-IN', { day: 'numeric', month: 'long', year: 'numeric' });
}

/**
 * Renders a crisp 1080×1920 (9:16 WhatsApp Status Story) Canvas Card featuring:
 * - Header: Full story photo + brand pills + location + date
 * - Body: Complete Headline + Sub-headline + readable News Text
 * - Footer: Dual-Brand Promotional Block (BREAKING NEWS WALA + खबरीदास की कलम)
 */
async function renderDualBrandStoryCanvas(
  canvas: HTMLCanvasElement,
  article: ArticleItem
): Promise<boolean> {
  const W = 1080;
  const H = 1920;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  // Ensure Devanagari fonts are loaded before measuring text
  try {
    if (typeof document !== 'undefined' && (document as any).fonts?.ready) {
      await (document as any).fonts.ready;
    }
  } catch {}

  const [photoImg, bnwLogo, kkLogo] = await Promise.all([
    loadCorsSafeImage(article.featuredImage || article.imageUrl || (article as any).thumbnailUrl),
    loadCorsSafeImage('/brand/bnw-logo-transparent.png'),
    loadCorsSafeImage('/brand/khabridas-logo.png'),
  ]);

  // 1. Base white editorial paper canvas
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  // Top tricolor editorial ribbon
  const ribbonGrad = ctx.createLinearGradient(0, 0, W, 0);
  ribbonGrad.addColorStop(0, '#ED1727');
  ribbonGrad.addColorStop(0.5, '#FDE900');
  ribbonGrad.addColorStop(1, '#344FD6');
  ctx.fillStyle = ribbonGrad;
  ctx.fillRect(0, 0, W, 14);

  // 2. Header Photo Zone (y: 14 to 714 -> 700px tall hero)
  const photoTop = 14;
  const photoH = 690;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, photoTop, W, photoH);
  ctx.clip();

  if (photoImg) {
    // Cover-fit image
    const scale = Math.max(W / photoImg.width, photoH / photoImg.height);
    const dw = photoImg.width * scale;
    const dh = photoImg.height * scale;
    const dx = (W - dw) / 2;
    const dy = photoTop + (photoH - dh) / 2;
    ctx.drawImage(photoImg, dx, dy, dw, dh);
  } else {
    const bgGrad = ctx.createLinearGradient(0, photoTop, W, photoTop + photoH);
    bgGrad.addColorStop(0, '#0F172A');
    bgGrad.addColorStop(0.5, '#7F1D1D');
    bgGrad.addColorStop(1, '#0F172A');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, photoTop, W, photoH);
    if (bnwLogo) {
      const lw = 420;
      const lh = (bnwLogo.height / Math.max(1, bnwLogo.width)) * lw;
      ctx.drawImage(bnwLogo, (W - lw) / 2, photoTop + (photoH - lh) / 2, lw, lh);
    }
  }

  // Dark bottom gradient for legible pill strip
  const botGrad = ctx.createLinearGradient(0, photoTop + photoH - 220, 0, photoTop + photoH);
  botGrad.addColorStop(0, 'rgba(0,0,0,0)');
  botGrad.addColorStop(1, 'rgba(15,23,42,0.82)');
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, photoTop + photoH - 220, W, 220);
  ctx.restore();

  // Top Header Breaking Badge + Location Badge
  const locText = formatLocationBadge(article.districtName, (article as any).stateName);
  ctx.font = '800 30px "Noto Sans Devanagari", sans-serif';
  ctx.textBaseline = 'middle';

  // Left: Category/Breaking Pill
  const catLabel = article.isBreaking ? '● बड़ी खबर' : (article.categoryName && article.categoryName !== 'मध्य प्रदेश' ? article.categoryName : 'ताज़ा खबर');
  const catW = ctx.measureText(catLabel).width + 52;
  ctx.fillStyle = '#ED1727';
  ctx.beginPath();
  ctx.roundRect(42, 46, catW, 60, 30);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.fillText(catLabel, 68, 77);

  // Right: Location Pill
  const locW = ctx.measureText(locText).width + 52;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.beginPath();
  ctx.roundRect(W - 42 - locW, 46, locW, 60, 30);
  ctx.fill();
  ctx.fillStyle = '#FDE900';
  ctx.fillText(locText, W - 42 - locW + 26, 77);

  // Date Pill bottom-left of photo
  const dateLabel = formatHindiDate(article.publishedAt || article.createdAt);
  ctx.font = '700 26px "Noto Sans Devanagari", sans-serif';
  const dateW = ctx.measureText(dateLabel).width + 44;
  ctx.fillStyle = 'rgba(255,255,255,0.94)';
  ctx.beginPath();
  ctx.roundRect(42, photoTop + photoH - 80, dateW, 48, 24);
  ctx.fill();
  ctx.fillStyle = '#0F172A';
  ctx.fillText(dateLabel, 64, photoTop + photoH - 55);

  // Subtle divider line below hero image
  ctx.fillStyle = '#ED1727';
  ctx.fillRect(0, photoTop + photoH, W, 8);

  // 3. Story Content Zone (y: 740 to 1545 -> Headline + Subheadline + Story Body)
  let curY = photoTop + photoH + 54;
  const padX = 56;
  const contentW = W - padX * 2;

  // Headline
  ctx.fillStyle = '#0F172A';
  ctx.font = '800 54px "Noto Sans Devanagari", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const headLines = wrapCanvasLines(ctx, article.title || 'ताज़ा समाचार', contentW, 3);
  for (const line of headLines) {
    ctx.fillText(line, padX, curY);
    curY += 72;
  }

  curY += 14;

  // Sub-headline (included prominently in 9:16 WhatsApp Story!)
  const subText = cleanText(article.subheadline || article.summary || '');
  if (subText) {
    ctx.font = '700 32px "Noto Sans Devanagari", sans-serif';
    const subLines = wrapCanvasLines(ctx, subText, contentW - 36, 3);
    const boxH = subLines.length * 46 + 24;
    ctx.fillStyle = '#FEF2F2';
    ctx.beginPath();
    ctx.roundRect(padX, curY, contentW, boxH, 14);
    ctx.fill();
    ctx.fillStyle = '#ED1727';
    ctx.fillRect(padX, curY, 10, boxH);

    ctx.fillStyle = '#7F1D1D';
    let sy = curY + 12;
    for (const line of subLines) {
      ctx.fillText(line, padX + 26, sy);
      sy += 46;
    }
    curY += boxH + 26;
  }

  // Main readable story body (filling clean space above promotional footer!)
  const bodySource = cleanText((article as any).content || '');
  let bodyText = bodySource;
  if (subText && bodyText.startsWith(subText)) {
    bodyText = bodyText.slice(subText.length).trim();
  }
  const footerTop = 1528;
  const maxBodyY = footerTop - 36;
  const remainingLines = Math.max(2, Math.floor((maxBodyY - curY) / 48));

  if (bodyText) {
    ctx.fillStyle = '#334155';
    ctx.font = '500 31px "Noto Sans Devanagari", sans-serif';
    const bodyLines = wrapCanvasLines(ctx, bodyText, contentW, Math.min(remainingLines, 10));
    for (const line of bodyLines) {
      ctx.fillText(line, padX, curY);
      curY += 48;
    }
  }

  // 4. Dual-Brand Promotional Footer (y: 1528 to 1920 -> 392px rich promo band)
  const fGrad = ctx.createLinearGradient(0, footerTop, W, H);
  fGrad.addColorStop(0, '#0F172A');
  fGrad.addColorStop(0.5, '#1E293B');
  fGrad.addColorStop(1, '#450A0A');
  ctx.fillStyle = fGrad;
  ctx.fillRect(0, footerTop, W, H - footerTop);

  // Golden accent border separating story & promo footer
  ctx.fillStyle = '#FDE900';
  ctx.fillRect(0, footerTop, W, 8);

  // Top promotional headline strip
  ctx.fillStyle = '#FDE900';
  ctx.font = '800 28px "Noto Sans Devanagari", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('ताज़ा खबरों, ब्रेकिंग अलर्ट व डिजिटल ई-पेपर हेतु आज ही जुड़ें!', W / 2, footerTop + 28);

  // Dual Logo Cards side by side
  const cardTop = footerTop + 82;
  const cardH = 210;
  const gap = 28;
  const cardW = (W - padX * 2 - gap) / 2;

  // Card 1: BREAKING NEWS WALA
  const c1x = padX;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(c1x, cardTop, cardW, cardH, 22);
  ctx.fill();
  ctx.strokeStyle = '#ED1727';
  ctx.lineWidth = 4;
  ctx.stroke();

  if (bnwLogo) {
    const lh = 94;
    const lw = Math.min(cardW - 56, (bnwLogo.width / Math.max(1, bnwLogo.height)) * lh);
    ctx.drawImage(bnwLogo, c1x + (cardW - lw) / 2, cardTop + 20, lw, lh);
  }
  ctx.fillStyle = '#0F172A';
  ctx.font = '800 25px "Noto Sans Devanagari", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ब्रेकिंग न्यूज़ वाला', c1x + cardW / 2, cardTop + 124);
  ctx.fillStyle = '#ED1727';
  ctx.font = '700 20px "Noto Sans Devanagari", sans-serif';
  ctx.fillText('breakingnewswala.com', c1x + cardW / 2, cardTop + 162);

  // Card 2: KHABRIDAS KI KALAM
  const c2x = padX + cardW + gap;
  ctx.fillStyle = '#FFFDF7';
  ctx.beginPath();
  ctx.roundRect(c2x, cardTop, cardW, cardH, 22);
  ctx.fill();
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 4;
  ctx.stroke();

  if (kkLogo) {
    const lh = 102;
    const lw = Math.min(cardW - 56, (kkLogo.width / Math.max(1, kkLogo.height)) * lh);
    ctx.drawImage(kkLogo, c2x + (cardW - lw) / 2, cardTop + 16, lw, lh);
  }
  ctx.fillStyle = '#7F1D1D';
  ctx.font = '800 25px "Noto Sans Devanagari", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('खबरीदास की कलम', c2x + cardW / 2, cardTop + 124);
  ctx.fillStyle = '#B45309';
  ctx.font = '700 20px "Noto Sans Devanagari", sans-serif';
  ctx.fillText('साप्ताहिक पत्र • khabaridas.com', c2x + cardW / 2, cardTop + 162);

  // Bottom line tagline
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = '600 22px "Noto Sans Devanagari", sans-serif';
  ctx.fillText('मध्य प्रदेश के 55 जिलों की निष्पक्ष, निर्भीक एवं सटीक पत्रकारिता', W / 2, footerTop + 320);

  return true;
}

export const TazaWhatsAppStoryModal: React.FC<TazaWhatsAppStoryModalProps> = ({
  article,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isRendering, setIsRendering] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (!article || !canvasRef.current) return;
    let cancelled = false;
    setIsRendering(true);
    setShareFeedback(null);
    renderDualBrandStoryCanvas(canvasRef.current, article)
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setIsRendering(false);
      });
    return () => {
      cancelled = true;
    };
  }, [article]);

  if (!article) return null;

  const shareUrl = getArticleShareUrl(article);
  const shareText = `*${article.title}*\n\n${article.subheadline ? `${article.subheadline}\n\n` : ''}पूरी खबर पढ़ें:\n${shareUrl}\n\n— ब्रेकिंग न्यूज़ वाला • खबरीदास की कलम`;

  const getPngBlob = async (): Promise<Blob | null> => {
    if (!canvasRef.current) return null;
    try {
      return await new Promise<Blob | null>((resolve) => {
        canvasRef.current?.toBlob((blob) => resolve(blob), 'image/png', 0.95);
      });
    } catch {
      return null;
    }
  };

  const triggerDownloadBlob = (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `BNW_Khabridas_9x16_${article.id || Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const handleDownload = async () => {
    const blob = await getPngBlob();
    if (!blob) {
      setShareFeedback('छवि तैयार नहीं हो सकी। कृपया टेक्स्ट व लिंक कॉपी करके शेयर करें।');
      return;
    }
    triggerDownloadBlob(blob);
    setShareFeedback('9:16 WhatsApp स्टेटस इमेज (1080×1920) डाउनलोड हो गई! अब इसे सीधे स्टेटस पर लगाएं।');
  };

  const handleDirectWhatsAppShare = async () => {
    setIsSharing(true);
    setShareFeedback(null);
    try {
      const blob = await getPngBlob();
      // On mobile browsers supporting Web Share Level 2 files -> opens WhatsApp / Status directly with image attached!
      if (blob && typeof navigator !== 'undefined' && navigator.share) {
        const file = new File([blob], `BNW_Khabridas_Story_${Date.now()}.png`, { type: 'image/png' });
        if ((navigator as any).canShare?.({ files: [file] })) {
          await navigator.share({
            title: article.title,
            text: shareText,
            files: [file],
          });
          setShareFeedback('✓ WhatsApp शेयर शीट खुल गई — आप इसे चैट या स्टेटस पर पोस्ट कर सकते हैं।');
          return;
        }
      }

      // Desktop / fallback: download 9:16 PNG + open WhatsApp Web with prefilled headline & link
      if (blob) {
        triggerDownloadBlob(blob);
      }
      window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(shareText)}`, '_blank');
      setShareFeedback(
        '✓ 9:16 स्टेटस इमेज डाउनलोड हो गई है और WhatsApp खुल रहा है — कृपया इमेज अटैच करके साझा करें।'
      );
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(shareText)}`, '_blank');
        setShareFeedback('✓ WhatsApp लिंक शेयर खुल गया।');
      }
    } finally {
      setIsSharing(false);
    }
  };

  const handleCopyDetails = () => {
    navigator.clipboard?.writeText(shareText);
    setCopiedLink(true);
    setShareFeedback('✓ खबर का शीर्षक, सारांश व लिंक क्लिपबोर्ड पर कॉपी हो गया।');
    setTimeout(() => setCopiedLink(false), 2500);
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="WhatsApp 9:16 स्टोरी शेयर"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full max-h-[94dvh] flex flex-col overflow-hidden text-slate-900">
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-700 to-emerald-600 text-white px-4 py-3 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <MessageCircle className="w-5 h-5 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm font-black truncate">WhatsApp 9:16 स्टोरी शेयर</h3>
              <p className="text-[10px] text-emerald-100 truncate">
                ब्रेकिंग न्यूज़ वाला • खबरीदास की कलम (1080×1920)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="बंद करें"
            className="p-1.5 rounded-lg bg-black/15 hover:bg-black/30 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 9:16 Card Live Preview */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 bg-slate-100 flex flex-col items-center gap-3">
          <div className="relative rounded-xl overflow-hidden shadow-xl border border-slate-300 bg-white w-[225px] sm:w-[250px] aspect-[9/16]">
            {isRendering && (
              <div className="absolute inset-0 bg-white/80 flex flex-col items-center justify-center gap-2 z-10">
                <Loader2 className="w-6 h-6 text-emerald-600 animate-spin" />
                <span className="text-[11px] font-bold text-slate-700">स्टोरी कार्ड बन रहा है...</span>
              </div>
            )}
            <canvas ref={canvasRef} className="w-full h-full block" />
          </div>

          {/* Share Info Summary Box */}
          <div className="w-full bg-white rounded-xl border border-slate-200 p-2.5 text-[11px] text-slate-700 space-y-1">
            <p className="font-extrabold text-slate-900 line-clamp-2">{article.title}</p>
            <p className="text-slate-500 truncate">
              आकार: <strong className="text-slate-800">9:16 (1080×1920)</strong> • ब्रांड:{' '}
              <strong className="text-slate-800">BNW + खबरीदास</strong>
            </p>
            <p className="text-[10px] text-blue-700 truncate">{shareUrl}</p>
          </div>

          {shareFeedback && (
            <div className="w-full bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl px-3 py-2 text-[11px] font-bold text-center">
              {shareFeedback}
            </div>
          )}
        </div>

        {/* Action Buttons Footer */}
        <div className="p-3 bg-white border-t border-slate-200 space-y-2 shrink-0">
          <button
            type="button"
            onClick={handleDirectWhatsAppShare}
            disabled={isRendering || isSharing}
            className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-xl text-xs font-black flex items-center justify-center gap-2 shadow cursor-pointer transition-colors"
          >
            {isSharing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <MessageCircle className="w-4 h-4" />
            )}
            <span>WhatsApp / स्टेटस पर सीधे शेयर करें</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleDownload}
              disabled={isRendering}
              className="py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>इमेज डाउनलोड</span>
            </button>
            <button
              type="button"
              onClick={handleCopyDetails}
              className="py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedLink ? 'कॉपी हो गया' : 'लिंक व टेक्स्ट कॉपी'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
