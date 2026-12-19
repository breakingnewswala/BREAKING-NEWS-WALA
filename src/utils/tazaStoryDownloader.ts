/**
 * BREAKING NEWS WALA (ब्रेकिंग न्यूज़ वाला)
 * 9:16 Story PNG Generator & One-Tap Downloader for Taza News Cards
 * Renders crisp 1080×1920 image with Default Dual-Logo Footer (BNW + खबरीदास की कलम).
 */

import { ArticleItem } from '../types';
import { formatLocationBadge } from './locationUtils';

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => resolve(null), 5000);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
): number {
  const words = text.split(/\s+/).filter(Boolean);
  let line = '';
  let currentY = y;
  let linesDrawn = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      linesDrawn++;
      if (linesDrawn >= maxLines) {
        ctx.fillText(`${line.trim()}…`, x, currentY);
        return currentY + lineHeight;
      }
      ctx.fillText(line, x, currentY);
      line = words[i];
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line && linesDrawn < maxLines) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

export async function downloadTazaStoryCardPng(
  article: ArticleItem,
  briefText: string
): Promise<boolean> {
  try {
    const W = 1080;
    const H = 1920;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;

    // 1. White crisp card base
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    // Tri-color top accent ribbon
    ctx.fillStyle = '#ED1727';
    ctx.fillRect(0, 0, W / 3, 14);
    ctx.fillStyle = '#FDE900';
    ctx.fillRect(W / 3, 0, W / 3, 14);
    ctx.fillStyle = '#344FD6';
    ctx.fillRect((2 * W) / 3, 0, W / 3, 14);

    // 2. Top Hero Photo (1080 × 740)
    const heroH = 740;
    const thumbSrc = article.featuredImage || article.imageUrl || (article as any).thumbnailUrl || '';
    const heroImg = await loadImageSafe(thumbSrc);
    if (heroImg) {
      const scale = Math.max(W / heroImg.width, heroH / heroImg.height);
      const dw = heroImg.width * scale;
      const dh = heroImg.height * scale;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 14, W, heroH);
      ctx.clip();
      ctx.drawImage(heroImg, (W - dw) / 2, 14 + (heroH - dh) / 2, dw, dh);
      ctx.restore();
    } else {
      const grad = ctx.createLinearGradient(0, 14, W, heroH + 14);
      grad.addColorStop(0, '#0f172a');
      grad.addColorStop(1, '#7f1d1d');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 14, W, heroH);
    }

    // Subtle dark gradient fade at bottom of hero image
    const fade = ctx.createLinearGradient(0, heroH - 120, 0, heroH + 14);
    fade.addColorStop(0, 'rgba(15,23,42,0)');
    fade.addColorStop(1, 'rgba(15,23,42,0.72)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, heroH - 120, W, 134);

    // 3. Location + Category pill below hero (never duplicate state === category!)
    const locLabel = formatLocationBadge(article.districtName, (article as any).stateName);
    const rawCat = String(article.categoryName || '').trim();
    const isDupStateCat =
      !rawCat ||
      rawCat.toLowerCase() === locLabel.toLowerCase() ||
      (rawCat === 'मध्य प्रदेश' && locLabel.includes('म.प्र.')) ||
      (rawCat === 'मध्य प्रदेश' && locLabel === 'मध्य प्रदेश');
    const catLabel = isDupStateCat ? 'ताज़ा खबर' : rawCat;
    let cursorY = heroH + 68;

    ctx.font = '700 28px "Noto Sans Devanagari", sans-serif';
    const catW = ctx.measureText(catLabel).width + 44;
    ctx.fillStyle = '#ED1727';
    ctx.beginPath();
    ctx.roundRect(60, cursorY - 34, catW, 52, 26);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(catLabel, 82, cursorY);

    ctx.fillStyle = '#0f172a';
    const locW = ctx.measureText(locLabel).width + 44;
    ctx.beginPath();
    ctx.roundRect(60 + catW + 16, cursorY - 34, locW, 52, 26);
    ctx.fill();
    ctx.fillStyle = '#FDE900';
    ctx.fillText(locLabel, 82 + catW + 16, cursorY);

    // 4. Headline
    cursorY += 86;
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 50px "Noto Sans Devanagari", sans-serif';
    cursorY = drawWrappedText(ctx, article.title || '', 60, cursorY, W - 120, 68, 4);

    // Divider accent
    ctx.fillStyle = '#ED1727';
    ctx.fillRect(60, cursorY + 2, 140, 8);
    cursorY += 50;

    // 5. Full Clean Story Brief (12 generous lines, crisp sentence boundary!)
    ctx.fillStyle = '#1e293b';
    ctx.font = '600 32px "Noto Sans Devanagari", sans-serif';
    drawWrappedText(ctx, briefText || '', 60, cursorY, W - 120, 48, 11);

    // 6. Default Dual-Logo Footer (BNW + खबरीदास की कलम + Tagline)
    const footerH = 260;
    const footerY = H - footerH;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, footerY, W, footerH);

    // Red top accent line on footer
    ctx.fillStyle = '#ED1727';
    ctx.fillRect(0, footerY, W, 10);

    // White logo pill band inside footer
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(140, footerY + 34, W - 280, 128, 22);
    ctx.fill();

    const [bnwLogo, khabridasLogo] = await Promise.all([
      loadImageSafe('/brand/bnw-logo-transparent.png'),
      loadImageSafe('/brand/khabridas-logo.png'),
    ]);

    if (bnwLogo) {
      const targetH = 88;
      const targetW = (bnwLogo.width / bnwLogo.height) * targetH;
      ctx.drawImage(bnwLogo, W / 2 - targetW - 36, footerY + 54, targetW, targetH);
    }
    // Center divider
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(W / 2 - 1, footerY + 56, 2, 84);
    if (khabridasLogo) {
      const targetH = 98;
      const targetW = (khabridasLogo.width / khabridasLogo.height) * targetH;
      ctx.drawImage(khabridasLogo, W / 2 + 36, footerY + 49, targetW, targetH);
    }

    // Simple clean footer tagline
    ctx.fillStyle = '#FDE900';
    ctx.font = '700 28px "Noto Sans Devanagari", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      'निष्पक्ष, निर्भीक, सटीक • ताज़ा खबरों व ई-पेपर के लिए जुड़े रहें',
      W / 2,
      footerY + 214
    );
    ctx.textAlign = 'left';

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png', 0.95)
    );
    if (!blob) return false;

    const dlUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = dlUrl;
    link.download = `bnw-story-${article.id || Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(dlUrl), 4000);
    return true;
  } catch {
    return false;
  }
}
