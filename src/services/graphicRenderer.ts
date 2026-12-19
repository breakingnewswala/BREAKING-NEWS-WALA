/**
 * BREAKING NEWS WALA (ब्रेकिंग न्यूज़ वाला)
 * Master Production Graphic Rendering Engine & Broadsheet Newspaper Renderer
 * 
 * Strict Invariant: Pure Canvas/OffscreenCanvas rendering logic separate from UI components.
 * Supports:
 * - 4:5, 1:1, 9:16, 16:9, 3:4 social aspect ratios.
 * - Broadsheet 32.9 cm x 52.0 cm (932.6 pt x 1474.0 pt) multi-column rendering.
 * - Dynamic Devanagari typography scaling and Indic-conjunct-safe word-gap justification.
 * - Mandatory ASCI 'विज्ञापन' badge on all advertisement placements.
 * - Layer compositing: Backgrounds, Images, Badges, Logos, Text, Mastheads, Stories, Ads.
 * - High-resolution PNG, WebP, and 300 DPI print export matching preview.
 */

import type {
  GraphicAspectRatio,
  GraphicItem,
  GraphicLayer,
  GraphicTemplate,
  EpaperPageDoc,
  EpaperPageElement,
  EpaperPageElementBounds,
} from '../types/index.ts';
import {
  BroadsheetGridEngine,
  BROADSHEET_CONSTANTS,
  calculateColumnGrid,
  detectAllCollisions,
} from '../utils/epaperLayout.ts';
import type {
  ColumnGridConfig,
  SnapGuideLine,
  CollisionReport,
  ResizeHandleType,
} from '../utils/epaperLayout.ts';
import {
  buildPrintPdfBlobFromJpegs,
  dataUrlToUint8Array,
  triggerBlobDownload,
} from '../utils/pdfExport.ts';
import type { PdfJpegPage } from '../utils/pdfExport.ts';

export {
  BroadsheetGridEngine,
  BROADSHEET_CONSTANTS,
  calculateColumnGrid,
  detectAllCollisions,
};
export type { ColumnGridConfig, SnapGuideLine, CollisionReport, ResizeHandleType };

export interface RenderOptions {
  scale?: number; // scale multiplier (default 1 for 1080p canvas)
  targetFormat?: 'png' | 'webp';
  quality?: number;
  showWatermark?: boolean;
}

export interface ArticleClippingRenderOptions {
  headline: string;
  subheadline?: string;
  body: string;
  reporterName: string;
  reporterBadge?: string;
  reporterAvatar?: string;
  photoUrl?: string;
  date?: string;
  district?: string;
  editionTitle?: string;
  format?: '1:1' | '4:5' | '9:16';
  category?: string;
  brand?: 'BNW' | 'KHABRIDAS';
  templateStyle?: 'classic' | 'breaking' | 'modern' | 'weekly' | 'minimal' | 'photo_story';
  headerBgColor?: string;
  headerTextColor?: string;
  footerBgColor?: string;
  footerTextColor?: string;
  accentColor?: string;
  tagline?: string;
  website?: string;
  logoUrl?: string;
  showReporterPersonalCard?: boolean;
  attributionLabel?: string;
}

export const ASPECT_RATIO_DIMENSIONS: Record<
  GraphicAspectRatio,
  { width: number; height: number; label: string }
> = {
  '4:5': { width: 1080, height: 1350, label: '4:5 (इंस्टाग्राम / फेसबुक फीड)' },
  '1:1': { width: 1080, height: 1080, label: '1:1 (स्क्वायर / व्हाट्सएप स्टेटस)' },
  '9:16': { width: 1080, height: 1920, label: '9:16 (स्टोरी / रील / वर्टिकल)' },
  '16:9': { width: 1920, height: 1080, label: '16:9 (वेब / लैंडस्केप थंबनेल)' },
  '3:4': { width: 1080, height: 1440, label: '3:4 (पोर्ट्रेट बैनर)' },
};

// ============================================================================
// TYPOGRAPHY CONTRACTS & DEVANAGARI JUSTIFICATION ENGINE
// ============================================================================

export interface JustifiedLineResult {
  justified: boolean;
  text: string;
  words: string[];
  wordWidths: number[];
  wordCount: number;
  spacePerGap: number;
  alignment: 'JUSTIFIED' | 'LEFT' | 'CENTER';
  gaps: number;
  lineWidth: number;
}

export interface ParagraphLayoutResult {
  lines: JustifiedLineResult[];
  totalLines: number;
  totalHeight: number;
  isOverflowing: boolean;
  terminalLineJustified: boolean;
}

export class DevanagariTypographyEngine {
  /**
   * Detects Devanagari script range (\u0900-\u097F) with conjuncts, matras, halants, nuktas.
   */
  public static isComplexDevanagari(text: string): boolean {
    return /[\u0900-\u097F]/.test(text) && /[\u094D\u093E-\u094C\u0902\u0903\u093C]/.test(text);
  }

  /**
   * Justifies a single line of Devanagari text by distributing extra width strictly across
   * inter-word gaps without breaking or mutating complex Indic conjuncts.
   * Invariant: Terminal lines of paragraphs or single-word lines remain un-justified (LEFT).
   */
  public static justifyDevanagariLine(
    words: string[],
    targetWidth: number,
    fontSize = 12,
    isTerminalLine = false,
    ctx?: CanvasRenderingContext2D
  ): JustifiedLineResult {
    if (!words || words.length === 0) {
      return {
        justified: false,
        text: '',
        words: [],
        wordWidths: [],
        wordCount: 0,
        spacePerGap: 0,
        alignment: 'LEFT',
        gaps: 0,
        lineWidth: 0,
      };
    }

    // Estimate intrinsic word widths (approx 0.62 * fontSize * length for Indic script when headless)
    const wordWidths = words.map((w) =>
      ctx ? ctx.measureText(w).width : Number((w.length * fontSize * 0.62).toFixed(2))
    );
    const sumWordWidths = wordWidths.reduce((a, b) => a + b, 0);

    // Terminal line or single-word line MUST remain left-aligned without extra gap stretching
    if (words.length === 1 || isTerminalLine) {
      return {
        justified: false,
        text: words.join(' '),
        words,
        wordWidths,
        wordCount: words.length,
        spacePerGap: 0,
        alignment: 'LEFT',
        gaps: Math.max(0, words.length - 1),
        lineWidth: sumWordWidths,
      };
    }

    const gaps = words.length - 1;
    const remainingWidth = Math.max(0, targetWidth - sumWordWidths);
    const spacePerGap = Number((remainingWidth / gaps).toFixed(2));

    // Maximum space clamp to prevent typographic white rivers
    const normalSpace = ctx ? ctx.measureText(' ').width : fontSize * 0.35;
    if (spacePerGap > normalSpace * 3.5 || spacePerGap > 24) {
      return {
        justified: false,
        text: words.join(' '),
        words,
        wordWidths,
        wordCount: words.length,
        spacePerGap: 0,
        alignment: 'LEFT',
        gaps,
        lineWidth: sumWordWidths,
      };
    }

    return {
      justified: true,
      text: words.join(' '),
      words,
      wordWidths,
      wordCount: words.length,
      spacePerGap,
      alignment: 'JUSTIFIED',
      gaps,
      lineWidth: targetWidth,
    };
  }

  /**
   * Wraps and justifies an entire paragraph of Devanagari text to a target width.
   * Guarantees that the final terminal line stays left-aligned.
   */
  public static wrapAndJustifyParagraph(
    text: string,
    targetWidth: number,
    fontSize = 12,
    maxLines = 10,
    ctx?: CanvasRenderingContext2D
  ): ParagraphLayoutResult {
    const rawWords = text.split(/\s+/).filter(Boolean);
    const lines: JustifiedLineResult[] = [];
    let currentWords: string[] = [];
    let currentWidth = 0;
    const normalSpace = ctx ? ctx.measureText(' ').width : fontSize * 0.3;

    for (const word of rawWords) {
      const wordWidth = ctx ? ctx.measureText(word).width : word.length * fontSize * 0.62;
      const testWidth = currentWidth + wordWidth + (currentWords.length > 0 ? normalSpace : 0);

      if (testWidth > targetWidth && currentWords.length > 0) {
        lines.push(this.justifyDevanagariLine(currentWords, targetWidth, fontSize, false, ctx));
        currentWords = [word];
        currentWidth = wordWidth;
      } else {
        currentWords.push(word);
        currentWidth += (currentWords.length > 1 ? normalSpace : 0) + wordWidth;
      }
    }

    if (currentWords.length > 0) {
      // Terminal line of paragraph stays strictly left-aligned
      lines.push(this.justifyDevanagariLine(currentWords, targetWidth, fontSize, true, ctx));
    }

    const estimatedLineHeight = fontSize * 1.35;
    const totalHeight = lines.length * estimatedLineHeight;
    const isOverflowing = lines.length > maxLines;

    return {
      lines,
      totalLines: lines.length,
      totalHeight,
      isOverflowing,
      terminalLineJustified: lines[lines.length - 1]?.justified === true,
    };
  }

  /**
   * Renders justified Devanagari text directly to a canvas 2D rendering context.
   */
  public static renderJustifiedText(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    width: number,
    lineHeight: number,
    fontSize: number,
    fontFamily = '"Noto Sans Devanagari", sans-serif',
    maxHeight?: number,
    color = '#0F172A'
  ): { linesRendered: number; totalHeight: number; isOverflowing: boolean } {
    ctx.save();
    ctx.font = `400 ${fontSize}px ${fontFamily}`;
    ctx.fillStyle = color;
    ctx.textBaseline = 'alphabetic';

    const maxLines = maxHeight ? Math.floor(maxHeight / lineHeight) : 999;
    const layout = this.wrapAndJustifyParagraph(text, width, fontSize, maxLines, ctx);

    let currentY = y + fontSize; // Baseline offset
    let linesRendered = 0;

    for (let i = 0; i < layout.lines.length; i++) {
      if (linesRendered >= maxLines) break;

      const line = layout.lines[i];
      let curX = x;

      if (line.justified && line.words.length > 1) {
        for (let w = 0; w < line.words.length; w++) {
          ctx.fillText(line.words[w], curX, currentY);
          curX += line.wordWidths[w] + line.spacePerGap;
        }
      } else {
        ctx.fillText(line.text, x, currentY);
      }

      currentY += lineHeight;
      linesRendered++;
    }

    ctx.restore();
    return {
      linesRendered,
      totalHeight: linesRendered * lineHeight,
      isOverflowing: layout.lines.length > maxLines,
    };
  }
}

// ============================================================================
// BROADSHEET RENDER OPTIONS
// ============================================================================

export interface BroadsheetRenderOptions {
  scale?: number;                // Zoom scale (default 1.0)
  panOffset?: { x: number; y: number };
  showGrid?: boolean;            // Display modular column overlays
  showGuidelines?: boolean;      // Display magnetic snap lines
  showMargins?: boolean;         // Display printable area boundary
  selectedElementId?: string | null;
  hoveredElementId?: string | null;
  draggedBounds?: EpaperPageElementBounds | null;
  activeSnapLines?: SnapGuideLine[];
  collidingElementIds?: string[];
  renderTarget?: 'screen' | 'export_print' | 'thumbnail';
  showTrimAndBleedMarks?: boolean; // Draw prepress corner trim marks, registration targets & CMYK swatches
  dpi?: number;
  totalPages?: number;
  onImageLoaded?: () => void;
}

// Image element cache and deduplicated async loader
const imageElementCache = new Map<string, HTMLImageElement>();
const pendingImageCallbacks = new Map<string, Set<() => void>>();

function triggerImageLoad(url: string, onLoaded?: () => void): void {
  if (!url || typeof Image === 'undefined') return;
  if (imageElementCache.has(url)) {
    const cached = imageElementCache.get(url)!;
    if (cached.complete && cached.naturalWidth > 0) return;
  }
  let callbacks = pendingImageCallbacks.get(url);
  if (callbacks) {
    if (onLoaded) callbacks.add(onLoaded);
    return;
  }
  callbacks = new Set();
  if (onLoaded) callbacks.add(onLoaded);
  pendingImageCallbacks.set(url, callbacks);

  const flushCallbacks = () => {
    const cbs = pendingImageCallbacks.get(url);
    pendingImageCallbacks.delete(url);
    if (cbs) {
      for (const cb of cbs) {
        try {
          cb();
        } catch {
          // ignore
        }
      }
    }
  };

  const img = new Image();
  const isSameOriginOrData =
    url.startsWith('/') ||
    url.startsWith('data:') ||
    url.startsWith('blob:') ||
    (typeof window !== 'undefined' && url.startsWith(window.location.origin));
  if (!isSameOriginOrData) {
    img.crossOrigin = 'anonymous';
  }
  img.onload = () => {
    if (img.naturalWidth > 0) {
      imageElementCache.set(url, img);
    }
    flushCallbacks();
  };
  img.onerror = () => {
    if (!isSameOriginOrData && img.crossOrigin) {
      // Retry without CORS taint-block for external images without Access-Control headers
      const retryImg = new Image();
      retryImg.onload = () => {
        if (retryImg.naturalWidth > 0) {
          imageElementCache.set(url, retryImg);
        }
        flushCallbacks();
      };
      retryImg.onerror = () => {
        flushCallbacks();
      };
      retryImg.src = url;
      return;
    }
    flushCallbacks();
  };
  img.src = url;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  if (imageElementCache.has(url)) {
    const cached = imageElementCache.get(url)!;
    if (cached.complete && cached.naturalWidth > 0) return Promise.resolve(cached);
  }

  return new Promise((resolve) => {
    if (typeof Image === 'undefined') {
      resolve({ complete: false, naturalWidth: 0, naturalHeight: 0 } as any);
      return;
    }
    triggerImageLoad(url, () => {
      resolve(imageElementCache.get(url) || ({ complete: false, naturalWidth: 0, naturalHeight: 0 } as any));
    });
  });
}

// ============================================================================
// MASTER GRAPHIC RENDERER CLASS
// ============================================================================

export class GraphicRenderer {
  /**
   * Resolves canonical dimensions for a given aspect ratio.
   */
  public static getDimensions(aspectRatio: GraphicAspectRatio): { width: number; height: number } {
    return ASPECT_RATIO_DIMENSIONS[aspectRatio] || ASPECT_RATIO_DIMENSIONS['4:5'];
  }

  /**
   * Wraps and measures Devanagari text with auto-scaling to prevent bounds overflow.
   */
  public static measureAndWrapText(
    ctx: CanvasRenderingContext2D,
    text: string,
    initialFontSize: number,
    maxWidth: number,
    maxHeight: number,
    fontFamily = 'Noto Sans Devanagari, Rozha One, sans-serif',
    fontWeight: string | number = '700',
    lineHeightMultiplier = 1.35
  ): { lines: string[]; finalFontSize: number; lineHeight: number } {
    let fontSize = initialFontSize;
    const minFontSize = 18;

    while (fontSize >= minFontSize) {
      ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
      const lineHeight = fontSize * lineHeightMultiplier;
      const words = text.split(' ');
      const lines: string[] = [];
      let currentLine = words[0] || '';

      for (let i = 1; i < words.length; i++) {
        const word = words[i];
        const testLine = `${currentLine} ${word}`;
        const metrics = ctx.measureText(testLine);
        if (metrics.width > maxWidth) {
          lines.push(currentLine);
          currentLine = word;
        } else {
          currentLine = testLine;
        }
      }
      lines.push(currentLine);

      const totalHeight = lines.length * lineHeight;
      if (totalHeight <= maxHeight || fontSize <= minFontSize) {
        return { lines, finalFontSize: fontSize, lineHeight };
      }

      fontSize -= 2; // Step down font size
    }

    return {
      lines: [text],
      finalFontSize: minFontSize,
      lineHeight: minFontSize * lineHeightMultiplier,
    };
  }

  /**
   * Draws a rounded rectangle path on canvas.
   */
  public static roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number
  ) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  /**
   * Renders the complete social graphic onto a target canvas element.
   */
  public static async renderToCanvas(
    canvas: HTMLCanvasElement,
    graphic: Partial<GraphicItem>,
    template?: Partial<GraphicTemplate>,
    options: RenderOptions = {}
  ): Promise<void> {
    const aspectRatio = graphic.aspectRatio || template?.aspectRatio || '4:5';
    const dims = this.getDimensions(aspectRatio);
    const scale = options.scale || 1;

    canvas.width = dims.width * scale;
    canvas.height = dims.height * scale;

    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('ERR_CANVAS_CONTEXT: Unable to obtain 2D canvas context.');

    ctx.save();
    ctx.scale(scale, scale);

    const W = dims.width;
    const H = dims.height;

    // 1. Render Background
    const bgStyle = template?.backgroundStyle || graphic.backgroundStyle || 'gradient-red';
    const bgColor = template?.backgroundColor || graphic.themeColor || '#0F172A';

    if (bgStyle === 'gradient-red') {
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#1E293B');
      grad.addColorStop(0.5, '#0F172A');
      grad.addColorStop(1, '#7F1D1D');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    } else if (bgStyle === 'dark-charcoal') {
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#0F172A');
      grad.addColorStop(1, '#020617');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    } else if (bgStyle === 'navy-blue') {
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#0F172A');
      grad.addColorStop(1, '#1E3A8A');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    } else if (bgStyle === 'breaking-yellow') {
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#78350F');
      grad.addColorStop(1, '#0F172A');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    } else {
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, W, H);
    }

    // 2. Render Main Featured Image if present
    const imageUrl = graphic.imageUrl || template?.layers?.find((l) => l.type === 'image')?.content;
    if (imageUrl) {
      try {
        const img = await loadImage(imageUrl);
        if (img && img.width > 0) {
          const imgY = H * 0.11;
          const imgH = H * 0.48;

          // Draw image with aspect fill
          ctx.save();
          const imgAspect = img.width / img.height;
          const targetAspect = W / imgH;

          let sx = 0, sy = 0, sw = img.width, sh = img.height;
          if (imgAspect > targetAspect) {
            sw = img.height * targetAspect;
            sx = (img.width - sw) / 2;
          } else {
            sh = img.width / targetAspect;
            sy = (img.height - sh) / 2;
          }

          ctx.drawImage(img, sx, sy, sw, sh, 0, imgY, W, imgH);

          // Subtle gradient overlay over image bottom to blend seamlessly into dark content area
          const overlayGrad = ctx.createLinearGradient(0, imgY + imgH - 120, 0, imgY + imgH);
          overlayGrad.addColorStop(0, 'rgba(15, 23, 42, 0)');
          overlayGrad.addColorStop(1, 'rgba(15, 23, 42, 1)');
          ctx.fillStyle = overlayGrad;
          ctx.fillRect(0, imgY + imgH - 120, W, 120);

          ctx.restore();
        }
      } catch (err) {
        console.warn('[GraphicRenderer] Image load warning:', err);
      }
    }

    // 3. Render Top Brand Masthead Bar
    const topBarHeight = H * 0.10;
    const mastheadGrad = ctx.createLinearGradient(0, 0, W, 0);
    mastheadGrad.addColorStop(0, '#0F172A');
    mastheadGrad.addColorStop(1, '#1E293B');
    ctx.fillStyle = mastheadGrad;
    ctx.fillRect(0, 0, W, topBarHeight);

    // Channel Tri-Color Border line
    ctx.fillStyle = '#ED1727';
    ctx.fillRect(0, topBarHeight - 6, W * 0.33, 6);
    ctx.fillStyle = '#FDE900';
    ctx.fillRect(W * 0.33, topBarHeight - 6, W * 0.33, 6);
    ctx.fillStyle = '#344FD6';
    ctx.fillRect(W * 0.66, topBarHeight - 6, W * 0.34, 6);

    // Channel Logo & Title
    ctx.save();
    // Red accent globe box
    this.roundRect(ctx, 40, 24, 56, 56, 12);
    ctx.fillStyle = '#ED1727';
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 32px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ब', 68, 52);

    // Brand Name Text
    ctx.textAlign = 'left';
    ctx.font = '900 36px "Rozha One", serif, sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('ब्रेकिंग न्यूज़ वाला', 114, 48);

    ctx.font = '700 16px sans-serif';
    ctx.fillStyle = '#ED1727';
    (ctx as any).letterSpacing = '2px';
    ctx.fillText('BREAKING NEWS WALA • MADHYA PRADESH', 116, 74);
    ctx.restore();

    // 4. Render Badges (Breaking News & District Tag)
    const isBreaking = graphic.isBreaking !== undefined ? graphic.isBreaking : true;
    const districtText = graphic.districtName || 'मध्य प्रदेश (समस्त 55 जिले)';

    const badgesY = H * 0.60;

    // Breaking Ribbon
    if (isBreaking) {
      ctx.save();
      const ribbonText = '🚨 बड़ी खबर | BREAKING';
      ctx.font = '900 24px "Noto Sans Devanagari", sans-serif';
      const textWidth = ctx.measureText(ribbonText).width;
      const ribbonW = textWidth + 36;
      const ribbonH = 48;

      this.roundRect(ctx, 40, badgesY, ribbonW, ribbonH, 8);
      ctx.fillStyle = '#ED1727';
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.textBaseline = 'middle';
      ctx.fillText(ribbonText, 58, badgesY + ribbonH / 2);
      ctx.restore();
    }

    // District Pill
    ctx.save();
    ctx.font = '800 22px "Noto Sans Devanagari", sans-serif';
    const distMetrics = ctx.measureText(districtText);
    const distW = distMetrics.width + 32;
    const distH = 48;
    const distStartX = isBreaking ? 40 + 320 : 40;

    this.roundRect(ctx, distStartX, badgesY, distW, distH, 8);
    ctx.fillStyle = '#FDE900';
    ctx.fill();

    ctx.fillStyle = '#0F172A';
    ctx.textBaseline = 'middle';
    ctx.fillText(districtText, distStartX + 16, badgesY + distH / 2);
    ctx.restore();

    // 5. Render Main Headline Text (Vernacular Anti-Clipping Devanagari)
    const headline =
      graphic.headline ||
      graphic.title ||
      'मध्य प्रदेश में महत्वपूर्ण प्रशासनिक फैसला, नए दिशा-निर्देश तत्काल प्रभाव से लागू';

    const headlineAreaX = 40;
    const headlineAreaY = badgesY + 70;
    const headlineAreaW = W - 80;
    const headlineAreaH = H * 0.22;

    const wrappedHeadline = this.measureAndWrapText(
      ctx,
      headline,
      50,
      headlineAreaW,
      headlineAreaH,
      '"Noto Sans Devanagari", "Rozha One", sans-serif',
      '800',
      1.35
    );

    ctx.save();
    ctx.font = `800 ${wrappedHeadline.finalFontSize}px "Noto Sans Devanagari", "Rozha One", sans-serif`;
    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 2;

    let textY = headlineAreaY + wrappedHeadline.finalFontSize;
    for (const line of wrappedHeadline.lines) {
      ctx.fillText(line, headlineAreaX, textY);
      textY += wrappedHeadline.lineHeight;
    }
    ctx.restore();

    // 6. Render Subtext / Standfirst
    const subtext =
      graphic.subtext ||
      'संबंधित विभाग ने आदेश की प्रतिलिपि समस्त जिला कलेक्टरों व पुलिस अधीक्षकों को प्रेषित की।';

    if (subtext) {
      const subAreaY = textY + 15;
      const subAreaH = H * 0.08;

      const wrappedSub = this.measureAndWrapText(
        ctx,
        subtext,
        24,
        headlineAreaW,
        subAreaH,
        '"Noto Sans Devanagari", sans-serif',
        '500',
        1.4
      );

      ctx.save();
      ctx.font = `500 ${wrappedSub.finalFontSize}px "Noto Sans Devanagari", sans-serif`;
      ctx.fillStyle = '#CBD5E1';

      let curSubY = subAreaY + wrappedSub.finalFontSize;
      for (const sLine of wrappedSub.lines) {
        ctx.fillText(sLine, headlineAreaX, curSubY);
        curSubY += wrappedSub.lineHeight;
      }
      ctx.restore();
    }

    // 7. Render Footer Bar (Byline, Channel Tagline, Verification)
    const footerH = 64;
    const footerY = H - footerH;

    ctx.save();
    ctx.fillStyle = '#0B1120';
    ctx.fillRect(0, footerY, W, footerH);

    ctx.fillStyle = '#64748B';
    ctx.font = '600 20px "Noto Sans Devanagari", sans-serif';
    ctx.textBaseline = 'middle';
    const authorStr = graphic.authorName ? `संवाददाता: ${graphic.authorName}` : 'ब्यूरो रिपोर्ट';
    ctx.fillText(`${authorStr} • विश्वसनीय व निष्पक्ष पत्रकारिता`, 40, footerY + footerH / 2);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#ED1727';
    ctx.font = '700 20px sans-serif';
    ctx.fillText('breakingnewswala.com', W - 40, footerY + footerH / 2);
    ctx.restore();

    ctx.restore();
  }


  // ==========================================================================
  // BROADSHEET CANVAS RENDERING PIPELINE
  // ==========================================================================

  /**
   * Renders an entire broadsheet newspaper page with modular column grid,
   * magnetic snap overlays, elements, and Devanagari justified typography.
   */
  public static renderBroadsheetPage(
    canvas: HTMLCanvasElement | any,
    page: EpaperPageDoc,
    options: BroadsheetRenderOptions = {}
  ): void {
    const scale = options.scale || 1.0;
    const panX = options.panOffset?.x || 0;
    const panY = options.panOffset?.y || 0;

    const pageWidth = BROADSHEET_CONSTANTS.PAGE_WIDTH_PT;
    const pageHeight = BROADSHEET_CONSTANTS.PAGE_HEIGHT_PT;

    if (canvas.width !== undefined && canvas.height !== undefined) {
      canvas.width = Math.round(pageWidth * scale);
      canvas.height = Math.round(pageHeight * scale);
    }

    const ctx = canvas.getContext ? canvas.getContext('2d') : null;
    if (!ctx) return;

    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(panX, panY);

    // 1. Background newsprint
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, pageWidth, pageHeight);

    // 1b. Prepress Trim & Bleed Marks, Registration Crosshairs & CMYK Calibration Bars
    if (options.showTrimAndBleedMarks) {
      ctx.save();
      const markLength = 20;
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 0.75;
      ctx.setLineDash([]);

      const tLeft = BROADSHEET_CONSTANTS.MARGIN_LEFT_PT;
      const tTop = BROADSHEET_CONSTANTS.MARGIN_TOP_PT;
      const tRight = BROADSHEET_CONSTANTS.MARGIN_LEFT_PT + BROADSHEET_CONSTANTS.PRINTABLE_WIDTH_PT;
      const tBottom = BROADSHEET_CONSTANTS.MARGIN_TOP_PT + BROADSHEET_CONSTANTS.PRINTABLE_HEIGHT_PT;

      // 8 Corner Crop Marks
      ctx.beginPath();
      ctx.moveTo(tLeft, tTop);
      ctx.lineTo(tLeft - markLength, tTop);
      ctx.moveTo(tLeft, tTop);
      ctx.lineTo(tLeft, tTop - markLength);

      ctx.moveTo(tRight, tTop);
      ctx.lineTo(tRight + markLength, tTop);
      ctx.moveTo(tRight, tTop);
      ctx.lineTo(tRight, tTop - markLength);

      ctx.moveTo(tLeft, tBottom);
      ctx.lineTo(tLeft - markLength, tBottom);
      ctx.moveTo(tLeft, tBottom);
      ctx.lineTo(tLeft, tBottom + markLength);

      ctx.moveTo(tRight, tBottom);
      ctx.lineTo(tRight + markLength, tBottom);
      ctx.moveTo(tRight, tBottom);
      ctx.lineTo(tRight, tBottom + markLength);
      ctx.stroke();

      // Center Registration Target (top margin)
      const midX = pageWidth / 2;
      const regY = tTop / 2;
      ctx.beginPath();
      ctx.arc(midX, regY, 8, 0, Math.PI * 2);
      ctx.moveTo(midX - 12, regY);
      ctx.lineTo(midX + 12, regY);
      ctx.moveTo(midX, regY - 12);
      ctx.lineTo(midX, regY + 12);
      ctx.stroke();

      // CMYK Calibration Swatches in top margin
      const cmykY = regY - 5;
      const swW = 14;
      const swH = 10;
      const colors = ['#00FFFF', '#FF00FF', '#FFFF00', '#000000'];
      colors.forEach((c, idx) => {
        ctx.fillStyle = c;
        ctx.fillRect(midX + 24 + idx * swW, cmykY, swW, swH);
        ctx.strokeRect(midX + 24 + idx * swW, cmykY, swW, swH);
      });

      ctx.restore();
    }

    // 2. Printable margin guidelines if requested
    if (options.showMargins) {
      ctx.save();
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(
        BROADSHEET_CONSTANTS.MARGIN_LEFT_PT,
        BROADSHEET_CONSTANTS.MARGIN_TOP_PT,
        BROADSHEET_CONSTANTS.PRINTABLE_WIDTH_PT,
        BROADSHEET_CONSTANTS.PRINTABLE_HEIGHT_PT
      );
      ctx.restore();
    }

    // 3. Dynamic Newspaper Header & Footer by Page Role (First Page / Inner Pages / Last Page)
    const pageNum = Number(page.pageNumber || 1);
    const totalPages = Number(options.totalPages || 0);
    const isFirstPage = pageNum === 1;
    const isLastPage =
      !isFirstPage &&
      ((totalPages > 1 && pageNum === totalPages) ||
        page.sectionType === 'BACK_PAGE' ||
        String(page.pageTitle || '').includes('अंतिम पृष्ठ'));
    const pageRole = isFirstPage ? 'FIRST_PAGE' : isLastPage ? 'LAST_PAGE' : 'INNER_PAGES';

    const hasExplicitHeaderEl = (page.elements || []).some(
      (el) => el.elementType === 'MASTHEAD' || el.elementType === 'HEADER'
    );
    const hasExplicitFooterEl = (page.elements || []).some(
      (el) => el.elementType === 'FOOTER'
    );

    // 3a. Top Header Band (when no explicit MASTHEAD/HEADER element is placed)
    if (!hasExplicitHeaderEl) {
      if (page.customHeaderConfig && Array.isArray(page.customHeaderConfig.elements) && page.customHeaderConfig.elements.length > 0) {
        const hdrHeight = Math.min(126, Math.max(44, Number(page.customHeaderConfig.heightPt) || (isFirstPage ? 96 : 62)));
        this.renderTemplateBand(
          ctx,
          page.customHeaderConfig,
          {
            x: BROADSHEET_CONSTANTS.MARGIN_LEFT_PT,
            y: 14,
            width: BROADSHEET_CONSTANTS.PRINTABLE_WIDTH_PT,
            height: hdrHeight,
          },
          page,
          totalPages,
          options.onImageLoaded
        );
      } else if (isLastPage) {
        // Distinct Last Page Closing Header at the VERY TOP
        const topY = 14;
        const hdrH = 66;
        ctx.save();
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(BROADSHEET_CONSTANTS.MARGIN_LEFT_PT, topY, BROADSHEET_CONSTANTS.PRINTABLE_WIDTH_PT, hdrH);
        ctx.fillStyle = '#ED1727';
        ctx.fillRect(BROADSHEET_CONSTANTS.MARGIN_LEFT_PT, topY, BROADSHEET_CONSTANTS.PRINTABLE_WIDTH_PT * 0.33, 3.5);
        ctx.fillStyle = '#FDE900';
        ctx.fillRect(BROADSHEET_CONSTANTS.MARGIN_LEFT_PT + BROADSHEET_CONSTANTS.PRINTABLE_WIDTH_PT * 0.33, topY, BROADSHEET_CONSTANTS.PRINTABLE_WIDTH_PT * 0.33, 3.5);
        ctx.fillStyle = '#344FD6';
        ctx.fillRect(BROADSHEET_CONSTANTS.MARGIN_LEFT_PT + BROADSHEET_CONSTANTS.PRINTABLE_WIDTH_PT * 0.66, topY, BROADSHEET_CONSTANTS.PRINTABLE_WIDTH_PT * 0.34, 3.5);

        ctx.fillStyle = '#ED1727';
        this.roundRect(ctx, BROADSHEET_CONSTANTS.MARGIN_LEFT_PT + 12, topY + 14, 62, 34, 6);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '900 12px "Noto Sans Devanagari", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('अंतिम', BROADSHEET_CONSTANTS.MARGIN_LEFT_PT + 43, topY + 31);

        ctx.textAlign = 'left';
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '900 19px "Rozha One", "Noto Sans Devanagari", serif';
        ctx.fillText('ब्रेकिंग न्यूज़ वाला • समापन एवं विशेष परिशिष्ट', BROADSHEET_CONSTANTS.MARGIN_LEFT_PT + 86, topY + 24);
        ctx.fillStyle = '#FDE900';
        ctx.font = '700 10px "Noto Sans Devanagari", sans-serif';
        ctx.fillText(page.pageTitle || 'अंतिम पृष्ठ (खेल, विचार एवं विशेष अंक)', BROADSHEET_CONSTANTS.MARGIN_LEFT_PT + 86, topY + 46);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#E2E8F0';
        ctx.font = '700 11px "Noto Sans Devanagari", sans-serif';
        ctx.fillText(
          `अंतिम पृष्ठ ${pageNum}${totalPages ? ` / ${totalPages}` : ''} | डिजिटल संस्करण`,
          pageWidth - BROADSHEET_CONSTANTS.MARGIN_RIGHT_PT - 12,
          topY + 32
        );
        ctx.restore();
      } else if (!isFirstPage) {
        // Common Inner Pages Running Header at TOP
        const folioY = 18;
        ctx.save();
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(BROADSHEET_CONSTANTS.MARGIN_LEFT_PT, folioY, BROADSHEET_CONSTANTS.PRINTABLE_WIDTH_PT, 48);

        ctx.fillStyle = '#0F172A';
        ctx.font = '800 12px "Noto Sans Devanagari", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('ब्रेकिंग न्यूज़ वाला • ई-पेपर संस्करण', BROADSHEET_CONSTANTS.MARGIN_LEFT_PT, folioY + 18);

        ctx.textAlign = 'center';
        ctx.font = '800 12px "Noto Sans Devanagari", sans-serif';
        ctx.fillStyle = '#ED1727';
        ctx.fillText(page.pageTitle || 'राज्य / आंचलिक समाचार', pageWidth / 2, folioY + 18);

        ctx.textAlign = 'right';
        ctx.font = '700 11px "Noto Sans Devanagari", sans-serif';
        ctx.fillStyle = '#475569';
        ctx.fillText(
          `पृष्ठ ${pageNum}${totalPages ? ` / ${totalPages}` : ''} | डिजिटल संस्करण`,
          pageWidth - BROADSHEET_CONSTANTS.MARGIN_RIGHT_PT,
          folioY + 18
        );

        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(BROADSHEET_CONSTANTS.MARGIN_LEFT_PT, folioY + 30);
        ctx.lineTo(pageWidth - BROADSHEET_CONSTANTS.MARGIN_RIGHT_PT, folioY + 30);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 3b. Bottom Footer Band (when no explicit FOOTER element is placed)
    if (!hasExplicitFooterEl) {
      const isSingleLineFtr = Boolean(page.customFooterConfig?.isSingleLine);
      const hasCustomFooter = Boolean(page.customFooterConfig && Array.isArray(page.customFooterConfig.elements) && page.customFooterConfig.elements.length > 0);
      const footerH = hasCustomFooter
        ? Math.min(72, Math.max(isSingleLineFtr ? 24 : 30, Number(page.customFooterConfig?.heightPt) || 46))
        : pageRole === 'LAST_PAGE'
        ? 60
        : pageRole === 'FIRST_PAGE'
        ? 52
        : 46;
      const footerTopY = hasCustomFooter
        ? pageHeight - Math.max(16, footerH + 12)
        : pageHeight - BROADSHEET_CONSTANTS.MARGIN_BOTTOM_PT + 16;
      if (hasCustomFooter) {
        this.renderTemplateBand(
          ctx,
          page.customFooterConfig,
          {
            x: BROADSHEET_CONSTANTS.MARGIN_LEFT_PT,
            y: footerTopY,
            width: BROADSHEET_CONSTANTS.PRINTABLE_WIDTH_PT,
            height: footerH,
          },
          page,
          totalPages,
          options.onImageLoaded
        );
      } else if (isFirstPage) {
        ctx.save();
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(BROADSHEET_CONSTANTS.MARGIN_LEFT_PT, footerTopY);
        ctx.lineTo(pageWidth - BROADSHEET_CONSTANTS.MARGIN_RIGHT_PT, footerTopY);
        ctx.stroke();

        ctx.font = '700 9.5px "Noto Sans Devanagari", sans-serif';
        ctx.fillStyle = '#0F172A';
        ctx.textAlign = 'left';
        ctx.fillText('RNI पंजीयन: MPBIL/2026/89412 • मध्य प्रदेश के 55 जिलों का नंबर-1 हिंदी डिजिटल दैनिक', BROADSHEET_CONSTANTS.MARGIN_LEFT_PT, footerTopY + 16);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#ED1727';
        ctx.fillText(`प्रथम पृष्ठ (1${totalPages ? `/${totalPages}` : ''}) • www.breakingnewswala.in`, pageWidth - BROADSHEET_CONSTANTS.MARGIN_RIGHT_PT, footerTopY + 16);
        ctx.restore();
      } else if (isLastPage) {
        ctx.save();
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(BROADSHEET_CONSTANTS.MARGIN_LEFT_PT, footerTopY, BROADSHEET_CONSTANTS.PRINTABLE_WIDTH_PT, footerH);
        ctx.fillStyle = '#ED1727';
        ctx.fillRect(BROADSHEET_CONSTANTS.MARGIN_LEFT_PT, footerTopY, BROADSHEET_CONSTANTS.PRINTABLE_WIDTH_PT, 2.5);
        ctx.font = '700 9.5px "Noto Sans Devanagari", sans-serif';
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.fillText('स्वामी, मुद्रक एवं प्रकाशक: ब्रेकिंग न्यूज़ वाला मीडिया नेटवर्क, भोपाल (म.प्र.) • RNI: MPBIL/2026/89412', pageWidth / 2, footerTopY + 22);
        ctx.font = '600 9px "Noto Sans Devanagari", sans-serif';
        ctx.fillStyle = '#FDE900';
        ctx.fillText(`संपादकीय कार्यालय: एम.पी. नगर, जोन-2, भोपाल • © 2026 सर्वाधिकार सुरक्षित • अंतिम पृष्ठ (${pageNum})`, pageWidth / 2, footerTopY + 42);
        ctx.restore();
      } else {
        ctx.save();
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(BROADSHEET_CONSTANTS.MARGIN_LEFT_PT, footerTopY);
        ctx.lineTo(pageWidth - BROADSHEET_CONSTANTS.MARGIN_RIGHT_PT, footerTopY);
        ctx.stroke();

        ctx.font = '600 9px "Noto Sans Devanagari", sans-serif';
        ctx.fillStyle = '#64748B';
        ctx.textAlign = 'left';
        ctx.fillText('ब्रेकिंग न्यूज़ वाला • मध्य प्रदेश प्रादेशिक एवं जिला समाचार', BROADSHEET_CONSTANTS.MARGIN_LEFT_PT, footerTopY + 15);
        ctx.textAlign = 'center';
        ctx.fillText('www.breakingnewswala.in', pageWidth / 2, footerTopY + 15);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#0F172A';
        ctx.fillText(`पृष्ठ ${pageNum}${totalPages ? ` / ${totalPages}` : ''}`, pageWidth - BROADSHEET_CONSTANTS.MARGIN_RIGHT_PT, footerTopY + 15);
        ctx.restore();
      }
    }

    // 4. Modular Column Grid Overlay (if enabled)
    if (options.showGrid) {
      const grid = calculateColumnGrid(page.gridColumns || 8);
      ctx.save();
      for (let i = 0; i < grid.columnOffsets.length; i++) {
        // Draw column box
        ctx.fillStyle = 'rgba(59, 130, 246, 0.04)';
        ctx.fillRect(
          grid.columnOffsets[i],
          BROADSHEET_CONSTANTS.MARGIN_TOP_PT,
          grid.columnWidth,
          BROADSHEET_CONSTANTS.PRINTABLE_HEIGHT_PT
        );

        // Column boundary lines
        ctx.strokeStyle = 'rgba(59, 130, 246, 0.2)';
        ctx.lineWidth = 0.75;
        ctx.strokeRect(
          grid.columnOffsets[i],
          BROADSHEET_CONSTANTS.MARGIN_TOP_PT,
          grid.columnWidth,
          BROADSHEET_CONSTANTS.PRINTABLE_HEIGHT_PT
        );

        // Column label
        ctx.fillStyle = 'rgba(37, 99, 235, 0.4)';
        ctx.font = '600 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          `C${i + 1}`,
          grid.columnOffsets[i] + grid.columnWidth / 2,
          BROADSHEET_CONSTANTS.MARGIN_TOP_PT - 6
        );
      }
      ctx.restore();
    }

    // 5. Render Page Elements sorted by zIndex
    const sortedElements = [...(page.elements || [])].sort(
      (a, b) => (a.zIndex || 1) - (b.zIndex || 1)
    );

    for (const el of sortedElements) {
      const rawBounds =
        el.id === options.selectedElementId && options.draggedBounds
          ? options.draggedBounds
          : el.bounds;

      const isBandElement = el.elementType === 'MASTHEAD' || el.elementType === 'HEADER' || el.elementType === 'FOOTER';
      const bounds: EpaperPageElementBounds = {
        x: rawBounds.x >= BROADSHEET_CONSTANTS.MARGIN_LEFT_PT ? rawBounds.x : BROADSHEET_CONSTANTS.MARGIN_LEFT_PT + (rawBounds.x || 0),
        y: isBandElement
          ? (rawBounds.y >= 8 ? rawBounds.y : 16 + (rawBounds.y || 0))
          : (rawBounds.y >= BROADSHEET_CONSTANTS.MARGIN_TOP_PT ? rawBounds.y : BROADSHEET_CONSTANTS.MARGIN_TOP_PT + (rawBounds.y || 0)),
        width: rawBounds.width,
        height: rawBounds.height,
      };

      this.renderBroadsheetElement(ctx, el, bounds, options.onImageLoaded);
    }

    // 6. Interactive Overlays (Selection, Handles, Collisions, Snap Guidelines)
    if (options.renderTarget !== 'export_print') {
      // Draw Red Collision Warnings
      if (options.collidingElementIds && options.collidingElementIds.length > 0) {
        ctx.save();
        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.fillStyle = 'rgba(239, 68, 68, 0.15)';

        for (const el of sortedElements) {
          if (options.collidingElementIds.includes(el.id)) {
            const rawB = el.id === options.selectedElementId && options.draggedBounds
              ? options.draggedBounds
              : el.bounds;
            const isBandEl = el.elementType === 'MASTHEAD' || el.elementType === 'HEADER' || el.elementType === 'FOOTER';
            const b: EpaperPageElementBounds = {
              x: rawB.x >= BROADSHEET_CONSTANTS.MARGIN_LEFT_PT ? rawB.x : BROADSHEET_CONSTANTS.MARGIN_LEFT_PT + (rawB.x || 0),
              y: isBandEl
                ? (rawB.y >= 8 ? rawB.y : 16 + (rawB.y || 0))
                : (rawB.y >= BROADSHEET_CONSTANTS.MARGIN_TOP_PT ? rawB.y : BROADSHEET_CONSTANTS.MARGIN_TOP_PT + (rawB.y || 0)),
              width: rawB.width,
              height: rawB.height,
            };
            ctx.fillRect(b.x, b.y, b.width, b.height);
            ctx.strokeRect(b.x, b.y, b.width, b.height);

            // Warning pill
            ctx.save();
            ctx.setLineDash([]);
            ctx.fillStyle = '#EF4444';
            this.roundRect(ctx, b.x + 4, b.y + 4, 76, 18, 4);
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.font = '700 9px "Noto Sans Devanagari", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('⚠️ ओवरलैप', b.x + 42, b.y + 13);
            ctx.restore();
          }
        }
        ctx.restore();
      }

      // Draw Cyan Magnetic Snap Guidelines
      if (options.activeSnapLines && options.activeSnapLines.length > 0) {
        ctx.save();
        ctx.strokeStyle = '#06B6D4';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);

        for (const line of options.activeSnapLines) {
          ctx.beginPath();
          if (line.axis === 'x') {
            ctx.moveTo(line.position, 0);
            ctx.lineTo(line.position, pageHeight);
          } else {
            ctx.moveTo(0, line.position);
            ctx.lineTo(pageWidth, line.position);
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      // Draw Selected Element Outline & 8 Resize Handles
      if (options.selectedElementId) {
        const selEl = sortedElements.find((e) => e.id === options.selectedElementId);
        if (selEl) {
          const b = options.draggedBounds || selEl.bounds;
          ctx.save();
          ctx.strokeStyle = '#2563EB';
          ctx.lineWidth = 2;
          ctx.setLineDash([]);
          ctx.strokeRect(b.x, b.y, b.width, b.height);

          // 8 Resize Handles: nw, n, ne, e, se, s, sw, w
          const handleSize = 8;
          const half = handleSize / 2;
          const handles = [
            { x: b.x, y: b.y }, // nw
            { x: b.x + b.width / 2, y: b.y }, // n
            { x: b.x + b.width, y: b.y }, // ne
            { x: b.x + b.width, y: b.y + b.height / 2 }, // e
            { x: b.x + b.width, y: b.y + b.height }, // se
            { x: b.x + b.width / 2, y: b.y + b.height }, // s
            { x: b.x, y: b.y + b.height }, // sw
            { x: b.x, y: b.y + b.height / 2 }, // w
          ];

          ctx.fillStyle = '#FFFFFF';
          ctx.strokeStyle = '#2563EB';
          ctx.lineWidth = 1.5;

          for (const h of handles) {
            ctx.fillRect(h.x - half, h.y - half, handleSize, handleSize);
            ctx.strokeRect(h.x - half, h.y - half, handleSize, handleSize);
          }

          // Top Info Pill
          ctx.fillStyle = '#2563EB';
          const label = `${selEl.elementType} • ${Math.round(b.width)}pt × ${Math.round(b.height)}pt (${selEl.colSpan || 1} Col)`;
          ctx.font = '600 10px sans-serif';
          const tagW = ctx.measureText(label).width + 16;
          this.roundRect(ctx, b.x, Math.max(0, b.y - 22), tagW, 18, 4);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, b.x + 8, Math.max(9, b.y - 13));

          ctx.restore();
        }
      }
    }

    // Freehand Drawings (Brush Tool Strokes)
    if (page.freehandDrawings && page.freehandDrawings.length > 0) {
      ctx.save();
      for (const stroke of page.freehandDrawings) {
        if (!stroke.points || stroke.points.length < 2) continue;
        ctx.save();
        ctx.strokeStyle = stroke.color || '#EF4444';
        ctx.lineWidth = stroke.strokeWidth || stroke.size || 3;
        ctx.globalAlpha =
          stroke.opacity !== undefined
            ? stroke.opacity
            : stroke.tool === 'highlighter' || stroke.type === 'highlighter'
            ? 0.35
            : 1.0;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
        for (let i = 1; i < stroke.points.length; i++) {
          ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
        }
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    ctx.restore();
  }

  /**
   * High-Resolution 300 DPI broadsheet canvas rendering method.
   * Computes scale factor 300 / 72 = 4.1666667 and renders with export_print target.
   */
  public static renderHighResBroadsheetPage(
    canvas: HTMLCanvasElement | any,
    page: EpaperPageDoc,
    options: BroadsheetRenderOptions = {}
  ): void {
    const dpi = options.dpi || 300;
    const scale = dpi / 72;
    this.renderBroadsheetPage(canvas, page, {
      ...options,
      scale,
      renderTarget: 'export_print',
      showTrimAndBleedMarks: options.showTrimAndBleedMarks !== undefined ? options.showTrimAndBleedMarks : true,
      showGrid: false,
      showGuidelines: false,
      showMargins: false,
    });
  }

  /**
   * Preloads all image and advertisement assets for an epaper page to ensure
   * instant, flicker-free canvas rendering.
   */
  public static async preloadPageImages(page: EpaperPageDoc): Promise<void> {
    if (!page) return;
    const urls: string[] = [];
    const collectFromConfig = (cfg: any) => {
      if (cfg && Array.isArray(cfg.elements)) {
        for (const item of cfg.elements) {
          if (item?.logoUrl) urls.push(item.logoUrl);
        }
      }
    };
    collectFromConfig(page.customHeaderConfig);
    collectFromConfig(page.customFooterConfig);
    if (Array.isArray(page.elements)) {
      for (const el of page.elements) {
        if ((el.elementType === 'IMAGE' || el.elementType === 'AD' || el.elementType === 'STORY') && el.imageUrl) {
          urls.push(el.imageUrl);
        }
        collectFromConfig(el.headerConfig);
        collectFromConfig(el.footerConfig);
      }
    }
    const uniqueUrls = Array.from(new Set(urls.filter(Boolean)));
    if (uniqueUrls.length === 0) return;
    await Promise.all(
      uniqueUrls.map((url) => loadImage(url).catch(() => null))
    );
  }

  /**
   * Breaks text into lines strictly bounded by maxWidth.
   * Protects Indic conjuncts and word boundaries.
   */
  public static wrapTextToLines(
    ctx: CanvasRenderingContext2D,
    text: string,
    maxWidth: number
  ): string[] {
    if (!text) return [];
    const paragraphs = text.split('\n');
    const allLines: string[] = [];

    for (const para of paragraphs) {
      const words = para.split(/\s+/).filter(Boolean);
      if (words.length === 0) continue;

      let currentLine = '';
      for (const word of words) {
        const testLine = currentLine ? `${currentLine} ${word}` : word;
        const testWidth = ctx.measureText(testLine).width;

        if (testWidth > maxWidth && currentLine) {
          allLines.push(currentLine);
          currentLine = word;
        } else if (testWidth > maxWidth && !currentLine) {
          allLines.push(word);
          currentLine = '';
        } else {
          currentLine = testLine;
        }
      }
      if (currentLine) {
        allLines.push(currentLine);
      }
    }

    return allLines;
  }

  /**
   * Dispatches and renders an individual broadsheet element.
   */
  public static renderBroadsheetElement(
    ctx: CanvasRenderingContext2D,
    el: EpaperPageElement,
    bounds: EpaperPageElementBounds,
    onImageLoaded?: () => void
  ): void {
    ctx.save();

    // Clip to element bounds to prevent accidental bleed
    ctx.beginPath();
    ctx.rect(bounds.x, bounds.y, bounds.width, bounds.height);
    ctx.clip();

    switch (el.elementType) {
      case 'MASTHEAD':
      case 'HEADER':
        this.renderMastheadElement(ctx, el, bounds);
        break;
      case 'FOOTER':
        this.renderFooterElement(ctx, el, bounds);
        break;
      case 'HEADLINE':
        this.renderHeadlineElement(ctx, el, bounds);
        break;
      case 'STORY':
        this.renderStoryElement(ctx, el, bounds, onImageLoaded);
        break;
      case 'IMAGE':
        this.renderImageElement(ctx, el, bounds, onImageLoaded);
        break;
      case 'AD':
        this.renderAdElement(ctx, el, bounds, onImageLoaded);
        break;
      case 'COLUMN':
        this.renderColumnElement(ctx, el, bounds);
        break;
      case 'SHAPE':
        this.renderShapeElement(ctx, el, bounds);
        break;
      case 'DIVIDER':
        this.renderDividerElement(ctx, el, bounds);
        break;
      case 'TEXT':
        this.renderTextElement(ctx, el, bounds);
        break;
      default:
        this.renderStoryElement(ctx, el, bounds, onImageLoaded);
        break;
    }

    ctx.restore();
  }


  private static renderTemplateBand(
    ctx: CanvasRenderingContext2D,
    config: any,
    b: EpaperPageElementBounds,
    page?: EpaperPageDoc,
    totalPages?: number,
    onImageLoaded?: () => void
  ): void {
    const bgColor = config.backgroundColor || '#FFFFFF';
    const textColor = config.color || '#0F172A';
    const hasTricolor = config.hasTricolorRibbon === true;
    const isSingleLine = Boolean(config.isSingleLine);

    ctx.save();
    ctx.fillStyle = bgColor;
    ctx.fillRect(b.x, b.y, b.width, b.height);

    if (hasTricolor) {
      ctx.fillStyle = '#ED1727';
      ctx.fillRect(b.x, b.y, b.width * 0.33, 3.5);
      ctx.fillStyle = '#FDE900';
      ctx.fillRect(b.x + b.width * 0.33, b.y, b.width * 0.33, 3.5);
      ctx.fillStyle = '#344FD6';
      ctx.fillRect(b.x + b.width * 0.66, b.y, b.width * 0.34, 3.5);
    }

    const pageNum = page?.pageNumber || 1;
    const dateStr = new Date().toLocaleDateString('hi-IN', { day: 'numeric', month: 'long', year: 'numeric' });
    const replaceVars = (raw: string) =>
      String(raw || '')
        .replace(/\{PAGE_NUMBER\}/g, String(pageNum))
        .replace(/\{TOTAL_PAGES\}/g, String(totalPages || 12))
        .replace(/\{DATE\}/g, dateStr)
        .replace(/\{SECTION\}/g, page?.pageTitle || 'समाचार');

    if (Array.isArray(config.elements)) {
      const templateH = config.heightPt || b.height || 60;
      const scaleY = b.height / templateH;
      const scaleX = b.width / 848;

      const sortedItems = [...config.elements].sort((a, z) => (a.zIndex || 1) - (z.zIndex || 1));
      for (const item of sortedItems) {
        if (item.type === 'DIVIDER') {
          ctx.fillStyle = item.backgroundColor || config.borderColor || '#0F172A';
          ctx.fillRect(b.x + item.x * scaleX, b.y + item.y * scaleY, item.width * scaleX, Math.max(0.8, (item.height || 2) * scaleY));
          continue;
        }

        ctx.save();
        const itemX = b.x + item.x * scaleX;
        const itemY = b.y + item.y * scaleY;
        const itemW = item.width * scaleX;
        const itemH = item.height * scaleY;

        if (item.type === 'LOGO') {
          if (item.logoUrl) {
            const cachedLogo = imageElementCache.get(item.logoUrl);
            if (item.backgroundColor && item.backgroundColor !== 'transparent') {
              this.roundRect(ctx, itemX, itemY, itemW, itemH, 6);
              ctx.fillStyle = item.backgroundColor;
              ctx.fill();
            }
            if (cachedLogo && cachedLogo.complete && cachedLogo.naturalWidth > 0) {
              const aspect = cachedLogo.naturalWidth / cachedLogo.naturalHeight;
              const boxAspect = itemW / itemH;
              let drawW = itemW;
              let drawH = itemH;
              if (aspect > boxAspect) {
                drawH = itemW / aspect;
              } else {
                drawW = itemH * aspect;
              }
              ctx.drawImage(cachedLogo, itemX + (itemW - drawW) / 2, itemY + (itemH - drawH) / 2, drawW, drawH);
              ctx.restore();
              continue;
            } else {
              triggerImageLoad(item.logoUrl, onImageLoaded);
            }
          }
          const lSize = Math.min(itemW, itemH);
          this.roundRect(ctx, itemX, itemY, Math.max(24, itemW), lSize, 6);
          ctx.fillStyle = item.backgroundColor && item.backgroundColor !== 'transparent' ? item.backgroundColor : '#ED1727';
          ctx.fill();
          ctx.fillStyle = item.color || '#FFFFFF';
          const logoFontSize = Math.max(10, Math.round(Math.min(itemH * 0.56, (item.fontSize || 16) * Math.min(scaleX, scaleY))));
          ctx.font = `900 ${logoFontSize}px "Noto Sans Devanagari", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(replaceVars(item.text || 'ख'), itemX + Math.max(24, itemW) / 2, itemY + lSize / 2);
        } else {
          // Optional badge/pill background rectangle
          if (item.backgroundColor && item.backgroundColor !== 'transparent') {
            this.roundRect(ctx, itemX, itemY, itemW, itemH, 3);
            ctx.fillStyle = item.backgroundColor;
            ctx.fill();
          }
          ctx.fillStyle = item.color || textColor;
          const minFont = isSingleLine ? 6.2 : 7.5;
          let fSize = Math.max(minFont, (item.fontSize || 11) * Math.min(scaleX, scaleY));
          ctx.font = `${item.fontWeight || '700'} ${fSize}px ${item.fontFamily || '"Noto Sans Devanagari", sans-serif'}`;
          const contentText = replaceVars(item.text || item.label || '');
          // Shrink single-line imprint text gracefully if wider than available box
          if (isSingleLine && ctx.measureText && contentText) {
            let measured = ctx.measureText(contentText).width;
            while (measured > itemW - 4 && fSize > 5.2) {
              fSize -= 0.3;
              ctx.font = `${item.fontWeight || '700'} ${fSize}px ${item.fontFamily || '"Noto Sans Devanagari", sans-serif'}`;
              measured = ctx.measureText(contentText).width;
            }
          }
          ctx.textAlign = (item.textAlign as any) || 'left';
          ctx.textBaseline = 'middle';
          const drawX = item.textAlign === 'center' ? itemX + itemW / 2 : item.textAlign === 'right' ? itemX + itemW - 4 : itemX + 2;
          ctx.fillText(contentText, drawX, itemY + itemH / 2);
        }
        ctx.restore();
      }
    }

    if (!isSingleLine) {
      ctx.strokeStyle = config.borderColor || '#0F172A';
      ctx.lineWidth = 1;
      ctx.strokeRect(b.x, b.y, b.width, b.height);
    }
    ctx.restore();
  }

  private static renderFooterElement(
    ctx: CanvasRenderingContext2D,
    el: EpaperPageElement,
    b: EpaperPageElementBounds
  ): void {
    const cfg = el.footerConfig || el.headerConfig;
    if (cfg && Array.isArray(cfg.elements) && cfg.elements.length > 0) {
      this.renderTemplateBand(ctx, { ...cfg, backgroundColor: el.backgroundColor || cfg.backgroundColor }, b);
      return;
    }
    ctx.save();
    ctx.fillStyle = el.backgroundColor || '#F8FAFC';
    ctx.fillRect(b.x, b.y, b.width, b.height);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(b.x, b.y, b.width, 2);
    ctx.fillStyle = el.color || '#334155';
    ctx.font = '700 10px "Noto Sans Devanagari", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(el.customHeadline || 'ब्रेकिंग न्यूज़ वाला • RNI: MPBIL/2026/89412', b.x + 12, b.y + b.height / 2);
    ctx.textAlign = 'right';
    ctx.fillText(el.byline || 'www.breakingnewswala.in', b.x + b.width - 12, b.y + b.height / 2);
    ctx.restore();
  }

  private static drawFittedImage(
    ctx: CanvasRenderingContext2D,
    url: string,
    x: number,
    y: number,
    w: number,
    h: number,
    objectFit: 'cover' | 'contain' | 'fill' = 'cover',
    onImageLoaded?: () => void
  ): boolean {
    if (!url || w <= 0 || h <= 0) return false;
    const cachedImg = imageElementCache.get(url);
    if (cachedImg && cachedImg.complete && cachedImg.naturalWidth > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();

      if (objectFit === 'fill') {
        ctx.drawImage(cachedImg, x, y, w, h);
      } else if (objectFit === 'contain') {
        const imgAspect = cachedImg.naturalWidth / cachedImg.naturalHeight;
        const targetAspect = w / h;
        let dw = w;
        let dh = h;
        let dx = x;
        let dy = y;
        if (imgAspect > targetAspect) {
          dh = w / imgAspect;
          dy = y + (h - dh) / 2;
        } else {
          dw = h * imgAspect;
          dx = x + (w - dw) / 2;
        }
        ctx.drawImage(cachedImg, dx, dy, dw, dh);
      } else {
        // Default: cover
        const imgAspect = cachedImg.naturalWidth / cachedImg.naturalHeight;
        const targetAspect = w / h;
        let sx = 0;
        let sy = 0;
        let sWidth = cachedImg.naturalWidth;
        let sHeight = cachedImg.naturalHeight;
        if (imgAspect > targetAspect) {
          sWidth = cachedImg.naturalHeight * targetAspect;
          sx = (cachedImg.naturalWidth - sWidth) / 2;
        } else {
          sHeight = cachedImg.naturalWidth / targetAspect;
          sy = (cachedImg.naturalHeight - sHeight) / 2;
        }
        ctx.drawImage(cachedImg, sx, sy, sWidth, sHeight, x, y, w, h);
      }

      ctx.restore();
      return true;
    }

    triggerImageLoad(url, onImageLoaded);
    return false;
  }

  /**
   * Renders traditional or custom newspaper Masthead / Header (PART 4).
   */
  private static renderMastheadElement(
    ctx: CanvasRenderingContext2D,
    el: EpaperPageElement,
    b: EpaperPageElementBounds
  ): void {
    const bgColor = el.backgroundColor || el.headerConfig?.backgroundColor || '#FFFFFF';
    const textColor = el.color || el.headerConfig?.color || '#0F172A';
    const hasTricolor = el.headerConfig?.hasTricolorRibbon !== false;

    // Background fill
    ctx.fillStyle = bgColor;
    ctx.fillRect(b.x, b.y, b.width, b.height);

    // Masthead Tricolor Ribbon
    if (hasTricolor) {
      ctx.fillStyle = '#ED1727';
      ctx.fillRect(b.x, b.y, b.width * 0.33, 4);
      ctx.fillStyle = '#FDE900';
      ctx.fillRect(b.x + b.width * 0.33, b.y, b.width * 0.33, 4);
      ctx.fillStyle = '#344FD6';
      ctx.fillRect(b.x + b.width * 0.66, b.y, b.width * 0.34, 4);
    }

    // If template has specific structured elements, delegate to unified renderTemplateBand
    if (el.headerConfig && Array.isArray(el.headerConfig.elements) && el.headerConfig.elements.length > 0) {
      this.renderTemplateBand(ctx, { ...el.headerConfig, backgroundColor: el.backgroundColor || el.headerConfig.backgroundColor }, b);
      return;
    }

    // Fallback: Standard Masthead Rendering with customHeadline / byline / colors
    const logoSize = Math.min(50, b.height * 0.55);
    const logoX = b.x + 12;
    const logoY = b.y + (hasTricolor ? 10 : 6);

    this.roundRect(ctx, logoX, logoY, logoSize, logoSize, 8);
    ctx.fillStyle = '#ED1727';
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 ${Math.round(logoSize * 0.6)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ब', logoX + logoSize / 2, logoY + logoSize / 2);

    // Title: customHeadline or "ब्रेकिंग न्यूज़ वाला"
    const titleText = el.customHeadline || 'ब्रेकिंग न्यूज़ वाला';
    ctx.textAlign = 'left';
    ctx.font = `900 ${Math.min(48, Math.round(b.height * 0.42))}px "Rozha One", "Noto Sans Devanagari", serif`;
    ctx.fillStyle = textColor;
    ctx.fillText(titleText, logoX + logoSize + 14, b.y + b.height * 0.45);

    // Subtitle & Regional Bar
    const taglineText = el.customSubheadline || 'मध्य प्रदेश का सबसे विश्वसनीय एवं निर्भीक डिजिटल दैनिक • 55 जिलों की धड़कन';
    ctx.font = '700 11px "Noto Sans Devanagari", sans-serif';
    ctx.fillStyle = '#ED1727';
    ctx.fillText(taglineText, logoX + logoSize + 16, b.y + b.height * 0.72);

    // Right side folio / date
    if (b.width > 500) {
      ctx.textAlign = 'right';
      ctx.font = '700 10px "Noto Sans Devanagari", sans-serif';
      ctx.fillStyle = '#475569';
      ctx.fillText(el.byline || 'भोपाल • डाक संस्करण • मूल्य: ₹4.00', b.x + b.width - 14, b.y + b.height * 0.45);
    }

    // Imprint strip at bottom
    ctx.strokeStyle = el.borderColor || '#0F172A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y + b.height - 2);
    ctx.lineTo(b.x + b.width, b.y + b.height - 2);
    ctx.stroke();
  }

  /**
   * Renders primitive shapes (Rectangle, Circle, Line).
   */
  private static renderShapeElement(
    ctx: CanvasRenderingContext2D,
    el: EpaperPageElement,
    b: EpaperPageElementBounds
  ): void {
    ctx.save();
    ctx.fillStyle = el.backgroundColor || 'rgba(59, 130, 246, 0.1)';
    ctx.strokeStyle = el.borderColor || '#3B82F6';
    ctx.lineWidth = el.borderWidth || 1;

    if (el.shapeType === 'circle') {
      ctx.beginPath();
      ctx.arc(b.x + b.width / 2, b.y + b.height / 2, Math.min(b.width, b.height) / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillRect(b.x, b.y, b.width, b.height);
      ctx.strokeRect(b.x, b.y, b.width, b.height);
    }
    ctx.restore();
  }

  /**
   * Renders horizontal/vertical decorative divider lines.
   */
  private static renderDividerElement(
    ctx: CanvasRenderingContext2D,
    el: EpaperPageElement,
    b: EpaperPageElementBounds
  ): void {
    ctx.save();
    ctx.fillStyle = el.backgroundColor || el.color || '#0F172A';
    ctx.fillRect(b.x, b.y, b.width, Math.max(1, b.height));
    ctx.restore();
  }

  /**
   * Renders standalone text block.
   */
  private static renderTextElement(
    ctx: CanvasRenderingContext2D,
    el: EpaperPageElement,
    b: EpaperPageElementBounds
  ): void {
    ctx.save();
    if (el.backgroundColor && el.backgroundColor !== 'transparent') {
      ctx.fillStyle = el.backgroundColor;
      ctx.fillRect(b.x, b.y, b.width, b.height);
    }

    ctx.fillStyle = el.color || '#0F172A';
    const fontSize = el.fontSize || 12;
    ctx.font = `${el.fontWeight || 'normal'} ${fontSize}px ${el.fontFamily || '"Noto Sans Devanagari", sans-serif'}`;
    ctx.textAlign = el.textAlign === 'justify' ? 'left' : ((el.textAlign as CanvasTextAlign) || 'left');
    ctx.textBaseline = 'top';

    const text = el.customHeadline || el.customBodyText || 'टेक्स्ट बॉक्स';
    const startX = el.textAlign === 'center' ? b.x + b.width / 2 : el.textAlign === 'right' ? b.x + b.width - 4 : b.x + 4;
    ctx.fillText(text, startX, b.y + 4);
    ctx.restore();
  }

  /**
   * Renders bold newspaper Headline block with deck/kicker, dynamic font sizing,
   * Indic line-wrapping, and ellipsis protection against overflow.
   */
  private static renderHeadlineElement(
    ctx: CanvasRenderingContext2D,
    el: EpaperPageElement,
    b: EpaperPageElementBounds
  ): void {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(b.x, b.y, b.width, b.height);

    let curY = b.y;

    // Kicker if present
    if (el.customSubheadline) {
      ctx.fillStyle = '#ED1727';
      ctx.font = '800 12px "Noto Sans Devanagari", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(el.customSubheadline, b.x + 3, curY + 2);
      curY += 18;
    }

    const availableH = Math.max(16, b.y + b.height - curY - 4);
    const text = (el.customHeadline || 'मुख्य समाचार का प्रमुख शीर्षक').trim();
    const isCenter = el.textAlign === 'center';
    const textX = isCenter ? b.x + b.width / 2 : b.x + 3;
    const maxW = Math.max(40, b.width - 6);

    // Dynamically scale font size so entire headline fits cleanly without clipping
    let bestFontSize = Math.min(36, Math.max(14, el.fontSize || Math.round(availableH * 0.45)));
    let wrappedLines: string[] = [];
    let bestLineHeight = bestFontSize * 1.25;

    for (let testSize = bestFontSize; testSize >= 13; testSize -= 1.5) {
      ctx.font = `800 ${testSize}px "Rozha One", "Noto Sans Devanagari", serif`;
      const testLineH = testSize * 1.25;
      const lines = this.wrapTextToLines(ctx, text, maxW);
      const totalH = lines.length * testLineH;

      if (totalH <= availableH || testSize <= 14) {
        bestFontSize = testSize;
        wrappedLines = lines;
        bestLineHeight = testLineH;
        break;
      }
    }

    ctx.font = `800 ${bestFontSize}px "Rozha One", "Noto Sans Devanagari", serif`;
    ctx.fillStyle = '#0F172A';
    ctx.textAlign = isCenter ? 'center' : 'left';
    ctx.textBaseline = 'top';

    const maxLines = Math.max(1, Math.floor(availableH / bestLineHeight));
    for (let i = 0; i < wrappedLines.length; i++) {
      if (i >= maxLines) break;
      let lineText = wrappedLines[i];
      if (i === maxLines - 1 && wrappedLines.length > maxLines) {
        while (lineText.length > 2 && ctx.measureText(`${lineText}…`).width > maxW) {
          lineText = lineText.slice(0, -1);
        }
        lineText += '…';
      }
      ctx.fillText(lineText, textX, curY);
      curY += bestLineHeight;
    }

    // Bottom hairline rule
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y + b.height - 1);
    ctx.lineTo(b.x + b.width, b.y + b.height - 1);
    ctx.stroke();
  }

  /**
   * Renders standard Story element with multi-line wrapped headline, byline,
   * and justified Devanagari body text bounded to available area.
   */
  private static renderStoryElement(
    ctx: CanvasRenderingContext2D,
    el: EpaperPageElement,
    b: EpaperPageElementBounds,
    onImageLoaded?: () => void
  ): void {
    ctx.fillStyle = el.backgroundColor || '#FFFFFF';
    ctx.fillRect(b.x, b.y, b.width, b.height);

    let curY = b.y + 4;
    const maxW = Math.max(30, b.width - 6);

    // 1. Headline if defined on the story with multi-line word wrapping
    const isCompactWithImage = Boolean(el.imageUrl && b.height < 165);
    if (el.customHeadline) {
      const hSize = isCompactWithImage
        ? Math.min(16, Math.max(11, Math.round((el.fontSize || 11) * 1.15)))
        : Math.min(20, Math.max(12, Math.round((el.fontSize || 12) * 1.25)));
      const hLineH = hSize * 1.24;
      ctx.font = `800 ${hSize}px "Rozha One", "Noto Sans Devanagari", serif`;
      ctx.fillStyle = el.color || '#0F172A';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';

      const hLines = this.wrapTextToLines(ctx, el.customHeadline.trim(), maxW);
      const maxHeadlineLines = Math.min(isCompactWithImage ? 2 : 3, hLines.length);
      for (let i = 0; i < maxHeadlineLines; i++) {
        let hl = hLines[i];
        if (i === maxHeadlineLines - 1 && hLines.length > maxHeadlineLines) {
          while (hl.length > 2 && ctx.measureText(`${hl}…`).width > maxW) {
            hl = hl.slice(0, -1);
          }
          hl += '…';
        }
        ctx.fillText(hl, b.x + 3, curY);
        curY += hLineH;
      }
      curY += 2;
    }

    // 2. Byline / Dateline Bar
    const byline = el.byline || 'संवाददाता, बीएनडब्ल्यू';
    ctx.font = '600 9.5px "Noto Sans Devanagari", sans-serif';
    ctx.fillStyle = '#64748B';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`भोपाल | ${byline}`, b.x + 3, curY);
    curY += 12;

    // Dividing rule
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(b.x + 2, curY);
    ctx.lineTo(b.x + b.width - 2, curY);
    ctx.stroke();
    curY += 4;

    const bodyText =
      el.customBodyText ||
      'मध्य प्रदेश में सरकार ने जनहित के लिए नए दिशा-निर्देश जारी किए हैं। ग्रामीण व शहरी क्षेत्रों में विकास कार्यों को तेजी से पूरा करने का लक्ष्य निर्धारित किया गया है। अधिकारियों को समयबद्ध क्रियान्वयन सुनिश्चित करने के निर्देश दिए गए हैं।';
    const fontSize = el.fontSize || 11;
    const lineHeight = (el.lineHeight || 1.38) * fontSize;

    // 3. Embedded Cover / Story Photograph (Guarantees rendering even inside compact boxes)
    const remainingH = Math.max(0, b.y + b.height - curY - 4);
    if (el.imageUrl && remainingH >= 24) {
      // Compact horizontal split (photo left + text right) when box is short (<64pt left) and wide enough
      if (remainingH < 64 && maxW >= 130) {
        const photoW = Math.min(110, Math.max(54, Math.round(maxW * 0.36)));
        const photoH = remainingH;
        const photoX = b.x + 3;
        const drawn = this.drawFittedImage(
          ctx,
          el.imageUrl,
          photoX,
          curY,
          photoW,
          photoH,
          el.objectFit || 'cover',
          onImageLoaded
        );
        if (!drawn) {
          ctx.fillStyle = '#F1F5F9';
          ctx.fillRect(photoX, curY, photoW, photoH);
          ctx.fillStyle = '#64748B';
          ctx.font = '600 8.5px "Noto Sans Devanagari", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('📷 लोडिंग...', photoX + photoW / 2, curY + photoH / 2);
        }
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 0.6;
        ctx.strokeRect(photoX, curY, photoW, photoH);

        const textX = photoX + photoW + 6;
        const textW = Math.max(40, maxW - photoW - 6);
        if (remainingH >= lineHeight) {
          DevanagariTypographyEngine.renderJustifiedText(
            ctx,
            bodyText,
            textX,
            curY,
            textW,
            lineHeight,
            fontSize,
            '"Noto Sans Devanagari", sans-serif',
            remainingH,
            '#1E293B'
          );
        }

        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.moveTo(b.x + b.width, b.y);
        ctx.lineTo(b.x + b.width, b.y + b.height);
        ctx.stroke();
        return;
      }

      const targetPhotoH = remainingH < 85
        ? Math.max(28, remainingH - 2)
        : Math.min(Math.round(b.height * 0.44), Math.max(44, remainingH - 36));
      const photoX = b.x + 3;
      const photoW = maxW;
      const drawn = this.drawFittedImage(
        ctx,
        el.imageUrl,
        photoX,
        curY,
        photoW,
        targetPhotoH,
        el.objectFit || 'cover',
        onImageLoaded
      );
      if (!drawn) {
        ctx.fillStyle = '#F1F5F9';
        ctx.fillRect(photoX, curY, photoW, targetPhotoH);
        ctx.fillStyle = '#64748B';
        ctx.font = '600 9.5px "Noto Sans Devanagari", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('📷 फोटो लोड हो रहा है...', photoX + photoW / 2, curY + targetPhotoH / 2);
      }
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 0.6;
      ctx.strokeRect(photoX, curY, photoW, targetPhotoH);

      const storyCaption = el.imageCaption || el.caption;
      if (storyCaption && targetPhotoH >= 48) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
        ctx.fillRect(photoX, curY + targetPhotoH - 14, photoW, 14);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '500 8.5px "Noto Sans Devanagari", sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(storyCaption, photoX + 4, curY + targetPhotoH - 7);
      }
      curY += targetPhotoH + 5;
    }

    // 4. Justified Body Text
    const availableHeight = Math.max(0, b.y + b.height - curY - 4);

    if (availableHeight >= lineHeight) {
      DevanagariTypographyEngine.renderJustifiedText(
        ctx,
        bodyText,
        b.x + 3,
        curY,
        maxW,
        lineHeight,
        fontSize,
        '"Noto Sans Devanagari", sans-serif',
        availableHeight,
        '#1E293B'
      );
    }

    // Subtle right border for multi-column feel
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(b.x + b.width, b.y);
    ctx.lineTo(b.x + b.width, b.y + b.height);
    ctx.stroke();
  }

  /**
   * Renders Image element with photo, aspect-fill cover/contain/fill rendering, caption bar,
   * photo credit, and graceful fallback when image genuinely does not exist.
   */
  private static renderImageElement(
    ctx: CanvasRenderingContext2D,
    el: EpaperPageElement,
    b: EpaperPageElementBounds,
    onImageLoaded?: () => void
  ): void {
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(b.x, b.y, b.width, b.height);

    const captionVal = el.imageCaption || el.caption || '';
    const hasCaption = Boolean(captionVal || el.photoCredit);
    const captionH = hasCaption ? 24 : 0;
    const imgAreaH = Math.max(0, b.height - captionH);

    const imageDrawn =
      Boolean(el.imageUrl && imgAreaH > 0) &&
      this.drawFittedImage(ctx, el.imageUrl!, b.x, b.y, b.width, imgAreaH, el.objectFit || 'cover', onImageLoaded);

    // Graceful Fallback ONLY when image is missing or loading
    if (!imageDrawn) {
      ctx.fillStyle = '#F1F5F9';
      ctx.fillRect(b.x, b.y, b.width, imgAreaH);

      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 12px "Noto Sans Devanagari", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const placeholderText = el.imageUrl ? '📷 चित्र लोड हो रहा है...' : '📷 चित्र / फोटो उपलब्ध नहीं';
      ctx.fillText(placeholderText, b.x + b.width / 2, b.y + imgAreaH / 2 - 6);

      if (captionVal) {
        ctx.font = '500 10px "Noto Sans Devanagari", sans-serif';
        ctx.fillStyle = '#64748B';
        ctx.fillText(captionVal, b.x + b.width / 2, b.y + imgAreaH / 2 + 14);
      }
    }

    // Caption & Credit Bar at bottom
    if (captionH > 0) {
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(b.x, b.y + b.height - captionH, b.width, captionH);

      ctx.fillStyle = '#F8FAFC';
      ctx.font = '500 10px "Noto Sans Devanagari", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';

      const captionText = captionVal;
      const credit = el.photoCredit ? `फोटो: ${el.photoCredit}` : 'फोटो: बीएनडब्ल्यू ब्यूरो';

      if (captionText) {
        const creditW = ctx.measureText(` | ${credit}`).width;
        const maxCaptionW = b.width - creditW - 16;
        let displayCaption = captionText;
        if (ctx.measureText(displayCaption).width > maxCaptionW) {
          while (displayCaption.length > 3 && ctx.measureText(`${displayCaption}…`).width > maxCaptionW) {
            displayCaption = displayCaption.slice(0, -1);
          }
          displayCaption += '…';
        }
        ctx.fillText(`${displayCaption} | ${credit}`, b.x + 8, b.y + b.height - captionH / 2);
      } else {
        ctx.fillText(credit, b.x + 8, b.y + b.height - captionH / 2);
      }
    }

    // Frame border
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1;
    ctx.strokeRect(b.x, b.y, b.width, b.height);
  }

  /**
   * Renders Advertisement element with MANDATORY ASCI 'विज्ञापन' badge,
   * image creative support, and wrapped copy text.
   */
  private static renderAdElement(
    ctx: CanvasRenderingContext2D,
    el: EpaperPageElement,
    b: EpaperPageElementBounds,
    onImageLoaded?: () => void
  ): void {
    // Ad background
    ctx.fillStyle = '#FFFBEB'; // Light warm amber
    ctx.fillRect(b.x, b.y, b.width, b.height);

    // If an advertisement creative image is provided, draw it within bounds
    const imageDrawn =
      Boolean(el.imageUrl) &&
      this.drawFittedImage(ctx, el.imageUrl!, b.x + 1, b.y + 1, b.width - 2, b.height - 2, el.objectFit || 'cover', onImageLoaded);

    // Outer border
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(b.x + 1, b.y + 1, b.width - 2, b.height - 2);

    // If creative image was not rendered, draw title & copy text with wrapping
    if (!imageDrawn) {
      ctx.fillStyle = '#78350F';
      ctx.font = '700 13px "Noto Sans Devanagari", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const adTitle = el.customHeadline || 'व्यावसायिक विज्ञापन (Commercial Ad)';
      const maxTextW = b.width - 20;
      const titleLines = this.wrapTextToLines(ctx, adTitle, maxTextW);
      const titleLineH = 16;
      let titleY = b.y + b.height / 2 - ((titleLines.length - 1) * titleLineH) / 2 - (el.customBodyText ? 10 : 0);

      for (const line of titleLines.slice(0, 3)) {
        ctx.fillText(line, b.x + b.width / 2, titleY);
        titleY += titleLineH;
      }

      if (el.customBodyText) {
        ctx.font = '500 10px "Noto Sans Devanagari", sans-serif';
        ctx.fillStyle = '#92400E';
        ctx.fillText(el.customBodyText, b.x + b.width / 2, titleY + 6);
      }
    }

    // MANDATORY ASCI 'विज्ञापन' BADGE
    // Placed strictly in top-right corner
    const badgeW = 54;
    const badgeH = 18;
    const badgeX = b.x + b.width - badgeW - 6;
    const badgeY = b.y + 6;

    ctx.save();
    ctx.fillStyle = '#ED1727';
    this.roundRect(ctx, badgeX, badgeY, badgeW, badgeH, 4);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 10px "Noto Sans Devanagari", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(el.badgeText || 'विज्ञापन', badgeX + badgeW / 2, badgeY + badgeH / 2);
    ctx.restore();
  }

  /**
   * Renders Editorial Column (Op-Ed / Viewpoint) element.
   */
  private static renderColumnElement(
    ctx: CanvasRenderingContext2D,
    el: EpaperPageElement,
    b: EpaperPageElementBounds
  ): void {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(b.x, b.y, b.width, b.height);

    // Top banner
    const bannerH = 34;
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(b.x, b.y, b.width, bannerH);

    ctx.fillStyle = '#FDE900';
    ctx.font = '800 12px "Noto Sans Devanagari", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const bannerTitle = el.customHeadline || 'विशेष आलेख एवं दृष्टिकोण';
    let displayBanner = bannerTitle;
    const maxBannerW = b.width - 16;
    if (ctx.measureText(displayBanner).width > maxBannerW) {
      while (displayBanner.length > 3 && ctx.measureText(`${displayBanner}…`).width > maxBannerW) {
        displayBanner = displayBanner.slice(0, -1);
      }
      displayBanner += '…';
    }
    ctx.fillText(displayBanner, b.x + 8, b.y + bannerH / 2);

    // Author circle & byline
    let curY = b.y + bannerH + 8;
    ctx.fillStyle = '#ED1727';
    ctx.beginPath();
    ctx.arc(b.x + 18, curY + 12, 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('सं', b.x + 18, curY + 12);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 11px "Noto Sans Devanagari", sans-serif';
    ctx.fillText(el.byline || 'संपादकीय मंडल', b.x + 36, curY + 12);
    curY += 28;

    // Justified Body Text
    const bodyText =
      el.customBodyText ||
      'मध्य प्रदेश के 55 जिलों में औद्योगिक एवं आधारभूत संरचना का विस्तार ग्रामीण अर्थव्यवस्था को सशक्त कर रहा है। सुशासन और पारदर्शिता ही जन-विश्वास की सबसे मजबूत आधारशिला है।';

    const availableH = Math.max(0, b.y + b.height - curY - 4);
    if (availableH >= 15) {
      DevanagariTypographyEngine.renderJustifiedText(
        ctx,
        bodyText,
        b.x + 4,
        curY,
        b.width - 8,
        15,
        10.5,
        '"Noto Sans Devanagari", sans-serif',
        availableH,
        '#1E293B'
      );
    }

    // Border
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1;
    ctx.strokeRect(b.x, b.y, b.width, b.height);
  }

  // ==========================================================================
  // WHATSAPP ARTICLE CLIPPING RENDERER (STEP 7 & STEP 8)
  // Supports both 4:5 Portrait (1080x1350) and 1:1 Square (1080x1080)
  // ==========================================================================

  /**
   * Renders a dedicated 4:5 (1080 x 1350 px) or 1:1 (1080 x 1080 px) Article Clipping with:
   * - Top BNW branding masthead (tri-color stripe, 'ब्रेकिंग न्यूज़ वाला', date, district, category)
   * - Devanagari headline with anti-clipping line height
   * - Optional featured photo with aspect crop, or elegant missing-image editorial divider
   * - Justified Devanagari body text using DevanagariTypographyEngine
   * - Bottom reporter attribution card (circular avatar, name, accreditation badge, verified seal, domain)
   */
  public static async renderArticleClipping(
    canvas: HTMLCanvasElement,
    options: ArticleClippingRenderOptions
  ): Promise<void> {
    const fmt = options.format || '4:5';
    const isSquare = fmt === '1:1';
    const isStory = fmt === '9:16';
    const W = 1080;
    const H = isSquare ? 1080 : isStory ? 1920 : 1350;

    const isKhabridas = options.brand === 'KHABRIDAS';
    const style = options.templateStyle || (isKhabridas ? 'weekly' : 'classic');

    // Theme palettes per template style
    const palettes: Record<
      string,
      {
        bg: string;
        headerBg: string;
        headerText: string;
        headerSub: string;
        accent: string;
        pillBg: string;
        pillText: string;
        bodyText: string;
        headlineText: string;
        footerBg: string;
        footerText: string;
        ribbonText: string;
        border: string;
      }
    > = {
      classic: {
        bg: '#FFFFFF',
        headerBg: '#0F172A',
        headerText: '#FFFFFF',
        headerSub: '#CBD5E1',
        accent: '#ED1727',
        pillBg: '#FDE900',
        pillText: '#0F172A',
        bodyText: '#1E293B',
        headlineText: '#0F172A',
        footerBg: '#0F172A',
        footerText: '#FDE900',
        ribbonText: '#DC2626',
        border: '#E2E8F0',
      },
      breaking: {
        bg: '#0F172A',
        headerBg: '#B91C1C',
        headerText: '#FFFFFF',
        headerSub: '#FEF08A',
        accent: '#FDE900',
        pillBg: '#FDE900',
        pillText: '#0F172A',
        bodyText: '#E2E8F0',
        headlineText: '#FFFFFF',
        footerBg: '#7F1D1D',
        footerText: '#FDE900',
        ribbonText: '#FDE900',
        border: '#DC2626',
      },
      modern: {
        bg: '#F8FAFC',
        headerBg: '#1E3A8A',
        headerText: '#FFFFFF',
        headerSub: '#BFDBFE',
        accent: '#2563EB',
        pillBg: '#FFFFFF',
        pillText: '#1E3A8A',
        bodyText: '#334155',
        headlineText: '#0F172A',
        footerBg: '#0F172A',
        footerText: '#38BDF8',
        ribbonText: '#1D4ED8',
        border: '#CBD5E1',
      },
      weekly: {
        bg: '#FFFDF7',
        headerBg: '#7F1D1D',
        headerText: '#FFFFFF',
        headerSub: '#FEF08A',
        accent: '#B45309',
        pillBg: '#FEF08A',
        pillText: '#7F1D1D',
        bodyText: '#292524',
        headlineText: '#1C1917',
        footerBg: '#7F1D1D',
        footerText: '#FEF08A',
        ribbonText: '#991B1B',
        border: '#D97706',
      },
      minimal: {
        bg: '#FFFFFF',
        headerBg: '#FFFFFF',
        headerText: '#0F172A',
        headerSub: '#64748B',
        accent: '#0F172A',
        pillBg: '#ED1727',
        pillText: '#FFFFFF',
        bodyText: '#334155',
        headlineText: '#0F172A',
        footerBg: '#F1F5F9',
        footerText: '#0F172A',
        ribbonText: '#ED1727',
        border: '#0F172A',
      },
      photo_story: {
        bg: '#09090B',
        headerBg: '#09090B',
        headerText: '#FFFFFF',
        headerSub: '#FDE047',
        accent: '#ED1727',
        pillBg: '#ED1727',
        pillText: '#FFFFFF',
        bodyText: '#E4E4E7',
        headlineText: '#FFFFFF',
        footerBg: '#09090B',
        footerText: '#FDE047',
        ribbonText: '#FDE047',
        border: '#27272A',
      },
    };

    const basePalette = palettes[style] || palettes.classic;
    const theme = {
      ...basePalette,
      headerBg: options.headerBgColor || basePalette.headerBg,
      headerText: options.headerTextColor || basePalette.headerText,
      footerBg: options.footerBgColor || basePalette.footerBg,
      footerText: options.footerTextColor || basePalette.footerText,
      accent: options.accentColor || basePalette.accent,
    };

    const brandTitle = isKhabridas ? 'खबरीदास की कलम' : 'ब्रेकिंग न्यूज़ वाला';
    const brandSubtitle =
      options.tagline ||
      (isKhabridas
        ? 'हिन्दी साप्ताहिक समाचार पत्र • खबरों का बेबाक पहरेदार'
        : 'व्हाट्सएप संस्करण • भारत के जिलों से, आपके दिलों तक');
    const brandWebsite = options.website || (isKhabridas ? 'www.khabridas.com' : 'www.breakingnewswala.in');
    const brandLogoUrl =
      options.logoUrl || (isKhabridas ? '/brand/khabridas-logo.png' : '/brand/bnw-logo-transparent.png');

    canvas.width = W;
    canvas.height = H;

    const ctx = canvas.getContext ? canvas.getContext('2d') : null;
    if (!ctx) return;

    ctx.save();

    // 1. Base card background
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle outer border
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, W - 3, H - 3);

    // 2. Top Brand Accent Stripe (8px)
    const stripeH = 10;
    if (isKhabridas) {
      ctx.fillStyle = '#991B1B';
      ctx.fillRect(0, 0, W * 0.6, stripeH);
      ctx.fillStyle = '#D97706';
      ctx.fillRect(W * 0.6, 0, W * 0.4, stripeH);
    } else {
      ctx.fillStyle = '#ED1727';
      ctx.fillRect(0, 0, W * 0.33, stripeH);
      ctx.fillStyle = '#FDE900';
      ctx.fillRect(W * 0.33, 0, W * 0.33, stripeH);
      ctx.fillStyle = '#344FD6';
      ctx.fillRect(W * 0.66, 0, W * 0.34, stripeH);
    }

    // 3. Top Masthead Bar
    const mastheadH = isSquare ? 114 : isStory ? 148 : 126;
    ctx.fillStyle = theme.headerBg;
    ctx.fillRect(0, stripeH, W, mastheadH);

    // Real Brand Logo (with graceful glyph fallback)
    const logoX = 36;
    const logoBoxW = isKhabridas ? (isStory ? 124 : 108) : (isStory ? 132 : 114);
    const logoBoxH = isSquare ? 72 : isStory ? 92 : 80;
    const logoY = stripeH + Math.round((mastheadH - logoBoxH) / 2);

    let logoDrawn = false;
    try {
      const logoImg = await loadImage(brandLogoUrl);
      if (logoImg && logoImg.naturalWidth > 0) {
        if (isKhabridas && (style === 'weekly' || style === 'breaking')) {
          this.roundRect(ctx, logoX - 4, logoY - 4, logoBoxW + 8, logoBoxH + 8, 12);
          ctx.fillStyle = '#FFFFFF';
          ctx.fill();
        }
        const imgAspect = logoImg.naturalWidth / logoImg.naturalHeight;
        const boxAspect = logoBoxW / logoBoxH;
        let dw = logoBoxW;
        let dh = logoBoxH;
        if (imgAspect > boxAspect) dh = logoBoxW / imgAspect;
        else dw = logoBoxH * imgAspect;
        ctx.drawImage(logoImg, logoX + (logoBoxW - dw) / 2, logoY + (logoBoxH - dh) / 2, dw, dh);
        logoDrawn = true;
      }
    } catch {
      logoDrawn = false;
    }

    if (!logoDrawn) {
      const glyphSize = Math.min(logoBoxW, logoBoxH);
      ctx.fillStyle = isKhabridas ? '#991B1B' : '#ED1727';
      this.roundRect(ctx, logoX, logoY + (logoBoxH - glyphSize) / 2, glyphSize, glyphSize, 12);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `900 ${Math.round(glyphSize * 0.56)}px "Rozha One", "Noto Sans Devanagari", serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isKhabridas ? 'ख' : 'ब', logoX + glyphSize / 2, logoY + logoBoxH / 2 + 2);
    }

    // Masthead Brand Title & Subtitle
    const brandTextX = logoX + logoBoxW + 18;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = theme.headerText;
    ctx.font = `900 ${isStory ? 42 : isSquare ? 34 : 38}px "Rozha One", "Noto Sans Devanagari", serif`;
    ctx.fillText(brandTitle, brandTextX, stripeH + (isStory ? 66 : isSquare ? 52 : 56));

    ctx.fillStyle = theme.headerSub;
    ctx.font = `700 ${isStory ? 16 : 13.5}px "Noto Sans Devanagari", sans-serif`;
    ctx.fillText(brandSubtitle, brandTextX, stripeH + (isStory ? 98 : isSquare ? 78 : 84));

    // District Pill & Date on Right Side
    const rightMargin = W - 36;
    const districtText = options.district || 'मध्य प्रदेश';
    const dateText =
      options.date ||
      new Date().toLocaleDateString('hi-IN', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });

    ctx.font = `800 ${isStory ? 20 : 16}px "Noto Sans Devanagari", sans-serif`;
    const distMetrics = ctx.measureText(districtText);
    const pillW = Math.min(280, distMetrics.width + 32);
    const pillH = isStory ? 38 : 32;
    const pillX = rightMargin - pillW;
    const pillY = stripeH + (isStory ? 36 : 24);

    ctx.fillStyle = theme.pillBg;
    this.roundRect(ctx, pillX, pillY, pillW, pillH, pillH / 2);
    ctx.fill();

    ctx.fillStyle = theme.pillText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(districtText, pillX + pillW / 2, pillY + pillH / 2 + 1);

    ctx.textAlign = 'right';
    ctx.fillStyle = theme.headerSub;
    ctx.font = `600 ${isStory ? 16 : 13.5}px "Noto Sans Devanagari", sans-serif`;
    ctx.fillText(dateText, rightMargin, stripeH + (isStory ? 102 : isSquare ? 82 : 86));

    // Bottom accent divider under masthead
    ctx.fillStyle = theme.accent;
    ctx.fillRect(0, stripeH + mastheadH - 4, W, 4);

    // 4. Edition Ribbon & Category Badge
    const contentMarginX = 48;
    const contentW = W - contentMarginX * 2;
    let currentY = stripeH + mastheadH + (isStory ? 44 : isSquare ? 28 : 34);

    const editionTitle = options.editionTitle || (isKhabridas ? 'साप्ताहिक विशेष खबर' : 'व्हाट्सएप एकल खबर');
    const ribbonText = options.category ? `${options.category}  •  ${editionTitle}` : editionTitle;

    ctx.save();
    ctx.font = `800 ${isStory ? 20 : 16}px "Noto Sans Devanagari", sans-serif`;
    const ribW = Math.min(contentW, ctx.measureText(ribbonText).width + 34);
    const ribH = isStory ? 40 : 32;
    ctx.fillStyle = style === 'breaking' || style === 'photo_story' ? theme.accent : style === 'weekly' ? '#FEF3C7' : '#FEE2E2';
    this.roundRect(ctx, contentMarginX, currentY - ribH + 10, ribW, ribH, 6);
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = style === 'breaking' || style === 'photo_story' ? '#0F172A' : theme.ribbonText;
    ctx.fillText(ribbonText, contentMarginX + 16, currentY - ribH / 2 + 10);
    ctx.restore();
    currentY += isStory ? 34 : 24;

    // 5. Headline Rendering (Anti-Clipping Devanagari line height)
    ctx.fillStyle = theme.headlineText;
    const headlineFontSize = isStory ? 54 : isSquare ? 36 : 42;
    const headlineLineHeight = isStory ? 72 : isSquare ? 48 : 56;
    ctx.font = `900 ${headlineFontSize}px "Rozha One", "Noto Sans Devanagari", serif`;

    const headlineWords = (options.headline || '').split(/\s+/).filter(Boolean);
    let headLine = '';
    const headlineLines: string[] = [];
    for (const word of headlineWords) {
      const testLine = headLine ? `${headLine} ${word}` : word;
      if (ctx.measureText(testLine).width > contentW && headLine) {
        headlineLines.push(headLine);
        headLine = word;
      } else {
        headLine = testLine;
      }
    }
    if (headLine) headlineLines.push(headLine);

    currentY += headlineFontSize;
    const maxHeadlineLines = isStory ? 4 : isSquare ? 3 : 3;
    for (let i = 0; i < Math.min(headlineLines.length, maxHeadlineLines); i++) {
      ctx.fillText(headlineLines[i], contentMarginX, currentY);
      currentY += headlineLineHeight;
    }

    // Optional Subheadline
    if (options.subheadline && options.subheadline.trim()) {
      ctx.fillStyle = theme.accent;
      ctx.font = `700 ${isStory ? 26 : 20}px "Noto Sans Devanagari", sans-serif`;
      const subLines = this.wrapTextToLines(ctx, options.subheadline.trim(), contentW);
      for (const sLine of subLines.slice(0, 2)) {
        ctx.fillText(sLine, contentMarginX, currentY);
        currentY += isStory ? 36 : 28;
      }
      currentY += 10;
    } else {
      currentY += 10;
    }

    // 6. Featured Photo or Editorial Divider
    const attributionCardH = isSquare ? 122 : isStory ? 168 : 138;
    const attributionCardY = H - attributionCardH;

    let photoDrawn = false;
    if (options.photoUrl) {
      try {
        const photo = await loadImage(options.photoUrl);
        if (photo && photo.naturalWidth > 0) {
          const photoH = isStory ? 620 : isSquare ? 280 : 380;
          const maxPhotoH = Math.max(180, attributionCardY - currentY - 190);
          const finalPhotoH = Math.min(photoH, maxPhotoH);
          const photoY = currentY;

          ctx.save();
          this.roundRect(ctx, contentMarginX, photoY, contentW, finalPhotoH, 16);
          ctx.clip();

          const photoAspect = photo.naturalWidth / photo.naturalHeight;
          const targetAspect = contentW / finalPhotoH;
          let sx = 0;
          let sy = 0;
          let sw = photo.naturalWidth;
          let sh = photo.naturalHeight;
          if (photoAspect > targetAspect) {
            sw = photo.naturalHeight * targetAspect;
            sx = (photo.naturalWidth - sw) / 2;
          } else {
            sh = photo.naturalWidth / targetAspect;
            sy = (photo.naturalHeight - sh) / 2;
          }
          ctx.drawImage(photo, sx, sy, sw, sh, contentMarginX, photoY, contentW, finalPhotoH);
          ctx.restore();

          ctx.strokeStyle = theme.accent;
          ctx.lineWidth = 2;
          this.roundRect(ctx, contentMarginX, photoY, contentW, finalPhotoH, 16);
          ctx.stroke();

          currentY += finalPhotoH + (isStory ? 32 : 20);
          photoDrawn = true;
        }
      } catch (err) {
        console.warn('[renderArticleClipping] Photo load error:', err);
      }
    }

    if (!photoDrawn) {
      ctx.save();
      ctx.strokeStyle = theme.border;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(contentMarginX, currentY);
      ctx.lineTo(contentMarginX + contentW, currentY);
      ctx.stroke();
      ctx.fillStyle = theme.accent;
      ctx.fillRect(contentMarginX + (contentW - 110) / 2, currentY - 2, 110, 4);
      ctx.restore();
      currentY += isStory ? 30 : 18;
    }

    // 7. Justified Devanagari Body Text
    const bodyMaxHeight = attributionCardY - currentY - 20;
    if (bodyMaxHeight > 60 && options.body) {
      const bodyFontSize = isStory
        ? photoDrawn ? 28 : 32
        : photoDrawn
        ? isSquare ? 19 : 21
        : isSquare ? 22 : 25;
      const bodyLineHeight = Math.round(bodyFontSize * 1.52);

      DevanagariTypographyEngine.renderJustifiedText(
        ctx,
        options.body,
        contentMarginX,
        currentY,
        contentW,
        bodyLineHeight,
        bodyFontSize,
        '"Noto Sans Devanagari", sans-serif',
        bodyMaxHeight,
        theme.bodyText
      );
    }

    // 8. Bottom Attribution Footer Bar
    ctx.fillStyle = theme.footerBg;
    ctx.fillRect(0, attributionCardY, W, attributionCardH);

    ctx.fillStyle = theme.accent;
    ctx.fillRect(0, attributionCardY, W, 4);

    // Reporter Avatar (shown only for reporter-owned stories; fixed brand desk emblem otherwise)
    const showPersonalReporter = options.showReporterPersonalCard !== false;
    const avatarR = isStory ? 44 : isSquare ? 34 : 38;
    const avatarX = 48 + avatarR;
    const avatarY = attributionCardY + attributionCardH / 2 + 2;

    if (showPersonalReporter) {
      let avatarDrawn = false;
      if (options.reporterAvatar) {
        try {
          const avatarImg = await loadImage(options.reporterAvatar);
          if (avatarImg && avatarImg.naturalWidth > 0) {
            ctx.save();
            ctx.beginPath();
            ctx.arc(avatarX, avatarY, avatarR, 0, Math.PI * 2);
            ctx.clip();
            ctx.drawImage(avatarImg, avatarX - avatarR, avatarY - avatarR, avatarR * 2, avatarR * 2);
            ctx.restore();
            avatarDrawn = true;
          }
        } catch {
          avatarDrawn = false;
        }
      }

      if (!avatarDrawn) {
        ctx.fillStyle = isKhabridas ? '#D97706' : '#ED1727';
        ctx.beginPath();
        ctx.arc(avatarX, avatarY, avatarR, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `900 ${Math.round(avatarR * 0.72)}px "Noto Sans Devanagari", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText((options.reporterName || 'सं')[0], avatarX, avatarY + 2);
      }

      // Verified dot
      ctx.fillStyle = '#10B981';
      ctx.beginPath();
      ctx.arc(avatarX + avatarR * 0.72, avatarY + avatarR * 0.72, isStory ? 12 : 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = theme.footerBg;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      const textStartX = avatarX + avatarR + 18;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = style === 'minimal' ? '#0F172A' : '#FFFFFF';
      ctx.font = `800 ${isStory ? 26 : isSquare ? 21 : 23}px "Noto Sans Devanagari", sans-serif`;
      ctx.fillText(options.reporterName || 'अधिकृत संवाददाता', textStartX, avatarY - (isStory ? 8 : 5));

      const badgeNumber = options.reporterBadge || (isKhabridas ? 'खबरीदास ब्यूरो' : 'ब्रेकिंग न्यूज़ वाला');
      ctx.fillStyle = style === 'minimal' ? '#475569' : '#E2E8F0';
      ctx.font = `600 ${isStory ? 16 : 13}px "Noto Sans Devanagari", sans-serif`;
      ctx.fillText(
        isKhabridas ? `साप्ताहिक प्रतिनिधि • ${badgeNumber}` : `संवाददाता • ${badgeNumber}`,
        textStartX,
        avatarY + (isStory ? 20 : 16)
      );
    } else {
      // Fixed official viewer / e-paper final brand footer (NO personal reporter details)
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = style === 'minimal' ? '#0F172A' : '#FFFFFF';
      ctx.font = `900 ${isStory ? 28 : isSquare ? 22 : 24}px "Rozha One", "Noto Sans Devanagari", serif`;
      ctx.fillText(
        isKhabridas ? 'खबरीदास की कलम' : 'ब्रेकिंग न्यूज़ वाला',
        48,
        avatarY - (isStory ? 8 : 5)
      );
      ctx.fillStyle = style === 'minimal' ? '#475569' : '#E2E8F0';
      ctx.font = `700 ${isStory ? 16 : 13}px "Noto Sans Devanagari", sans-serif`;
      ctx.fillText(
        options.attributionLabel ||
          (isKhabridas ? 'आधिकारिक साप्ताहिक ई-पेपर कटिंग' : 'आधिकारिक डिजिटल संस्करण कटिंग'),
        48,
        avatarY + (isStory ? 20 : 16)
      );
    }

    // Right website & share line
    ctx.textAlign = 'right';
    ctx.fillStyle = theme.footerText;
    ctx.font = `800 ${isStory ? 22 : 18}px "Inter", sans-serif`;
    ctx.fillText(brandWebsite, W - 48, avatarY - (isStory ? 6 : 4));

    ctx.fillStyle = style === 'minimal' ? '#475569' : '#CBD5E1';
    ctx.font = `700 ${isStory ? 16 : 12.5}px "Noto Sans Devanagari", sans-serif`;
    ctx.fillText(
      isKhabridas ? 'सच्ची बात, बेधड़क • साझा करें' : 'सटीक खबर • व्हाट्सएप पर साझा करें',
      W - 48,
      avatarY + (isStory ? 22 : 16)
    );

    ctx.restore();
  }


  // ==========================================================================
  // EXPORT UTILITIES
  // ==========================================================================

  /**
   * Generates a high-resolution PNG or WebP Blob from a canvas.
   */
  public static exportAsBlob(
    canvas: HTMLCanvasElement,
    format: 'png' | 'webp' = 'png',
    quality = 0.95
  ): Promise<Blob> {
    return new Promise((resolve, reject) => {
      const mime = format === 'webp' ? 'image/webp' : 'image/png';
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('ERR_BLOB_CREATION: Failed to export canvas as Blob.'));
        },
        mime,
        quality
      );
    });
  }

  /**
   * Generates a data URL for instant image display or fallback.
   */
  public static exportAsDataUrl(
    canvas: HTMLCanvasElement,
    format: 'png' | 'webp' = 'png'
  ): string {
    const mime = format === 'webp' ? 'image/webp' : 'image/png';
    return canvas.toDataURL(mime, 0.95);
  }

  /**
   * Triggers browser download of a graphic file.
   */
  public static downloadImage(blobOrUrl: Blob | string, filename = 'breaking-news-wala-graphic.png') {
    const link = document.createElement('a');
    link.download = filename;
    if (typeof blobOrUrl === 'string') {
      link.href = blobOrUrl;
      link.click();
    } else {
      const url = URL.createObjectURL(blobOrUrl);
      link.href = url;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  }

  /**
   * खबरीदास की कलम — प्रिंट गुणवत्ता JPG (उच्च DPI) निर्यात एवं डाउनलोड।
   */
  public static async exportBroadsheetPageAsJpg(
    page: EpaperPageDoc,
    options: {
      scale?: number; // 2.0 = डिजिटल उच्च, 3.0 = प्रिंट उच्च, 4.1667 = पूर्ण 300 DPI
      quality?: number;
      totalPages?: number;
      showTrimAndBleedMarks?: boolean;
      filename?: string;
    } = {}
  ): Promise<{ blob: Blob; dataUrl: string; width: number; height: number }> {
    const scale = options.scale || 3.0;
    const quality = options.quality ?? 0.95;
    await this.preloadPageImages(page);

    const offscreen = document.createElement('canvas');
    this.renderBroadsheetPage(offscreen, page, {
      scale,
      totalPages: options.totalPages,
      renderTarget: 'export_print',
      showTrimAndBleedMarks: options.showTrimAndBleedMarks ?? true,
      showGrid: false,
      showGuidelines: false,
      showMargins: false,
    });

    const dataUrl = offscreen.toDataURL('image/jpeg', quality);
    const bytes = await dataUrlToUint8Array(dataUrl);
    const blob = new Blob([bytes as unknown as BlobPart], { type: 'image/jpeg' });
    if (options.filename) {
      triggerBlobDownload(blob, options.filename);
    }
    return { blob, dataUrl, width: offscreen.width, height: offscreen.height };
  }

  /**
   * खबरीदास की कलम — संपूर्ण ई-पेपर को वास्तविक उच्च गुणवत्ता प्रिंट PDF में निर्यात करता है।
   * प्रत्येक पृष्ठ 100% शुद्ध देवनागरी फॉन्ट, खबरीदास लोगो और एकल पंक्ति फुटर सहित एम्बेड होता है।
   */
  public static async exportEditionAsPrintPdf(
    pages: EpaperPageDoc[],
    options: {
      editionTitle?: string;
      filename?: string;
      scale?: number; // 2.2 (~160 DPI तेज़) | 3.0 (~216 DPI उच्च) | 3.5 (~252 DPI प्रेस)
      quality?: number;
      showTrimAndBleedMarks?: boolean;
      onProgress?: (current: number, total: number) => void;
    } = {}
  ): Promise<Blob> {
    const sorted = [...pages].sort((a, b) => (a.pageNumber || 1) - (b.pageNumber || 1));
    const scale = options.scale || 2.6;
    const quality = options.quality ?? 0.92;
    const jpegPages: PdfJpegPage[] = [];

    for (let i = 0; i < sorted.length; i++) {
      const pg = sorted[i];
      options.onProgress?.(i + 1, sorted.length);
      await this.preloadPageImages(pg);
      const offscreen = document.createElement('canvas');
      this.renderBroadsheetPage(offscreen, pg, {
        scale,
        totalPages: sorted.length,
        renderTarget: 'export_print',
        showTrimAndBleedMarks: options.showTrimAndBleedMarks ?? true,
        showGrid: false,
        showGuidelines: false,
        showMargins: false,
      });
      const dataUrl = offscreen.toDataURL('image/jpeg', quality);
      const jpegBytes = await dataUrlToUint8Array(dataUrl);
      jpegPages.push({
        jpegBytes,
        widthPx: offscreen.width,
        heightPx: offscreen.height,
        pageWidthPt: BROADSHEET_CONSTANTS.PAGE_WIDTH_PT,
        pageHeightPt: BROADSHEET_CONSTANTS.PAGE_HEIGHT_PT,
      });
    }

    const pdfBlob = buildPrintPdfBlobFromJpegs(jpegPages, {
      title: options.editionTitle || 'Khabridas Ki Kalam Weekly Print Edition',
      author: 'Khabridas Ki Kalam',
    });

    if (options.filename) {
      triggerBlobDownload(pdfBlob, options.filename);
    }
    return pdfBlob;
  }
}
