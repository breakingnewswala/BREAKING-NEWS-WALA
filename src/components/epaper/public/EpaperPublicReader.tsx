/**
 * BREAKING NEWS WALA (ब्रेकिंग न्यूज़ वाला)
 * Digital Newspaper Reader (Step 11 — F19 & F20)
 * 
 * Implements:
 * 1. Broadsheet Canvas Rendering (32.9 cm x 52.0 cm, 932.6 pt x 1474.0 pt, ~1:1.58 aspect ratio)
 * 2. Immutable Snapshot-backed Page Loading (Zero Draft Leakage)
 * 3. Page Navigation (Side buttons, Bottom bar, Keyboard Left/Right, Mobile Touch Swipe)
 * 4. Zoom & Pan (10% to 200%, Fit-to-screen, Reset, Mouse dragging)
 * 5. Fullscreen Toggle Mode
 * 6. 12-Page Thumbnail Strip & Quick Selector
 * 7. Interactive Box-Tap Clipping Viewer (Nai Dunia Style) with Magenta Hover Outline
 * 8. Authentic Cropped News Cuttings + Social Cards (4:5, 1:1, 9:16) with Viewer/Reporter Attribution
 * 9. Devanagari Reading & Hindi TTS Mode + Right-Rail Story Switcher ("इस पृष्ठ की अन्य खबरें")
 * 10. Reader Actions: PDF Download (300 DPI), Page PNG Download, Web Share, Print
 */

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { getEpaperShareUrl } from '../../../utils/domainConfig';
import {
  BookOpen,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Download,
  Image as ImageIcon,
  Layers,
  Loader2,
  Maximize2,
  MessageCircle,
  Minimize2,
  Printer,
  RotateCcw,
  Scissors,
  Share2,
  Sparkles,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  EpaperEditionDoc,
  EpaperHeaderTemplateDoc,
  EpaperPageDoc,
  EpaperPageElement,
  WhatsAppBrandKey,
  WhatsAppCardFormat,
} from '../../../types';
import { GraphicRenderer, BROADSHEET_CONSTANTS } from '../../../services/graphicRenderer';
import { PublicReaderEngine } from '../../../server/epaper/publicReader.js';
import { apiClient, getStoredUser } from '../../../services/apiClient';
import { DEFAULT_HEADER_TEMPLATES } from '../../../data/defaultHeaderTemplates';
import { resolveClippingHeaderFooterAttribution } from '../../../utils/clippingAttribution';

interface EpaperPublicReaderProps {
  editionId: string;
  initialPageNumber?: number;
  initialVersion?: number;
  onBackClick: () => void;
}

export const EpaperPublicReader: React.FC<EpaperPublicReaderProps> = ({
  editionId,
  initialPageNumber = 1,
  initialVersion,
  onBackClick,
}) => {
  // Edition and pages state
  const [edition, setEdition] = useState<EpaperEditionDoc | null>(null);
  const [pages, setPages] = useState<EpaperPageDoc[]>([]);
  const [currentPageIndex, setCurrentPageIndex] = useState<number>(Math.max(0, initialPageNumber - 1));
  const [selectedVersion, setSelectedVersion] = useState<number | undefined>(initialVersion);
  const [availableVersions, setAvailableVersions] = useState<any[]>([]);

  // Loading & error states
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Zoom & Pan state (10% to 200%)
  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const dragStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const pointerDownPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const didDragMoveRef = useRef<boolean>(false);

  // Fullscreen state
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // Interactive Box-Tap Clipping Lightbox state (Nai Dunia style)
  const [selectedElement, setSelectedElement] = useState<EpaperPageElement | null>(null);
  const [clipViewMode, setClipViewMode] = useState<'crop' | 'card' | 'text'>('crop');
  const [clipZoom, setClipZoom] = useState<number>(100);
  const [clippingFormat, setClippingFormat] = useState<WhatsAppCardFormat>('4:5');
  const [readingFontSize, setReadingFontSize] = useState<number>(18);
  const [isPlayingAudio, setIsPlayingAudio] = useState<boolean>(false);
  const [availableTemplates, setAvailableTemplates] = useState<EpaperHeaderTemplateDoc[]>(DEFAULT_HEADER_TEMPLATES);
  const [cropError, setCropError] = useState<boolean>(false);
  const [railThumbs, setRailThumbs] = useState<Record<string, string>>({});
  const [pageCanvasVersion, setPageCanvasVersion] = useState<number>(0);

  const cropCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const clippingCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Export & Action states
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);
  const [isExportingPage, setIsExportingPage] = useState<boolean>(false);

  // Canvas and container refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const touchStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // 1. Fetch Edition and Snapshot Pages
  useEffect(() => {
    let isMounted = true;

    async function loadPublishedEditionData() {
      setIsLoading(true);
      setError(null);
      try {
        // Fetch edition
        const ed = await apiClient.epaper.getEditionById(editionId, selectedVersion);
        if (!ed) {
          throw new Error('ई-पेपर संस्करण नहीं मिला अथवा अभी प्रकाशित नहीं हुआ है।');
        }

        // Fetch pages from immutable snapshot
        const pList = await apiClient.epaper.getEditionPages(editionId, selectedVersion);

        // Fetch versions history if available
        let versionsList: any[] = [];
        try {
          versionsList = await apiClient.epaper.getEditionVersions(editionId);
        } catch {}

        if (isMounted) {
          setEdition(ed);
          setPages(pList);
          setAvailableVersions(versionsList);
          if (initialPageNumber && initialPageNumber <= pList.length) {
            setCurrentPageIndex(initialPageNumber - 1);
          } else {
            setCurrentPageIndex(0);
          }
        }
      } catch (err: any) {
        if (isMounted) {
          console.error('Failed to load published reader edition:', err);
          setError(err.message || 'संस्करण लोड करने में त्रुटि।');
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadPublishedEditionData();
    return () => {
      isMounted = false;
    };
  }, [editionId, selectedVersion, initialPageNumber]);

  // 1b. Load active Header/Footer templates for attribution rules (graceful fallback to defaults)
  useEffect(() => {
    let isMounted = true;
    apiClient.epaper
      .getHeaderTemplates({ activeOnly: true })
      .then((tpls) => {
        if (isMounted && Array.isArray(tpls) && tpls.length > 0) {
          setAvailableTemplates(tpls);
        }
      })
      .catch(() => {
        // Keep DEFAULT_HEADER_TEMPLATES fallback
      });
    return () => {
      isMounted = false;
    };
  }, []);

  // Current page
  const currentPage = pages[currentPageIndex] || pages[0];
  const totalPagesCount = edition?.editionType === 'SPECIAL'
    ? (edition.totalPages || pages.length || 4)
    : 12; // Mandatory: Daily edition always displays exactly 12 pages

  // Compute story elements on current page for interactive overlays & right-rail switcher
  const pageStoryElements = useMemo(() => {
    if (!currentPage?.elements) return [];
    return currentPage.elements.filter(
      (el) => Boolean(el.bounds) && ['STORY', 'HEADLINE', 'COLUMN'].includes(el.elementType)
    );
  }, [currentPage]);

  // Determine brand for clipping header/footer (full e-paper belongs to Khabridas Ki Kalam unless title explicitly marks BNW)
  const editionBrand: WhatsAppBrandKey = useMemo(() => {
    const titleStr = String(edition?.title || edition?.editionName || '');
    if (/ब्रेकिंग\s*न्यूज़\s*वाला|breaking\s*news\s*wala|\bbnw\b/i.test(titleStr) && !/खबरीदास|khabridas/i.test(titleStr)) {
      return 'BNW';
    }
    return 'KHABRIDAS';
  }, [edition]);

  // Helper to resolve bounding box offset matching broadsheet canvas coordinates
  const getElementPixelRect = useCallback((el: EpaperPageElement) => {
    const left = el.bounds.x >= BROADSHEET_CONSTANTS.MARGIN_LEFT_PT
      ? el.bounds.x
      : BROADSHEET_CONSTANTS.MARGIN_LEFT_PT + (el.bounds.x || 0);
    const top = el.bounds.y >= BROADSHEET_CONSTANTS.MARGIN_TOP_PT
      ? el.bounds.y
      : BROADSHEET_CONSTANTS.MARGIN_TOP_PT + (el.bounds.y || 0);
    return {
      left,
      top,
      width: Math.max(20, el.bounds.width || 120),
      height: Math.max(20, el.bounds.height || 80),
    };
  }, []);

  // Format selected article for Reading / Clipping / Attribution
  const selectedFormattedArticle = useMemo(() => {
    if (!selectedElement) return null;
    const formatted = PublicReaderEngine.formatReadingModeArticle(selectedElement, { fontSize: readingFontSize });
    return {
      ...formatted,
      id: selectedElement.articleId || selectedElement.id,
      subheadline: selectedElement.customSubheadline || '',
      reporterId: (selectedElement as any).reporterId || (selectedElement as any).authorId || undefined,
      authorId: (selectedElement as any).authorId || (selectedElement as any).reporterId || undefined,
      reporterName: selectedElement.byline || formatted.byline,
      authorName: selectedElement.byline || formatted.byline,
      reporterBadge: (selectedElement as any).reporterBadge || undefined,
      reporterAvatar: (selectedElement as any).reporterAvatar || undefined,
      districtName: edition?.districtName || 'भोपाल',
    };
  }, [selectedElement, readingFontSize, edition]);

  // Resolve Viewer (USER_FINAL) vs Reporter-Own (REPORTER_OWN) header/footer attribution
  const resolvedAttribution = useMemo(() => {
    const stored = getStoredUser();
    const mappedUser = stored
      ? {
          id: stored.id,
          role: Array.isArray(stored.roles) && stored.roles.length > 0 ? stored.roles[0] : undefined,
          fullName: stored.fullName,
          name: stored.fullName,
          badgeNumber: stored.badgeNumber,
        }
      : null;

    // If user has multiple roles, prioritize matching a reporter role when present
    const reporterRole = stored?.roles?.find((r) =>
      ['REPORTER', 'FIELD_REPORTER', 'STRINGER', 'DISTRICT_REPORTER', 'BUREAU_CHIEF'].includes(String(r).toUpperCase())
    );
    const currentUser = mappedUser
      ? { ...mappedUser, role: reporterRole || mappedUser.role }
      : null;

    return resolveClippingHeaderFooterAttribution({
      story: selectedFormattedArticle,
      currentUser,
      brand: editionBrand,
      availableTemplates,
    });
  }, [selectedFormattedArticle, editionBrand, availableTemplates]);

  // 2. Render Broadsheet Canvas with Asset Preload
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !currentPage) return;

    let isSubscribed = true;
    const render = () => {
      if (!isSubscribed) return;
      GraphicRenderer.renderBroadsheetPage(canvas, currentPage, {
        scale: 1.0,
        renderTarget: 'screen',
        showGrid: false,
        showMargins: false,
        totalPages: totalPagesCount,
        onImageLoaded: () => {
          if (isSubscribed) {
            render();
            setPageCanvasVersion((v) => v + 1);
          }
        },
      });
      setPageCanvasVersion((v) => v + 1);
    };

    render();

    // Preload current page image assets
    GraphicRenderer.preloadPageImages(currentPage)
      .then(() => {
        if (isSubscribed) render();
      })
      .catch(() => {});

    return () => {
      isSubscribed = false;
    };
  }, [currentPage, totalPagesCount]);

  // 3a. Generate cropped thumbnails for "इस पृष्ठ की अन्य खबरें" sidebar when lightbox opens
  useEffect(() => {
    if (!selectedElement || !canvasRef.current || pageStoryElements.length === 0) return;
    const source = canvasRef.current;
    const scaleX = source.width / BROADSHEET_CONSTANTS.PAGE_WIDTH_PT;
    const scaleY = source.height / BROADSHEET_CONSTANTS.PAGE_HEIGHT_PT;
    const nextThumbs: Record<string, string> = {};

    for (const el of pageStoryElements) {
      try {
        const rect = getElementPixelRect(el);
        const sx = Math.max(0, rect.left * scaleX);
        const sy = Math.max(0, rect.top * scaleY);
        const sw = Math.max(10, Math.min(source.width - sx, rect.width * scaleX));
        const sh = Math.max(10, Math.min(source.height - sy, rect.height * scaleY));
        const tCanvas = document.createElement('canvas');
        const tw = 160;
        const th = Math.min(180, Math.max(96, Math.round((sh / sw) * tw)));
        tCanvas.width = tw;
        tCanvas.height = th;
        const tCtx = tCanvas.getContext('2d');
        if (tCtx) {
          tCtx.fillStyle = '#FFFFFF';
          tCtx.fillRect(0, 0, tw, th);
          tCtx.drawImage(source, sx, sy, sw, sh, 0, 0, tw, th);
          nextThumbs[el.id] = tCanvas.toDataURL('image/jpeg', 0.72);
        }
      } catch {
        // Ignore tainted canvas thumbnails; cards gracefully show Hindi headline
      }
    }
    setRailThumbs(nextThumbs);
  }, [selectedElement, pageStoryElements, pageCanvasVersion, getElementPixelRect]);

  // 3b. Render Authentic Cropped Broadsheet Cutting with Fixed Brand / Reporter Attribution Bands
  useEffect(() => {
    if (!selectedElement || clipViewMode !== 'crop' || !cropCanvasRef.current || !canvasRef.current) return;

    let cancelled = false;
    setCropError(false);

    const drawCroppedCutting = async () => {
      try {
        const source = canvasRef.current!;
        const target = cropCanvasRef.current!;
        const rect = getElementPixelRect(selectedElement);
        const pad = 8;
        const scaleX = source.width / BROADSHEET_CONSTANTS.PAGE_WIDTH_PT;
        const scaleY = source.height / BROADSHEET_CONSTANTS.PAGE_HEIGHT_PT;

        const sx = Math.max(0, (rect.left - pad) * scaleX);
        const sy = Math.max(0, (rect.top - pad) * scaleY);
        const sw = Math.max(20, Math.min(source.width - sx, (rect.width + pad * 2) * scaleX));
        const sh = Math.max(20, Math.min(source.height - sy, (rect.height + pad * 2) * scaleY));

        const outW = 1080;
        const contentPadX = 36;
        const contentPadY = 28;
        const innerW = outW - contentPadX * 2;
        const drawH = Math.round((sh / sw) * innerW);
        const headerH = 112;
        const footerH = resolvedAttribution.showReporterPersonalCard ? 98 : 68;
        const outH = headerH + contentPadY + drawH + contentPadY + footerH;

        target.width = outW;
        target.height = outH;
        const ctx = target.getContext('2d');
        if (!ctx || cancelled) return;

        // Clean paper background
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, outW, outH);

        const isKhabridas = editionBrand === 'KHABRIDAS';
        const headerBg = resolvedAttribution.selectedHeaderTemplate?.backgroundColor || (isKhabridas ? '#7F1D1D' : '#0F172A');
        const headerText = isKhabridas ? '#FFFFFF' : '#FFFFFF';
        const accentColor = resolvedAttribution.selectedHeaderTemplate?.accentColor || (isKhabridas ? '#FDE047' : '#ED1727');
        const footerBg = resolvedAttribution.selectedFooterTemplate?.backgroundColor || (isKhabridas ? '#450A0A' : '#0F172A');
        const footerText = '#FDE047';

        // Brand Header Band
        ctx.fillStyle = headerBg;
        ctx.fillRect(0, 0, outW, headerH);
        ctx.fillStyle = accentColor;
        ctx.fillRect(0, headerH - 6, outW, 6);

        // Load brand logo safely
        const logoSrc = isKhabridas ? '/brand/khabridas-logo.png' : '/brand/bnw-logo-transparent.png';
        const loadImg = (src: string) =>
          new Promise<HTMLImageElement | null>((resolve) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => resolve(img);
            img.onerror = () => resolve(null);
            img.src = src;
          });

        const logoImg = await loadImg(logoSrc);
        if (cancelled) return;

        let textStartX = 36;
        if (logoImg) {
          const lh = 72;
          const lw = Math.min(180, Math.round((logoImg.width / Math.max(1, logoImg.height)) * lh));
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.roundRect(30, 18, lw + 16, lh + 4, 10);
          ctx.fill();
          ctx.drawImage(logoImg, 38, 20, lw, lh);
          textStartX = 30 + lw + 34;
        }

        const brandTitle = isKhabridas ? 'खबरीदास की कलम' : 'ब्रेकिंग न्यूज़ वाला';
        const brandSub = isKhabridas
          ? 'पंजीकृत साप्ताहिक समाचार पत्र • ई-पेपर कटिंग'
          : 'डिजिटल समाचार नेटवर्क • ई-पेपर कटिंग';

        ctx.fillStyle = headerText;
        ctx.font = 'bold 38px "Rozha One", "Noto Sans Devanagari", sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(brandTitle, textStartX, 20);

        ctx.fillStyle = '#FEF08A';
        ctx.font = '600 18px "Noto Sans Devanagari", sans-serif';
        ctx.fillText(brandSub, textStartX, 68);

        // Right-aligned Edition Date & Page Badge
        ctx.textAlign = 'right';
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 20px "Noto Sans Devanagari", sans-serif';
        ctx.fillText(formatHindiDate(edition?.publicationDate) || '', outW - 36, 26);
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.font = '600 17px "Noto Sans Devanagari", sans-serif';
        ctx.fillText(
          `${edition?.districtName || 'मध्य प्रदेश'} • पृष्ठ ${currentPage?.pageNumber || currentPageIndex + 1}`,
          outW - 36,
          60
        );

        // Draw authentic broadsheet news crop
        ctx.save();
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 2;
        ctx.strokeRect(contentPadX - 1, headerH + contentPadY - 1, innerW + 2, drawH + 2);
        ctx.drawImage(source, sx, sy, sw, sh, contentPadX, headerH + contentPadY, innerW, drawH);
        ctx.restore();

        // Bottom Attribution Footer Band (Viewer Fixed vs Reporter Own)
        const fy = outH - footerH;
        ctx.fillStyle = footerBg;
        ctx.fillRect(0, fy, outW, footerH);
        ctx.fillStyle = accentColor;
        ctx.fillRect(0, fy, outW, 4);

        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';

        if (resolvedAttribution.showReporterPersonalCard) {
          ctx.fillStyle = footerText;
          ctx.font = 'bold 24px "Noto Sans Devanagari", sans-serif';
          ctx.fillText(`प्रस्तुति: ${resolvedAttribution.reporterName}`, 36, fy + 36);
          ctx.fillStyle = '#E2E8F0';
          ctx.font = '600 17px "Noto Sans Devanagari", sans-serif';
          ctx.fillText(
            `${resolvedAttribution.reporterBadge} • ${edition?.districtName || 'मध्य प्रदेश'} • संवाददाता विशेष क्रेडिट`,
            36,
            fy + 68
          );
        } else {
          ctx.fillStyle = footerText;
          ctx.font = 'bold 20px "Noto Sans Devanagari", sans-serif';
          ctx.fillText(
            isKhabridas
              ? 'खबरीदास की कलम • आधिकारिक ई-पेपर संस्करण'
              : 'ब्रेकिंग न्यूज़ वाला • आधिकारिक ई-पेपर संस्करण',
            36,
            fy + footerH / 2
          );
        }

        ctx.textAlign = 'right';
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '600 16px "Noto Sans Devanagari", sans-serif';
        ctx.fillText(
          isKhabridas ? 'www.khabridaskikalam.in' : 'www.breakingnewswala.in',
          outW - 36,
          fy + (resolvedAttribution.showReporterPersonalCard ? 52 : footerH / 2)
        );
      } catch (err) {
        console.warn('Broadsheet crop failed:', err);
        if (!cancelled) {
          setCropError(true);
          setClipViewMode('card');
        }
      }
    };

    drawCroppedCutting();
    return () => {
      cancelled = true;
    };
  }, [selectedElement, clipViewMode, pageCanvasVersion, edition, editionBrand, currentPage, currentPageIndex, resolvedAttribution, getElementPixelRect]);

  // 3c. Render Digital Social Clipping Modal Canvas (4:5, 1:1, 9:16 with Viewer/Reporter Attribution)
  useEffect(() => {
    if (selectedFormattedArticle && clipViewMode === 'card' && clippingCanvasRef.current) {
      GraphicRenderer.renderArticleClipping(clippingCanvasRef.current, {
        headline: selectedFormattedArticle.headline || 'प्रमुख समाचार',
        subheadline: selectedFormattedArticle.subheadline || '',
        body: selectedFormattedArticle.body || '',
        reporterName: resolvedAttribution.reporterName,
        reporterBadge: resolvedAttribution.reporterBadge,
        reporterAvatar: resolvedAttribution.reporterAvatar,
        date: edition?.publicationDate || new Date().toISOString().split('T')[0],
        district: edition?.districtName || 'भोपाल',
        editionTitle: edition?.title || (editionBrand === 'KHABRIDAS' ? 'खबरीदास की कलम' : 'ब्रेकिंग न्यूज़ वाला'),
        photoUrl: selectedFormattedArticle.imageUrl,
        format: clippingFormat,
        brand: editionBrand,
        templateStyle: editionBrand === 'KHABRIDAS' ? 'weekly' : 'classic',
        showReporterPersonalCard: resolvedAttribution.showReporterPersonalCard,
        attributionLabel: resolvedAttribution.attributionLabel,
        headerBgColor: resolvedAttribution.selectedHeaderTemplate?.backgroundColor,
        footerBgColor: resolvedAttribution.selectedFooterTemplate?.backgroundColor,
        accentColor: resolvedAttribution.selectedHeaderTemplate?.accentColor,
      });
    }
  }, [selectedFormattedArticle, clipViewMode, edition, editionBrand, clippingFormat, resolvedAttribution]);

  // 4. TTS Audio cleanup
  const stopAudio = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsPlayingAudio(false);
  }, []);

  useEffect(() => {
    return () => {
      stopAudio();
    };
  }, [stopAudio]);

  // Close Clipping Lightbox helper
  const closeClippingModal = useCallback(() => {
    setSelectedElement(null);
    setClipZoom(100);
    setCropError(false);
    stopAudio();
  }, [stopAudio]);

  // Switch to previous / next story on the same page
  const handleSwitchStory = useCallback(
    (direction: -1 | 1) => {
      if (!selectedElement || pageStoryElements.length <= 1) return;
      const idx = pageStoryElements.findIndex((s) => s.id === selectedElement.id);
      if (idx === -1) return;
      const nextIdx = (idx + direction + pageStoryElements.length) % pageStoryElements.length;
      setSelectedElement(pageStoryElements[nextIdx]);
      setClipZoom(100);
      setCropError(false);
      stopAudio();
    },
    [selectedElement, pageStoryElements, stopAudio]
  );

  // 5. Desktop Keyboard Navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if lightbox modal is open
      if (selectedElement) {
        if (e.key === 'Escape') {
          closeClippingModal();
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault();
          handleSwitchStory(-1);
        } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          e.preventDefault();
          handleSwitchStory(1);
        } else if (e.key === '+' || e.key === '=') {
          e.preventDefault();
          setClipZoom((z) => Math.min(180, z + 15));
        } else if (e.key === '-' || e.key === '_') {
          e.preventDefault();
          setClipZoom((z) => Math.max(50, z - 15));
        }
        return;
      }

      switch (e.key) {
        case 'ArrowLeft':
        case 'ArrowUp':
        case 'PageUp':
          e.preventDefault();
          handlePrevPage();
          break;
        case 'ArrowRight':
        case 'ArrowDown':
        case 'PageDown':
          e.preventDefault();
          handleNextPage();
          break;
        case '+':
        case '=':
          e.preventDefault();
          handleZoom(15);
          break;
        case '-':
        case '_':
          e.preventDefault();
          handleZoom(-15);
          break;
        case '0':
          e.preventDefault();
          handleFitToScreen();
          break;
        case 'f':
        case 'F':
          e.preventDefault();
          toggleFullscreen();
          break;
        case 'Escape':
          if (isFullscreen) {
            exitFullscreen();
          }
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [currentPageIndex, pages.length, isFullscreen, selectedElement, closeClippingModal, handleSwitchStory, stopAudio]);

  // 6. Mobile Touch Swipe Handlers
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      touchStartRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
      };
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (e.changedTouches.length === 1) {
      const deltaX = e.changedTouches[0].clientX - touchStartRef.current.x;
      const deltaY = e.changedTouches[0].clientY - touchStartRef.current.y;
      // Horizontal swipe threshold: 50px, ensuring it was mostly horizontal
      if (Math.abs(deltaX) > 50 && Math.abs(deltaX) > Math.abs(deltaY) * 1.5) {
        if (deltaX < 0) {
          handleNextPage(); // Swiped left -> next page
        } else {
          handlePrevPage(); // Swiped right -> prev page
        }
      }
    }
  };

  // Page navigation
  const handlePrevPage = () => {
    setCurrentPageIndex((prev) => {
      if (prev > 0) {
        setPanOffset({ x: 0, y: 0 });
        return prev - 1;
      }
      return prev;
    });
  };

  const handleNextPage = () => {
    setCurrentPageIndex((prev) => {
      if (prev < pages.length - 1) {
        setPanOffset({ x: 0, y: 0 });
        return prev + 1;
      }
      return prev;
    });
  };

  // Zoom controls
  const handleZoom = (delta: number) => {
    setZoomLevel((prev) => Math.max(10, Math.min(200, prev + delta)));
  };

  const handleResetZoom = () => {
    setZoomLevel(100);
    setPanOffset({ x: 0, y: 0 });
  };

  const handleFitToScreen = () => {
    if (!containerRef.current) return;
    const containerW = containerRef.current.clientWidth - 24;
    const scale = Math.round((containerW / BROADSHEET_CONSTANTS.PAGE_WIDTH_PT) * 100);
    setZoomLevel(Math.max(10, Math.min(200, scale)));
    setPanOffset({ x: 0, y: 0 });
  };

  // Fullscreen handlers
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  const exitFullscreen = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  // Mouse pan drag handlers (distinguish drag from story-box tap)
  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    setIsDragging(true);
    didDragMoveRef.current = false;
    pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
    dragStartRef.current = { x: e.clientX - panOffset.x, y: e.clientY - panOffset.y };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    if (
      Math.abs(e.clientX - pointerDownPosRef.current.x) > 6 ||
      Math.abs(e.clientY - pointerDownPosRef.current.y) > 6
    ) {
      didDragMoveRef.current = true;
    }
    setPanOffset({
      x: e.clientX - dragStartRef.current.x,
      y: e.clientY - dragStartRef.current.y,
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // Web Speech API Hindi TTS Narration
  const handleToggleAudio = (textToRead: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      showToast('आपके ब्राउज़र में ऑडियो वाचन समर्थित नहीं है।');
      return;
    }
    if (isPlayingAudio) {
      stopAudio();
    } else {
      stopAudio();
      const utterance = new SpeechSynthesisUtterance(textToRead);
      const voices = window.speechSynthesis.getVoices?.() || [];
      const hindiVoice = voices.find((v) => v.lang.toLowerCase().startsWith('hi'));
      if (hindiVoice) utterance.voice = hindiVoice;
      utterance.lang = 'hi-IN';
      utterance.rate = 0.95;
      utterance.onend = () => setIsPlayingAudio(false);
      utterance.onerror = () => setIsPlayingAudio(false);
      window.speechSynthesis.speak(utterance);
      setIsPlayingAudio(true);
    }
  };

  // Download PDF
  const handleDownloadPdf = async () => {
    if (!edition) return;
    setIsExportingPdf(true);
    showToast(`'${edition.title}' (प्रिंट-रेडी PDF) डाउनलोड हो रहा है...`);
    try {
      const blob = await apiClient.epaper.exportPdf(edition.id);
      GraphicRenderer.downloadImage(blob, `${edition.editionCode || edition.id}.pdf`);
      showToast('PDF सफलतापूर्वक डाउनलोड हो गया!');
    } catch (err) {
      console.warn('PDF export error:', err);
      showToast('PDF डाउनलोड विफल रहा।');
    } finally {
      setIsExportingPdf(false);
    }
  };

  // Download Page PNG
  const handleDownloadPagePng = async () => {
    if (!edition || !currentPage) return;
    setIsExportingPage(true);
    showToast(`पृष्ठ ${currentPage.pageNumber} उच्च-रिजॉल्यूशन PNG डाउनलोड हो रहा है...`);
    try {
      const blob = await apiClient.epaper.exportPageImage(edition.id, currentPage.pageNumber);
      GraphicRenderer.downloadImage(blob, `${edition.editionCode || edition.id}_p${currentPage.pageNumber}.png`);
      showToast(`पृष्ठ ${currentPage.pageNumber} PNG डाउनलोड हो गया!`);
    } catch (err) {
      console.warn('Page PNG export failed, falling back to canvas:', err);
      if (canvasRef.current) {
        canvasRef.current.toBlob((blob) => {
          if (blob) {
            GraphicRenderer.downloadImage(blob, `${edition.editionCode || edition.id}_p${currentPage.pageNumber}.png`);
            showToast(`पृष्ठ ${currentPage.pageNumber} डाउनलोड हो गया!`);
          }
        });
      }
    } finally {
      setIsExportingPage(false);
    }
  };

  // Share Edition Link
  const handleShare = () => {
    const url = getEpaperShareUrl(editionId, currentPageIndex + 1);
    if (navigator.share) {
      navigator.share({
        title: edition?.title || 'खबरीदास की कलम (साप्ताहिक समाचार) ई-पेपर',
        text: `खबरीदास की कलम (साप्ताहिक समाचार) डिजिटल ई-पेपर (पृष्ठ ${currentPageIndex + 1}):`,
        url,
      }).catch(() => {});
    } else {
      navigator.clipboard.writeText(url);
      showToast('ई-पेपर लिंक क्लिपबोर्ड पर कॉपी हो गया!');
    }
  };

  // Print Page
  const handlePrint = () => {
    window.print();
  };

  // Click on a broadsheet story element -> Open independent Nai Dunia-style clipping viewer
  const handleElementClick = (el: EpaperPageElement) => {
    if (didDragMoveRef.current) {
      didDragMoveRef.current = false;
      return;
    }
    if (el.elementType === 'AD') return;
    stopAudio();
    setClipViewMode('crop');
    setClipZoom(100);
    setCropError(false);
    setSelectedElement(el);
  };

  // Download active clipping (JPG or PNG) with Attribution Header/Footer
  const handleDownloadActiveClipping = (format: 'jpeg' | 'png' = 'jpeg') => {
    const activeCanvas = clipViewMode === 'card' ? clippingCanvasRef.current : cropCanvasRef.current;
    if (!activeCanvas) {
      showToast('पहले कटिंग दृश्य खोलें।');
      return;
    }
    try {
      const mime = format === 'png' ? 'image/png' : 'image/jpeg';
      const ext = format === 'png' ? 'png' : 'jpg';
      const brandPrefix = editionBrand === 'KHABRIDAS' ? 'KK' : 'BNW';
      const modeTag = resolvedAttribution.mode === 'REPORTER_OWN' ? 'Reporter' : 'Official';
      const fileName = `${brandPrefix}_Clip_P${currentPage?.pageNumber || currentPageIndex + 1}_${modeTag}_${Date.now()}.${ext}`;
      activeCanvas.toBlob(
        (blob) => {
          if (blob) {
            GraphicRenderer.downloadImage(blob, fileName);
            showToast(
              resolvedAttribution.mode === 'REPORTER_OWN'
                ? 'संवाददाता विशेष क्रेडिट सहित कटिंग डाउनलोड हो गई!'
                : 'आधिकारिक ई-पेपर कटिंग डाउनलोड हो गई!'
            );
          } else {
            showToast('कटिंग डाउनलोड में त्रुटि आई।');
          }
        },
        mime,
        format === 'jpeg' ? 0.94 : undefined
      );
    } catch {
      showToast('अन्य स्रोत फ़ोटो के कारण डिजिटल कार्ड से डाउनलोड करें।');
      setClipViewMode('card');
    }
  };

  // WhatsApp share active story clipping link
  const handleWhatsAppShareStory = () => {
    const url = getEpaperShareUrl(editionId, currentPageIndex + 1);
    const headline = selectedFormattedArticle?.headline || 'प्रमुख समाचार';
    const brandName = editionBrand === 'KHABRIDAS' ? 'खबरीदास की कलम' : 'ब्रेकिंग न्यूज़ वाला';
    const credit = resolvedAttribution.showReporterPersonalCard
      ? `\nसंवाददाता: ${resolvedAttribution.reporterName}`
      : '';
    const msg = `*${headline}*${credit}\n\n${brandName} • पूरा ई-पेपर पढ़ें:\n${url}`;
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, '_blank');
  };

  // Share active story clipping link
  const handleShareStoryLink = () => {
    const url = getEpaperShareUrl(editionId, currentPageIndex + 1);
    const headline = selectedFormattedArticle?.headline || 'प्रमुख समाचार';
    if (navigator.share) {
      navigator.share({ title: headline, text: headline, url }).catch(() => {});
    } else {
      navigator.clipboard.writeText(url);
      showToast('खबर का ई-पेपर लिंक कॉपी हो गया!');
    }
  };

  const formatHindiDate = (dateStr?: string) => {
    if (!dateStr) return '';
    try {
      const date = new Date(dateStr);
      const monthsHi = [
        'जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून',
        'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'
      ];
      return `${date.getDate()} ${monthsHi[date.getMonth()]} ${date.getFullYear()}`;
    } catch {
      return dateStr;
    }
  };

  if (isLoading) {
    return (
      <div className="bg-slate-900 min-h-screen text-white flex flex-col items-center justify-center p-4">
        <Loader2 className="w-10 h-10 text-[#ED1727] animate-spin mb-4" />
        <h2 className="text-base font-bold">डिजिटल अखबार लोड हो रहा है...</h2>
        <p className="text-xs text-slate-400 mt-1">प्रकाशित ब्रॉडशीट प्रति तैयार की जा रही है</p>
      </div>
    );
  }

  if (error || !edition) {
    return (
      <div className="bg-slate-900 min-h-screen text-white flex flex-col items-center justify-center p-4 text-center">
        <div className="bg-slate-800 border border-slate-700 p-8 rounded-2xl max-w-md w-full space-y-4">
          <div className="w-12 h-12 bg-red-900/60 text-red-400 rounded-full flex items-center justify-center mx-auto">
            <X className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-white">ई-पेपर अनुपलब्ध</h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            {error || 'यह संस्करण अभी प्रकाशित नहीं हुआ है अथवा उपलब्ध नहीं है। केवल प्रकाशित ई-पेपर ही सार्वजनिक पठन हेतु सुलभ हैं।'}
          </p>
          <button
            onClick={onBackClick}
            className="px-4 py-2 bg-[#ED1727] text-white rounded-lg text-xs font-bold hover:bg-red-700 transition-colors cursor-pointer"
          >
            मुख्य पृष्ठ पर वापस जाएं
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-slate-950 min-h-screen text-slate-100 flex flex-col select-none relative">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-emerald-800 text-white px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 shadow-xl animate-in fade-in duration-200">
          <CheckCircle className="w-4 h-4 text-emerald-300 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 1. TOP HEADER TOOLBAR */}
      <header className="bg-slate-900 border-b border-slate-800 px-3 py-2 z-30 shrink-0 flex items-center justify-between gap-2 shadow-md">
        {/* Left: Back + Title & Metadata */}
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={onBackClick}
            className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg transition-colors cursor-pointer shrink-0"
            title="वापस जाएं"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="bg-[#ED1727] text-white text-[9px] font-black uppercase px-1.5 py-0.2 rounded shrink-0">
                {edition.editionType === 'SPECIAL' ? 'विशेष परिशिष्ट' : 'दैनिक'}
              </span>
              <h1 className="text-xs sm:text-sm font-black text-white truncate">
                {edition.title}
              </h1>
            </div>
            <p className="text-[10px] text-slate-400 font-medium truncate flex items-center gap-1.5 mt-0.5">
              <span>{formatHindiDate(edition.publicationDate)}</span>
              <span>•</span>
              <span>{edition.districtName || 'मध्य प्रदेश'}</span>
              <span>•</span>
              <span className="text-amber-400 font-bold">
                पृष्ठ {currentPageIndex + 1} / {totalPagesCount}
              </span>
            </p>
          </div>
        </div>

        {/* Center: Zoom Controls (Hidden on very small screens) */}
        <div className="hidden sm:flex items-center gap-1 bg-slate-800 rounded-lg px-2 py-1 border border-slate-700">
          <button
            onClick={() => handleZoom(-15)}
            disabled={zoomLevel <= 10}
            className="p-1 text-slate-300 hover:text-white disabled:opacity-30 cursor-pointer"
            title="ज़ूम घटाएं (-)"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-[11px] font-mono font-bold text-amber-300 min-w-[40px] text-center">
            {zoomLevel}%
          </span>
          <button
            onClick={() => handleZoom(15)}
            disabled={zoomLevel >= 200}
            className="p-1 text-slate-300 hover:text-white disabled:opacity-30 cursor-pointer"
            title="ज़ूम बढ़ाएं (+)"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleFitToScreen}
            className="p-1 text-slate-300 hover:text-white border-l border-slate-700 pl-1.5 ml-0.5 cursor-pointer"
            title="स्क्रीन पर फिट करें (0)"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleResetZoom}
            className="p-1 text-slate-300 hover:text-white cursor-pointer"
            title="रीसेट (100%)"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Version Selector (if multiple versions exist) */}
          {availableVersions.length > 1 && (
            <div className="relative">
              <select
                value={selectedVersion || availableVersions[0]?.versionNumber || 1}
                onChange={(e) => setSelectedVersion(Number(e.target.value))}
                className="bg-slate-800 border border-slate-700 text-amber-300 text-[10px] font-bold rounded px-1.5 py-1 outline-none cursor-pointer"
                title="प्रकाशित संस्करण इतिहास"
              >
                {availableVersions.map((v) => (
                  <option key={v.id || v.versionNumber} value={v.versionNumber}>
                    v{v.versionNumber} ({v.versionTag || `v${v.versionNumber}.0`})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Page Image Download */}
          <button
            onClick={handleDownloadPagePng}
            disabled={isExportingPage}
            className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg transition-colors cursor-pointer hidden md:flex"
            title="वर्तमान पृष्ठ PNG डाउनलोड करें"
          >
            {isExportingPage ? <Loader2 className="w-4 h-4 animate-spin text-amber-400" /> : <Download className="w-4 h-4" />}
          </button>

          {/* Full PDF Download */}
          <button
            onClick={handleDownloadPdf}
            disabled={isExportingPdf}
            className="flex items-center gap-1 px-2.5 py-1.5 bg-[#ED1727] hover:bg-red-700 disabled:bg-red-900 text-white rounded-lg text-xs font-bold transition-colors shadow-xs cursor-pointer"
            title="300 DPI संपूर्ण ई-पेपर PDF डाउनलोड करें"
          >
            {isExportingPdf ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Printer className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">PDF</span>
          </button>

          {/* Share */}
          <button
            onClick={handleShare}
            className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg transition-colors cursor-pointer"
            title="शेयर करें"
          >
            <Share2 className="w-4 h-4" />
          </button>

          {/* Fullscreen Toggle */}
          <button
            onClick={toggleFullscreen}
            className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg transition-colors cursor-pointer hidden sm:flex"
            title={isFullscreen ? 'फ़ुलस्क्रीन से बाहर आएं (F)' : 'फ़ुलस्क्रीन मोड (F)'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* 2. MAIN READING CANVAS AREA */}
      <main
        ref={containerRef}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="flex-1 relative overflow-hidden bg-slate-900/90 flex items-center justify-center p-2 sm:p-4"
      >
        {/* Floating Side Previous Page Button */}
        <button
          onClick={handlePrevPage}
          disabled={currentPageIndex === 0}
          className="absolute left-2 sm:left-4 z-20 p-2 sm:p-3 bg-slate-900/80 hover:bg-[#ED1727] text-white rounded-full border border-slate-700 hover:border-red-600 disabled:opacity-20 disabled:hover:bg-slate-900/80 cursor-pointer disabled:cursor-not-allowed shadow-lg transition-all transform hover:scale-110"
          title="पिछला पृष्ठ (बायां तीर)"
        >
          <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" />
        </button>

        {/* Floating Side Next Page Button */}
        <button
          onClick={handleNextPage}
          disabled={currentPageIndex >= pages.length - 1}
          className="absolute right-2 sm:right-4 z-20 p-2 sm:p-3 bg-slate-900/80 hover:bg-[#ED1727] text-white rounded-full border border-slate-700 hover:border-red-600 disabled:opacity-20 disabled:hover:bg-slate-900/80 cursor-pointer disabled:cursor-not-allowed shadow-lg transition-all transform hover:scale-110"
          title="अगला पृष्ठ (दायां तीर)"
        >
          <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" />
        </button>

        {/* Broadsheet Page Canvas Container */}
        <div
          className={`relative max-h-full max-w-full overflow-hidden flex items-center justify-center ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        >
          <div
            style={{
              width: `${BROADSHEET_CONSTANTS.PAGE_WIDTH_PT}px`,
              height: `${BROADSHEET_CONSTANTS.PAGE_HEIGHT_PT}px`,
              transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${zoomLevel / 100})`,
              transformOrigin: 'top center',
            }}
            className="relative bg-white shadow-2xl transition-transform duration-75 shrink-0"
          >
            {/* HTML5 Broadsheet Canvas */}
            <canvas
              ref={canvasRef}
              width={BROADSHEET_CONSTANTS.PAGE_WIDTH_PT}
              height={BROADSHEET_CONSTANTS.PAGE_HEIGHT_PT}
              className="w-full h-full block"
            />

            {/* Clickable Story Bounding Overlays — Magenta Outline (Nai Dunia Style) */}
            {pageStoryElements.map((el) => {
              const rect = getElementPixelRect(el);
              const isSelected = selectedElement?.id === el.id;

              return (
                <div
                  key={el.id}
                  style={{
                    position: 'absolute',
                    left: `${rect.left}px`,
                    top: `${rect.top}px`,
                    width: `${rect.width}px`,
                    height: `${rect.height}px`,
                  }}
                  onClick={() => handleElementClick(el)}
                  className={`group cursor-pointer transition-all duration-150 ${
                    isSelected
                      ? 'ring-[3px] ring-[#DB2777] bg-pink-500/10 z-10'
                      : 'hover:ring-[3px] hover:ring-[#DB2777] hover:bg-pink-500/[0.07] active:ring-[3px] active:ring-[#DB2777]'
                  }`}
                  title="खबर की अलग कटिंग देखने, पढ़ने और डाउनलोड करने हेतु टच करें"
                  aria-label={el.customHeadline || 'समाचार कटिंग खोलें'}
                >
                  <div className="hidden group-hover:flex absolute top-1.5 right-1.5 bg-[#DB2777] text-white text-[10px] font-bold px-2 py-0.5 rounded shadow-md items-center gap-1 z-10 pointer-events-none">
                    <Scissors className="w-3 h-3" />
                    <span>क्लिप देखें</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </main>

      {/* 3. BOTTOM THUMBNAIL DRAWER & PAGE SELECTOR STRIP */}
      {pages.length > 0 && (
        <footer className="bg-slate-900 border-t border-slate-800 p-2 sm:p-2.5 z-20 shrink-0">
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
            <span className="text-[11px] font-bold text-slate-400 shrink-0 hidden md:flex items-center gap-1">
              <Layers className="w-3.5 h-3.5 text-[#344FD6]" />
              पृष्ठ झलक:
            </span>

            {/* Horizontal Scrollable Thumbnails Strip */}
            <div className="flex-1 flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
              {pages.map((p, idx) => {
                const isCurrent = currentPageIndex === idx;
                return (
                  <button
                    key={p.id}
                    onClick={() => {
                      setCurrentPageIndex(idx);
                      setPanOffset({ x: 0, y: 0 });
                    }}
                    className={`shrink-0 text-center rounded border transition-all cursor-pointer ${
                      isCurrent
                        ? 'border-red-500 ring-2 ring-red-500/50 scale-105'
                        : 'border-slate-700 hover:border-slate-500 opacity-70 hover:opacity-100'
                    }`}
                  >
                    <div className="w-12 h-16 sm:w-14 sm:h-20 bg-white flex flex-col justify-between p-1 text-[8px] text-slate-800 rounded-t overflow-hidden">
                      <span className="font-bold text-[#ED1727] text-left">P{p.pageNumber}</span>
                      <span className="line-clamp-2 text-[7px] text-slate-700 leading-tight">
                        {p.pageTitle?.replace(/^(पृष्ठ\s*\d+\s*:\s*)/, '') || 'समाचार'}
                      </span>
                      <span className="text-[6px] text-slate-400 text-right">{p.sectionType || 'NEWS'}</span>
                    </div>
                    <span
                      className={`block text-[9px] py-0.5 font-bold ${
                        isCurrent ? 'bg-[#ED1727] text-white' : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      पेज {p.pageNumber}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Bottom Current Page Status */}
            <div className="shrink-0 text-right">
              <span className="text-xs font-black text-white block">
                पेज {currentPageIndex + 1} / {totalPagesCount}
              </span>
              <span className="text-[10px] text-slate-400 hidden sm:inline">
                {currentPage?.pageTitle?.slice(0, 25) || 'ब्रॉडशीट'}
              </span>
            </div>
          </div>
        </footer>
      )}

      {/* 4. INDEPENDENT NEWS CLIPPING LIGHTBOX (Nai Dunia Style — Pure Hindi) */}
      {selectedElement && selectedFormattedArticle && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-stretch justify-center sm:p-4 animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
          aria-label="समाचार कटिंग व्यूअर"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeClippingModal();
          }}
        >
          <div className="bg-white text-slate-900 w-full max-w-[1440px] sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col border border-slate-200 max-h-screen sm:max-h-[94vh]">
            {/* Lightbox Top Toolbar */}
            <div className="bg-white border-b border-slate-200 px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
              {/* Left: Brand & View Mode Switcher */}
              <div className="flex items-center gap-2 min-w-0">
                <span className="hidden md:inline-flex items-center gap-1.5 bg-[#7F1D1D] text-white text-[11px] font-bold px-2.5 py-1 rounded-full shrink-0">
                  <Scissors className="w-3.5 h-3.5" />
                  {editionBrand === 'KHABRIDAS' ? 'खबरीदास की कलम' : 'ब्रेकिंग न्यूज़ वाला'}
                </span>
                <span className="hidden lg:inline text-xs font-semibold text-slate-500 shrink-0">
                  पृष्ठ {currentPage?.pageNumber || currentPageIndex + 1}
                </span>

                {/* Mode Tabs (Pure Hindi) */}
                <div className="flex items-center bg-slate-100 rounded-lg p-0.5 border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setClipViewMode('crop')}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
                      clipViewMode === 'crop'
                        ? 'bg-white text-[#DB2777] shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>असली कटिंग</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setClipViewMode('card')}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
                      clipViewMode === 'card'
                        ? 'bg-white text-[#ED1727] shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>डिजिटल कार्ड</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setClipViewMode('text')}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
                      clipViewMode === 'text'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>टेक्स्ट व ऑडियो</span>
                  </button>
                </div>
              </div>

              {/* Right: Zoom, Download, WhatsApp, Share, Close */}
              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                {clipViewMode !== 'text' ? (
                  <>
                    {/* Zoom Controls */}
                    <div className="hidden sm:flex items-center gap-0.5 bg-slate-100 rounded-lg px-1.5 py-1 border border-slate-200">
                      <button
                        type="button"
                        onClick={() => setClipZoom((z) => Math.max(50, z - 15))}
                        disabled={clipZoom <= 50}
                        className="p-1 text-slate-600 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                        title="ज़ूम घटाएं"
                      >
                        <ZoomOut className="w-4 h-4" />
                      </button>
                      <span className="text-[11px] font-bold text-slate-700 min-w-[38px] text-center">
                        {clipZoom}%
                      </span>
                      <button
                        type="button"
                        onClick={() => setClipZoom((z) => Math.min(180, z + 15))}
                        disabled={clipZoom >= 180}
                        className="p-1 text-slate-600 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                        title="ज़ूम बढ़ाएं"
                      >
                        <ZoomIn className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Download JPG */}
                    <button
                      type="button"
                      onClick={() => handleDownloadActiveClipping('jpeg')}
                      className="flex items-center gap-1 px-2.5 py-1.5 bg-[#ED1727] hover:bg-red-700 text-white rounded-lg text-xs font-bold shadow-xs transition-colors cursor-pointer"
                      title="ब्रांड हेडर व फुटर सहित कटिंग डाउनलोड करें"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">डाउनलोड</span>
                    </button>

                    {/* Download PNG (desktop) */}
                    <button
                      type="button"
                      onClick={() => handleDownloadActiveClipping('png')}
                      className="hidden lg:flex items-center gap-1 px-2 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold border border-slate-200 transition-colors cursor-pointer"
                      title="उच्च गुणवत्ता पीएनजी डाउनलोड करें"
                    >
                      <span>पीएनजी</span>
                    </button>
                  </>
                ) : (
                  <>
                    {/* Font Scaling A- / A+ */}
                    <div className="flex items-center gap-1 bg-slate-100 rounded-lg px-2 py-1 border border-slate-200">
                      <button
                        type="button"
                        onClick={() => setReadingFontSize((s) => Math.max(14, s - 2))}
                        className="text-xs font-bold text-slate-700 hover:text-slate-900 px-1 cursor-pointer"
                        title="अक्षर छोटा करें"
                      >
                        अ-
                      </button>
                      <span className="text-[10px] font-bold text-slate-600">{readingFontSize}</span>
                      <button
                        type="button"
                        onClick={() => setReadingFontSize((s) => Math.min(28, s + 2))}
                        className="text-xs font-bold text-slate-700 hover:text-slate-900 px-1 cursor-pointer"
                        title="अक्षर बड़ा करें"
                      >
                        अ+
                      </button>
                    </div>

                    {/* Hindi TTS Audio */}
                    <button
                      type="button"
                      onClick={() =>
                        handleToggleAudio(
                          `${selectedFormattedArticle.headline}। ${selectedFormattedArticle.body}`
                        )
                      }
                      className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        isPlayingAudio
                          ? 'bg-amber-500 text-slate-950 animate-pulse'
                          : 'bg-slate-900 hover:bg-slate-800 text-white'
                      }`}
                      title={isPlayingAudio ? 'वाचन रोकें' : 'खबर सुनें'}
                    >
                      {isPlayingAudio ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                      <span className="hidden sm:inline">{isPlayingAudio ? 'रोकें' : 'सुनें'}</span>
                    </button>
                  </>
                )}

                {/* WhatsApp Share */}
                <button
                  type="button"
                  onClick={handleWhatsAppShareStory}
                  className="p-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-colors cursor-pointer"
                  title="व्हाट्सएप पर शेयर करें"
                >
                  <MessageCircle className="w-4 h-4" />
                </button>

                {/* Copy / Native Share */}
                <button
                  type="button"
                  onClick={handleShareStoryLink}
                  className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg border border-slate-200 transition-colors cursor-pointer"
                  title="लिंक शेयर करें"
                >
                  <Share2 className="w-4 h-4" />
                </button>

                {/* Close */}
                <button
                  type="button"
                  onClick={closeClippingModal}
                  className="p-1.5 bg-slate-100 hover:bg-red-50 text-slate-600 hover:text-red-600 rounded-lg border border-slate-200 transition-colors cursor-pointer"
                  title="बंद करें"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Body: Main Stage + Right Sidebar ("इस पृष्ठ की अन्य खबरें") */}
            <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden bg-slate-50">
              {/* Center Clipping Stage */}
              <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
                {/* Digital Card Format Bar */}
                {clipViewMode === 'card' && (
                  <div className="bg-white border-b border-slate-200 px-4 py-2 flex items-center justify-center gap-2 shrink-0">
                    {(['4:5', '1:1', '9:16'] as WhatsAppCardFormat[]).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => setClippingFormat(fmt)}
                        className={`px-3 py-1 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                          clippingFormat === fmt
                            ? 'bg-[#ED1727] text-white border-[#ED1727] shadow-2xs'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {fmt === '4:5' ? '4:5 पोर्ट्रेट' : fmt === '1:1' ? '1:1 वर्ग' : '9:16 स्टोरी'}
                      </button>
                    ))}
                  </div>
                )}

                {/* Attribution Rule Info Banner */}
                <div className="bg-white/90 border-b border-slate-100 px-4 py-1.5 flex items-center justify-between gap-2 text-[11px] shrink-0">
                  <div className="flex items-center gap-1.5 truncate">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full font-bold ${
                        resolvedAttribution.showReporterPersonalCard
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {resolvedAttribution.showReporterPersonalCard
                        ? 'संवाददाता विशेष हेडर-फुटर'
                        : 'आधिकारिक दर्शक हेडर-फुटर'}
                    </span>
                    <span className="text-slate-500 truncate hidden sm:inline">
                      {resolvedAttribution.showReporterPersonalCard
                        ? `${resolvedAttribution.reporterName} • ${resolvedAttribution.reporterBadge}`
                        : 'डाउनलोड में फिक्स ब्रांड हेडर व फुटर स्वतः जुड़ेगा'}
                    </span>
                  </div>

                  {/* Prev / Next Story buttons */}
                  {pageStoryElements.length > 1 && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleSwitchStory(-1)}
                        className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer flex items-center gap-0.5"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">पिछली</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSwitchStory(1)}
                        className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer flex items-center gap-0.5"
                      >
                        <span className="hidden sm:inline">अगली</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Scrollable Content View */}
                <div className="flex-1 overflow-auto p-3 sm:p-6 flex items-start justify-center">
                  {clipViewMode === 'crop' && (
                    <div className="w-full flex flex-col items-center">
                      {cropError && (
                        <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-3">
                          असली कटिंग तैयार नहीं हो सकी — डिजिटल कार्ड दृश्य दिखाया जा रहा है।
                        </p>
                      )}
                      <div
                        style={{
                          width: `${Math.min(100, Math.round(clipZoom * 0.72))}%`,
                          maxWidth: `${Math.round(780 * (clipZoom / 100))}px`,
                          minWidth: '280px',
                        }}
                        className="bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden transition-all duration-150"
                      >
                        <canvas
                          ref={cropCanvasRef}
                          className="w-full h-auto block bg-white"
                        />
                      </div>
                    </div>
                  )}

                  {clipViewMode === 'card' && (
                    <div className="w-full flex justify-center">
                      <div
                        style={{
                          width: `${Math.round(
                            (clippingFormat === '9:16' ? 340 : 480) * (clipZoom / 100)
                          )}px`,
                          maxWidth: '100%',
                          minWidth: '260px',
                        }}
                        className="transition-all duration-150"
                      >
                        <canvas
                          ref={clippingCanvasRef}
                          width={1080}
                          height={clippingFormat === '1:1' ? 1080 : clippingFormat === '9:16' ? 1920 : 1350}
                          className={`w-full h-auto ${
                            clippingFormat === '1:1'
                              ? 'aspect-square'
                              : clippingFormat === '9:16'
                              ? 'aspect-[9/16]'
                              : 'aspect-[4/5]'
                          } rounded-xl shadow-xl border border-slate-200 block bg-white`}
                        />
                      </div>
                    </div>
                  )}

                  {clipViewMode === 'text' && (
                    <article className="bg-white rounded-2xl max-w-2xl w-full p-5 sm:p-8 shadow-sm border border-slate-200 space-y-4">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="bg-red-50 text-[#ED1727] font-bold px-2 py-0.5 rounded">
                          पृष्ठ {currentPage?.pageNumber || currentPageIndex + 1}
                        </span>
                        <span>{selectedFormattedArticle.readingTimeMinutes} मिनट पठन</span>
                        <span>•</span>
                        <span>{selectedFormattedArticle.wordCount} शब्द</span>
                      </div>

                      <h2 className="text-xl sm:text-3xl font-black text-slate-900 leading-snug">
                        {selectedFormattedArticle.headline}
                      </h2>

                      {selectedFormattedArticle.subheadline && (
                        <p className="text-base sm:text-lg font-bold text-[#7F1D1D] leading-snug">
                          {selectedFormattedArticle.subheadline}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 border-y border-slate-100 py-2">
                        <span>साभार: <strong className="text-slate-800">{selectedFormattedArticle.byline}</strong></span>
                        <span>•</span>
                        <span>छायाचित्र: <strong className="text-slate-800">{selectedFormattedArticle.photographer}</strong></span>
                        <span>•</span>
                        <span>{edition?.districtName || 'भोपाल'}</span>
                      </div>

                      {selectedFormattedArticle.imageUrl && (
                        <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                          <img
                            src={selectedFormattedArticle.imageUrl}
                            alt={selectedFormattedArticle.headline}
                            className="w-full max-h-80 object-cover"
                          />
                        </div>
                      )}

                      <div
                        style={{ fontSize: `${readingFontSize}px`, lineHeight: 1.75 }}
                        className="text-slate-800 font-normal whitespace-pre-line text-justify"
                      >
                        {selectedFormattedArticle.body}
                      </div>
                    </article>
                  )}
                </div>
              </div>

              {/* Right Sidebar: "इस पृष्ठ की अन्य खबरें" (Desktop Rail / Mobile Horizontal Strip) */}
              {pageStoryElements.length > 0 && (
                <aside className="bg-white border-t md:border-t-0 md:border-l border-slate-200 md:w-52 lg:w-60 shrink-0 flex flex-col max-h-36 md:max-h-none">
                  <div className="px-3 py-2 border-b border-slate-100 shrink-0 flex items-center justify-between">
                    <h3 className="text-xs font-black text-slate-800">
                      इस पृष्ठ की अन्य खबरें
                    </h3>
                    <span className="text-[10px] font-bold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-full">
                      {pageStoryElements.length}
                    </span>
                  </div>

                  <div className="flex-1 overflow-x-auto md:overflow-x-hidden md:overflow-y-auto p-2 flex flex-row md:flex-col gap-2">
                    {pageStoryElements.map((item, idx) => {
                      const isActive = item.id === selectedElement.id;
                      const thumbUrl = railThumbs[item.id];
                      const title =
                        item.customHeadline ||
                        (item as any).headline ||
                        (item as any).title ||
                        `समाचार ${idx + 1}`;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            stopAudio();
                            setSelectedElement(item);
                            setClipZoom(100);
                            setCropError(false);
                          }}
                          className={`shrink-0 w-36 md:w-full text-left rounded-xl border-2 overflow-hidden transition-all cursor-pointer bg-white ${
                            isActive
                              ? 'border-[#DB2777] ring-2 ring-pink-200 shadow-sm'
                              : 'border-slate-200 hover:border-[#DB2777]/60'
                          }`}
                        >
                          {thumbUrl && (
                            <div className="h-16 md:h-24 w-full bg-slate-100 overflow-hidden border-b border-slate-100">
                              <img
                                src={thumbUrl}
                                alt={title}
                                className="w-full h-full object-cover object-top"
                              />
                            </div>
                          )}
                          <div className="p-2">
                            <p className="text-[11px] font-bold text-slate-800 line-clamp-2 leading-tight">
                              {title}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </aside>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
