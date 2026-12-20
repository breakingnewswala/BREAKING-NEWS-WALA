import React, { useState, useEffect } from 'react';
import {
  Rss,
  Plus,
  RefreshCw,
  Trash2,
  CheckCircle2,
  Sparkles,
  ExternalLink,
  MapPin,
  Clock,
  Layers,
  ArrowRight,
  ShieldCheck,
  Check,
  AlertTriangle,
  Globe,
  Send,
  Image as ImageIcon,
  Tag,
  Eye,
  Edit3,
  Radio,
  FileText,
  Hash,
} from 'lucide-react';
import { ArticleDetail, DistrictItem, CategoryItem, RssSourceItem, ImportedRssItemDto } from '../../types';
import { apiClient } from '../../services/apiClient';
import { BrandConfirmModal } from '../common/BrandConfirmModal';
import { StepAccordionHeader } from '../common/VerticalStepTabs';

export interface RssFeedConfig {
  id: string;
  name: string;
  url: string;
  publisher: string;
  publisherWebsite?: string;
  targetState: string;
  targetDistrict: string;
  targetCategory: string;
  isActive: boolean;
  lastSyncAt?: string;
  totalConverted?: number;
}

export interface RssManagementDeskProps {
  districts: DistrictItem[];
  categories: CategoryItem[];
  onAddPendingArticle: (article: Partial<ArticleDetail>) => Promise<void> | void;
  onPublishArticle?: (article: Partial<ArticleDetail>) => Promise<void> | void;
  onNavigateToReviewQueue: () => void;
}

type WireDraftArticle = ArticleDetail & {
  rssItemId?: string;
};

const PRIMARY_STATES = ['मध्य प्रदेश', 'छत्तीसगढ़', 'उत्तर प्रदेश', 'राजस्थान', 'राष्ट्रीय'];

const isStateOnlyDistrictValue = (val?: string | null): boolean => {
  if (!val) return true;
  const trimmed = String(val).trim();
  return (
    !trimmed ||
    trimmed === 'NONE' ||
    trimmed === 'none' ||
    trimmed === 'पूरा मध्य प्रदेश' ||
    trimmed === 'कोई नहीं (केवल राज्य)' ||
    trimmed === 'मध्य प्रदेश'
  );
};

const formatGeoCoverageLabel = (stateName?: string, districtName?: string | null): string => {
  const st = stateName || 'मध्य प्रदेश';
  if (isStateOnlyDistrictValue(districtName)) {
    return `${st} (केवल राज्य)`;
  }
  return `${st} • ${districtName}`;
};

const mapSourceToConfig = (src: RssSourceItem): RssFeedConfig => ({
  id: src.id,
  name: src.name,
  url: src.feedUrl,
  publisher: src.publisherName || src.name,
  publisherWebsite: src.publisherWebsite,
  targetState: src.stateName || 'मध्य प्रदेश',
  targetDistrict:
    src.districtId === 'NONE' || isStateOnlyDistrictValue(src.districtName || src.geographicCoverage)
      ? 'NONE'
      : (src.districtName || src.geographicCoverage || 'NONE'),
  targetCategory: src.sourceCategory || 'मध्य प्रदेश',
  isActive: src.status === 'active' && Boolean(src.isAuthorized),
  lastSyncAt: src.lastSuccessfulFetch
    ? new Date(src.lastSuccessfulFetch).toLocaleTimeString('hi-IN', { hour: '2-digit', minute: '2-digit' })
    : 'अपेक्षित',
  totalConverted: src.duplicateCount || 0,
});

const mapImportedItemToDraft = (item: ImportedRssItemDto): WireDraftArticle => {
  const mediaUrls = Array.isArray(item.mediaUrls) ? item.mediaUrls : [];
  const primaryImg = mediaUrls[0] || '';
  const stateName = item.stateName || 'मध्य प्रदेश';
  const rawDist = item.districtName || item.geographicCoverage || '';
  const isStateOnly = item.districtId === 'NONE' || item.districtId === null || isStateOnlyDistrictValue(rawDist);
  const effectiveTitle = item.rewrittenTitle || item.originalTitle || 'अनाम RSS समाचार';
  const effectiveSub = item.rewrittenSubheadline || (item.originalSummary || '').slice(0, 160);
  const effectiveContent = item.rewrittenContent || item.originalContent || item.originalSummary || '';
  return {
    id: `rss-wire-${item.id}`,
    rssItemId: item.id,
    slug: `rss-wire-${item.id}`,
    title: effectiveTitle,
    subheadline: effectiveSub,
    summary: item.rewrittenSummary || item.originalSummary || '',
    content: effectiveContent,
    authorName: 'बीएनडब्ल्यू न्यूज़ डेस्क',
    authorRole: 'बीएनडब्ल्यू संपादकीय डेस्क',
    stateName,
    districtId: isStateOnly ? null : (item.districtId || `dist-${rawDist.toLowerCase()}`),
    districtName: isStateOnly ? '' : rawDist,
    categoryId: 'cat-mp',
    categoryName: (item.categories && item.categories[0]) || 'मध्य प्रदेश',
    imageUrl: primaryImg,
    featuredImage: primaryImg,
    featuredImagePlacement: 'AFTER_HEADLINE',
    imageCaption: item.imageCaption || `${isStateOnly ? stateName : rawDist} समाचार दृश्य — बीएनडब्ल्यू न्यूज़ डेस्क`,
    imageCredit: item.imageCredit || 'बीएनडब्ल्यू न्यूज़ डेस्क',
    galleryImages: mediaUrls.slice(1, 5).map((url, idx) => ({
      id: `rss-gal-${item.id}-${idx}`,
      url,
      caption: `${effectiveTitle.slice(0, 60)} — बीएनडब्ल्यू न्यूज़ डेस्क`,
      credit: 'बीएनडब्ल्यू न्यूज़ डेस्क',
    })),
    extractedImages: mediaUrls,
    sourceUrl: item.originalUrl,
    sourceName: 'बीएनडब्ल्यू न्यूज़ डेस्क',
    status: 'DRAFT',
    priority: item.isExclusive ? 'HIGH' : 'NORMAL',
    isBreaking: false,
    isExclusive: Boolean(item.isExclusive),
    exclusiveNote: item.exclusiveNote || '',
    isInsufficientInfo: Boolean(item.isInsufficientInfo),
    insufficientInfoReason: item.insufficientInfoReason || '',
    isParaphrased: item.isParaphrased !== false,
    publishedAt: item.publishedAt || item.importedAt,
    createdAt: item.importedAt || new Date().toISOString(),
    viewCount: 0,
    shareCount: 0,
    factChecked: false,
    tags: Array.isArray(item.categories) && item.categories.length > 0 ? item.categories : [stateName, 'ब्रेकिंग न्यूज़ वाला'],
    hashtags: ['#BreakingNewsWala'],
  };
};

export const RssManagementDesk: React.FC<RssManagementDeskProps> = ({
  districts,
  categories,
  onAddPendingArticle,
  onNavigateToReviewQueue,
}) => {
  const [feeds, setFeeds] = useState<RssFeedConfig[]>([]);
  const [isLoadingFeeds, setIsLoadingFeeds] = useState(true);
  const [showAddFeedModal, setShowAddFeedModal] = useState(false);
  const [newFeedName, setNewFeedName] = useState('');
  const [newFeedUrl, setNewFeedUrl] = useState('');
  const [newFeedPublisher, setNewFeedPublisher] = useState('');
  const [newFeedState, setNewFeedState] = useState('मध्य प्रदेश');
  const [newFeedDistrict, setNewFeedDistrict] = useState('AUTO');
  const [newFeedCategory, setNewFeedCategory] = useState('AUTO');
  const [isProcessing, setIsProcessing] = useState(false);
  const [syncingFeedId, setSyncingFeedId] = useState<string | null>(null);
  const [conversionStatus, setConversionStatus] = useState<string | null>(null);
  const [convertedCount, setConvertedCount] = useState<number>(0);

  // URL to RSS Converter & Quick Web Link state
  const [urlToolMode, setUrlToolMode] = useState<'quick_link' | 'rss_feed'>('quick_link');
  const [activeRssToolStep, setActiveRssToolStep] = useState<'quick_link' | 'rss_feed' | 'spot_sync' | null>('quick_link');
  const [geminiActive, setGeminiActive] = useState<boolean | null>(null);
  const [quickLinkUrl, setQuickLinkUrl] = useState('');
  const [quickState, setQuickState] = useState('मध्य प्रदेश');
  const [quickDistrict, setQuickDistrict] = useState('AUTO');
  const [quickCategory, setQuickCategory] = useState('AUTO');
  const [isQuickExtracting, setIsQuickExtracting] = useState(false);
  const [quickError, setQuickError] = useState<string | null>(null);
  const [quickExtractedPreview, setQuickExtractedPreview] = useState<any | null>(null);

  const [converterUrl, setConverterUrl] = useState('');
  const [converterChannelName, setConverterChannelName] = useState('');
  const [converterState, setConverterState] = useState('मध्य प्रदेश');
  const [converterDistrict, setConverterDistrict] = useState('AUTO');
  const [converterCategory, setConverterCategory] = useState('AUTO');
  const [autoSendConvertedToReview, setAutoSendConvertedToReview] = useState(true);
  const [isConverting, setIsConverting] = useState(false);
  const [converterError, setConverterError] = useState<string | null>(null);
  const [convertedResult, setConvertedResult] = useState<{
    originalUrl: string;
    feedUrl: string;
    title: string;
    publisher: string;
    articles: any[];
    extractedImages: string[];
  } | null>(null);

  // Real Synced RSS & URL-Converted Wire Articles (No hardcoded fake mocks)
  const [draftArticles, setDraftArticles] = useState<WireDraftArticle[]>([]);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<{
    message: string;
    onConfirm: () => void;
  } | null>(null);
  const [editingArticle, setEditingArticle] = useState<WireDraftArticle | null>(null);

  const loadBackendRssData = async () => {
    setIsLoadingFeeds(true);
    try {
      const [sourcesRes, itemsRes] = await Promise.all([
        apiClient.rss.listSources(),
        apiClient.rss.listItems({ status: 'PENDING_REVIEW', limit: 60 }),
      ]);
      setFeeds((sourcesRes.items || []).map(mapSourceToConfig));

      const importedDrafts = (itemsRes.items || []).map(mapImportedItemToDraft);
      setDraftArticles((prev) => {
        const localUrlDrafts = prev.filter((p) => !p.rssItemId);
        const existingIds = new Set(importedDrafts.map((i) => i.rssItemId));
        return [...localUrlDrafts.filter((l) => !existingIds.has(l.id)), ...importedDrafts];
      });
    } catch {
      // Non-fatal UI fallback
    } finally {
      setIsLoadingFeeds(false);
    }
  };

  useEffect(() => {
    loadBackendRssData();
    apiClient.ai
      .fetchProviders()
      .then((res: any) => {
        const providers = Array.isArray(res?.providers) ? res.providers : [];
        const activeAi = providers.some((p: any) => p.id !== 'mock' && p.configured && p.status === 'active');
        setGeminiActive(activeAi);
      })
      .catch(() => setGeminiActive(false));
  }, []);

  const handleQuickExtractToReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickLinkUrl.trim()) return;
    setIsQuickExtracting(true);
    setQuickError(null);
    setQuickExtractedPreview(null);

    try {
      const targetDist = quickDistrict === 'NONE' ? 'NONE' : quickDistrict;
      const res = await apiClient.rss.quickExtract({
        url: quickLinkUrl.trim(),
        stateName: quickState,
        districtId: targetDist,
        district: targetDist === 'NONE' ? '' : targetDist,
        category: quickCategory,
        sendToReviewQueue: true,
      });

      const queued = res.article || {
        ...res.extracted,
        status: 'PENDING_REVIEW',
      };
      await onAddPendingArticle(queued);
      setQuickExtractedPreview(res.extracted);
      setConvertedCount((c) => c + 1);
      setConversionStatus(
        `⚡ त्वरित वेब लिंक (बिना RSS सेव किए) से "${(res.extracted?.headline || '').slice(0, 50)}..." व ${res.extracted?.extractedImages?.length || 0} फ़ोटो सीधे समीक्षा कतार में भेज दिए गए हैं!`
      );
      setQuickLinkUrl('');
    } catch (err: any) {
      setQuickError(err.message || 'वेब लिंक से समाचार निकालने में त्रुटि हुई।');
    } finally {
      setIsQuickExtracting(false);
    }
  };

  const buildWireDraftFromSample = (
    sample: any,
    idx: number,
    meta: { title: string; publisher: string; originalUrl: string; feedUrl: string; extractedImages: string[] }
  ): WireDraftArticle => {
    const now = Date.now();
    const stateName = sample.stateName || converterState || 'मध्य प्रदेश';
    const rawDistrictRaw =
      sample.districtName ||
      sample.district ||
      (converterDistrict === 'NONE' || converterDistrict === 'AUTO' ? '' : converterDistrict);
    const rawDistrict = /^(auto|none|null|undefined)$/i.test(String(rawDistrictRaw || '').trim())
      ? ''
      : String(rawDistrictRaw || '').trim();
    const isStateOnly = !rawDistrict;
    // Strict per-article photo isolation: NEVER borrow unrelated listing page images
    const mediaUrls: string[] =
      Array.isArray(sample.mediaUrls) && sample.mediaUrls.length > 0
        ? sample.mediaUrls
        : sample.imageUrl
        ? [sample.imageUrl]
        : [];
    const primaryImg = sample.featuredImage || sample.imageUrl || mediaUrls[0] || '';
    const cleanTitle = sample.title || meta.title;
    const areaLabel = isStateOnly ? stateName : rawDistrict;
    const resolvedCategoryName =
      sample.category && sample.category !== 'AUTO'
        ? sample.category
        : converterCategory !== 'AUTO'
        ? converterCategory
        : 'मध्य प्रदेश';
    return {
      id: `url-art-${now}-${idx}`,
      slug: `url-art-${now}-${idx}`,
      title: cleanTitle,
      subheadline: sample.subheadline || sample.summary || '',
      summary: sample.summary || '',
      content: sample.content || sample.summary || '',
      authorName: 'न्यूज़ रूम डैशबोर्ड',
      authorRole: 'न्यूज़ रूम डैशबोर्ड',
      stateName,
      districtId: isStateOnly ? null : (sample.districtId || `dist-${rawDistrict.toLowerCase()}`),
      districtName: isStateOnly ? '' : rawDistrict,
      categoryId: `cat-${resolvedCategoryName.toLowerCase()}`,
      categoryName: resolvedCategoryName,
      imageUrl: primaryImg,
      featuredImage: primaryImg,
      featuredImagePlacement: 'AFTER_HEADLINE',
      imageCaption: sample.imageCaption || `${areaLabel} समाचार दृश्य — बीएनडब्ल्यू न्यूज़ डेस्क`,
      imageCredit: sample.imageCredit || 'बीएनडब्ल्यू न्यूज़ डेस्क',
      galleryImages: mediaUrls.slice(1, 5).map((url, gIdx) => ({
        id: `url-gal-${now}-${idx}-${gIdx}`,
        url,
        caption: `${cleanTitle.slice(0, 60)} — बीएनडब्ल्यू न्यूज़ डेस्क`,
        credit: 'बीएनडब्ल्यू न्यूज़ डेस्क',
      })),
      extractedImages: mediaUrls,
      sourceUrl: sample.sourceUrl || meta.originalUrl,
      sourceName: converterChannelName.trim() || meta.publisher || 'RSS / वेब स्रोत',
      sourceFeedUrl: meta.feedUrl,
      status: 'PENDING_REVIEW',
      priority: sample.isExclusive ? 'HIGH' : 'NORMAL',
      isBreaking: false,
      isExclusive: Boolean(sample.isExclusive),
      exclusiveNote: sample.exclusiveNote || '',
      isInsufficientInfo: Boolean(sample.isInsufficientInfo),
      insufficientInfoReason: sample.insufficientInfoReason || '',
      isParaphrased: sample.isParaphrased !== false,
      publishedAt: sample.publishedAt || new Date().toISOString(),
      createdAt: new Date().toISOString(),
      viewCount: 0,
      shareCount: 0,
      factChecked: false,
      tags: Array.isArray(sample.tags) && sample.tags.length > 0 ? sample.tags : [areaLabel, sample.category || converterCategory],
      hashtags: ['#BreakingNewsWala'],
    };
  };

  const handleConvertUrlToRss = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!converterUrl.trim()) return;

    setIsConverting(true);
    setConverterError(null);
    setConvertedResult(null);

    try {
      const targetDistrictPayload = converterDistrict === 'NONE' ? 'NONE' : converterDistrict;
      const res = await apiClient.rss.convertUrl({
        url: converterUrl.trim(),
        channelName: converterChannelName.trim(),
        stateName: converterState,
        district: targetDistrictPayload,
        districtId: targetDistrictPayload,
        category: converterCategory,
      });

      const resolvedArticles =
        Array.isArray(res.articles) && res.articles.length > 0
          ? res.articles
          : res.convertedArticle
          ? [res.convertedArticle]
          : [];

      const result = {
        originalUrl: res.originalUrl || converterUrl.trim(),
        feedUrl: res.feedUrl || res.convertedFeedUrl || converterUrl.trim(),
        title: converterChannelName.trim() || res.title || `${converterDistrict === 'NONE' || converterDistrict === 'AUTO' ? converterState : converterDistrict} लाइव न्यूज़ फ़ीड`,
        publisher: converterChannelName.trim() || res.publisher || new URL(converterUrl.trim()).hostname.replace(/^www\./, ''),
        articles: resolvedArticles,
        extractedImages: Array.isArray(res.extractedImages) ? res.extractedImages : [],
      };
      setConvertedResult(result);

      // Core Rule: Immediately persist the generated/discovered RSS feedUrl into active RSS Sources
      let savedSource: any = null;
      if (result.feedUrl) {
        try {
          savedSource = await apiClient.rss.createSource({
            name: result.title,
            feedUrl: result.feedUrl,
            publisherName: result.publisher,
            publisherWebsite: result.originalUrl,
            sourceCategory: converterCategory === 'AUTO' ? 'देश' : converterCategory,
            stateName: converterState,
            districtId: targetDistrictPayload,
            districtName: targetDistrictPayload,
            geographicCoverage: targetDistrictPayload === 'NONE' || targetDistrictPayload === 'AUTO' ? converterState : targetDistrictPayload,
            language: 'hi',
          });
          await loadBackendRssData();
          setConverterUrl('');
          setConverterChannelName('');
          // Trigger background non-blocking sync & instant feed refresh event
          if (savedSource?.id) {
            apiClient.rss.syncSource(savedSource.id)
              .then(() => {
                window.dispatchEvent(new CustomEvent('bnw_feed_refresh_needed'));
                loadBackendRssData();
              })
              .catch(() => {});
          }
        } catch {
          // Non-fatal: user can still click "RSS फ़ीड में जोड़ें व सिंक करें"
        }
      }

      if (resolvedArticles.length > 0) {
        const staged: WireDraftArticle[] = resolvedArticles.slice(0, 12).map((sample: any, idx: number) =>
          buildWireDraftFromSample(sample, idx, result)
        );

        if (autoSendConvertedToReview) {
          let autoQueued = 0;
          const batchSize = 4;
          for (let i = 0; i < staged.length; i += batchSize) {
            const batch = staged.slice(i, i + batchSize);
            const results = await Promise.allSettled(
              batch.map((art) =>
                onAddPendingArticle({
                  ...art,
                  status: 'PENDING_REVIEW',
                })
              )
            );
            autoQueued += results.filter((r) => r.status === 'fulfilled').length;
          }
          setConvertedCount((c) => c + autoQueued);
          window.dispatchEvent(new CustomEvent('bnw_feed_refresh_needed'));
          setConversionStatus(
            `✅ ${savedSource ? `"${savedSource.name}" सक्रिय RSS फ़ीड में जुड़ गया व ` : ''}${autoQueued} ताज़ा खबरें सीधे "समीक्षा कतार" में भेज दी गई हैं! (${res.isNativeFeed ? 'Native RSS' : 'Dynamic Web-to-RSS'})`
          );
        } else {
          setDraftArticles((prev) => {
            const existingUrls = new Set(prev.map((p) => (p.sourceUrl || '').split('?')[0] + '::' + p.title));
            const uniqueNew = staged.filter((s) => !existingUrls.has((s.sourceUrl || '').split('?')[0] + '::' + s.title));
            return [...uniqueNew, ...prev];
          });
          setConversionStatus(
            `${savedSource ? `RSS फ़ीड "${savedSource.name}" सहेजी गई! ` : ''}वेबसाइट से ${resolvedArticles.length} ताज़ा खबरें नीचे सूची में लोड की गईं।`
          );
        }
      } else {
        setConversionStatus(
          savedSource
            ? `RSS फ़ीड "${savedSource.name}" सक्रिय स्रोत सूची में जुड़ गई है।`
            : 'वेबसाइट का विश्लेषण पूरा हुआ, किंतु कोई नया लेख नहीं मिला।'
        );
      }
    } catch (err: any) {
      setConverterError(err.message || 'URL को RSS में कनवर्ट करने में त्रुटि हुई।');
    } finally {
      setIsConverting(false);
    }
  };

  const handleSaveConvertedFeed = async () => {
    if (!convertedResult) return;
    setIsProcessing(true);
    setConverterError(null);
    try {
      const targetGeo = converterDistrict === 'NONE' ? 'NONE' : converterDistrict;
      const created = await apiClient.rss.createSource({
        name: convertedResult.title,
        feedUrl: convertedResult.feedUrl,
        publisherName: convertedResult.publisher,
        publisherWebsite: convertedResult.originalUrl,
        sourceCategory: converterCategory === 'AUTO' ? 'madhya-pradesh' : converterCategory,
        stateName: converterState,
        districtId: targetGeo,
        districtName: targetGeo,
        geographicCoverage: targetGeo === 'NONE' || targetGeo === 'AUTO' ? converterState : targetGeo,
        language: 'hi',
      });
      try {
        await apiClient.rss.syncSource(created.id);
      } catch {
        // Ignore if newly added source returned zero items on initial sync
      }
      await loadBackendRssData();
      setConversionStatus(
        `RSS स्रोत "${created.name}" बैकएंड में सुरक्षित होकर सक्रिय व सिंक हो गया है!`
      );
      setConvertedResult(null);
      setConverterUrl('');
    } catch (err: any) {
      setConverterError(err.message || 'RSS स्रोत सुरक्षित करने में त्रुटि हुई।');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleLoadConvertedArticlesToList = () => {
    if (!convertedResult || convertedResult.articles.length === 0) return;
    const mapped: WireDraftArticle[] = convertedResult.articles.map((sample, idx) =>
      buildWireDraftFromSample(sample, idx, convertedResult)
    );

    setDraftArticles((prev) => [...mapped, ...prev]);
    setConversionStatus(
      `${mapped.length} पैराफ्रेज़ समाचार नीचे सूची में जुड़ गए हैं! अब किसी भी खबर को "समीक्षा कतार में भेजें" पर क्लिक करके एडिट व क्रॉस-चेक करें।`
    );
  };

  // MANDATORY REVIEW GATE: Never bypass directly to live website publish
  const handleSendDraftToReview = async (article: WireDraftArticle) => {
    setSendingId(article.id);
    try {
      let queuedArticle: Partial<ArticleDetail> = {
        ...article,
        status: 'PENDING_REVIEW',
      };

      if (article.rssItemId) {
        const res = await apiClient.rss.convertToDraft(article.rssItemId, {
          targetStatus: 'PENDING_REVIEW',
          sendToReviewQueue: true,
          title: article.title,
          subheadline: article.subheadline,
          summary: article.summary,
          content: article.content,
          stateName: article.stateName || 'मध्य प्रदेश',
          districtId: article.districtName ? article.districtId : 'NONE',
          districtName: article.districtName || '',
          categoryName: article.categoryName,
          featuredImage: article.featuredImage || article.imageUrl,
          imageUrl: article.imageUrl || article.featuredImage,
          galleryImages: article.galleryImages,
          tags: article.tags,
          hashtags: article.hashtags,
          isBreaking: article.isBreaking,
          isExclusive: article.isExclusive,
          exclusiveNote: article.exclusiveNote,
          isInsufficientInfo: article.isInsufficientInfo,
          insufficientInfoReason: article.insufficientInfoReason,
          isParaphrased: article.isParaphrased,
        });
        queuedArticle = res.article || queuedArticle;
      }

      await onAddPendingArticle(queuedArticle);
      setDraftArticles((prev) => prev.filter((d) => d.id !== article.id));
      setConvertedCount((c) => c + 1);
      setConversionStatus(
        `खबर "${article.title.slice(0, 45)}..." संपादक की समीक्षा कतार में भेज दी गई है! अब समीक्षा कतार में टैग/हैशटैग/फ़ोटो एडिट व क्रॉस-चेक करके लाइव प्रकाशित करें।`
      );
    } catch (err: any) {
      setConversionStatus(`समीक्षा कतार में भेजने में त्रुटि: ${err.message || 'विफल'}`);
    } finally {
      setSendingId(null);
    }
  };

  const handleSendAllDraftsToReview = async (overrideList?: WireDraftArticle[]) => {
    const snapshot = overrideList ? [...overrideList] : [...draftArticles];
    if (snapshot.length === 0) return 0;
    setIsProcessing(true);
    let sent = 0;
    try {
      for (const article of snapshot) {
        let queuedArticle: Partial<ArticleDetail> = {
          ...article,
          status: 'PENDING_REVIEW',
        };
        if (article.rssItemId) {
          const res = await apiClient.rss.convertToDraft(article.rssItemId, {
            targetStatus: 'PENDING_REVIEW',
            sendToReviewQueue: true,
            title: article.title,
            subheadline: article.subheadline,
            summary: article.summary,
            content: article.content,
            stateName: article.stateName || 'मध्य प्रदेश',
            districtId: article.districtName ? article.districtId : 'NONE',
            districtName: article.districtName || '',
            categoryName: article.categoryName,
            featuredImage: article.featuredImage || article.imageUrl,
            imageUrl: article.imageUrl || article.featuredImage,
            galleryImages: article.galleryImages,
            tags: article.tags,
            hashtags: article.hashtags,
            isBreaking: article.isBreaking,
            isExclusive: article.isExclusive,
            exclusiveNote: article.exclusiveNote,
            isInsufficientInfo: article.isInsufficientInfo,
            insufficientInfoReason: article.insufficientInfoReason,
            isParaphrased: article.isParaphrased,
          });
          queuedArticle = res.article || queuedArticle;
        }
        await onAddPendingArticle(queuedArticle);
        sent++;
      }
      const sentIds = new Set(snapshot.map((s) => s.id));
      setDraftArticles((prev) => prev.filter((d) => !sentIds.has(d.id)));
      setConvertedCount((c) => c + sent);
      setConversionStatus(`${sent} सभी पैराफ्रेज़ खबरें सफलतापूर्वक संपादक की समीक्षा कतार में भेज दी गई हैं!`);
    } catch (err: any) {
      setConversionStatus(`समीक्षा कतार बैच प्रेषण में आंशिक त्रुटि (${sent} भेजी गईं): ${err.message || 'विफल'}`);
    } finally {
      setIsProcessing(false);
    }
    return sent;
  };

  const handleDeleteDraft = (id: string) => {
    if (!window.confirm('क्या आप इस समाचार को अस्थायी सूची से हटाना चाहते हैं?')) return;
    setDraftArticles((prev) => prev.filter((d) => d.id !== id));
  };

  const handleAddFeed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFeedName.trim() || !newFeedUrl.trim()) return;
    setIsProcessing(true);
    try {
      const targetGeo = newFeedDistrict === 'NONE' ? 'NONE' : newFeedDistrict;
      const created = await apiClient.rss.createSource({
        name: newFeedName.trim(),
        feedUrl: newFeedUrl.trim(),
        publisherName: newFeedPublisher.trim() || newFeedName.trim(),
        sourceCategory: newFeedCategory === 'AUTO' ? 'madhya-pradesh' : newFeedCategory,
        stateName: newFeedState,
        districtId: targetGeo,
        districtName: targetGeo,
        geographicCoverage: targetGeo === 'NONE' || targetGeo === 'AUTO' ? newFeedState : targetGeo,
        language: 'hi',
      });
      setFeeds((prev) => [mapSourceToConfig(created), ...prev]);
      setShowAddFeedModal(false);
      setNewFeedName('');
      setNewFeedUrl('');
      setNewFeedPublisher('');
      setConversionStatus(`नया RSS स्रोत "${created.name}" (${formatGeoCoverageLabel(newFeedState, targetGeo)}) बैकएंड में सुरक्षित किया गया! अब "सिंक" बटन दबाएं।`);
    } catch (err: any) {
      setConverterError(err.message || 'RSS स्रोत जोड़ने में त्रुटि हुई।');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleToggleFeed = async (id: string) => {
    const target = feeds.find((f) => f.id === id);
    if (!target) return;
    try {
      const updated = await apiClient.rss.toggleSource(id, !target.isActive);
      setFeeds((prev) => prev.map((f) => (f.id === id ? mapSourceToConfig(updated) : f)));
    } catch (err: any) {
      setConversionStatus(`स्थिति बदलने में त्रुटि: ${err.message || 'विफल'}`);
    }
  };

  const handleDeleteFeed = (id: string) => {
    setConfirmState({
      message: 'क्या आप वाकई इस RSS फ़ीड स्रोत को हटाना चाहते हैं?',
      onConfirm: async () => {
        setConfirmState(null);
        // Instant optimistic removal so UI responds immediately (0ms lag)
        const previousFeeds = feeds;
        setFeeds((prev) => prev.filter((f) => f.id !== id));
        try {
          await apiClient.rss.deleteSource(id);
          setConversionStatus('✓ RSS फ़ीड सफलतापूर्वक हटाई गई।');
        } catch (err: any) {
          setFeeds(previousFeeds);
          setConversionStatus(`स्रोत हटाने में त्रुटि: ${err.message || 'विफल'}`);
        }
      },
    });
  };

  const autoRoutePendingItemsToQueue = async () => {
    const itemsRes = await apiClient.rss.listItems({ status: 'PENDING_REVIEW', limit: 60 });
    const pendingDrafts = (itemsRes.items || []).map(mapImportedItemToDraft);
    if (pendingDrafts.length > 0 && autoSendConvertedToReview) {
      const sent = await handleSendAllDraftsToReview(pendingDrafts);
      return sent;
    }
    return 0;
  };

  const handleSyncSingleFeed = async (feed: RssFeedConfig) => {
    if (!feed.isActive) {
      setConversionStatus(`फ़ीड "${feed.name}" निष्क्रिय है। सिंक करने के लिए पहले इसे सक्रिय करें।`);
      return;
    }
    setSyncingFeedId(feed.id);
    try {
      const res = await apiClient.rss.syncSource(feed.id);
      const sent = await autoRoutePendingItemsToQueue();
      await loadBackendRssData();
      setConversionStatus(
        `"${feed.name}" लाइव सिंक संपन्न: ${res.importedCount || 0} नई खबरें पैराफ्रेज़${sent > 0 ? ` व ${sent} सीधे समीक्षा कतार में भेजी गईं` : ''} (डुप्लिकेट छंटे: ${res.duplicateCount || 0})।`
      );
    } catch (err: any) {
      setConversionStatus(`"${feed.name}" सिंक विफल: ${err.message || 'नेटवर्क त्रुटि'}`);
    } finally {
      setSyncingFeedId(null);
    }
  };

  // Live Sync All Active Backend RSS Feeds
  const handleFetchAndConvertAll = async () => {
    setIsProcessing(true);
    setConversionStatus('सक्रिय RSS स्रोतों से लाइव खबरें सिंक व बीएनडब्ल्यू डेस्क शैली में पैराफ्रेज़ की जा रही हैं...');

    try {
      const activeFeeds = feeds.filter((f) => f.isActive);
      if (activeFeeds.length === 0) {
        setConversionStatus('कृपया कम से कम एक RSS फ़ीड को सक्रिय (Active) करें या ऊपर URL कनवर्टर से नया स्रोत जोड़ें।');
        setIsProcessing(false);
        return;
      }

      let totalImported = 0;
      let totalDuplicates = 0;
      const failedNames: string[] = [];

      for (const feed of activeFeeds) {
        try {
          const res = await apiClient.rss.syncSource(feed.id);
          totalImported += res.importedCount || 0;
          totalDuplicates += res.duplicateCount || 0;
        } catch {
          failedNames.push(feed.name);
        }
      }

      const sent = await autoRoutePendingItemsToQueue();
      await loadBackendRssData();
      const errSummary = failedNames.length > 0 ? ` | अनुपलब्ध स्रोत: ${failedNames.length}` : '';
      setConversionStatus(
        `लाइव RSS सिंक पूर्ण! ${totalImported} नई खबरें पैराफ्रेज़${sent > 0 ? ` व ${sent} समीक्षा कतार में ऑटोमैटिक भेजी गईं` : ''} (डुप्लिकेट छोड़े गए: ${totalDuplicates}${errSummary})।`
      );
    } catch (err: any) {
      setConversionStatus(`रूपांतरण में त्रुटि: ${err.message || 'फ़ीड सिंक विफल'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Overview Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white p-4 sm:p-6 rounded-2xl shadow-md border border-slate-700">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
          <div className="flex items-start gap-2.5 min-w-0">
            <span className="p-2 bg-red-600/30 border border-red-500/50 rounded-xl text-red-400 shrink-0 mt-0.5">
              <Rss className="w-5 h-5 text-red-400" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-xl font-black font-news-hero tracking-tight leading-snug">
                  आरएसएस प्रबंधन व त्वरित वेब लिंक डेस्क
                </h2>
                {geminiActive !== null && (
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border shrink-0 ${
                      geminiActive
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
                        : 'bg-amber-500/20 text-amber-200 border-amber-400/50'
                    }`}
                  >
                    {geminiActive ? '✨ Gemini / AI Pool सक्रिय' : '⚙️ स्मार्ट पार्सर सक्रिय'}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                स्थायी RSS फ़ीड सेट करें या बिना सेव किए किसी भी त्वरित वेब लिंक से सीधे खबर व फ़ोटो निकालकर समीक्षा कतार में भेजें
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onNavigateToReviewQueue}
              className="w-full sm:w-auto justify-center px-3.5 py-2.5 sm:py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
            >
              <span>समीक्षा कतार खोलें</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Feedback / Toast */}
        {conversionStatus && (
          <div className="mt-4 p-3 bg-emerald-500/20 border border-emerald-400/40 rounded-xl text-xs font-bold text-emerald-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{conversionStatus}</span>
            </div>
            <button
              onClick={onNavigateToReviewQueue}
              className="px-3 py-1 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-black rounded-lg text-xs whitespace-nowrap transition-colors flex items-center gap-1 cursor-pointer"
            >
              <span>समीक्षा कतार खोलें</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* 3 Quick Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">कुल कॉन्फ़िगर किए गए RSS फ़ीड्स</span>
          <div className="text-2xl font-black text-slate-900 mt-1">{feeds.length}</div>
          <span className="text-[11px] text-emerald-600 font-bold mt-1 block">
            {feeds.filter((f) => f.isActive).length} फ़ीड्स सक्रिय व ऑटो-सिंक सक्षम
          </span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">एआई द्वारा रूपांतरित समाचार</span>
          <div className="text-2xl font-black text-indigo-700 mt-1">{convertedCount}</div>
          <span className="text-[11px] text-slate-500 font-bold mt-1 block">समीक्षा कतार में सीधे प्रेषित</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">लक्ष्य कवरेज</span>
          <div className="text-2xl font-black text-amber-600 mt-1">55 जिले</div>
          <span className="text-[11px] text-slate-500 font-bold mt-1 block">मध्य प्रदेश के सभी 10 संभाग</span>
        </div>
      </div>

      {/* Vertical Step-by-Step Tool Tabs (1: Quick Web Link, 2: RSS Feed Setup, 3: Spot Sync) */}
      <div className="bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-950 rounded-2xl p-3.5 sm:p-5 text-white border border-indigo-800/40 shadow-xl space-y-3">
        <div className="flex items-start gap-2.5 border-b border-indigo-800/30 pb-3">
          <span className="p-2 bg-indigo-600/30 rounded-xl text-indigo-300 border border-indigo-500/40 shrink-0 mt-0.5">
            <Globe className="w-5 h-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm sm:text-base font-black tracking-tight text-white leading-snug">
              वेब लिंक, RSS फ़ीड कनवर्टर व स्पॉट सिंक
            </h3>
            <p className="text-[11px] sm:text-xs text-indigo-200/80 mt-0.5 leading-relaxed">
              नीचे दिए गए स्टेप 1, 2 या 3 पर टच करें — केवल वही विकल्प खुलेगा।
            </p>
          </div>
        </div>

        {/* Numbered 1-2-3 Step Selector */}
        <div className="space-y-2">
          <StepAccordionHeader
            stepNumber={1}
            label="⚡ त्वरित वेब लिंक"
            subtitle="बिना RSS सेव किए सीधे खबर व फ़ोटो समीक्षा कतार में भेजें"
            variant="dark"
            accent="emerald"
            isActive={activeRssToolStep === 'quick_link'}
            onToggle={() => {
              const next = activeRssToolStep === 'quick_link' ? null : 'quick_link';
              setActiveRssToolStep(next);
              if (next) setUrlToolMode('quick_link');
            }}
          />
          <StepAccordionHeader
            stepNumber={2}
            label="📡 RSS फ़ीड सेट करें"
            subtitle="पोर्टल URL से स्थायी RSS फ़ीड खोजकर ऑटो-सेव करें"
            variant="dark"
            accent="red"
            isActive={activeRssToolStep === 'rss_feed'}
            onToggle={() => {
              const next = activeRssToolStep === 'rss_feed' ? null : 'rss_feed';
              setActiveRssToolStep(next);
              if (next) setUrlToolMode('rss_feed');
            }}
          />
          <StepAccordionHeader
            stepNumber={3}
            label="🔄 स्पॉट सिंक (सभी फ़ीड्स)"
            subtitle="सभी सक्रिय RSS फ़ीड्स से एक साथ ताज़ा खबरें सिंक करें"
            variant="dark"
            accent="amber"
            badge={`${feeds.filter((f) => f.isActive).length} सक्रिय`}
            isActive={activeRssToolStep === 'spot_sync'}
            onToggle={() => setActiveRssToolStep(activeRssToolStep === 'spot_sync' ? null : 'spot_sync')}
          />
        </div>

        {activeRssToolStep === 'spot_sync' && (
          <div className="p-4 rounded-xl bg-slate-900/90 border border-amber-500/40 space-y-3">
            <p className="text-xs text-amber-100 leading-relaxed">
              सभी सक्रिय RSS स्रोतों से ताज़ा खबरें निकालकर उन्हें बीएनडब्ल्यू न्यूज़ डेस्क शैली में समीक्षा कतार में भेजा जाएगा।
            </p>
            <button
              type="button"
              onClick={handleFetchAndConvertAll}
              disabled={isProcessing}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isProcessing ? 'animate-spin' : ''}`} />
              <span>{isProcessing ? 'सिंक जारी...' : 'सभी सक्रिय फ़ीड्स अभी सिंक करें'}</span>
            </button>
          </div>
        )}

        {(activeRssToolStep === 'quick_link' || activeRssToolStep === 'rss_feed') && (
          <div className="pt-2 border-t border-indigo-800/30">
        {activeRssToolStep === 'quick_link' ? (
          <div className="space-y-3">
            <form onSubmit={handleQuickExtractToReview} className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                <div className="md:col-span-5">
                  <label className="text-[11px] font-bold text-emerald-200 block mb-1">
                    समाचार आर्टिकल वेब लिंक (Quick Article URL — सेव नहीं होगी) *
                  </label>
                  <input
                    type="url"
                    required
                    placeholder="उदा. https://www.naidunia.com/madhya-pradesh/bhopal-..."
                    value={quickLinkUrl}
                    onChange={(e) => setQuickLinkUrl(e.target.value)}
                    className="w-full bg-slate-800/90 border border-emerald-500/40 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-400 font-mono"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="text-[11px] font-bold text-indigo-200 block mb-1">राज्य (State)</label>
                  <select
                    value={quickState}
                    onChange={(e) => setQuickState(e.target.value)}
                    className="w-full bg-slate-800/90 border border-indigo-700/50 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
                  >
                    {PRIMARY_STATES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-3">
                  <label className="text-[11px] font-bold text-indigo-200 block mb-1">जिला (या स्वतः पहचान)</label>
                  <select
                    value={quickDistrict}
                    onChange={(e) => setQuickDistrict(e.target.value)}
                    className="w-full bg-slate-800/90 border border-indigo-700/50 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
                  >
                    <option value="AUTO">स्वतः पहचान — खबर के अनुसार (Auto)</option>
                    <option value="NONE">केवल राज्य स्तर — कोई जिला नहीं (None)</option>
                    {districts.map((d) => (
                      <option key={d.id} value={d.nameHi}>
                        {d.nameHi}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label className="text-[11px] font-bold text-indigo-200 block mb-1">श्रेणी (Category)</label>
                  <select
                    value={quickCategory}
                    onChange={(e) => setQuickCategory(e.target.value)}
                    className="w-full bg-slate-800/90 border border-indigo-700/50 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
                  >
                    <option value="AUTO">स्वतः पहचान (Auto)</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.nameHi}>
                        {c.nameHi}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-emerald-300/90 font-semibold">
                  ✓ विज्ञापन व अनावश्यक सामग्री हटाकर केवल असली न्यूज़ + फ़ोटो सीधे समीक्षा कतार में भेजेगा (फ़ीड में सेव नहीं होगा)
                </span>
                <button
                  type="submit"
                  disabled={isQuickExtracting || !quickLinkUrl.trim()}
                  className="px-5 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 text-xs font-black rounded-xl shadow-lg transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 shrink-0"
                >
                  {isQuickExtracting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>न्यूज़ एडिटर AI द्वारा स्क्रैप व रीराइट जारी...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>त्वरित खबर व फ़ोटो समीक्षा कतार में भेजें</span>
                    </>
                  )}
                </button>
              </div>
            </form>

            {quickError && (
              <div className="p-3 bg-red-500/20 border border-red-500/50 rounded-xl text-xs text-red-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                <span>{quickError}</span>
              </div>
            )}

            {quickExtractedPreview && (
              <div className="p-4 bg-emerald-950/50 border border-emerald-500/40 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 bg-emerald-500 text-slate-950 text-[10px] font-black rounded-full">
                      ✓ समीक्षा कतार में प्रेषित ({quickExtractedPreview.isAiAssisted ? 'Gemini AI रीराइट' : 'स्मार्ट एडिटर'})
                    </span>
                    <span className="text-[11px] text-emerald-200 font-semibold">
                      फ़ोटो प्राप्त: {quickExtractedPreview.extractedImages?.length || 0}
                    </span>
                  </div>
                  <h4 className="text-sm font-black text-white truncate">{quickExtractedPreview.headline}</h4>
                  <p className="text-xs text-slate-300 line-clamp-2">{quickExtractedPreview.subheadline}</p>
                </div>
                <button
                  type="button"
                  onClick={onNavigateToReviewQueue}
                  className="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs rounded-xl flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <span>समीक्षा कतार में खोलें</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        ) : (
          <>
        <form onSubmit={handleConvertUrlToRss} className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-3">
              <label className="text-[11px] font-bold text-amber-300 block mb-1">
                चैनल का नाम (RSS Channel Name) *
              </label>
              <input
                type="text"
                placeholder="उदा. दैनिक भास्कर / नई दुनिया / पत्रिका"
                value={converterChannelName}
                onChange={(e) => setConverterChannelName(e.target.value)}
                className="w-full bg-slate-800/90 border border-amber-500/60 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400 font-bold"
              />
            </div>

            <div className="md:col-span-4">
              <label className="text-[11px] font-bold text-indigo-200 block mb-1">
                वेबसाइट / समाचार यूआरएल (Web Article or Portal URL)
              </label>
              <div className="relative">
                <input
                  type="url"
                  required
                  placeholder="उदा. https://www.naidunia.com/madhya-pradesh/indore"
                  value={converterUrl}
                  onChange={(e) => setConverterUrl(e.target.value)}
                  className="w-full bg-slate-800/90 border border-indigo-700/50 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-400 font-mono"
                />
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="text-[11px] font-bold text-indigo-200 block mb-1">प्रमुख राज्य (Primary State)</label>
              <select
                value={converterState}
                onChange={(e) => setConverterState(e.target.value)}
                className="w-full bg-slate-800/90 border border-indigo-700/50 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-indigo-400"
              >
                {PRIMARY_STATES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label className="text-[11px] font-bold text-indigo-200 block mb-1">लक्ष्य जिला (Secondary District)</label>
              <select
                value={converterDistrict}
                onChange={(e) => setConverterDistrict(e.target.value)}
                className="w-full bg-slate-800/90 border border-indigo-700/50 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-indigo-400"
              >
                <option value="AUTO">स्वतः पहचान — खबर के अनुसार (Auto)</option>
                <option value="NONE">केवल राज्य स्तर — कोई जिला नहीं (None)</option>
                <option value="भोपाल">भोपाल</option>
                <option value="इंदौर">इंदौर</option>
                <option value="ग्वालियर">ग्वालियर</option>
                <option value="जबलपुर">जबलपुर</option>
                <option value="उज्जैन">उज्जैन</option>
                <option value="रीवा">रीवा</option>
                <option value="सागर">सागर</option>
                {districts
                  .filter((d) => !['भोपाल', 'इंदौर', 'ग्वालियर', 'जबलपुर', 'उज्जैन', 'रीवा', 'सागर'].includes(d.nameHi))
                  .map((d) => (
                    <option key={d.id} value={d.nameHi}>
                      {d.nameHi}
                    </option>
                  ))}
              </select>
            </div>

            <div className="md:col-span-12 sm:max-w-xs">
              <label className="text-[11px] font-bold text-indigo-200 block mb-1">समाचार श्रेणी</label>
              <select
                value={converterCategory}
                onChange={(e) => setConverterCategory(e.target.value)}
                className="w-full bg-slate-800/90 border border-indigo-700/50 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-indigo-400"
              >
                <option value="AUTO">स्वतः पहचान (Auto)</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.nameHi}>
                    {c.nameHi}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
            <label className="inline-flex items-center gap-2 text-[11px] text-emerald-300 font-bold cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoSendConvertedToReview}
                onChange={(e) => setAutoSendConvertedToReview(e.target.checked)}
                className="rounded border-indigo-500 text-emerald-500 focus:ring-emerald-400"
              />
              <span>
                ऑटो-संपादन (बीएनडब्ल्यू न्यूज़ डेस्क शैली) व बाहरी चैनल नाम हटाकर सीधे समीक्षा कतार में भेजें
              </span>
            </label>
            <button
              type="submit"
              disabled={isConverting || !converterUrl.trim()}
              className="px-5 py-2.5 bg-gradient-to-r from-indigo-500 via-indigo-600 to-red-600 hover:from-indigo-600 hover:to-red-700 text-white text-xs font-black rounded-xl shadow-lg transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isConverting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>RSS में बदला जा रहा है...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  <span>URL को RSS में बदलें व कतार में भेजें</span>
                </>
              )}
            </button>
          </div>
        </form>

        {converterError && (
          <div className="p-3 bg-red-500/20 border border-red-500/50 rounded-xl text-xs text-red-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{converterError}</span>
          </div>
        )}

        {convertedResult && (
          <div className="p-4 bg-indigo-900/40 border border-emerald-500/50 rounded-xl space-y-3 mt-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="px-2 py-0.5 bg-emerald-500 text-slate-950 font-black text-[10px] rounded-full uppercase tracking-wider inline-block">
                  सफलतापूर्वक लाइव RSS / वेबसाइट डेटा प्राप्त ({convertedResult.articles.length} समाचार)
                </span>
                <h4 className="text-sm font-black text-white mt-1">{convertedResult.title}</h4>
                <div className="text-[11px] font-mono text-emerald-300 break-all mt-0.5 flex flex-wrap items-center gap-2">
                  <span>{convertedResult.feedUrl}</span>
                  <a
                    href={convertedResult.originalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2 py-0.5 bg-white/10 hover:bg-white/20 text-white rounded text-[10px] font-sans font-bold"
                  >
                    <ExternalLink className="w-3 h-3" />
                    वेबसाइट पर जाएं
                  </a>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveConvertedFeed}
                  disabled={isProcessing}
                  className="px-3.5 py-2 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-black text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Check className="w-4 h-4 text-slate-950" />
                  <span>RSS फ़ीड में जोड़ें व सिंक करें</span>
                </button>

                <button
                  type="button"
                  onClick={handleLoadConvertedArticlesToList}
                  className="px-3.5 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <FileText className="w-4 h-4 text-slate-950" />
                  <span>नीचे समाचार सूची में लोड करें ({convertedResult.articles.length})</span>
                </button>
              </div>
            </div>
          </div>
        )}
          </>
        )}
          </div>
        )}
      </div>

      {/* RSS Feeds Table / Mobile Cards */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="font-bold text-slate-900 text-sm">सक्रिय RSS फ़ीड्स व स्रोत सूची</h3>
            <p className="text-xs text-slate-500">प्रत्येक फ़ीड का ज़िला व श्रेणी मैपिंग</p>
          </div>
          <span className="text-xs font-bold bg-slate-100 text-slate-700 px-2.5 py-1 rounded-full shrink-0">
            {isLoadingFeeds ? 'लोड हो रहा है...' : `${feeds.length} फ़ीड्स`}
          </span>
        </div>

        {feeds.length === 0 ? (
          <div className="p-8 text-center space-y-1.5">
            <Rss className="w-9 h-9 text-slate-300 mx-auto" />
            <p className="text-xs font-bold text-slate-700">
              {isLoadingFeeds ? 'RSS फ़ीड्स लोड हो रही हैं...' : 'अभी कोई स्थायी RSS फ़ीड नहीं जोड़ी गई है'}
            </p>
            <p className="text-[11px] text-slate-500">
              ऊपर स्टेप 2 ("RSS फ़ीड सेट करें") से नया स्रोत जोड़ें।
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Card Layout (Zero Squeezed Columns) */}
            <div className="md:hidden divide-y divide-slate-100 text-xs">
              {feeds.map((feed) => (
                <div key={feed.id} className="p-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h4 className="font-bold text-slate-900 text-sm break-words">{feed.name}</h4>
                      <p className="text-[11px] text-slate-500 font-mono truncate">{feed.url}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleFeed(feed.id)}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 cursor-pointer ${
                        feed.isActive
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {feed.isActive ? 'सक्रिय' : 'निष्क्रिय'}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span className="font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full flex items-center gap-1">
                      <MapPin className="w-3 h-3" />
                      {formatGeoCoverageLabel(feed.targetState, feed.targetDistrict)}
                    </span>
                    <span className="font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-full">
                      {feed.targetCategory}
                    </span>
                    <span className="text-slate-500 bg-slate-50 px-2 py-0.5 rounded-full">
                      आलेख: {feed.totalConverted || 0}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[10px] text-slate-500 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {feed.lastSyncAt || 'अपेक्षित'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleSyncSingleFeed(feed)}
                        disabled={syncingFeedId === feed.id || !feed.isActive}
                        className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-[11px] rounded-lg flex items-center gap-1 cursor-pointer disabled:opacity-40"
                      >
                        <RefreshCw className={`w-3 h-3 ${syncingFeedId === feed.id ? 'animate-spin' : ''}`} />
                        <span>सिंक</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteFeed(feed.id)}
                        className="p-1.5 text-red-600 bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer"
                        title="हटाएं"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table Layout */}
            <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                <th className="py-3 px-4">फ़ीड नाम व स्रोत</th>
                <th className="py-3 px-3">राज्य / लक्ष्य जिला</th>
                <th className="py-3 px-3">श्रेणी</th>
                <th className="py-3 px-3">अंतिम सिंक</th>
                <th className="py-3 px-3">रूपांतरित आलेख</th>
                <th className="py-3 px-3">स्थिति</th>
                <th className="py-3 px-4 text-right">कार्यवाई</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {feeds.map((feed) => (
                <tr key={feed.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3 px-4">
                    <div className="font-bold text-slate-900 text-sm">{feed.name}</div>
                    <div className="text-[11px] text-slate-500 font-mono flex items-center gap-1 truncate max-w-xs">
                      <span title={feed.url} className="truncate block max-w-[320px]">{feed.url}</span>
                    </div>
                    <span className="text-[10px] text-indigo-700 font-semibold bg-indigo-50 px-1.5 py-0.2 rounded mt-0.5 inline-block">
                      स्रोत डोमेन: {feed.publisher}
                    </span>
                  </td>

                  <td className="py-3 px-3">
                    <span className="font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded flex items-center gap-1 w-max">
                      <MapPin className="w-3 h-3 text-blue-600" />
                      {formatGeoCoverageLabel(feed.targetState, feed.targetDistrict)}
                    </span>
                  </td>

                  <td className="py-3 px-3">
                    <span className="font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                      {feed.targetCategory}
                    </span>
                  </td>

                  <td className="py-3 px-3 text-slate-500 font-medium">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3 text-slate-400" />
                      {feed.lastSyncAt || 'अपेक्षित'}
                    </span>
                  </td>

                  <td className="py-3 px-3 font-bold text-slate-800">
                    {feed.totalConverted || 0}
                  </td>

                  <td className="py-3 px-3">
                    <button
                      onClick={() => handleToggleFeed(feed.id)}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-black transition-colors cursor-pointer ${
                        feed.isActive
                          ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                          : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                      }`}
                    >
                      {feed.isActive ? 'सक्रिय (ACTIVE)' : 'निष्क्रिय (INACTIVE)'}
                    </button>
                  </td>

                  <td className="py-3 px-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleSyncSingleFeed(feed)}
                        disabled={syncingFeedId === feed.id || !feed.isActive}
                        title="इस स्रोत से ताजा खबरें सिंक करें"
                        className="px-2 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-[11px] rounded-lg flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-40"
                      >
                        <RefreshCw className={`w-3 h-3 ${syncingFeedId === feed.id ? 'animate-spin' : ''}`} />
                        <span>सिंक</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteFeed(feed.id)}
                        title="हटाएं"
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
            </div>
          </>
        )}
      </div>

      {/* Wire & RSS Drafts - Complete Website Layout Section */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div>
            <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
              <span className="p-1.5 bg-red-600 text-white rounded-lg">
                <FileText className="w-4 h-4" />
              </span>
              <span>वायर व आरएसएस समाचार हेडलाइंस</span>
              <span className="text-xs bg-slate-100 text-slate-700 px-2.5 py-0.5 rounded-full font-bold">
                {draftArticles.length} खबरें
              </span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              केवल मुख्य शीर्षक और स्रोत सूची — संपादन व प्रकाशन के लिए सभी खबरें सीधे समीक्षा कतार में उपलब्ध रहती हैं
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {draftArticles.length > 0 && (
              <button
                type="button"
                onClick={() => handleSendAllDraftsToReview()}
                disabled={isProcessing}
                className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-black rounded-lg shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>सभी ({draftArticles.length}) समीक्षा कतार में भेजें</span>
              </button>
            )}
            <span className="text-xs text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg font-bold">
              सीधा प्रकाशन बंद — हर खबर पहले संपादकीय समीक्षा कतार में एडिट व क्रॉस-चेक होगी
            </span>
          </div>
        </div>

        {draftArticles.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
            <FileText className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-600">वर्तमान में कोई अस्थायी ड्राफ्ट प्रतीक्षारत नहीं है।</p>
            <p className="text-xs text-slate-400">
              ऊपर "सभी फ़ीड्स सिंक करें" अथवा "URL को RSS में बदलें" चलाने पर सभी खबरें ऑटो-संपादित होकर सीधे "समीक्षा कतार" में पहुंचती हैं।
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 shadow-xs overflow-hidden">
            {draftArticles.map((art, idx) => (
              <div
                key={art.id}
                className="px-4 py-3 hover:bg-slate-50/90 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-black text-slate-400 font-mono">#{idx + 1}</span>
                    <span className="px-2 py-0.5 bg-red-600 text-white text-[10px] font-black rounded">
                      {art.categoryName || 'मध्य प्रदेश'}
                    </span>
                    <span className="px-2 py-0.5 bg-blue-50 text-blue-700 text-[10px] font-bold rounded border border-blue-200 flex items-center gap-1">
                      <MapPin className="w-2.5 h-2.5" />
                      {formatGeoCoverageLabel(art.stateName, art.districtName)}
                    </span>
                    {art.isExclusive && (
                      <span className="px-2 py-0.5 bg-amber-400 text-slate-950 text-[10px] font-black rounded">
                        ⭐ एक्सक्लूसिव
                      </span>
                    )}
                    {art.isInsufficientInfo && (
                      <span className="px-2 py-0.5 bg-rose-600 text-white text-[10px] font-black rounded">
                        ⚠️ अपर्याप्त
                      </span>
                    )}
                    <span className="text-[10px] text-slate-500 font-medium">
                      • {art.authorName || 'बीएनडब्ल्यू न्यूज़ डेस्क'}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 leading-snug line-clamp-2">
                    {art.title}
                  </h4>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {art.sourceUrl && (
                    <a
                      href={art.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg transition-colors"
                      title="मूल समाचार वेबसाइट खोलें"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setEditingArticle(art)}
                    className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-lg flex items-center gap-1 transition-colors cursor-pointer"
                    title="संपादित करें"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>एडिट</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteDraft(art.id)}
                    className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                    title="ड्राफ्ट हटाएं"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSendDraftToReview(art)}
                    disabled={sendingId === art.id}
                    className="px-3 py-1.5 bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-700 hover:to-amber-700 text-white font-black text-xs rounded-lg shadow-xs transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {sendingId === art.id ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    <span>{sendingId === art.id ? 'जारी...' : 'समीक्षा कतार'}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Edit Draft Modal */}
      {editingArticle && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-red-600" />
                <h3 className="font-bold text-slate-900 text-base">समाचार ड्राफ्ट संपादन</h3>
              </div>
              <button
                onClick={() => setEditingArticle(null)}
                className="text-slate-400 hover:text-slate-700 font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">मुख्य हेडलाइन (Headline)</label>
                <input
                  type="text"
                  value={editingArticle.title}
                  onChange={(e) =>
                    setEditingArticle({ ...editingArticle, title: e.target.value })
                  }
                  className="w-full p-2.5 border border-slate-300 rounded-lg font-bold text-sm"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">सब-हेडलाइन (Subheadline)</label>
                <input
                  type="text"
                  value={editingArticle.subheadline || ''}
                  onChange={(e) =>
                    setEditingArticle({ ...editingArticle, subheadline: e.target.value })
                  }
                  className="w-full p-2.5 border border-slate-300 rounded-lg font-medium"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">कवर फोटो URL (Image URL)</label>
                <input
                  type="url"
                  value={editingArticle.imageUrl || ''}
                  onChange={(e) =>
                    setEditingArticle({ ...editingArticle, imageUrl: e.target.value })
                  }
                  className="w-full p-2.5 border border-slate-300 rounded-lg font-mono"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  समाचार विवरण (Content with Inline Images [INLINE_IMAGE:url|caption])
                </label>
                <textarea
                  rows={6}
                  value={editingArticle.content}
                  onChange={(e) =>
                    setEditingArticle({ ...editingArticle, content: e.target.value })
                  }
                  className="w-full p-2.5 border border-slate-300 rounded-lg font-medium leading-relaxed"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingArticle(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg cursor-pointer"
                >
                  रद्द करें
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraftArticles((prev) =>
                      prev.map((d) => (d.id === editingArticle.id ? editingArticle : d))
                    );
                    setEditingArticle(null);
                    setConversionStatus('ड्राफ्ट परिवर्तन सुरक्षित किए गए! अब इसे समीक्षा कतार में भेजें।');
                  }}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-lg shadow-sm cursor-pointer"
                >
                  परिवर्तन सुरक्षित करें
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const updated = editingArticle;
                    setDraftArticles((prev) =>
                      prev.map((d) => (d.id === updated.id ? updated : d))
                    );
                    setEditingArticle(null);
                    await handleSendDraftToReview(updated);
                  }}
                  className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-bold rounded-lg shadow-sm cursor-pointer"
                >
                  सुरक्षित करें व समीक्षा कतार में भेजें →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Feed Modal */}
      {showAddFeedModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Rss className="w-5 h-5 text-red-600" />
                <h3 className="font-bold text-slate-900 text-base">नया RSS वायर स्रोत जोड़ें</h3>
              </div>
              <button
                onClick={() => setShowAddFeedModal(false)}
                className="text-slate-400 hover:text-slate-700 font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddFeed} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">फ़ीड का नाम (Feed Title)</label>
                <input
                  type="text"
                  required
                  placeholder="उदा. पीटीआई भाषा रीवा संभाग"
                  value={newFeedName}
                  onChange={(e) => setNewFeedName(e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:outline-none font-medium"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">RSS फ़ीड URL (XML / Atom Endpoint)</label>
                <input
                  type="url"
                  required
                  placeholder="https://example.com/rss/mp-news.xml"
                  value={newFeedUrl}
                  onChange={(e) => setNewFeedUrl(e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:outline-none font-mono"
                />
                <span className="text-[10px] text-slate-500 mt-0.5 block">
                  * SSRF सत्यापन सक्रिय है। केवल मान्य सार्वजनिक HTTPS XML एंडपॉइंट्स स्वीकार्य हैं।
                </span>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">प्रकाशक या समाचार एजेंसी (Publisher)</label>
                <input
                  type="text"
                  placeholder="उदा. पीटीआई भाषा, यूएनआई, राज्य संवाद"
                  value={newFeedPublisher}
                  onChange={(e) => setNewFeedPublisher(e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:outline-none font-medium"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">प्रमुख राज्य (Primary State)</label>
                  <select
                    value={newFeedState}
                    onChange={(e) => setNewFeedState(e.target.value)}
                    className="w-full p-2.5 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white font-medium"
                  >
                    {PRIMARY_STATES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">लक्ष्य जिला (Secondary District)</label>
                  <select
                    value={newFeedDistrict}
                    onChange={(e) => setNewFeedDistrict(e.target.value)}
                    className="w-full p-2.5 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white font-medium"
                  >
                    <option value="AUTO">स्वतः पहचान — खबर के अनुसार (Auto)</option>
                    <option value="NONE">केवल राज्य स्तर — कोई जिला नहीं (None)</option>
                    {districts.map((d) => (
                      <option key={d.id} value={d.nameHi}>
                        {d.nameHi}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">श्रेणी (Category)</label>
                  <select
                    value={newFeedCategory}
                    onChange={(e) => setNewFeedCategory(e.target.value)}
                    className="w-full p-2.5 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white font-medium"
                  >
                    <option value="AUTO">स्वतः पहचान (Auto)</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.nameHi}>
                        {c.nameHi}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddFeedModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg cursor-pointer"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-bold rounded-lg shadow-sm cursor-pointer"
                >
                  RSS स्रोत सुरक्षित करें
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <BrandConfirmModal
        isOpen={Boolean(confirmState)}
        message={confirmState?.message || ''}
        confirmLabel="हाँ, हटाएं"
        onConfirm={() => confirmState?.onConfirm()}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
};