import React, { useState, useEffect, useMemo, useRef } from 'react';
import { AdminNotifyButton } from '../components/admin/AdminNotifyButton';
import { BrandConfirmModal } from '../components/common/BrandConfirmModal';
import {
  CheckCircle,
  XCircle,
  RotateCcw,
  Sparkles,
  Radio,
  AlertTriangle,
  Check,
  Edit3,
  Lock,
  Unlock,
  Clock,
  Calendar,
  UserCheck,
  Search,
  Flame,
  Users,
  ChevronRight,
  History,
  MessageSquare,
  RefreshCw,
  PlusCircle,
  Image as ImageIcon,
  Upload,
  Trash2,
  Bold,
  Heading2,
  Heading3,
  List,
  Quote,
  FileText,
  Layers,
  X,
  ExternalLink,
  Globe,
  Hash,
  Tag,
  Copy,
  CheckCheck,
} from 'lucide-react';
import {
  ArticleItem,
  ArticleDetail,
  ArticlePriority,
  ArticleStatus,
  EditorialFactCheckResult,
  PhotoPlacement,
  ReporterProfile,
} from '../types';
import { BnwAiService } from '../services/aiService';
import { apiClient } from '../services/apiClient';
import { parseMasterNewsScript, buildChatGptPromptForArticle } from '../utils/masterInputParser';
import { DistrictSelect } from '../components/common/DistrictSelect';
import { formatLocationBadge, sortDistrictsForDisplay } from '../utils/locationUtils';
import { INDIAN_STATES_LIST, getDistrictsForState } from '../data/indiaStatesDistricts';

const PHOTO_PLACEMENT_OPTIONS: Array<{ value: PhotoPlacement; label: string }> = [
  { value: 'AFTER_HEADLINE', label: 'मुख्य शीर्षक के ठीक नीचे (Default)' },
  { value: 'ABOVE_HEADLINE', label: 'मुख्य शीर्षक के ऊपर (Banner)' },
  { value: 'AFTER_SUBHEADING', label: 'उप-शीर्षक के नीचे' },
  { value: 'AFTER_PARAGRAPH_1', label: 'पहले पैराग्राफ के बाद' },
  { value: 'AFTER_PARAGRAPH_2', label: 'दूसरे पैराग्राफ के बाद' },
  { value: 'MID_BODY', label: 'खबर के मध्य में (Mid-Body)' },
  { value: 'END_GALLERY', label: 'खबर के अंत / गैलरी में' },
];

export type SourceChannelFilter = 'ALL' | 'RSS' | 'REPORTER' | 'MANUAL';

export function getArticleSourceChannel(art: Partial<ArticleDetail>): 'RSS' | 'REPORTER' | 'MANUAL' {
  if (
    art.sourceUrl ||
    art.sourceFeedUrl ||
    (art.sourceName && art.sourceName.trim().length > 0) ||
    (art.sourceAttribution && art.sourceAttribution.includes('वायर')) ||
    (art.authorRole && art.authorRole.includes('वायर'))
  ) {
    return 'RSS';
  }
  if (
    (art.authorId && art.authorId.startsWith('rep-')) ||
    art.authorRole === 'REPORTER' ||
    (art.authorRole && art.authorRole.includes('संवाददाता'))
  ) {
    return 'REPORTER';
  }
  return 'MANUAL';
}

export function resolveRssChannelLabel(art: Partial<ArticleDetail>): string {
  const genericNames = new Set(['बीएनडब्ल्यू न्यूज़ डेस्क', 'न्यूज़ रूम डैशबोर्ड', 'मूल समाचार वेबसाइट', 'RSS / बाह्य समाचार स्रोत']);
  const explicit = (art.sourceName || '').trim();
  if (explicit && !genericNames.has(explicit)) return explicit;
  const rawUrl = art.sourceUrl || art.sourceFeedUrl || '';
  if (rawUrl) {
    try {
      const host = new URL(rawUrl).hostname.replace(/^www\./i, '');
      if (host.includes('naidunia')) return 'नई दुनिया';
      if (host.includes('bhaskar')) return 'दैनिक भास्कर';
      if (host.includes('patrika')) return 'पत्रिका';
      if (host.includes('amarujala')) return 'अमर उजाला';
      if (host.includes('jagran')) return 'दैनिक जागरण';
      if (host.includes('livehindustan')) return 'हिन्दुस्तान';
      if (host.includes('aajtak')) return 'आज तक';
      if (host.includes('abplive')) return 'ABP न्यूज़';
      if (host.includes('ndtv')) return 'NDTV';
      return host;
    } catch {
      // ignore malformed URL
    }
  }
  return 'वेब समाचार स्रोत';
}

export function resolveDisplayAuthor(art: Partial<ArticleDetail>): string {
  const raw = (art.authorName || '').trim();
  const isRss = getArticleSourceChannel(art) === 'RSS';
  if (!raw || (isRss && (raw === 'राजेश पटेल' || raw === 'बीएनडब्ल्यू न्यूज़ डेस्क' || raw === 'अज्ञात'))) {
    return 'न्यूज़ रूम डैशबोर्ड';
  }
  if (raw === 'राजेश पटेल' && !art.assignedEditorName) {
    return 'न्यूज़ रूम डैशबोर्ड';
  }
  return raw;
}

export interface NewsroomDeskScreenProps {
  pendingArticles: ArticleItem[];
  allArticles?: ArticleItem[];
  reporters?: ReporterProfile[];
  categories?: Array<string | { nameHi?: string; nameEn?: string; slug?: string }>;
  districts?: Array<string | { nameHi?: string; nameEn?: string; slug?: string }>;
  currentUser?: { id: string; name: string; role: string };
  initialQueueTab?: QueueTab;
  queueTabSignal?: number;
  initialOpenCreateNew?: boolean;
  onClearInitialOpenCreateNew?: () => void;
  initialArticleId?: string | null;
  initialOpenEdit?: boolean;
  onClearInitialArticleId?: () => void;
  unifiedReviewMode?: boolean;
  onApproveAndPublish: (
    articleId: string,
    updatedTitle?: string,
    updatedContent?: string,
    metadataOrDistrict?: string | Partial<ArticleDetail>,
    category?: string
  ) => void;
  onUpdatePublishedArticle?: (
    articleId: string,
    updatedTitle?: string,
    updatedContent?: string,
    metadata?: Partial<ArticleDetail>
  ) => Promise<void> | void;
  onMoveToDraft?: (articleId: string, targetStatus?: 'DRAFT' | 'PENDING_REVIEW') => Promise<void> | void;
  onDeleteArticle?: (articleId: string) => Promise<void> | void;
  onRequestRevision: (articleId: string, comments: string) => void;
  onRejectArticle: (articleId: string, reason?: string, reasonCode?: string) => void;
  onBroadcastBreakingAlert?: (title: string, district: string) => void;
  onClaimArticle?: (articleId: string, editorId: string, editorName: string) => void;
  onReassignArticle?: (articleId: string, editorId: string, editorName: string) => void;
  onUpdatePriority?: (articleId: string, priority: ArticlePriority) => void;
  onToggleBreaking?: (articleId: string, isBreaking: boolean) => void;
  onSchedulePublication?: (articleId: string, scheduledAt: string) => void;
  onSaveEditorialNotes?: (articleId: string, notes: string) => void;
  onUpdateReporterStatus?: (reporterId: string, status: 'ACTIVE' | 'PENDING' | 'SUSPENDED' | 'TRAINEE') => void;
  onAssignReporterBeats?: (reporterId: string, beats: string[]) => void;
  onPublishArticle?: (article: Partial<ArticleDetail>) => Promise<void> | void;
  onAddPendingArticle?: (article: Partial<ArticleDetail>) => Promise<void> | void;
}

type QueueTab =
  | 'ALL'
  | 'PENDING_REVIEW'
  | 'ASSIGNED'
  | 'UNDER_REVIEW'
  | 'REVISION_REQUESTED'
  | 'APPROVED'
  | 'PUBLISHED'
  | 'REJECTED';


export const MP_PHOTO_PRESETS = [
  { label: 'राजधानी भोपाल (मंत्रालय/सचिवालय)', url: 'https://images.unsplash.com/photo-1541872703-74c5e44368f9?w=1200&auto=format&fit=crop&q=80', credit: 'बीएनडब्ल्यू विशेष ब्यूरो' },
  { label: 'इंदौर बीआरटीएस व शहरी विकास', url: 'https://images.unsplash.com/photo-1570125909232-eb263c188f7e?w=1200&auto=format&fit=crop&q=80', credit: 'इंदौर प्रतिनिधि' },
  { label: 'उज्जैन महाकाल लोक व संस्कृति', url: 'https://images.unsplash.com/photo-1609766857041-ed402ea8069a?w=1200&auto=format&fit=crop&q=80', credit: 'उज्जैन ब्यूरो' },
  { label: 'किसान, फसल व अनाज मंडी', url: 'https://images.unsplash.com/photo-1595246140625-573b715d11dc?w=1200&auto=format&fit=crop&q=80', credit: 'कृषि संवाददाता' },
  { label: 'पुलिस, कानून व्यवस्था व जांच', url: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=1200&auto=format&fit=crop&q=80', credit: 'क्राइम डेस्क' },
  { label: 'सड़क, दुर्घटना व हाईवे एंबुलेंस', url: 'https://images.unsplash.com/photo-1587825140708-dfaf72ae4b04?w=1200&auto=format&fit=crop&q=80', credit: 'आपातकालीन संवाद' },
  { label: 'सड़क, फ्लाईओवर व निर्माण', url: 'https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=1200&auto=format&fit=crop&q=80', credit: 'इंफ्रास्ट्रक्चर डेस्क' },
  { label: 'अस्पताल व स्वास्थ्य सेवाएं', url: 'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?w=1200&auto=format&fit=crop&q=80', credit: 'स्वास्थ्य संवाददाता' },
];

const REJECTION_REASONS = [
  { code: 'UNVERIFIED_SOURCE', labelHindi: 'अपुष्ट स्रोत / आधारहीन दावा' },
  { code: 'FACTUAL_ERROR', labelHindi: 'गंभीर तथ्यात्मक त्रुटि' },
  { code: 'POLICY_VIOLATION', labelHindi: 'संपादकीय आचार संहिता उल्लंघन' },
  { code: 'DEFAMATORY', labelHindi: 'मानहानिकारक / गैर-कानूनी सामग्री' },
  { code: 'DUPLICATE_STORY', labelHindi: 'दोहरी / पूर्व-प्रकाशित खबर' },
  { code: 'POOR_QUALITY', labelHindi: 'अस्पष्ट भाषा / अपूर्ण विवरण' },
  { code: 'OTHER', labelHindi: 'अन्य विशिष्ट संपादकीय कारण' },
];

export const NewsroomDeskScreen: React.FC<NewsroomDeskScreenProps> = ({
  pendingArticles = [],
  allArticles = [],
  reporters = [],
  categories = ['टॉप न्यूज़', 'राजनीति', 'शासन-प्रशासन', 'क्राइम एवं कानून', 'शिक्षा एवं रोजगार', 'स्वास्थ्य', 'कृषि एवं मंडी भाव', 'व्यापार एवं अर्थव्यवस्था', 'विकास व इंफ्रा', 'मौसम एवं पर्यावरण', 'धर्म एवं संस्कृति', 'मनोरंजन व सिनेमा', 'खेल जगत', 'तकनीक व ऑटो', 'वायरल खबरें', 'जनसमस्या', 'संपादकीय व विचार', 'देश', 'विदेश'],
  districts = ['भोपाल', 'इंदौर', 'ग्वालियर', 'जबलपुर', 'उज्जैन', 'सागर', 'रीवा', 'सतना', 'छिंदवाड़ा', 'विदिशा', 'सीहोर', 'धार'],
  currentUser = { id: 'usr-desk-chief', name: 'मुख्य संपादक', role: 'CHIEF_EDITOR' },
  initialQueueTab = 'ALL',
  queueTabSignal = 0,
  initialOpenCreateNew = false,
  onClearInitialOpenCreateNew,
  initialArticleId = null,
  initialOpenEdit = false,
  onClearInitialArticleId,
  unifiedReviewMode = false,
  onApproveAndPublish,
  onUpdatePublishedArticle,
  onMoveToDraft,
  onDeleteArticle,
  onRequestRevision,
  onRejectArticle,
  onBroadcastBreakingAlert,
  onClaimArticle,
  onReassignArticle,
  onUpdatePriority,
  onToggleBreaking,
  onSchedulePublication,
  onSaveEditorialNotes,
  onUpdateReporterStatus,
  onAssignReporterBeats,
  onPublishArticle,
  onAddPendingArticle,
}) => {
  // Normalize string lists — exclude state names like "मध्य प्रदेश" from Category dropdown
  const normalizedCategories = useMemo(() => {
    const raw = (categories || [])
      .map((c) => (typeof c === 'string' ? c : c.nameHi || c.nameEn || c.slug || ''))
      .map((c) => c.trim())
      .filter((c) => c && c !== 'मध्य प्रदेश');
    if (!raw.includes('टॉप न्यूज़')) raw.unshift('टॉप न्यूज़');
    return Array.from(new Set(raw));
  }, [categories]);

  const normalizedDistricts = useMemo(() => {
    const names = (districts || [])
      .map((d) => (typeof d === 'string' ? d : d.nameHi || d.nameEn || d.slug || ''))
      .filter(Boolean);
    return sortDistrictsForDisplay(Array.from(new Set(names)));
  }, [districts]);

  // Combine pendingArticles and allArticles with unique IDs
  const combinedArticles = useMemo(() => {
    const map = new Map<string, ArticleItem>();
    pendingArticles.forEach((a) => map.set(a.id, a));
    allArticles.forEach((a) => {
      if (!map.has(a.id)) {
        map.set(a.id, a);
      }
    });
    return Array.from(map.values());
  }, [pendingArticles, allArticles]);

  // Tab & Filters
  const [activeQueueTab, setActiveQueueTab] = useState<QueueTab>(initialQueueTab);
  const [filterChannel, setFilterChannel] = useState<SourceChannelFilter>('ALL');
  const [selectedRssChannels, setSelectedRssChannels] = useState<string[]>([]);
  const [filterState, setFilterState] = useState<string>('ALL');
  const [filterDistrict, setFilterDistrict] = useState<string>('ALL');
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [filterAuthor, setFilterAuthor] = useState<string>('ALL');
  const [filterPriority, setFilterPriority] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  useEffect(() => {
    if (queueTabSignal > 0 && initialQueueTab) {
      setActiveQueueTab(initialQueueTab);
      setIsCreatingNew(false);
    }
  }, [queueTabSignal, initialQueueTab]);

  // Selected Article
  const [selectedArticleId, setSelectedArticleId] = useState<string>(
    combinedArticles[0]?.id || ''
  );

  
  // New Story Creation & Advanced Photo States
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [editedFeaturedImage, setEditedFeaturedImage] = useState('');
  const [featuredPlacement, setFeaturedPlacement] = useState<PhotoPlacement>('AFTER_HEADLINE');
  const [editedImageCaption, setEditedImageCaption] = useState('');
  const [editedImageCredit, setEditedImageCredit] = useState('');
  const [galleryImages, setGalleryImages] = useState<Array<{ id: string; url: string; caption: string; credit?: string; placement?: PhotoPlacement }>>([]);
  const [newGalleryUrl, setNewGalleryUrl] = useState('');
  const [newGalleryCaption, setNewGalleryCaption] = useState('');
  const [newGalleryCredit, setNewGalleryCredit] = useState('');
  const [newGalleryPlacement, setNewGalleryPlacement] = useState<PhotoPlacement>('AFTER_PARAGRAPH_1');
  const [isSavingQuickPhoto, setIsSavingQuickPhoto] = useState(false);
  const [showAddGalleryModal, setShowAddGalleryModal] = useState(false);
  const [showPresetPicker, setShowPresetPicker] = useState(false);
  const [editedOfficialStatement, setEditedOfficialStatement] = useState('');
  const [editedAuthorName, setEditedAuthorName] = useState(currentUser?.name || 'मुख्य संपादक');
  const [editedTags, setEditedTags] = useState('मध्य प्रदेश, ताज़ा खबर');
  const [editedHashtags, setEditedHashtags] = useState('#BreakingNewsWala #MadhyaPradesh');
  const [extractedSourcePhotos, setExtractedSourcePhotos] = useState<string[]>([]);
  const [isFetchingSourcePhotos, setIsFetchingSourcePhotos] = useState(false);
  const [showSourcePopup, setShowSourcePopup] = useState(false);
  const [copiedSourceUrl, setCopiedSourceUrl] = useState(false);
  const featuredFileInputRef = useRef<HTMLInputElement>(null);
  const galleryFileInputRef = useRef<HTMLInputElement>(null);
  const editorPanelRef = useRef<HTMLDivElement>(null);

  // Sub-editing state
  const [isEditing, setIsEditing] = useState(false);
  const [editedTitle, setEditedTitle] = useState('');
  const [editedSubheadline, setEditedSubheadline] = useState('');
  const [editedContent, setEditedContent] = useState('');
  const [editedStateName, setEditedStateName] = useState('मध्य प्रदेश');
  const [editedDistrict, setEditedDistrict] = useState('NONE');
  const [editedCategory, setEditedCategory] = useState('');
  const [editedSeoTitle, setEditedSeoTitle] = useState('');
  const [editedSeoDesc, setEditedSeoDesc] = useState('');
  const [editedPriority, setEditedPriority] = useState<ArticlePriority>('NORMAL');
  const [isBreakingTag, setIsBreakingTag] = useState<boolean>(false);

  const editorStateDistricts = useMemo(() => {
    return getDistrictsForState(editedStateName, normalizedDistricts);
  }, [editedStateName, normalizedDistricts]);

  // AI Fact check, AI Rewriter, Master Input & Quick Web Link Auto-Fill
  const [isAiAuditing, setIsAiAuditing] = useState(false);
  const [isAiRewriting, setIsAiRewriting] = useState(false);
  const [factCheckResult, setFactCheckResult] = useState<EditorialFactCheckResult | null>(null);
  const [quickWebUrl, setQuickWebUrl] = useState('');
  const [isAutoFillingUrl, setIsAutoFillingUrl] = useState(false);
  const [newSourceUrl, setNewSourceUrl] = useState('');
  const [masterInputText, setMasterInputText] = useState('');
  const [masterInputFeedback, setMasterInputFeedback] = useState<string | null>(null);
  const [copiedChatGptPrompt, setCopiedChatGptPrompt] = useState(false);
  const [masterUndoSnapshot, setMasterUndoSnapshot] = useState<{
    title: string;
    subheadline: string;
    content: string;
    officialStatement: string;
    tags: string;
    hashtags: string;
    seoTitle: string;
    seoDesc: string;
  } | null>(null);

  // Modals & Panels
  const [showRevisionModal, setShowRevisionModal] = useState(false);
  const [revisionComments, setRevisionComments] = useState('');

  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectReasonCode, setRejectReasonCode] = useState(REJECTION_REASONS[0].code);
  const [rejectExplanation, setRejectExplanation] = useState('');

  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [scheduledDateTime, setScheduledDateTime] = useState('');

  const [showReassignModal, setShowReassignModal] = useState(false);
  const [targetEditorId, setTargetEditorId] = useState('');

  const [showNotesModal, setShowNotesModal] = useState(false);
  const [internalNoteText, setInternalNoteText] = useState('');

  const [showBroadcastModal, setShowBroadcastModal] = useState(false);
  const [broadcastHeadline, setBroadcastHeadline] = useState('');
  const [broadcastDistrict, setBroadcastDistrict] = useState('पूरा मध्य प्रदेश');
  const [broadcastToast, setBroadcastToast] = useState<string | null>(null);
  const [confirmDeleteTarget, setConfirmDeleteTarget] = useState<{ id: string; title: string } | null>(null);
  const [deskNotice, setDeskNotice] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const [showReporterDrawer, setShowReporterDrawer] = useState(false);
  const [selectedReporter, setSelectedReporter] = useState<ReporterProfile | null>(null);
  const [newBeatInput, setNewBeatInput] = useState('');

  // Realtime simulation ticker / listener cleanup
  const [lastSyncTime, setLastSyncTime] = useState<Date>(new Date());
  useEffect(() => {
    const timer = setInterval(() => {
      setLastSyncTime(new Date());
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  const availableStates = useMemo(() => {
    const base = ['मध्य प्रदेश', 'छत्तीसगढ़', 'उत्तर प्रदेश', 'राजस्थान', 'राष्ट्रीय'];
    const dynamic = combinedArticles.map((a) => a.stateName).filter((s): s is string => Boolean(s));
    return Array.from(new Set([...base, ...dynamic]));
  }, [combinedArticles]);

  const availableAuthors = useMemo(() => {
    const names = new Set<string>();
    combinedArticles.forEach((a) => {
      if (a.authorName && a.authorName.trim()) names.add(a.authorName.trim());
    });
    reporters.forEach((r) => {
      if (r.name && r.name.trim()) names.add(r.name.trim());
    });
    return Array.from(names);
  }, [combinedArticles, reporters]);

  // Filter articles based on tab, source channel, criteria + 48h auto-expiry for PENDING_REVIEW + newest-first sort
  const filteredByTabAndCriteria = useMemo(() => {
    const nowMs = Date.now();
    const MAX_PENDING_AGE_MS = 48 * 60 * 60 * 1000;
    const getTs = (a: Partial<ArticleDetail>) => {
      const raw = a.createdAt || a.updatedAt || a.publishedAt || '';
      const ts = raw ? Date.parse(String(raw)) : NaN;
      return Number.isFinite(ts) ? ts : nowMs;
    };

    return combinedArticles
      .filter((art) => {
        // Strict 48-hour auto-expiry for pending review / draft queue items
        const isPendingLike = art.status === 'PENDING_REVIEW' || (art.status as string) === 'DRAFT';
        if (isPendingLike && activeQueueTab === 'PENDING_REVIEW') {
          if (nowMs - getTs(art) > MAX_PENDING_AGE_MS) return false;
        }
        // Tab filter
      if (activeQueueTab === 'PENDING_REVIEW' && !isPendingLike) return false;
      if (activeQueueTab === 'ASSIGNED' && art.status !== 'ASSIGNED') return false;
      if (
        activeQueueTab === 'UNDER_REVIEW' &&
        art.status !== 'UNDER_REVIEW' &&
        (art.status as string) !== 'IN_REVIEW'
      ) {
        return false;
      }
      if (activeQueueTab === 'REVISION_REQUESTED' && art.status !== 'REVISION_REQUESTED') return false;
      if (activeQueueTab === 'APPROVED' && art.status !== 'APPROVED') return false;
      if (activeQueueTab === 'PUBLISHED' && art.status !== 'PUBLISHED') return false;
      if (activeQueueTab === 'REJECTED' && art.status !== 'REJECTED') return false;

      // Dropdown filters
      if (filterState !== 'ALL' && (art.stateName || 'मध्य प्रदेश') !== filterState) return false;
      if (filterDistrict !== 'ALL' && art.districtName !== filterDistrict) return false;
      if (filterCategory !== 'ALL' && art.categoryName !== filterCategory) return false;
      if (filterAuthor !== 'ALL' && (art.authorName || '') !== filterAuthor) return false;
      if (filterPriority !== 'ALL' && (art.priority || 'NORMAL') !== filterPriority) return false;

      // Text search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const titleMatch = (art.title || '').toLowerCase().includes(q);
        const contentMatch = (art.content || '').toLowerCase().includes(q);
        const authorMatch = (art.authorName || '').toLowerCase().includes(q);
        const districtMatch = (art.districtName || '').toLowerCase().includes(q);
        if (!titleMatch && !contentMatch && !authorMatch && !districtMatch) return false;
      }

        return true;
      })
      .sort((a, b) => getTs(b) - getTs(a));
  }, [combinedArticles, activeQueueTab, filterState, filterDistrict, filterCategory, filterAuthor, filterPriority, searchQuery]);

  const channelCounts = useMemo(() => {
    const counts: Record<SourceChannelFilter, number> = { ALL: filteredByTabAndCriteria.length, RSS: 0, REPORTER: 0, MANUAL: 0 };
    filteredByTabAndCriteria.forEach((art) => {
      const ch = getArticleSourceChannel(art);
      counts[ch] += 1;
    });
    return counts;
  }, [filteredByTabAndCriteria]);

  const availableRssChannels = useMemo(() => {
    const counts = new Map<string, number>();
    filteredByTabAndCriteria.forEach((art) => {
      if (getArticleSourceChannel(art) === 'RSS') {
        const chName = resolveRssChannelLabel(art);
        counts.set(chName, (counts.get(chName) || 0) + 1);
      }
    });
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [filteredByTabAndCriteria]);

  const toggleRssChannelSelection = (name: string) => {
    setSelectedRssChannels((prev) =>
      prev.includes(name) ? prev.filter((c) => c !== name) : [...prev, name]
    );
  };

  const filteredArticles = useMemo(() => {
    let base =
      filterChannel === 'ALL'
        ? filteredByTabAndCriteria
        : filteredByTabAndCriteria.filter((art) => getArticleSourceChannel(art) === filterChannel);
    if (selectedRssChannels.length > 0 && (filterChannel === 'RSS' || filterChannel === 'ALL')) {
      base = base.filter((art) => {
        if (getArticleSourceChannel(art) !== 'RSS') return false;
        return selectedRssChannels.includes(resolveRssChannelLabel(art));
      });
    }
    return base;
  }, [filteredByTabAndCriteria, filterChannel, selectedRssChannels]);

  // Tab count badges (PENDING_REVIEW strictly matches the 48-hour filtered list so badge count === list count!)
  const queueCounts = useMemo(() => {
    const nowMs = Date.now();
    const MAX_PENDING_AGE_MS = 48 * 60 * 60 * 1000;
    const getTs = (a: Partial<ArticleDetail>) => {
      const raw = a.createdAt || a.updatedAt || a.publishedAt || '';
      const ts = raw ? Date.parse(String(raw)) : NaN;
      return Number.isFinite(ts) ? ts : nowMs;
    };

    const counts: Record<QueueTab, number> = {
      ALL: combinedArticles.length,
      PENDING_REVIEW: 0,
      ASSIGNED: 0,
      UNDER_REVIEW: 0,
      REVISION_REQUESTED: 0,
      APPROVED: 0,
      PUBLISHED: 0,
      REJECTED: 0,
    };
    combinedArticles.forEach((a) => {
      const st = (a.status as string) === 'IN_REVIEW' ? 'UNDER_REVIEW' : a.status;
      if (st === 'PENDING_REVIEW' || (st as string) === 'DRAFT') {
        if (nowMs - getTs(a) <= MAX_PENDING_AGE_MS) {
          counts.PENDING_REVIEW += 1;
        }
        return;
      }
      if (st in counts) {
        counts[st as QueueTab] = (counts[st as QueueTab] || 0) + 1;
      }
    });
    return counts;
  }, [combinedArticles]);

  const selectedArticle = useMemo(() => {
    return (
      filteredArticles.find((a) => a.id === selectedArticleId) ||
      combinedArticles.find((a) => a.id === selectedArticleId) ||
      filteredArticles[0] ||
      combinedArticles[0] ||
      null
    );
  }, [filteredArticles, combinedArticles, selectedArticleId]);

  // Sync edit form on selection change
  useEffect(() => {
    if (selectedArticle) {
      const detail = selectedArticle as ArticleDetail;
      const stripNone = (v?: string) => String(v || '').replace(/^(?:\s*(?:NONE|none|कोई\s*नहीं)\s*[:\-–—]\s*)+/u, '').trim();
      const cleanTitle = stripNone(detail.title);
      setEditedTitle(cleanTitle);
      setEditedSubheadline(stripNone(detail.subheadline));
      setEditedContent(detail.content || '');
      setEditedStateName(detail.stateName || 'मध्य प्रदेश');
      setEditedDistrict(
        !detail.districtName || detail.districtId === 'NONE' || detail.districtName === 'NONE'
          ? 'NONE'
          : detail.districtName
      );
      setEditedCategory(
        detail.categoryName && detail.categoryName !== 'मध्य प्रदेश'
          ? detail.categoryName
          : 'टॉप न्यूज़'
      );
      setEditedSeoTitle(stripNone(detail.seoTitle) || cleanTitle);
      setEditedSeoDesc(stripNone(detail.seoDescription || detail.summary));
      setEditedPriority(detail.priority || 'NORMAL');
      setIsBreakingTag(Boolean(detail.isBreaking));
      setEditedFeaturedImage(detail.featuredImage || detail.imageUrl || '');
      setFeaturedPlacement((detail.featuredImagePlacement as PhotoPlacement) || 'AFTER_HEADLINE');
      setEditedImageCaption(detail.imageCaption || '');
      setEditedImageCredit(detail.imageCredit || detail.imageAttribution || '');
      setGalleryImages(
        Array.isArray(detail.galleryImages)
          ? detail.galleryImages.map((g, i) => ({
              id: g.id || `gal-${i}`,
              url: g.url,
              caption: g.caption || '',
              credit: g.credit || '',
              placement: (g.placement as PhotoPlacement) || 'END_GALLERY',
            }))
          : []
      );
      setEditedAuthorName(detail.authorName || currentUser?.name || 'मुख्य संपादक');
      setEditedOfficialStatement(detail.officialStatement || '');
      setEditedTags(
        Array.isArray(detail.tags) && detail.tags.length > 0
          ? detail.tags.join(', ')
          : `${detail.districtName && detail.districtName !== 'NONE' ? detail.districtName : 'मध्य प्रदेश'}, ${detail.categoryName || 'ताज़ा खबर'}`
      );
      const rawHashtags = Array.isArray(detail.hashtags) && detail.hashtags.length > 0
        ? detail.hashtags
        : [`#${((detail.districtName && detail.districtName !== 'NONE' ? detail.districtName : '') || 'MadhyaPradesh').replace(/\s+/g, '')}`, '#BreakingNewsWala'];
      setEditedHashtags(rawHashtags.join(' '));
      setExtractedSourcePhotos(Array.isArray(detail.extractedImages) ? detail.extractedImages : []);
      setIsEditing(false);
      setFactCheckResult(null);
      setShowSourcePopup(false);
      setMasterInputText('');
      setMasterInputFeedback(null);
      setMasterUndoSnapshot(null);
    }
  }, [selectedArticle?.id, normalizedDistricts, normalizedCategories]);

  // Focus specific article in Edit Mode when opened from Notification Alert popup
  useEffect(() => {
    if (!initialArticleId) return;
    setActiveQueueTab('ALL');
    setIsCreatingNew(false);
    setSelectedArticleId(initialArticleId);
    if (initialOpenEdit) {
      setIsEditing(true);
    }
    onClearInitialArticleId?.();
  }, [initialArticleId, initialOpenEdit, onClearInitialArticleId]);

  // Handlers
  const handleStartNewArticle = () => {
    setIsCreatingNew(true);
    setSelectedArticleId('');
    setEditedTitle('');
    setEditedSubheadline('');
    setEditedContent('');
    setEditedStateName('मध्य प्रदेश');
    setEditedDistrict('NONE');
    setEditedCategory('टॉप न्यूज़');
    setEditedSeoTitle('');
    setEditedSeoDesc('');
    setEditedPriority('NORMAL');
    setIsBreakingTag(false);
    setEditedFeaturedImage('');
    setFeaturedPlacement('AFTER_HEADLINE');
    setEditedImageCaption('');
    setEditedImageCredit('बीएनडब्ल्यू न्यूज़ डेस्क');
    setGalleryImages([]);
    setEditedOfficialStatement('');
    setEditedAuthorName(currentUser?.name || 'मुख्य संपादक');
    setEditedTags('मध्य प्रदेश, ताज़ा खबर');
    setEditedHashtags('#BreakingNewsWala #MadhyaPradesh');
    setQuickWebUrl('');
    setNewSourceUrl('');
    setExtractedSourcePhotos([]);
    setIsEditing(true);
    setFactCheckResult(null);
  };

  const handleAutoFillFromWebLink = async () => {
    const trimmed = quickWebUrl.trim();
    if (!trimmed || (!trimmed.startsWith('http://') && !trimmed.startsWith('https://'))) {
      setDeskNotice({ type: 'error', text: 'कृपया मान्य http:// या https:// समाचार वेब लिंक दर्ज करें।' });
      return;
    }
    setIsAutoFillingUrl(true);
    setDeskNotice(null);
    try {
      const res = await apiClient.rss.quickExtract({
        url: trimmed,
        stateName: editedStateName || 'मध्य प्रदेश',
        districtId: editedDistrict === 'NONE' ? undefined : editedDistrict,
        district: editedDistrict === 'NONE' ? '' : editedDistrict,
        category: editedCategory || undefined,
        sendToReviewQueue: false,
      });
      const ext = res.extracted;
      if (!ext) {
        throw new Error('वेब लिंक से समाचार सामग्री प्राप्त नहीं हुई।');
      }
      setEditedTitle(ext.headline || ext.title || '');
      setEditedSubheadline(ext.subheadline || ext.subHeadline || '');
      setEditedContent(ext.content || ext.fullContent || '');
      if (ext.stateName) setEditedStateName(ext.stateName);
      if (ext.districtName && normalizedDistricts.includes(ext.districtName)) {
        setEditedDistrict(ext.districtName);
      } else {
        setEditedDistrict('NONE');
      }
      if (ext.category && normalizedCategories.includes(ext.category)) {
        setEditedCategory(ext.category);
      }
      const imgs: string[] = Array.isArray(ext.extractedImages)
        ? ext.extractedImages
        : ext.featuredImage
        ? [ext.featuredImage]
        : [];
      setExtractedSourcePhotos(imgs);
      if (ext.featuredImage || imgs[0]) {
        setEditedFeaturedImage(ext.featuredImage || imgs[0]);
      }
      if (ext.imageCaption) setEditedImageCaption(ext.imageCaption);
      setEditedImageCredit(ext.imageCredit || 'बीएनडब्ल्यू न्यूज़ डेस्क');
      if (Array.isArray(ext.galleryImages) && ext.galleryImages.length > 0) {
        setGalleryImages(
          ext.galleryImages.map((g: any, idx: number) => ({
            id: g.id || `url-gal-${Date.now()}-${idx}`,
            url: g.url,
            caption: g.caption || '',
            credit: g.credit || 'बीएनडब्ल्यू न्यूज़ डेस्क',
            placement: (g.placement as PhotoPlacement) || 'END_GALLERY',
          }))
        );
      } else if (imgs.length > 1) {
        setGalleryImages(
          imgs.slice(1, 5).map((url, idx) => ({
            id: `url-gal-${Date.now()}-${idx}`,
            url,
            caption: `${(ext.headline || '').slice(0, 60)} — दृश्य ${idx + 2}`,
            credit: 'बीएनडब्ल्यू न्यूज़ डेस्क',
            placement: idx === 0 ? 'MID_BODY' : 'END_GALLERY',
          }))
        );
      }
      if (ext.officialStatement) setEditedOfficialStatement(ext.officialStatement);
      if (Array.isArray(ext.tags) && ext.tags.length > 0) {
        setEditedTags(ext.tags.join(', '));
      }
      if (Array.isArray(ext.hashtags) && ext.hashtags.length > 0) {
        setEditedHashtags(ext.hashtags.join(' '));
      }
      setEditedSeoTitle((ext.seoTitle || ext.headline || '').slice(0, 75));
      setEditedSeoDesc((ext.seoDescription || ext.subheadline || ext.summary || '').slice(0, 165));
      setEditedAuthorName('बीएनडब्ल्यू न्यूज़ डेस्क');
      setNewSourceUrl(ext.sourceUrl || trimmed);
      setDeskNotice({
        type: ext.isAiAssisted ? 'success' : 'error',
        text: ext.isAiAssisted
          ? `✨ वेब लिंक से लाइव AI (${ext.provider || 'AI'}) द्वारा हेडलाइन, सब-हेडलाइन, खबर, SEO और ${imgs.length} फ़ोटो रीराइट कर भर दिए गए हैं!`
          : `⚠️ वेब लिंक से सामग्री व ${imgs.length} फ़ोटो निकाल लिए गए, पर लाइव AI रीराइट सक्रिय नहीं हुआ (${ext.aiFallbackReason || 'AI API Pool में सक्रिय कुंजी जांचें'})।`,
      });
    } catch (err: any) {
      setDeskNotice({
        type: 'error',
        text: err?.message || 'वेब लिंक से ऑटो-फ़िल करने में त्रुटि हुई।',
      });
    } finally {
      setIsAutoFillingUrl(false);
    }
  };

  useEffect(() => {
    if (initialOpenCreateNew) {
      handleStartNewArticle();
      onClearInitialOpenCreateNew?.();
    }
  }, [initialOpenCreateNew]);

  const handleCancelNewArticle = () => {
    setIsCreatingNew(false);
    setIsEditing(false);
    if (combinedArticles[0]) {
      setSelectedArticleId(combinedArticles[0].id);
    }
  };

  const handleSaveOrPublishNew = async (targetStatus: 'DRAFT' | 'PENDING_REVIEW' | 'PUBLISHED') => {
    if (!editedTitle.trim()) {
      setDeskNotice({ type: 'error', text: 'कृपया समाचार का शीर्षक दर्ज करें।' });
      return;
    }
    if (!editedContent.trim()) {
      setDeskNotice({ type: 'error', text: 'कृपया समाचार का विवरण/सामग्री दर्ज करें।' });
      return;
    }

    const parsedHashtags = editedHashtags
      .split(/[\s,]+/)
      .map((h) => h.trim())
      .filter(Boolean)
      .map((h) => (h.startsWith('#') ? h : `#${h}`));

    const isStateOnlyDistrict = !editedDistrict || editedDistrict === 'NONE';
    const newId = `desk-${Date.now()}`;
    const newArticlePayload: Partial<ArticleDetail> = {
      id: newId,
      title: editedTitle.trim(),
      subheadline: editedSubheadline.trim(),
      content: editedContent.trim(),
      summary: editedSubheadline.trim() || editedContent.trim().substring(0, 160),
      stateName: editedStateName || 'मध्य प्रदेश',
      districtId: isStateOnlyDistrict ? null : `dist-${editedDistrict.toLowerCase()}`,
      districtName: isStateOnlyDistrict ? '' : editedDistrict,
      categoryName: editedCategory,
      priority: editedPriority,
      isBreaking: isBreakingTag,
      featuredImage: editedFeaturedImage || undefined,
      featuredImagePlacement: featuredPlacement,
      imageUrl: editedFeaturedImage || undefined,
      imageCaption: editedImageCaption,
      imageCredit: editedImageCredit,
      galleryImages: galleryImages,
      extractedImages: extractedSourcePhotos,
      sourceUrl: newSourceUrl || undefined,
      sourceName: newSourceUrl ? 'बीएनडब्ल्यू न्यूज़ डेस्क' : undefined,
      officialStatement: editedOfficialStatement,
      authorName: editedAuthorName || currentUser?.name || 'मुख्य संपादक',
      authorRole: 'DESK_CHIEF',
      tags: editedTags.split(',').map((t) => t.trim()).filter(Boolean),
      hashtags: parsedHashtags,
      seoTitle: editedSeoTitle || editedTitle,
      seoDescription: editedSeoDesc || editedSubheadline || editedContent.substring(0, 150),
      status: targetStatus as any,
      publishedAt: targetStatus === 'PUBLISHED' ? new Date().toISOString() : undefined,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    try {
      if (targetStatus === 'PUBLISHED') {
        if (onPublishArticle) {
          await onPublishArticle(newArticlePayload);
        } else {
          onApproveAndPublish(newId, editedTitle, editedContent, editedDistrict, editedCategory);
        }
        setDeskNotice({ type: 'success', text: '✨ नया समाचार सीधे लाइव प्रकाशित कर दिया गया है!' });
      } else {
        if (onAddPendingArticle) {
          await onAddPendingArticle(newArticlePayload);
        }
        setDeskNotice({
          type: 'success',
          text: targetStatus === 'DRAFT' ? 'ड्राफ्ट सुरक्षित कर लिया गया है।' : 'समाचार समीक्षा कतार में जोड़ दिया गया है।'
        });
      }
      setIsCreatingNew(false);
      setIsEditing(false);
    } catch (err: any) {
      setDeskNotice({ type: 'error', text: `समाचार सहेजने में विफल: ${err?.message || 'त्रुटि'}` });
    }
  };

  const persistQuickPhotoChange = async (overrides: Partial<ArticleDetail>) => {
    if (isCreatingNew || !selectedArticle?.id) return;
    setIsSavingQuickPhoto(true);
    try {
      await apiClient.reporter.updateDraft(selectedArticle.id, overrides);
    } catch {
      // Non-fatal fallback for offline local state
    } finally {
      setIsSavingQuickPhoto(false);
    }
  };

  const handleFeaturedImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = async () => {
        if (typeof reader.result === 'string') {
          const nextUrl = reader.result;
          setEditedFeaturedImage(nextUrl);
          if (!isEditing && !isCreatingNew && selectedArticle?.id) {
            await persistQuickPhotoChange({
              featuredImage: nextUrl,
              imageUrl: nextUrl,
              featuredImagePlacement: featuredPlacement,
              imageCaption: editedImageCaption || selectedArticle.imageCaption || file.name,
            });
          }
          setDeskNotice({ type: 'success', text: `मुख्य फ़ोटो अपडेट सफल: ${file.name}` });
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleGalleryImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = async () => {
        if (typeof reader.result === 'string') {
          const newPhoto = {
            id: `gal-${Date.now()}`,
            url: reader.result,
            caption: newGalleryCaption || file.name,
            credit: newGalleryCredit || 'बीएनडब्ल्यू न्यूज़ डेस्क',
            placement: newGalleryPlacement,
          };
          const updatedGallery = [...galleryImages, newPhoto];
          setGalleryImages(updatedGallery);
          setShowAddGalleryModal(false);
          setNewGalleryUrl('');
          setNewGalleryCaption('');
          setNewGalleryCredit('');
          if (!isEditing && !isCreatingNew && selectedArticle?.id) {
            await persistQuickPhotoChange({ galleryImages: updatedGallery });
          }
          setDeskNotice({ type: 'success', text: 'फ़ोटो व प्लेसमेंट सेटिंग सफलतापूर्वक जोड़ी गई!' });
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAddGalleryUrl = async () => {
    if (!newGalleryUrl.trim()) return;
    const newPhoto = {
      id: `gal-${Date.now()}`,
      url: newGalleryUrl.trim(),
      caption: newGalleryCaption.trim() || 'ग्राउंड फोटो',
      credit: newGalleryCredit.trim() || 'बीएनडब्ल्यू न्यूज़ डेस्क',
      placement: newGalleryPlacement,
    };
    const updatedGallery = [...galleryImages, newPhoto];
    setGalleryImages(updatedGallery);
    setShowAddGalleryModal(false);
    setNewGalleryUrl('');
    setNewGalleryCaption('');
    setNewGalleryCredit('');
    if (!isEditing && !isCreatingNew && selectedArticle?.id) {
      await persistQuickPhotoChange({ galleryImages: updatedGallery });
    }
    setDeskNotice({ type: 'success', text: 'अतिरिक्त फोटो व स्थान सेटिंग जोड़ी गई।' });
  };

  const handleUpdateGalleryPlacement = async (id: string, placement: PhotoPlacement) => {
    const next = galleryImages.map((g) => (g.id === id ? { ...g, placement } : g));
    setGalleryImages(next);
    if (!isEditing && !isCreatingNew && selectedArticle?.id) {
      await persistQuickPhotoChange({ galleryImages: next });
    }
    setDeskNotice({ type: 'success', text: 'फ़ोटो का स्थान अपडेट किया गया!' });
  };

  const handleRemoveGalleryPhoto = async (id: string) => {
    const next = galleryImages.filter((p) => p.id !== id);
    setGalleryImages(next);
    if (!isEditing && !isCreatingNew && selectedArticle?.id) {
      await persistQuickPhotoChange({ galleryImages: next });
    }
  };

  const insertInlineImageMarker = (
    url: string,
    caption: string = 'संबंधित समाचार दृश्य',
    placement: PhotoPlacement = 'MID_BODY',
    credit: string = ''
  ) => {
    if (!url) return;
    if (!isEditing && !isCreatingNew) setIsEditing(true);
    const marker = `\n\n[INLINE_IMAGE:${url}|${caption}|${placement}|${credit}]\n\n`;
    const textarea = document.getElementById('newsroom-content-editor') as HTMLTextAreaElement | null;
    if (!textarea) {
      setEditedContent((prev) => `${prev}${marker}`.trim());
      setDeskNotice({ type: 'success', text: 'फ़ोटो समाचार टेक्स्ट में जुड़ गई!' });
      return;
    }
    const start = textarea.selectionStart ?? editedContent.length;
    const end = textarea.selectionEnd ?? editedContent.length;
    const nextContent = editedContent.substring(0, start) + marker + editedContent.substring(end);
    setEditedContent(nextContent);
    setDeskNotice({ type: 'success', text: 'फ़ोटो टेक्स्ट में चयनित स्थान पर जोड़ दी गई!' });
    setTimeout(() => {
      textarea.focus();
    }, 50);
  };

  const insertFormatting = (prefix: string, suffix: string = '') => {
    const textarea = document.getElementById('newsroom-content-editor') as HTMLTextAreaElement | null;
    if (!textarea) {
      setEditedContent((prev) => `${prev}\n${prefix}${suffix}`);
      return;
    }
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = editedContent.substring(start, end);
    const replacement = `${prefix}${selected || 'यहां लिखें'}${suffix}`;
    const nextContent = editedContent.substring(0, start) + replacement + editedContent.substring(end);
    setEditedContent(nextContent);
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + prefix.length, start + prefix.length + (selected ? selected.length : 9));
    }, 50);
  };

  const handleRunAiAudit = async () => {
    if (!selectedArticle) return;
    setIsAiAuditing(true);
    try {
      const result = await BnwAiService.evaluateEditorialFactCheck(
        editedTitle || selectedArticle.title,
        editedContent || selectedArticle.content || '',
        editedDistrict || selectedArticle.districtName || 'मध्य प्रदेश'
      );
      setFactCheckResult(result);
      if (result.refinedHeadline) {
        setEditedTitle(result.refinedHeadline);
      }
    } catch {
      setDeskNotice({ type: 'error', text: 'AI तथ्य-जांच विश्लेषण में त्रुटि हुई।' });
    } finally {
      setIsAiAuditing(false);
    }
  };

  const saveUndoSnapshot = () => {
    setMasterUndoSnapshot({
      title: editedTitle,
      subheadline: editedSubheadline,
      content: editedContent,
      officialStatement: editedOfficialStatement,
      tags: editedTags,
      hashtags: editedHashtags,
      seoTitle: editedSeoTitle,
      seoDesc: editedSeoDesc,
    });
  };

  const handleUndoMasterInput = () => {
    if (!masterUndoSnapshot) return;
    setEditedTitle(masterUndoSnapshot.title);
    setEditedSubheadline(masterUndoSnapshot.subheadline);
    setEditedContent(masterUndoSnapshot.content);
    setEditedOfficialStatement(masterUndoSnapshot.officialStatement);
    setEditedTags(masterUndoSnapshot.tags);
    setEditedHashtags(masterUndoSnapshot.hashtags);
    setEditedSeoTitle(masterUndoSnapshot.seoTitle);
    setEditedSeoDesc(masterUndoSnapshot.seoDesc);
    setMasterUndoSnapshot(null);
    setMasterInputFeedback('↩️ पिछले मान सफलतापूर्वक वापस बहाल कर दिए गए हैं।');
  };

  const applyMasterInputScript = (rawScript: string) => {
    const trimmed = String(rawScript || '').trim();
    if (!trimmed) {
      setDeskNotice({ type: 'error', text: 'मास्टर इनपुट में कृपया ChatGPT या संपादित स्क्रिप्ट पेस्ट करें।' });
      return;
    }
    const parsed = parseMasterNewsScript(trimmed);
    saveUndoSnapshot();

    if (!isEditing && !isCreatingNew) setIsEditing(true);
    if (parsed.headline) setEditedTitle(parsed.headline);
    if (parsed.subheadline) setEditedSubheadline(parsed.subheadline);
    if (parsed.content) setEditedContent(parsed.content);
    if (parsed.officialStatement) setEditedOfficialStatement(parsed.officialStatement);
    if (parsed.tags.length > 0) setEditedTags(parsed.tags.join(', '));
    if (parsed.hashtags.length > 0) setEditedHashtags(parsed.hashtags.join(' '));
    if (parsed.seoTitle) setEditedSeoTitle(parsed.seoTitle);
    if (parsed.seoDescription) setEditedSeoDesc(parsed.seoDescription);

    // Clear the Master Input box immediately after filling all fields so script doesn't stay stuck
    setMasterInputText('');

    const summaryText = `✓ मास्टर इनपुट से ऑटो-फ़िल पूर्ण (बॉक्स साफ़ किया गया): ${parsed.filledFields.join(' • ')}`;
    setMasterInputFeedback(summaryText);
    setDeskNotice({ type: 'success', text: summaryText });
  };

  const handleCopyForChatGpt = () => {
    const promptText = buildChatGptPromptForArticle({
      title: editedTitle || selectedArticle?.title || '',
      subheadline: editedSubheadline || selectedArticle?.subheadline || '',
      content: editedContent || selectedArticle?.content || '',
      stateName: editedStateName || 'मध्य प्रदेश',
      districtName: editedDistrict === 'NONE' ? '' : editedDistrict,
      categoryName: editedCategory,
    });
    navigator.clipboard?.writeText(promptText);
    setCopiedChatGptPrompt(true);
    setDeskNotice({
      type: 'success',
      text: '📋 पूरी खबर + ChatGPT फॉर्मेट प्रॉम्प्ट कॉपी हो गया! ChatGPT से प्राप्त उत्तर को नीचे "मास्टर इनपुट" बॉक्स में पेस्ट करें।',
    });
    setTimeout(() => setCopiedChatGptPrompt(false), 3000);
  };

  const handleAiRewriteStory = async () => {
    if (!selectedArticle && !editedTitle.trim() && !editedContent.trim()) return;
    setIsAiRewriting(true);
    saveUndoSnapshot();
    try {
      const res = await apiClient.ai.newsroomRewrite({
        headline: editedTitle || selectedArticle?.title || '',
        subheadline: editedSubheadline || selectedArticle?.subheadline || '',
        content: editedContent || selectedArticle?.content || '',
        sourceUrl: selectedArticle?.sourceUrl || selectedArticle?.sourceFeedUrl || newSourceUrl || '',
        stateName: editedStateName || 'मध्य प्रदेश',
        districtName: editedDistrict === 'NONE' ? '' : editedDistrict,
        districtId: editedDistrict === 'NONE' ? 'AUTO' : selectedArticle?.districtId,
        categoryName: editedCategory,
      });

      if (!isEditing && !isCreatingNew) setIsEditing(true);
      if (res.headline) setEditedTitle(res.headline);
      if (res.subheadline) setEditedSubheadline(res.subheadline);
      if (res.content) setEditedContent(res.content);
      if ((res as any).featuredImage && !editedFeaturedImage) {
        setEditedFeaturedImage((res as any).featuredImage);
      }
      if ((res as any).imageCaption && !editedImageCaption) {
        setEditedImageCaption((res as any).imageCaption);
      }
      if (res.officialStatement !== undefined) setEditedOfficialStatement(res.officialStatement || '');
      if (Array.isArray(res.tags) && res.tags.length > 0) setEditedTags(res.tags.join(', '));
      if (Array.isArray(res.hashtags) && res.hashtags.length > 0) setEditedHashtags(res.hashtags.join(' '));
      if (res.seoTitle) setEditedSeoTitle(res.seoTitle);
      if (res.seoDescription) setEditedSeoDesc(res.seoDescription);
      if (res.categoryName && normalizedCategories.includes(res.categoryName)) {
        setEditedCategory(res.categoryName);
      }
      if (res.districtName && normalizedDistricts.includes(res.districtName)) {
        setEditedDistrict(res.districtName);
      }

      if (res.isAiAssisted) {
        setDeskNotice({
          type: 'success',
          text: `✨ AI (${res.provider}/${res.model}) द्वारा पूरी खबर रीराइट होकर सभी कॉलम में भर दी गई है!`,
        });
      } else {
        setDeskNotice({
          type: 'error',
          text: `⚠️ लाइव AI सक्रिय नहीं हो सका (${res.aiFallbackReason || 'AI API Pool में सक्रिय Gemini/AI कुंजी जांचें'}) — केवल टेक्स्ट सफ़ाई की गई है।`,
        });
      }
    } catch (err: any) {
      setDeskNotice({
        type: 'error',
        text: err?.message || 'AI से पूरी खबर रीराइट करने में त्रुटि हुई। कृपया AI API Pool जांचें या मास्टर इनपुट का उपयोग करें।',
      });
    } finally {
      setIsAiRewriting(false);
    }
  };

  const handleDeleteSourcePhoto = async (imgUrl: string) => {
    const nextPhotos = extractedSourcePhotos.filter((u) => u !== imgUrl);
    setExtractedSourcePhotos(nextPhotos);
    const updates: Partial<ArticleDetail> = { extractedImages: nextPhotos };
    if (editedFeaturedImage === imgUrl) {
      const nextCover = nextPhotos[0] || '';
      setEditedFeaturedImage(nextCover);
      updates.featuredImage = nextCover;
      updates.imageUrl = nextCover;
    }
    if (!isEditing && !isCreatingNew && selectedArticle?.id) {
      await persistQuickPhotoChange(updates);
    }
    setDeskNotice({ type: 'success', text: 'चयनित फ़ोटो सूची से हटा दी गई।' });
  };

  const handleClaim = () => {
    if (!selectedArticle) return;
    if (onClaimArticle) {
      onClaimArticle(selectedArticle.id, currentUser.id, currentUser.name);
    }
  };

  const handleReassignSubmit = () => {
    if (!selectedArticle || !targetEditorId) return;
    const targetEditor = reporters.find((r) => r.id === targetEditorId);
    const editorName = targetEditor ? targetEditor.name : 'डेस्क उप-संपादक';
    if (onReassignArticle) {
      onReassignArticle(selectedArticle.id, targetEditorId, editorName);
    }
    setShowReassignModal(false);
    setTargetEditorId('');
  };

  const handlePriorityChange = (newPriority: ArticlePriority) => {
    setEditedPriority(newPriority);
    if (selectedArticle && onUpdatePriority) {
      onUpdatePriority(selectedArticle.id, newPriority);
    }
  };

  const handleBreakingToggle = () => {
    const nextVal = !isBreakingTag;
    setIsBreakingTag(nextVal);
    if (selectedArticle && onToggleBreaking) {
      onToggleBreaking(selectedArticle.id, nextVal);
    }
  };

  const handleScheduleSubmit = () => {
    if (!selectedArticle || !scheduledDateTime) return;
    if (onSchedulePublication) {
      onSchedulePublication(selectedArticle.id, scheduledDateTime);
    }
    setShowScheduleModal(false);
  };

  const handleSaveNotesSubmit = () => {
    if (!selectedArticle || !internalNoteText.trim()) return;
    if (onSaveEditorialNotes) {
      onSaveEditorialNotes(selectedArticle.id, internalNoteText.trim());
    }
    setShowNotesModal(false);
    setInternalNoteText('');
  };

  const handleRejectSubmit = () => {
    if (!selectedArticle) return;
    const reasonObj = REJECTION_REASONS.find((r) => r.code === rejectReasonCode);
    const combinedReason = `[${reasonObj?.labelHindi || rejectReasonCode}] ${rejectExplanation}`.trim();
    onRejectArticle(selectedArticle.id, combinedReason, rejectReasonCode);
    setShowRejectModal(false);
    setRejectExplanation('');
  };

  const handleRevisionSubmit = () => {
    if (!selectedArticle || !revisionComments.trim()) {
      setDeskNotice({ type: 'error', text: 'कृपया आवश्यक संशोधन टिप्पणी दर्ज करें।' });
      return;
    }
    onRequestRevision(selectedArticle.id, revisionComments.trim());
    setShowRevisionModal(false);
    setRevisionComments('');
    setDeskNotice({ type: 'success', text: 'संशोधन निर्देश संवाददाता को भेज दिए गए हैं।' });
  };

  const handleFetchSourcePhotos = async (urlToScan?: string) => {
    const targetUrl = urlToScan || selectedArticle?.sourceUrl || selectedArticle?.sourceFeedUrl;
    if (!targetUrl) {
      setDeskNotice({ type: 'error', text: 'इस खबर में कोई मूल वेबसाइट लिंक उपलब्ध नहीं है।' });
      return;
    }
    setIsFetchingSourcePhotos(true);
    try {
      const res = await apiClient.rss.extractSourcePhotos(targetUrl);
      const uniqueImgs = Array.from(new Set([...(res.images || []), ...extractedSourcePhotos]));
      setExtractedSourcePhotos(uniqueImgs);
      if (!isEditing) setIsEditing(true);
      setDeskNotice({
        type: 'success',
        text: `मूल वेबसाइट से ${res.images?.length || 0} फ़ोटो प्राप्त हुए! अब नीचे से उन्हें मुख्य फ़ोटो या गैलरी में जोड़ें।`,
      });
    } catch (err: any) {
      setDeskNotice({
        type: 'error',
        text: err.message || 'वेबसाइट से फ़ोटो लाने में त्रुटि हुई — आप ऊपर "वेबसाइट पर जाएं" से सीधे पृष्ठ खोल सकते हैं।',
      });
    } finally {
      setIsFetchingSourcePhotos(false);
    }
  };

  const handlePublishClick = async () => {
    if (!selectedArticle) return;

    // Mandatory Editorial Cross-Check & Edit Gate before live website publication
    if (!isEditing) {
      setIsEditing(true);
      setDeskNotice({
        type: 'success',
        text: 'प्रकाशन से पहले संपादकीय एडिट व क्रॉस-चेक मोड सक्रिय किया गया है! कृपया शीर्षक, टैग्स, #हैशटैग, फ़ोटो गैलरी और स्रोत वेबसाइट की जांच कर नीचे "क्रॉस-चेक पूर्ण — स्वीकृत कर लाइव प्रकाशित करें" पर क्लिक करें।',
      });
      return;
    }

    if (!editedTitle.trim() || !editedContent.trim()) {
      setDeskNotice({ type: 'error', text: 'प्रकाशन से पहले शीर्षक और समाचार विवरण आवश्यक हैं।' });
      return;
    }

    const parsedTags = editedTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const parsedHashtags = editedHashtags
      .split(/[\s,]+/)
      .map((h) => h.trim())
      .filter(Boolean)
      .map((h) => (h.startsWith('#') ? h : `#${h}`));

    const isStateOnlyDistrict = !editedDistrict || editedDistrict === 'NONE';
    const metadataPayload: Partial<ArticleDetail> = {
      subheadline: editedSubheadline,
      summary: editedSubheadline || editedContent.slice(0, 180),
      stateName: editedStateName || 'मध्य प्रदेश',
      districtId: isStateOnlyDistrict ? null : (selectedArticle.districtId || `dist-${editedDistrict.toLowerCase()}`),
      districtName: isStateOnlyDistrict ? '' : editedDistrict,
      categoryName: editedCategory,
      featuredImage: editedFeaturedImage,
      featuredImagePlacement: featuredPlacement,
      imageUrl: editedFeaturedImage,
      imageCaption: editedImageCaption,
      imageCredit: editedImageCredit,
      galleryImages,
      extractedImages: extractedSourcePhotos,
      tags: parsedTags,
      hashtags: parsedHashtags,
      isBreaking: isBreakingTag,
      priority: editedPriority,
      officialStatement: editedOfficialStatement,
      authorName: editedAuthorName,
      sourceUrl: selectedArticle.sourceUrl,
      sourceName: selectedArticle.sourceName,
      seoTitle: editedSeoTitle,
      seoDescription: editedSeoDesc,
    };

    if (selectedArticle.status === 'PUBLISHED' && onUpdatePublishedArticle) {
      await onUpdatePublishedArticle(
        selectedArticle.id,
        editedTitle.trim(),
        editedContent.trim(),
        metadataPayload
      );
      setDeskNotice({
        type: 'success',
        text: '✅ प्रकाशित समाचार के सभी बदलाव लाइव वेबसाइट पर सफलतापूर्वक अपडेट हो गए हैं!',
      });
      setIsEditing(false);
      return;
    }

    onApproveAndPublish(
      selectedArticle.id,
      editedTitle.trim(),
      editedContent.trim(),
      metadataPayload
    );

    setDeskNotice({
      type: 'success',
      text: '✅ क्रॉस-चेक पूर्ण! खबर सभी टैग्स, हैशटैग और फ़ोटो सहित Breaking News Wala के होम फ़ीड पर लाइव प्रकाशित कर दी गई है।',
    });
    setIsEditing(false);
  };

  const handleMoveSelectedToDraft = async (targetStatus: 'DRAFT' | 'PENDING_REVIEW' = 'DRAFT') => {
    if (!selectedArticle || !onMoveToDraft) return;
    await onMoveToDraft(selectedArticle.id, targetStatus);
    setDeskNotice({
      type: 'success',
      text:
        targetStatus === 'PENDING_REVIEW'
          ? '📥 खबर लाइव फ़ीड से हटाकर समीक्षा कतार में वापस भेज दी गई है।'
          : '📥 खबर लाइव फ़ीड से हटाकर ड्राफ्ट में रीडायरेक्ट कर दी गई है।',
    });
    setIsEditing(false);
  };

  const handleDeleteSelectedArticle = async () => {
    if (!selectedArticle || !onDeleteArticle) return;
    if (typeof window !== 'undefined' && !window.confirm(`क्या आप वाकई "${selectedArticle.title.slice(0, 60)}" को स्थायी रूप से डिलीट करना चाहते हैं?`)) {
      return;
    }
    const deletedTitle = selectedArticle.title;
    await onDeleteArticle(selectedArticle.id);
    setSelectedArticleId('');
    setIsEditing(false);
    setDeskNotice({
      type: 'success',
      text: `🗑️ समाचार सफलतापूर्वक हटा दिया गया: "${deletedTitle.slice(0, 50)}"`,
    });
  };

  const handleTriggerBroadcast = () => {
    if (!broadcastHeadline.trim()) {
      setDeskNotice({ type: 'error', text: 'कृपया ब्रेकिंग अलर्ट का शीर्षक दर्ज करें।' });
      return;
    }
    if (onBroadcastBreakingAlert) {
      onBroadcastBreakingAlert(broadcastHeadline, broadcastDistrict);
    }
    setShowBroadcastModal(false);
    setBroadcastToast(`🚨 राज्यव्यापी ब्रेकिंग अलर्ट जारी किया गया: ${broadcastHeadline}`);
    setBroadcastHeadline('');
    setTimeout(() => setBroadcastToast(null), 5000);
  };

  // Helper for priority badges
  const renderPriorityBadge = (p?: ArticlePriority) => {
    const val = p || 'NORMAL';
    switch (val) {
      case 'BREAKING':
        return (
          <span className="inline-flex items-center gap-1 bg-red-600 text-white font-black text-[10px] px-2 py-0.5 rounded-full animate-pulse shadow-xs">
            <Flame className="w-3 h-3" />
            ब्रेकिंग
          </span>
        );
      case 'CRITICAL':
        return (
          <span className="inline-flex items-center gap-1 bg-rose-600 text-white font-bold text-[10px] px-2 py-0.5 rounded-full">
            अति-महत्वपूर्ण
          </span>
        );
      case 'HIGH':
        return (
          <span className="inline-flex items-center gap-1 bg-amber-500 text-white font-bold text-[10px] px-2 py-0.5 rounded-full">
            उच्च प्राथमिकता
          </span>
        );
      case 'LOW':
        return (
          <span className="inline-flex items-center gap-1 bg-slate-200 text-slate-700 font-medium text-[10px] px-2 py-0.5 rounded-full">
            सामान्य से कम
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 bg-blue-100 text-blue-800 font-semibold text-[10px] px-2 py-0.5 rounded-full">
            सामान्य
          </span>
        );
    }
  };

  // Helper for status badge
  const renderStatusBadge = (s: ArticleStatus) => {
    switch (s) {
      case 'PENDING_REVIEW':
        return <span className="bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-bold px-2 py-0.5 rounded">समीक्षाधीन</span>;
      case 'ASSIGNED':
        return <span className="bg-blue-100 text-blue-800 border border-blue-300 text-[10px] font-bold px-2 py-0.5 rounded">असाइंड</span>;
      case 'UNDER_REVIEW':
      case 'IN_REVIEW' as any:
        return <span className="bg-purple-100 text-purple-800 border border-purple-300 text-[10px] font-bold px-2 py-0.5 rounded">जांच प्रक्रिया</span>;
      case 'REVISION_REQUESTED':
        return <span className="bg-yellow-100 text-yellow-800 border border-yellow-300 text-[10px] font-bold px-2 py-0.5 rounded">संशोधन अपेक्षित</span>;
      case 'APPROVED':
        return <span className="bg-teal-100 text-teal-800 border border-teal-300 text-[10px] font-bold px-2 py-0.5 rounded">स्वीकृत</span>;
      case 'PUBLISHED':
        return <span className="bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded">लाइव प्रकाशित</span>;
      case 'REJECTED':
        return <span className="bg-rose-100 text-rose-800 border border-rose-300 text-[10px] font-bold px-2 py-0.5 rounded">अस्वीकृत</span>;
      default:
        return <span className="bg-slate-100 text-slate-700 text-[10px] font-bold px-2 py-0.5 rounded">{s}</span>;
    }
  };

  return (
    <div className="bg-slate-100 min-h-screen pb-24 font-sans">
      {/* Top Bar / Header (Embedded below frozen Admin Bar without sticky collision) */}
      <div
        className={`bg-slate-900 text-white px-4 py-3.5 border-b border-slate-800 shadow-md ${
          unifiedReviewMode ? 'relative z-10' : 'sticky top-[56px] z-30'
        }`}
      >
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-3 h-3 rounded-full bg-red-500 animate-ping shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base md:text-lg font-black tracking-tight font-serif text-white truncate">
                  {unifiedReviewMode
                    ? 'समीक्षा कतार व संपादकीय क्रॉस-चेक डेस्क'
                    : 'केंद्रीय संपादकीय डेस्क'}
                </h1>
                <span className="hidden sm:inline-block bg-red-600/85 text-white text-[10px] font-bold px-2 py-0.5 rounded whitespace-nowrap shrink-0">
                  {unifiedReviewMode ? 'संपादकीय सत्यापन' : 'लाइव न्यूज़ रूम'}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5 truncate">
                मप्र के 55 जिलों का 12-चरणीय संपादकीय सत्यापन, सब-एडिटिंग, प्रकाशन व लाइव संपादन
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar whitespace-nowrap shrink-0">
            <button
              onClick={() => setShowReporterDrawer(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Users className="w-3.5 h-3.5 text-blue-400" />
              <span>संवाददाता डायरेक्टरी ({reporters.length})</span>
            </button>

            <button
              onClick={() => setShowBroadcastModal(true)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#ED1727] hover:bg-red-700 text-white rounded-lg text-xs font-bold shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Radio className="w-4 h-4 animate-pulse" />
              <span>राज्यव्यापी ब्रेकिंग अलर्ट</span>
            </button>

            <div className="hidden lg:flex items-center gap-1.5 bg-slate-800/80 border border-slate-700 px-2.5 py-1.5 rounded-lg text-[11px] text-slate-400 whitespace-nowrap shrink-0">
              <RefreshCw className="w-3 h-3 text-emerald-400 animate-spin" style={{ animationDuration: '6s' }} />
              <span>सिंक: {lastSyncTime.toLocaleTimeString('hi-IN')}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Broadcast Toast Feedback */}
      {broadcastToast && (
        <div className="max-w-7xl mx-auto mt-3 px-4">
          <div className="bg-red-600 text-white p-3 rounded-xl shadow-lg text-xs font-bold flex items-center justify-between">
            <span className="flex items-center gap-2">
              <Radio className="w-4 h-4" />
              {broadcastToast}
            </span>
            <button onClick={() => setBroadcastToast(null)} className="text-white hover:text-slate-200 font-bold px-2">
              ✕
            </button>
          </div>
        </div>
      )}

      {deskNotice && (
        <div className="max-w-7xl mx-auto mt-3 px-4">
          <div
            className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-between ${
              deskNotice.type === 'error'
                ? 'bg-rose-50 border-rose-300 text-rose-800'
                : 'bg-emerald-50 border-emerald-300 text-emerald-800'
            }`}
          >
            <span>{deskNotice.text}</span>
            <button onClick={() => setDeskNotice(null)} className="px-2 font-bold">
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Streamlined Single-Row Status Tabs (Clean, Zero Redundant Stacked Bars) */}
      <div className="bg-white border-b border-slate-200 shadow-2xs">
        <div className="max-w-7xl mx-auto px-3 sm:px-4">
          <div className="flex items-center gap-1.5 py-2 overflow-x-auto no-scrollbar text-xs font-bold">
            {(
              [
                { tab: 'ALL', label: 'सभी खबरें' },
                { tab: 'PENDING_REVIEW', label: 'लंबित' },
                { tab: 'ASSIGNED', label: 'असाइंड' },
                { tab: 'UNDER_REVIEW', label: 'जांच जारी' },
                { tab: 'REVISION_REQUESTED', label: 'संशोधन' },
                { tab: 'APPROVED', label: 'स्वीकृत' },
                { tab: 'PUBLISHED', label: 'प्रकाशित' },
                { tab: 'REJECTED', label: 'अस्वीकृत' },
              ] as const
            ).map(({ tab, label }) => {
              const isActive = activeQueueTab === tab;
              const count = queueCounts[tab] || 0;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setActiveQueueTab(tab);
                    setIsCreatingNew(false);
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    isActive
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span>{label}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                      isActive ? 'bg-red-600 text-white' : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Unified Compact Action & Filter Toolbar (Replaces stacked Source & Category tab rows) */}
      <div className="max-w-7xl mx-auto px-3 sm:px-4 pt-3 pb-2">
        <div className="bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs space-y-2 text-xs">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <button
              type="button"
              onClick={handleStartNewArticle}
              className="flex items-center justify-center gap-1.5 px-3.5 py-2 bg-[#ED1727] hover:bg-red-700 text-white rounded-lg font-bold text-xs shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>नया समाचार जोड़ें</span>
            </button>

            <div className="flex-1 min-w-[180px] relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="शीर्षक, विवरण, जिला या संवाददाता खोजें..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-2 border border-slate-200 rounded-lg bg-slate-50 text-slate-900 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-red-500"
              />
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-slate-500 font-bold text-[11px] whitespace-nowrap">स्रोत:</span>
              <select
                value={filterChannel}
                onChange={(e) => {
                  setFilterChannel(e.target.value as any);
                  setSelectedRssChannels([]);
                  setIsCreatingNew(false);
                }}
                className="py-2 px-2.5 border border-slate-200 rounded-lg bg-slate-50 text-slate-900 font-bold text-xs focus:outline-hidden focus:ring-1 focus:ring-red-500 cursor-pointer"
              >
                <option value="ALL">सभी स्रोत ({channelCounts.ALL || 0})</option>
                <option value="RSS">RSS / वेब लिंक खबरें ({channelCounts.RSS || 0})</option>
                <option value="REPORTER">संवाददाता खबरें ({channelCounts.REPORTER || 0})</option>
                <option value="MANUAL">एडमिन द्वारा जोड़ी ({channelCounts.MANUAL || 0})</option>
              </select>
            </div>
          </div>

          {/* RSS Channel Checkbox Selector (tick channels to view their pending stories) */}
          {(filterChannel === 'RSS' || availableRssChannels.length > 0) && availableRssChannels.length > 0 && (
            <div className="pt-2 border-t border-slate-100 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-indigo-800">
                  📡 RSS चैनल चुनें (टिक करके खबरें देखें):
                </span>
                {selectedRssChannels.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedRssChannels([])}
                    className="text-[10px] font-bold text-red-600 hover:underline cursor-pointer"
                  >
                    सभी चैनल दिखाएं
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {availableRssChannels.map((ch) => {
                  const checked = selectedRssChannels.includes(ch.name);
                  return (
                    <label
                      key={ch.name}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer select-none transition-colors ${
                        checked
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                          : 'bg-indigo-50/70 text-indigo-900 border-indigo-200 hover:bg-indigo-100'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          if (filterChannel !== 'RSS' && filterChannel !== 'ALL') {
                            setFilterChannel('RSS');
                          }
                          toggleRssChannelSelection(ch.name);
                        }}
                        className="accent-amber-400 w-3.5 h-3.5"
                      />
                      <span>{ch.name}</span>
                      <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${checked ? 'bg-white/20 text-white' : 'bg-white text-indigo-700'}`}>
                        {ch.count}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* Compact 2-Row Mobile-Friendly Filters (no redundant text labels) */}
          <div className="pt-2 border-t border-slate-100 space-y-1.5">
            <div className="grid grid-cols-3 gap-1.5">
              <select
                value={filterState}
                onChange={(e) => setFilterState(e.target.value)}
                aria-label="राज्य चुनें"
                className="w-full min-w-0 py-1.5 px-2 border border-slate-200 rounded-lg bg-slate-50 text-slate-800 font-bold text-[11px] truncate"
              >
                <option value="ALL">सभी राज्य</option>
                {availableStates.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>

              <select
                value={filterDistrict}
                onChange={(e) => setFilterDistrict(e.target.value)}
                aria-label="जिला चुनें"
                className="w-full min-w-0 py-1.5 px-2 border border-slate-200 rounded-lg bg-slate-50 text-slate-800 font-bold text-[11px] truncate"
              >
                <option value="ALL">सभी जिले</option>
                {normalizedDistricts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>

              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                aria-label="श्रेणी चुनें"
                className="w-full min-w-0 py-1.5 px-2 border border-slate-200 rounded-lg bg-slate-50 text-slate-800 font-bold text-[11px] truncate"
              >
                <option value="ALL">सभी श्रेणियां</option>
                {normalizedCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <select
                value={filterAuthor}
                onChange={(e) => setFilterAuthor(e.target.value)}
                aria-label="संवाददाता चुनें"
                className="w-full min-w-0 py-1.5 px-2 border border-slate-200 rounded-lg bg-slate-50 text-slate-800 font-bold text-[11px] truncate"
              >
                <option value="ALL">सभी संवाददाता</option>
                {availableAuthors.map((author) => (
                  <option key={author} value={author}>
                    {author}
                  </option>
                ))}
              </select>

              <select
                value={filterPriority}
                onChange={(e) => setFilterPriority(e.target.value)}
                aria-label="प्राथमिकता चुनें"
                className="w-full min-w-0 py-1.5 px-2 border border-slate-200 rounded-lg bg-slate-50 text-slate-800 font-bold text-[11px] truncate"
              >
                <option value="ALL">सभी प्राथमिकता</option>
                <option value="BREAKING">🚨 ब्रेकिंग</option>
                <option value="CRITICAL">अति-महत्वपूर्ण</option>
                <option value="HIGH">उच्च</option>
                <option value="NORMAL">सामान्य</option>
              <option value="LOW">कम</option>
            </select>
          </div>

          {(searchQuery || filterChannel !== 'ALL' || filterState !== 'ALL' || filterDistrict !== 'ALL' || filterCategory !== 'ALL' || filterAuthor !== 'ALL' || filterPriority !== 'ALL') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setFilterChannel('ALL');
                setFilterState('ALL');
                setFilterDistrict('ALL');
                setFilterCategory('ALL');
                setFilterAuthor('ALL');
                setFilterPriority('ALL');
              }}
              className="text-[11px] font-bold text-red-600 hover:underline px-1.5 whitespace-nowrap cursor-pointer"
            >
              फ़िल्टर हटाएं
            </button>
          )}
          </div>
        </div>
      </div>

      {/* Main Workspace Layout */}
      <div className="max-w-7xl mx-auto px-4 py-3">
        {filteredArticles.length === 0 && !isCreatingNew ? (
          <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center space-y-3">
            <CheckCircle className="w-14 h-14 text-emerald-500 mx-auto" />
            <h3 className="text-lg font-bold text-slate-900">
              इस कतार में कोई स्टोरी उपलब्ध नहीं है!
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              वर्तमान फ़िल्टर या कतार के अनुसार कोई रिकॉर्ड नहीं मिला। आप अन्य टैब चुन सकते हैं या फ़िल्टर रीसेट कर सकते हैं।
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left Column: Queue List (4 cols) */}
            <div className="lg:col-span-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-bold text-slate-700 px-1">
                <span>कतार सूची ({filteredArticles.length})</span>
                <span className="text-[11px] text-slate-500">
                  {activeQueueTab === 'ALL' ? 'समस्त' : activeQueueTab}
                </span>
              </div>

              <div className="space-y-2 max-h-[720px] overflow-y-auto pr-1">
                {filteredArticles.map((art) => {
                  const isSelected = art.id === selectedArticle?.id;
                  return (
                    <div
                      key={art.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        setSelectedArticleId(art.id);
                        setIsCreatingNew(false);
                        if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                          setTimeout(() => {
                            editorPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          }, 60);
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedArticleId(art.id);
                          setIsCreatingNew(false);
                          if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                            setTimeout(() => {
                              editorPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                            }, 60);
                          }
                        }
                      }}
                      className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                        isSelected
                          ? 'bg-white border-red-500 shadow-md ring-1 ring-red-400/30'
                          : 'bg-white/95 border-slate-200 hover:bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-[11px] mb-1.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
                            {formatLocationBadge(art.districtName, art.stateName)}
                          </span>
                          {art.isExclusive && (
                            <span className="font-black text-amber-950 bg-amber-400 px-1.5 py-0.5 rounded text-[10px]">
                              ⭐ एक्सक्लूसिव
                            </span>
                          )}
                          {art.isInsufficientInfo && (
                            <span className="font-black text-white bg-rose-600 px-1.5 py-0.5 rounded text-[10px]">
                              ⚠️ अपर्याप्त
                            </span>
                          )}
                          {(() => {
                            const ch = getArticleSourceChannel(art);
                            if (ch === 'RSS') {
                              return (
                                <span className="font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 rounded text-[10px]">
                                  📡 {resolveRssChannelLabel(art)}
                                </span>
                              );
                            }
                            if (ch === 'REPORTER') {
                              return (
                                <span className="font-bold text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded text-[10px]">
                                  🎙️ रिपोर्टर
                                </span>
                              );
                            }
                            return (
                              <span className="font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded text-[10px]">
                                ✍️ मैनुअल
                              </span>
                            );
                          })()}
                          {renderPriorityBadge(art.priority)}
                        </div>
                        {renderStatusBadge(art.status)}
                      </div>

                      <h4 className="text-xs font-bold text-slate-900 line-clamp-2 leading-snug">
                        {art.title}
                      </h4>

                      <div className="text-[11px] text-slate-500 mt-2 flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100">
                        <span className="truncate flex-1 min-w-0">
                          स्रोत/डेस्क: <strong className="text-slate-700">{resolveDisplayAuthor(art)}</strong>
                          {(art.createdAt || art.publishedAt || art.updatedAt) && (
                            <span className="text-slate-400 font-semibold">
                              {' | '}
                              {(() => {
                                try {
                                  const d = new Date(String(art.createdAt || art.publishedAt || art.updatedAt));
                                  if (Number.isNaN(d.getTime())) return '';
                                  return d.toLocaleString('hi-IN', {
                                    day: 'numeric',
                                    month: 'short',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                    hour12: true,
                                  });
                                } catch {
                                  return '';
                                }
                              })()}
                            </span>
                          )}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {art.assignedEditorName && (
                            <span className="text-indigo-700 font-semibold truncate max-w-[90px]">
                              डेस्क: {art.assignedEditorName}
                            </span>
                          )}
                          {onDeleteArticle && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setConfirmDeleteTarget({ id: art.id, title: (art.title || '').slice(0, 65) });
                              }}
                              title="इस खबर को कतार सूची से हटाएं"
                              aria-label="खबर हटाएं"
                              className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right Column: Editorial & Sub-Editing Workspace (8 cols) */}
            {(selectedArticle || isCreatingNew) ? (
              <div ref={editorPanelRef} className="lg:col-span-8 space-y-4 scroll-mt-20">
                <div className="bg-white p-5 md:p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
                  {/* Top Metadata Header & Quick Action Buttons (Strictly Single-Line Scrollable) */}
                  <div className="border-b border-slate-100 pb-2.5">
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap pb-0.5">
                      {isCreatingNew ? (
                        <>
                          <span className="bg-red-600 text-white text-[11px] font-bold px-2.5 py-1 rounded flex items-center gap-1 shadow-xs shrink-0">
                            <PlusCircle className="w-3.5 h-3.5" />
                            नया समाचार निर्माण
                          </span>
                          <span className="bg-blue-100 text-blue-800 text-[11px] font-semibold px-2 py-1 rounded shrink-0">
                            संपादकीय डेस्क ड्राफ्ट
                          </span>
                          <button
                            type="button"
                            onClick={handleCancelNewArticle}
                            className="ml-auto flex items-center justify-center gap-1 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-bold transition-colors shrink-0 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>रद्द करें</span>
                          </button>
                        </>
                      ) : (
                        <>
                          <span className="bg-red-600 text-white text-[11px] font-bold px-2 py-1 rounded shrink-0">
                            {formatLocationBadge(selectedArticle?.districtName, selectedArticle?.stateName)}
                          </span>
                          <span className="bg-slate-100 text-slate-700 text-[11px] font-semibold px-2 py-1 rounded shrink-0">
                            {selectedArticle?.categoryName}
                          </span>
                          {selectedArticle?.isParaphrased && (
                            <span className="bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-bold px-2 py-1 rounded shrink-0">
                              ✨ BNW पैराफ्रेज़
                            </span>
                          )}
                          {selectedArticle?.isAiAssisted && (
                            <span className="bg-indigo-100 text-indigo-800 border border-indigo-200 text-[11px] font-bold px-2 py-1 rounded shrink-0">
                              🤖 AI{(selectedArticle as any)?.aiModel ? ` • ${(selectedArticle as any).aiModel}` : ''}
                            </span>
                          )}
                          <span className="shrink-0">{renderPriorityBadge(editedPriority || selectedArticle?.priority)}</span>
                          <span className="shrink-0">{renderStatusBadge(selectedArticle?.status || 'PENDING_REVIEW')}</span>

                          <span className="h-5 w-px bg-slate-200 mx-1 shrink-0" aria-hidden="true" />

                          <button
                            type="button"
                            onClick={handleClaim}
                            className={`flex items-center justify-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold transition-colors shrink-0 cursor-pointer ${
                              selectedArticle?.claimedBy || selectedArticle?.assignedEditorName
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            }`}
                          >
                            {selectedArticle?.claimedBy || selectedArticle?.assignedEditorName ? (
                              <Lock className="w-3 h-3 shrink-0" />
                            ) : (
                              <Unlock className="w-3 h-3 shrink-0" />
                            )}
                            <span>
                              {selectedArticle?.claimedBy || selectedArticle?.assignedEditorName
                                ? `डेस्क: ${selectedArticle?.claimedBy || selectedArticle?.assignedEditorName}`
                                : 'क्लेम करें'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setShowReassignModal(true)}
                            className="flex items-center justify-center gap-1 px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-bold transition-colors shrink-0 cursor-pointer"
                          >
                            <UserCheck className="w-3 h-3 text-blue-600 shrink-0" />
                            <span>रीअसाइन</span>
                          </button>

                          {selectedArticle && (
                            <span className="shrink-0">
                              <AdminNotifyButton
                                articleId={selectedArticle.id}
                                articleTitle={selectedArticle.title}
                                articleUrl={selectedArticle.slug ? `${window.location.origin}/article/${selectedArticle.slug}` : undefined}
                              />
                            </span>
                          )}

                          <button
                            type="button"
                            onClick={handleAiRewriteStory}
                            disabled={isAiRewriting}
                            className="flex items-center justify-center gap-1 px-2.5 py-1 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white rounded-lg text-[11px] font-black transition-all shadow-2xs shrink-0 cursor-pointer disabled:opacity-50"
                          >
                            <Sparkles className={`w-3 h-3 shrink-0 ${isAiRewriting ? 'animate-spin' : ''}`} />
                            <span>{isAiRewriting ? 'रीराइट जारी...' : 'AI रीराइट'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setIsEditing(!isEditing)}
                            className={`flex items-center justify-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors shrink-0 cursor-pointer ${
                              isEditing
                                ? 'bg-blue-600 text-white'
                                : selectedArticle?.status === 'PUBLISHED'
                                ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            }`}
                          >
                            <Edit3 className="w-3 h-3 shrink-0" />
                            <span>
                              {isEditing
                                ? 'संपादन सक्रिय'
                                : selectedArticle?.status === 'PUBLISHED'
                                ? 'रीएडिट करें'
                                : 'सब-एडिट करें'}
                            </span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Priority & Breaking Quick Controls Bar (Strictly Single-Line Scrollable) */}
                  <div className="flex items-center gap-1.5 px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-[11px] overflow-x-auto no-scrollbar whitespace-nowrap">
                    <span className="font-bold text-slate-700 shrink-0">प्राथमिकता:</span>
                    {(['NORMAL', 'HIGH', 'CRITICAL', 'BREAKING'] as ArticlePriority[]).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => handlePriorityChange(p)}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 transition-colors cursor-pointer ${
                          editedPriority === p
                            ? 'bg-red-600 text-white shadow-2xs'
                            : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {p === 'BREAKING' ? '🚨 ब्रेकिंग' : p}
                      </button>
                    ))}

                    <span className="h-4 w-px bg-slate-300 mx-0.5 shrink-0" aria-hidden="true" />

                    <button
                      type="button"
                      onClick={handleBreakingToggle}
                      className={`flex items-center justify-center gap-1 px-2 py-0.5 rounded-md font-bold text-[10px] shrink-0 transition-colors cursor-pointer ${
                        isBreakingTag
                          ? 'bg-red-600 text-white animate-pulse'
                          : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <Flame className="w-3 h-3 text-amber-400 shrink-0" />
                      <span>{isBreakingTag ? 'ब्रेकिंग सक्रिय' : 'ब्रेकिंग टैग लगाएं'}</span>
                    </button>

                    {!isCreatingNew && selectedArticle && (
                      <>
                        <button
                          type="button"
                          onClick={() => setShowScheduleModal(true)}
                          className="flex items-center justify-center gap-1 px-2 py-0.5 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-md font-bold text-[10px] shrink-0 cursor-pointer"
                        >
                          <Calendar className="w-3 h-3 text-indigo-600 shrink-0" />
                          <span>{selectedArticle.scheduledAt ? 'पुनः शेड्यूल' : 'शेड्यूल करें'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setShowNotesModal(true)}
                          className="flex items-center justify-center gap-1 px-2 py-0.5 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-md font-bold text-[10px] shrink-0 cursor-pointer"
                        >
                          <MessageSquare className="w-3 h-3 text-emerald-600 shrink-0" />
                          <span>आंतरिक टिप्पणी</span>
                        </button>
                      </>
                    )}
                  </div>

                  {/* TOP SOURCE WEBSITE POPUP BANNER (Quick Redirect + 1-Click AI Rewrite) */}
                  {!isCreatingNew && (selectedArticle?.sourceUrl || selectedArticle?.sourceFeedUrl) && (
                    <div className="p-3.5 bg-gradient-to-r from-indigo-950 via-slate-900 to-indigo-900 text-white rounded-2xl border border-indigo-500/40 shadow-md flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span className="p-2 bg-indigo-500/20 border border-indigo-400/40 rounded-xl text-indigo-300 shrink-0 mt-0.5">
                          <Globe className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 bg-emerald-500 text-slate-950 rounded-full">
                              RSS / वेब स्रोत क्रॉस-चेक
                            </span>
                            <span className="text-xs font-bold text-indigo-200 truncate">
                              {selectedArticle.sourceName || 'मूल समाचार वेबसाइट'}
                            </span>
                          </div>
                          <p className="text-[11px] font-mono text-slate-300 truncate mt-1">
                            {selectedArticle.sourceUrl || selectedArticle.sourceFeedUrl}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setShowSourcePopup(true)}
                          className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <ExternalLink className="w-3.5 h-3.5 text-amber-300" />
                          <span>स्रोत पॉपअप</span>
                        </button>

                        <a
                          href={selectedArticle.sourceUrl || selectedArticle.sourceFeedUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3.5 py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-sm transition-colors"
                        >
                          <Globe className="w-3.5 h-3.5" />
                          <span>वेबसाइट पर जाएं ↗</span>
                        </a>
                      </div>
                    </div>
                  )}

                  {/* Exclusive Scoop & Insufficient/Dummy Info Editorial Alerts */}
                  {!isCreatingNew && selectedArticle && (selectedArticle.isExclusive || selectedArticle.isInsufficientInfo) && (
                    <div className="space-y-2">
                      {selectedArticle.isExclusive && (
                        <div className="p-3 bg-amber-50 border-2 border-amber-400 rounded-xl flex items-start gap-2.5 text-amber-950 shadow-2xs">
                          <Flame className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                          <div className="text-xs leading-relaxed">
                            <div className="font-black">⭐ एक्सक्लूसिव खबर — प्रकाशन पूर्व विशेष ध्यान आवश्यक</div>
                            <p className="text-amber-900 mt-0.5">
                              {selectedArticle.exclusiveNote || 'यह विशेष/एक्सक्लूसिव रिपोर्ट प्रतीत होती है। लाइव प्रकाशित करने से पहले तथ्यों व स्रोतों का विशेष रूप से क्रॉस-चेक करें।'}
                            </p>
                          </div>
                        </div>
                      )}
                      {selectedArticle.isInsufficientInfo && (
                        <div className="p-3 bg-rose-50 border-2 border-rose-400 rounded-xl flex items-start gap-2.5 text-rose-950 shadow-2xs">
                          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                          <div className="text-xs leading-relaxed">
                            <div className="font-black">⚠️ अपर्याप्त जानकारी / डमी खबर संदेह</div>
                            <p className="text-rose-900 mt-0.5">
                              {selectedArticle.insufficientInfoReason || 'इस खबर में पर्याप्त तथ्य या विवरण उपलब्ध नहीं हैं (डमी/अधूरी सामग्री)। कृपया मूल स्रोत से विवरण जोड़ें अन्यथा प्रकाशित न करें।'}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Quick Web Link Auto-Fill Bar (Visible inside New Story Desk) */}
                  {isCreatingNew && (
                    <div className="p-3.5 bg-gradient-to-r from-indigo-950 via-slate-900 to-indigo-900 text-white rounded-2xl border border-indigo-500/40 shadow-sm space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-black flex items-center gap-1.5 text-emerald-300">
                          <Globe className="w-4 h-4 text-emerald-400" />
                          <span>वेब लिंक से खबर व फ़ोटो ऑटो-फ़िल करें</span>
                        </span>
                        <span className="text-[10px] bg-white/10 text-indigo-200 px-2 py-0.5 rounded-full font-bold">
                          RSS में सेव नहीं होगा • सीधा फॉर्म भरेगा
                        </span>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="url"
                          value={quickWebUrl}
                          onChange={(e) => setQuickWebUrl(e.target.value)}
                          placeholder="किसी भी समाचार आर्टिकल का URL यहाँ पेस्ट करें (https://...)"
                          className="flex-1 bg-slate-800/90 border border-indigo-500/50 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-400 font-mono"
                        />
                        <button
                          type="button"
                          onClick={handleAutoFillFromWebLink}
                          disabled={isAutoFillingUrl || !quickWebUrl.trim()}
                          className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs rounded-xl shadow-md flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                        >
                          {isAutoFillingUrl ? (
                            <>
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              <span>जेनरेट हो रहा है...</span>
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>वेब लिंक से भरें</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Headline & Subheadline (Display or Edit) */}
                  {(isEditing || isCreatingNew) ? (
                    <div className="space-y-3">
                      {/* MASTER INPUT BOX (ChatGPT / Complete Script 1-Click Auto-Fill into All Columns) */}
                      <div className="p-3.5 bg-gradient-to-br from-amber-50 via-white to-indigo-50 border-2 border-amber-300 rounded-2xl shadow-xs space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 bg-amber-500 text-slate-950 rounded-md text-[10px] font-black tracking-wider">
                              ⚡ मास्टर इनपुट
                            </span>
                            <span className="text-xs font-bold text-slate-800">
                              ChatGPT स्क्रिप्ट यहाँ पेस्ट करें — सभी कॉलम ऑटोमैटिक भर जाएंगे
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={handleCopyForChatGpt}
                              className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                              title="वर्तमान खबर + ChatGPT फॉर्मेट प्रॉम्प्ट कॉपी करें"
                            >
                              {copiedChatGptPrompt ? <CheckCheck className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-amber-300" />}
                              <span>{copiedChatGptPrompt ? 'ChatGPT प्रॉम्प्ट कॉपी हुआ ✓' : '📋 ChatGPT के लिए कॉपी करें'}</span>
                            </button>
                            {masterUndoSnapshot && (
                              <button
                                type="button"
                                onClick={handleUndoMasterInput}
                                className="px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>पूर्ववत करें</span>
                              </button>
                            )}
                          </div>
                        </div>

                        <textarea
                          value={masterInputText}
                          onChange={(e) => setMasterInputText(e.target.value)}
                          onPaste={(e) => {
                            const pasted = e.clipboardData?.getData('text');
                            const trimmed = String(pasted || '').trim();
                            if (trimmed.length >= 20 || trimmed.includes('#') || /[:：]/.test(trimmed)) {
                              setTimeout(() => {
                                applyMasterInputScript(trimmed);
                              }, 0);
                            }
                          }}
                          rows={3}
                          placeholder="ChatGPT से तैयार पूरी खबर (शीर्षक, उप-शीर्षक, विवरण, टैग्स, हैशटैग्स, SEO टाइटल, मेटा विवरण) यहाँ पेस्ट करें — पेस्ट करते ही नीचे के सभी बॉक्स भर जाएंगे..."
                          className="w-full text-xs p-2.5 border border-amber-300 rounded-xl bg-white focus:ring-2 focus:ring-amber-500 focus:outline-none leading-relaxed"
                        />

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] text-slate-600">
                            {masterInputFeedback ? (
                              <strong className="text-emerald-700">{masterInputFeedback}</strong>
                            ) : (
                              'टिप: पेस्ट करने पर ऑटो-फ़िल तुरंत चलता है, या नीचे बटन दबाएं।'
                            )}
                          </span>
                          <div className="flex items-center gap-2">
                            {masterInputText && (
                              <button
                                type="button"
                                onClick={() => setMasterInputText('')}
                                className="px-2.5 py-1 text-[11px] font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                              >
                                साफ़ करें
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => applyMasterInputScript(masterInputText)}
                              disabled={!masterInputText.trim()}
                              className="px-3.5 py-1.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50 whitespace-nowrap"
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>⚡ सभी बॉक्सेस में भरें</span>
                            </button>
                          </div>
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                          <label className="text-xs font-bold text-slate-700">
                            संपादित मुख्य शीर्षक *
                          </label>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={handleAiRewriteStory}
                              disabled={isAiRewriting || (!editedTitle.trim() && !editedContent.trim())}
                              className="inline-flex items-center gap-1 px-2.5 py-1 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white rounded-md text-[11px] font-black shadow-2xs transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
                              title="शीर्षक, उप-शीर्षक, विवरण, लोकेशन और SEO को एक क्लिक में पूरा रीराइट करें"
                            >
                              <Sparkles className={`w-3 h-3 ${isAiRewriting ? 'animate-spin' : ''}`} />
                              <span>{isAiRewriting ? 'रीराइट हो रहा है...' : 'पूरी खबर रीराइट करें'}</span>
                            </button>
                            <span className="text-[10px] text-slate-400 font-mono">
                              {editedTitle.length} अक्षर
                            </span>
                          </div>
                        </div>
                        <input
                          type="text"
                          value={editedTitle}
                          onChange={(e) => setEditedTitle(e.target.value)}
                          placeholder="उदा. भोपाल: नर्मदा परिक्रमा कर लौट रहे श्रद्धालुओं से भरी ट्रैक्टर-ट्रॉली पलटी, 3 की मौत"
                          className="w-full text-sm font-bold p-2.5 border border-blue-400 rounded-lg bg-blue-50/20 focus:ring-2 focus:ring-blue-500"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          उप-शीर्षक:
                        </label>
                        <input
                          type="text"
                          value={editedSubheadline}
                          onChange={(e) => setEditedSubheadline(e.target.value)}
                          placeholder="उदा. घायल 30 श्रद्धालुओं को तत्काल जिला अस्पताल में भर्ती कराया गया, प्रशासन अलर्ट मोड पर..."
                          className="w-full text-xs p-2 border border-blue-300 rounded-lg bg-blue-50/10"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">प्रमुख राज्य:</label>
                          <select
                            value={editedStateName}
                            onChange={(e) => {
                              setEditedStateName(e.target.value);
                              setEditedDistrict('NONE');
                            }}
                            className="w-full text-xs p-2 border border-slate-300 rounded-lg bg-white"
                          >
                            {INDIAN_STATES_LIST.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">जिला (A–Z • अक्षर टाइप करें):</label>
                          <DistrictSelect
                            value={editedDistrict}
                            onChange={setEditedDistrict}
                            districts={editorStateDistricts}
                            includeStateOnlyOption={true}
                            stateOnlyLabel="कोई नहीं — केवल राज्य स्तर"
                            stateOnlyValue="NONE"
                            placeholder="अक्षर दबाएं या हिंदी में खोजें..."
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">श्रेणी:</label>
                          <select
                            value={editedCategory}
                            onChange={(e) => setEditedCategory(e.target.value)}
                            className="w-full text-xs p-2 border border-slate-300 rounded-lg bg-white"
                          >
                            {normalizedCategories.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">लेखक / संवाददाता:</label>
                          <div className="flex flex-col gap-1">
                            <input
                              type="text"
                              list="bnw-reporter-byline-list"
                              value={editedAuthorName}
                              onChange={(e) => setEditedAuthorName(e.target.value)}
                              placeholder="संवाददाता / लेखक का नाम चुनें या लिखें"
                              className="w-full text-xs p-2 border border-slate-300 rounded-lg bg-white"
                            />
                            <datalist id="bnw-reporter-byline-list">
                              <option value="मुख्य संपादक" />
                              <option value="बीएनडब्ल्यू न्यूज़ डेस्क" />
                              {reporters.map((r) => (
                                <option key={r.id} value={r.name} />
                              ))}
                            </datalist>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <h2 className="text-base md:text-xl font-bold text-slate-900 leading-snug">
                        {editedTitle || selectedArticle?.title}
                      </h2>
                      {(editedSubheadline || selectedArticle?.subheadline) && (
                        <p className="text-xs md:text-sm text-slate-600 mt-1 font-medium">
                          {editedSubheadline || selectedArticle?.subheadline}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Photo Management Section (Featured Image + Multiple Photo Gallery — Enabled in Both Holding View & Edit Mode) */}
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <ImageIcon className="w-4 h-4 text-red-600" />
                        <h4 className="text-xs font-bold text-slate-800">
                          फोटो प्रबंधन व प्लेसमेंट
                        </h4>
                        {isSavingQuickPhoto && (
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                            सहेजा जा रहा है...
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setShowPresetPicker(!showPresetPicker)}
                          className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 px-2 py-1 bg-indigo-50 border border-indigo-200 rounded-md cursor-pointer"
                        >
                          <Layers className="w-3.5 h-3.5" />
                          <span>म.प्र. प्रेस लाइब्रेरी</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => featuredFileInputRef.current?.click()}
                          className="text-[11px] font-bold text-slate-700 hover:text-slate-900 flex items-center gap-1 px-2.5 py-1 bg-white border border-slate-300 rounded-md shadow-2xs cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5 text-blue-600" />
                          <span>{editedFeaturedImage ? 'कवर फ़ोटो बदलें' : 'कवर फ़ोटो जोड़ें'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowAddGalleryModal(true)}
                          className="text-[11px] font-bold text-white bg-red-600 hover:bg-red-700 flex items-center gap-1 px-2.5 py-1 rounded-md shadow-2xs cursor-pointer"
                        >
                          <PlusCircle className="w-3.5 h-3.5" />
                          <span>+ इनलाइन / गैलरी फ़ोटो</span>
                        </button>
                        <input
                          type="file"
                          ref={featuredFileInputRef}
                          accept="image/*"
                          onChange={handleFeaturedImageUpload}
                          className="hidden"
                        />
                      </div>
                    </div>

                    {/* MP Photo Presets Drawer (Available in Holding View & Edit Mode) */}
                    {showPresetPicker && (
                      <div className="p-3 bg-white border border-indigo-200 rounded-xl space-y-2">
                        <div className="flex items-center justify-between text-xs font-bold text-indigo-950">
                          <span>मध्य प्रदेश प्रेस फोटो लाइब्रेरी (8 थीम्स)</span>
                          <button
                            type="button"
                            onClick={() => setShowPresetPicker(false)}
                            className="text-slate-400 hover:text-slate-600"
                          >
                            ✕
                          </button>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {MP_PHOTO_PRESETS.map((preset, idx) => (
                            <div
                              key={idx}
                              onClick={async () => {
                                setEditedFeaturedImage(preset.url);
                                setEditedImageCaption(preset.label);
                                setEditedImageCredit(preset.credit);
                                setShowPresetPicker(false);
                                if (!isEditing && !isCreatingNew && selectedArticle?.id) {
                                  await persistQuickPhotoChange({
                                    featuredImage: preset.url,
                                    imageUrl: preset.url,
                                    featuredImagePlacement: featuredPlacement,
                                    imageCaption: preset.label,
                                    imageCredit: preset.credit,
                                  });
                                }
                                setDeskNotice({ type: 'success', text: `फोटो चुनी गई: ${preset.label}` });
                              }}
                              className="group border border-slate-200 hover:border-indigo-500 rounded-lg overflow-hidden cursor-pointer transition-all bg-slate-50 hover:bg-indigo-50/30"
                            >
                              <img
                                src={preset.url}
                                alt={preset.label}
                                className="w-full h-16 object-cover group-hover:scale-105 transition-transform"
                              />
                              <p className="text-[10px] font-bold text-slate-700 p-1.5 truncate">
                                {preset.label}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Featured Image Display + Placement Control */}
                    {(isEditing || isCreatingNew) ? (
                      <div className="space-y-2.5">
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={editedFeaturedImage}
                            onChange={(e) => setEditedFeaturedImage(e.target.value)}
                            placeholder="मुख्य फोटो का वेब URL दर्ज करें (https://...)"
                            className="flex-1 text-xs p-2 border border-slate-300 rounded-lg bg-white"
                          />
                          <select
                            value={featuredPlacement}
                            onChange={(e) => setFeaturedPlacement(e.target.value as PhotoPlacement)}
                            title="मुख्य फोटो खबर में किस स्थान पर दिखे"
                            className="text-xs p-2 border border-indigo-300 rounded-lg bg-indigo-50 font-bold text-indigo-950"
                          >
                            {PHOTO_PLACEMENT_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                📍 {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        {editedFeaturedImage && (
                          <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-950 flex items-center justify-center">
                            <img
                              src={editedFeaturedImage}
                              alt="मुख्य फोटो पूर्वावलोकन"
                              className="w-full h-auto max-h-[540px] object-contain"
                            />
                            <div className="absolute top-2 right-2 flex items-center gap-1.5">
                              <div className="bg-slate-900/80 text-white text-[10px] px-2 py-0.5 rounded backdrop-blur-xs font-semibold">
                                मुख्य फोटो • {PHOTO_PLACEMENT_OPTIONS.find((o) => o.value === featuredPlacement)?.label}
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditedFeaturedImage('');
                                  setDeskNotice({ type: 'success', text: 'मुख्य कवर फ़ोटो हटा दी गई।' });
                                }}
                                title="मुख्य कवर फ़ोटो हटाएं"
                                className="bg-red-600/90 hover:bg-red-700 text-white rounded-full p-1 shadow-xs cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                          <div>
                            <label className="text-[11px] font-bold text-slate-600">फोटो कैप्शन (Caption):</label>
                            <input
                              type="text"
                              value={editedImageCaption}
                              onChange={(e) => setEditedImageCaption(e.target.value)}
                              placeholder="उदा. घटनास्थल पर राहत एवं बचाव कार्य में जुटी प्रशासन की टीम"
                              className="w-full p-1.5 border border-slate-300 rounded bg-white text-xs"
                            />
                          </div>
                          <div>
                            <label className="text-[11px] font-bold text-slate-600">फोटो साभार (Credit):</label>
                            <input
                              type="text"
                              value={editedImageCredit}
                              onChange={(e) => setEditedImageCredit(e.target.value)}
                              placeholder="उदा. बीएनडब्ल्यू विशेष संवाददाता / पीटीआई"
                              className="w-full p-1.5 border border-slate-300 rounded bg-white text-xs"
                            />
                          </div>
                        </div>

                        {/* Extracted Photos from Original Website */}
                        {extractedSourcePhotos.length > 0 && (
                          <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-2">
                            <div className="flex items-center justify-between text-xs font-bold text-emerald-900">
                              <span>🌐 मूल वेबसाइट से प्राप्त फ़ोटो ({extractedSourcePhotos.length}) — 1-क्लिक में चुनें या हटाएं:</span>
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                              {extractedSourcePhotos.map((imgUrl, idx) => (
                                <div key={`${imgUrl}-${idx}`} className="relative bg-white rounded-lg border border-emerald-200 overflow-hidden shadow-2xs flex flex-col">
                                  <img src={imgUrl} alt={`स्रोत फ़ोटो ${idx + 1}`} className="w-full h-20 object-cover" />
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteSourcePhoto(imgUrl)}
                                    title="यह फ़ोटो हटाएं"
                                    aria-label="वेबसाइट फ़ोटो हटाएं"
                                    className="absolute top-1 right-1 bg-red-600/90 hover:bg-red-700 text-white rounded-full p-1 shadow-xs cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                  <div className="p-1 flex items-center gap-1 bg-slate-50 border-t border-slate-100">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditedFeaturedImage(imgUrl);
                                        setDeskNotice({ type: 'success', text: 'मूल वेबसाइट की फ़ोटो को मुख्य कवर फ़ोटो बनाया गया!' });
                                      }}
                                      className="flex-1 text-[10px] font-bold px-1.5 py-0.5 bg-red-600 text-white rounded hover:bg-red-700 cursor-pointer"
                                    >
                                      कवर बनाएं
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (!galleryImages.some((g) => g.url === imgUrl)) {
                                          setGalleryImages((prev) => [
                                            ...prev,
                                            {
                                              id: `src-gal-${Date.now()}-${idx}`,
                                              url: imgUrl,
                                              caption: selectedArticle?.sourceName || 'मूल वेबसाइट फ़ोटो',
                                              credit: selectedArticle?.sourceName || 'वेब स्रोत',
                                              placement: 'AFTER_PARAGRAPH_1',
                                            },
                                          ]);
                                        }
                                      }}
                                      className="flex-1 text-[10px] font-bold px-1.5 py-0.5 bg-indigo-600 text-white rounded hover:bg-indigo-700 cursor-pointer"
                                    >
                                      + गैलरी
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {(editedFeaturedImage || selectedArticle?.featuredImage) ? (
                          <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-950">
                            <img
                              src={editedFeaturedImage || selectedArticle?.featuredImage}
                              alt="ग्राउंड फोटो"
                              className="w-full h-auto max-h-[540px] object-contain mx-auto"
                            />
                            <div className="text-[11px] text-slate-700 bg-slate-50 p-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="truncate">{editedImageCaption || selectedArticle?.imageCaption || 'मुख्य समाचार फ़ोटो'}</span>
                                {(editedImageCredit || selectedArticle?.imageCredit) && (
                                  <span className="text-slate-400 shrink-0">
                                    • साभार: {editedImageCredit || selectedArticle?.imageCredit}
                                  </span>
                                )}
                              </div>
                              <select
                                value={featuredPlacement}
                                onChange={async (e) => {
                                  const nextPlace = e.target.value as PhotoPlacement;
                                  setFeaturedPlacement(nextPlace);
                                  await persistQuickPhotoChange({ featuredImagePlacement: nextPlace });
                                  setDeskNotice({ type: 'success', text: 'मुख्य फ़ोटो स्थान अपडेट कर दिया गया!' });
                                }}
                                className="text-[11px] px-2 py-1 border border-indigo-200 rounded bg-white font-bold text-indigo-900"
                              >
                                {PHOTO_PLACEMENT_OPTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    📍 {opt.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        ) : (
                          <div className="p-4 bg-white border border-dashed border-amber-300 rounded-xl text-center space-y-2">
                            <p className="text-xs font-bold text-amber-800">
                              इस लंबित / होल्डिंग खबर में अभी कोई कवर फ़ोटो नहीं जुड़ी है।
                            </p>
                            <div className="flex flex-wrap items-center justify-center gap-2">
                              <button
                                type="button"
                                onClick={() => featuredFileInputRef.current?.click()}
                                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg cursor-pointer"
                              >
                                📷 अभी फ़ोटो अपलोड करें
                              </button>
                              <button
                                type="button"
                                onClick={() => setShowAddGalleryModal(true)}
                                className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-lg cursor-pointer"
                              >
                                🔗 URL से फ़ोटो जोड़ें
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Multiple Photo Gallery Section with Placement Selection (Works in Holding View & Edit Mode) */}
                    <div className="pt-2 border-t border-slate-200 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                          <ImageIcon className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                          <span>अतिरिक्त / इनलाइन फोटो सेटअप ({galleryImages.length})</span>
                        </span>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {galleryImages.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                if (!isEditing && !isCreatingNew) setIsEditing(true);
                                const cleaned = String(editedContent || '')
                                  .replace(/\n*\[INLINE_IMAGE:[^\]]+\]\n*/g, '\n\n')
                                  .trim();
                                const paras = cleaned.split(/\n{2,}/).filter((p) => p.trim());
                                const out: string[] = [];
                                let gIdx = 0;
                                for (let i = 0; i < paras.length; i++) {
                                  out.push(paras[i]);
                                  if ((i + 1) % 2 === 0 && gIdx < galleryImages.length) {
                                    const g = galleryImages[gIdx++];
                                    out.push(`[INLINE_IMAGE:${g.url}|${g.caption || 'संबंधित दृश्य'}|MID_BODY|${g.credit || 'बीएनडब्ल्यू न्यूज़ डेस्क'}]`);
                                  }
                                }
                                while (gIdx < galleryImages.length) {
                                  const g = galleryImages[gIdx++];
                                  out.push(`[INLINE_IMAGE:${g.url}|${g.caption || 'संबंधित दृश्य'}|END_GALLERY|${g.credit || 'बीएनडब्ल्यू न्यूज़ डेस्क'}]`);
                                }
                                setEditedContent(out.join('\n\n'));
                                setDeskNotice({
                                  type: 'success',
                                  text: `✅ ${galleryImages.length} अतिरिक्त फ़ोटो हर 2 पैराग्राफ के बाद ऑटो-सेट कर दी गई हैं!`,
                                });
                              }}
                              className="text-[11px] font-bold text-indigo-700 hover:text-indigo-900 bg-indigo-50 border border-indigo-200 px-2.5 py-1 rounded-lg flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                              title="सभी अतिरिक्त फ़ोटो को हर 2 पैराग्राफ के बाद क्रम से जोड़ें"
                            >
                              <Sparkles className="w-3.5 h-3.5 shrink-0" />
                              <span>हर 2 पैरा के बाद ऑटो लगाएँ</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setShowAddGalleryModal(true)}
                            className="text-[11px] font-bold text-red-600 hover:text-red-700 bg-red-50 border border-red-200 px-2.5 py-1 rounded-lg flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <PlusCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>नई फ़ोटो जोड़ें</span>
                          </button>
                        </div>
                      </div>

                      {galleryImages.length > 0 ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                          {galleryImages.map((img) => (
                            <div
                              key={img.id}
                              className="relative group rounded-xl overflow-hidden border border-slate-200 bg-white flex flex-col"
                            >
                              <img
                                src={img.url}
                                alt={img.caption || 'गैलरी फोटो'}
                                className="w-full h-24 object-cover"
                              />
                              <button
                                type="button"
                                onClick={() => handleRemoveGalleryPhoto(img.id)}
                                title="फोटो हटाएं"
                                className="absolute top-1.5 right-1.5 bg-red-600/90 text-white rounded-full p-1 hover:bg-red-700 shadow-xs cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                              <div className="p-2 space-y-1.5 bg-slate-50 border-t border-slate-100 flex-1 flex flex-col justify-between">
                                {img.caption && (
                                  <p className="text-[10px] font-semibold text-slate-700 truncate">
                                    {img.caption}
                                  </p>
                                )}
                                <select
                                  value={img.placement || 'END_GALLERY'}
                                  onChange={(e) =>
                                    handleUpdateGalleryPlacement(img.id, e.target.value as PhotoPlacement)
                                  }
                                  className="w-full text-[10px] p-1 border border-slate-300 rounded bg-white font-bold text-slate-800"
                                >
                                  {PHOTO_PLACEMENT_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                      📍 {opt.label}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() =>
                                    insertInlineImageMarker(
                                      img.url,
                                      img.caption || 'संबंधित दृश्य',
                                      img.placement || 'MID_BODY',
                                      img.credit || ''
                                    )
                                  }
                                  className="w-full py-1 px-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-[10px] font-bold cursor-pointer"
                                >
                                  📝 टेक्स्ट में यहां डालें
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-[11px] text-slate-500 italic">
                          खबर के शीर्षक, उप-शीर्षक या पैराग्राफ के बीच में फोटो सेट करने हेतु "+ इनलाइन / गैलरी फ़ोटो" पर क्लिक करें।
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Article Body Content (Display or Edit) */}
                  {(isEditing || isCreatingNew) ? (
                    <div className="space-y-3">
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                            <FileText className="w-3.5 h-3.5 text-blue-600" />
                            <span>संपादित खबर विवरण *</span>
                          </label>
                          <span className="text-[10px] text-slate-400 font-mono">
                            {editedContent.length} अक्षर | ~{editedContent.split(/\s+/).filter(Boolean).length} शब्द
                          </span>
                        </div>

                        {/* Rich Formatting Toolbar */}
                        <div className="flex flex-wrap items-center gap-1 p-1.5 bg-slate-100 border border-slate-300 rounded-t-lg text-slate-700 text-xs">
                          <button
                            type="button"
                            onClick={() => insertFormatting('**', '**')}
                            className="p-1.5 hover:bg-white rounded font-bold hover:text-slate-900"
                            title="बोल्ड करें"
                          >
                            <Bold className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => insertFormatting('## ', '')}
                            className="px-2 py-1 hover:bg-white rounded font-bold text-xs"
                            title="मुख्य उप-शीर्षक (H2)"
                          >
                            <Heading2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => insertFormatting('### ', '')}
                            className="px-2 py-1 hover:bg-white rounded font-bold text-xs"
                            title="खंड शीर्षक (H3)"
                          >
                            <Heading3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => insertFormatting('\n- ', '')}
                            className="p-1.5 hover:bg-white rounded hover:text-slate-900"
                            title="बुलेट सूची"
                          >
                            <List className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => insertFormatting('\n> ', '')}
                            className="p-1.5 hover:bg-white rounded hover:text-slate-900"
                            title="उद्धरण (Quote)"
                          >
                            <Quote className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => insertFormatting('\n> **प्रशासनिक पक्ष:** ', '')}
                            className="px-2 py-0.5 bg-white border border-slate-200 rounded font-bold text-[11px] text-indigo-700 hover:bg-indigo-50"
                            title="प्रशासनिक बयान बॉक्स"
                          >
                            + प्रशासनिक बयान
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowAddGalleryModal(true)}
                            className="px-2 py-0.5 bg-red-50 border border-red-200 rounded font-bold text-[11px] text-red-700 hover:bg-red-100 flex items-center gap-1"
                            title="टेक्स्ट के बीच इनलाइन फ़ोटो जोड़ें"
                          >
                            <ImageIcon className="w-3 h-3" />
                            <span>+ इनलाइन फ़ोटो डालें</span>
                          </button>
                        </div>

                        <textarea
                          id="newsroom-content-editor"
                          value={editedContent}
                          onChange={(e) => setEditedContent(e.target.value)}
                          rows={10}
                          placeholder="खबर का विस्तृत विवरण यहां लिखें... (पैराग्राफ, प्रत्यक्षदर्शियों के बयान, प्रशासनिक प्रतिक्रिया आदि)"
                          className="w-full text-xs md:text-sm p-3 border border-t-0 border-blue-400 rounded-b-lg bg-blue-50/15 leading-relaxed font-sans focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                        />
                      </div>

                      {/* Official Statement Field */}
                      <div className="p-3 bg-amber-50/60 rounded-xl border border-amber-200 space-y-1">
                        <label className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
                          <span>प्रशासनिक / अधिकृत पक्ष:</span>
                        </label>
                        <input
                          type="text"
                          value={editedOfficialStatement}
                          onChange={(e) => setEditedOfficialStatement(e.target.value)}
                          placeholder="उदा. कलेक्टर: 'मामले की मजिस्ट्रियल जांच के आदेश दे दिए गए हैं और पीड़ितों को मुआवजा वितरित किया जा रहा है...'"
                          className="w-full text-xs p-2 border border-amber-300 rounded-lg bg-white"
                        />
                      </div>

                      {/* Tags, Hashtags & SEO Metadata */}
                      <div className="p-3.5 bg-indigo-50/50 rounded-xl border border-indigo-200 space-y-2.5">
                        <span className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
                          <Tag className="w-3.5 h-3.5 text-indigo-600" />
                          <span>टैग्स, #हैशटैग और SEO मेटाडेटा:</span>
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                          <div>
                            <label className="text-[11px] font-bold text-slate-700 block mb-0.5">समाचार टैग्स (कॉमा से अलग):</label>
                            <textarea
                              rows={2}
                              value={editedTags}
                              onChange={(e) => setEditedTags(e.target.value)}
                              placeholder="उदा. भोपाल, विकास कार्य, मध्य प्रदेश"
                              className="w-full p-2 border border-indigo-300 rounded-lg bg-white text-xs font-medium leading-relaxed resize-y"
                            />
                          </div>
                          <div>
                            <label className="text-[11px] font-bold text-slate-700 flex items-center gap-1 mb-0.5">
                              <Hash className="w-3 h-3 text-red-600" />
                              <span>हैशटैग्स (स्पेस से अलग):</span>
                            </label>
                            <textarea
                              rows={2}
                              value={editedHashtags}
                              onChange={(e) => setEditedHashtags(e.target.value)}
                              placeholder="उदा. #MadhyaPradesh #BreakingNewsWala #MPNews"
                              className="w-full p-2 border border-indigo-300 rounded-lg bg-white text-xs font-mono leading-relaxed resize-y"
                            />
                            <div className="flex flex-wrap gap-1 mt-1">
                              {['#BreakingNewsWala', '#MPNews', '#MadhyaPradesh', `#${(editedDistrict && editedDistrict !== 'NONE' ? editedDistrict : 'Bhopal').replace(/\s+/g, '')}`].map((hTag) => (
                                <button
                                  key={hTag}
                                  type="button"
                                  onClick={() => {
                                    if (!editedHashtags.includes(hTag)) {
                                      setEditedHashtags((prev) => `${prev.trim()} ${hTag}`.trim());
                                    }
                                  }}
                                  className="text-[10px] px-1.5 py-0.5 bg-white hover:bg-indigo-100 border border-indigo-200 text-indigo-700 rounded font-bold cursor-pointer"
                                >
                                  +{hTag}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                          <div>
                            <label className="text-[11px] font-bold text-slate-600 block mb-0.5">SEO टाइटल:</label>
                            <textarea
                              rows={2}
                              value={editedSeoTitle}
                              onChange={(e) => setEditedSeoTitle(e.target.value)}
                              placeholder="गूगल सर्च के लिए अनुकूलित शीर्षक"
                              className="w-full p-1.5 border border-slate-300 rounded bg-white text-xs leading-relaxed resize-y"
                            />
                          </div>
                          <div>
                            <label className="text-[11px] font-bold text-slate-600 block mb-0.5">मेटा विवरण:</label>
                            <textarea
                              rows={2}
                              value={editedSeoDesc}
                              onChange={(e) => setEditedSeoDesc(e.target.value)}
                              placeholder="सोशल मीडिया शेयरिंग व गूगल सर्च परिणाम हेतु विवरण"
                              className="w-full p-1.5 border border-slate-300 rounded bg-white text-xs leading-relaxed resize-y"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs md:text-sm text-slate-800 whitespace-pre-line leading-relaxed max-h-72 overflow-y-auto">
                        {editedContent || selectedArticle?.content}
                      </div>

                      {/* Tags & Hashtags Preview Chips */}
                      <div className="flex flex-wrap items-center gap-1.5 px-1">
                        {editedTags
                          .split(',')
                          .map((t) => t.trim())
                          .filter(Boolean)
                          .map((t, i) => (
                            <span key={`tag-${i}`} className="px-2 py-0.5 bg-slate-100 text-slate-700 border border-slate-200 rounded text-[11px] font-semibold">
                              🏷️ {t}
                            </span>
                          ))}
                        {editedHashtags
                          .split(/[\s,]+/)
                          .map((h) => h.trim())
                          .filter(Boolean)
                          .map((h, i) => (
                            <span key={`hash-${i}`} className="px-2 py-0.5 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded text-[11px] font-bold">
                              {h.startsWith('#') ? h : `#${h}`}
                            </span>
                          ))}
                      </div>
                    </div>
                  )}

                  {/* Scheduled Alert Notice if set */}
                  {selectedArticle?.scheduledAt && (
                    <div className="p-2.5 bg-indigo-50 border border-indigo-200 rounded-lg text-xs flex items-center gap-2 text-indigo-900 font-medium">
                      <Clock className="w-4 h-4 text-indigo-600 shrink-0" />
                      <span>
                        प्रकाशन हेतु निर्धारित समय: <strong>{new Date(selectedArticle.scheduledAt).toLocaleString('hi-IN')}</strong>
                      </span>
                    </div>
                  )}

                  {/* AI 10-Point Fact Check Audit Action */}
                  <div className="p-3.5 sm:p-4 bg-gradient-to-r from-purple-50 to-indigo-50 border border-indigo-200 rounded-xl space-y-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-bold text-indigo-950">
                        <Sparkles className="w-4 h-4 text-indigo-600 shrink-0" />
                        <span>एआई 10-बिंदु संपादकीय फैक्ट-चेक ऑडिटर</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleRunAiAudit}
                        disabled={isAiAuditing}
                        className="w-full sm:w-auto px-4 py-2 sm:py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition-colors shadow-2xs whitespace-nowrap cursor-pointer"
                      >
                        {isAiAuditing ? 'विश्लेषण चल रहा है...' : 'जांच शुरू करें'}
                      </button>
                    </div>

                    {factCheckResult && (
                      <div className="mt-2 pt-2 border-t border-indigo-200 space-y-2 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-indigo-900">
                            सत्यापन स्कोर: {factCheckResult.score}/100
                          </span>
                          <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded">
                            {factCheckResult.credibilityRating}
                          </span>
                        </div>

                        <p className="text-slate-700 italic bg-white/90 p-2.5 rounded border border-indigo-100">
                          "{factCheckResult.editorialRemarksHindi}"
                        </p>

                        <div className="space-y-1">
                          {factCheckResult.checklist.map((item, idx) => (
                            <div key={idx} className="flex items-start gap-1.5 text-[11px]">
                              {item.status === 'PASSED' ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                              ) : (
                                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                              )}
                              <div>
                                <span className="font-bold text-slate-800">{item.pointName}:</span>{' '}
                                <span className="text-slate-600">{item.commentHindi}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Revision History Display */}
                  {selectedArticle?.revisionHistory && selectedArticle.revisionHistory.length > 0 && (
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                        <History className="w-3.5 h-3.5 text-slate-500" />
                        <span>संशोधन इतिहास (Revision Audit Trail - v{selectedArticle.version || 1}):</span>
                      </div>
                      <div className="space-y-1.5 max-h-36 overflow-y-auto text-[11px]">
                        {selectedArticle.revisionHistory.map((rev, idx) => (
                          <div key={idx} className="p-2 bg-white rounded border border-slate-100 text-slate-600 flex flex-col gap-0.5">
                            <div className="flex items-center justify-between font-semibold text-slate-700">
                              <span>कार्रवाई: {rev.action}</span>
                              <span className="text-[10px] text-slate-400">
                                {new Date(rev.timestamp).toLocaleString('hi-IN')}
                              </span>
                            </div>
                            {rev.editorName && <span>संपादक: {rev.editorName}</span>}
                            {rev.comments && <span className="italic text-slate-500">"{rev.comments}"</span>}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Editorial Actions Footer Bar */}
                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                    {isCreatingNew ? (
                      <>
                        <button
                          type="button"
                          onClick={handleCancelNewArticle}
                          className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition-colors"
                        >
                          रद्द करें
                        </button>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleSaveOrPublishNew('DRAFT')}
                            className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-bold transition-colors"
                          >
                            ड्राफ्ट सहेजें
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveOrPublishNew('PENDING_REVIEW')}
                            className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold transition-colors"
                          >
                            समीक्षा कतार में भेजें
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveOrPublishNew('PUBLISHED')}
                            className="flex items-center gap-1.5 px-5 py-2.5 bg-[#ED1727] hover:bg-red-700 text-white rounded-lg text-xs font-bold shadow-xs transition-colors"
                          >
                            <CheckCircle className="w-4 h-4" />
                            <span>स्वीकृत कर तुरंत लाइव प्रकाशित करें</span>
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="flex flex-wrap items-center gap-2">
                          {selectedArticle?.status === 'PUBLISHED' ? (
                            <>
                              {onMoveToDraft && (
                                <button
                                  type="button"
                                  onClick={() => handleMoveSelectedToDraft('DRAFT')}
                                  className="flex items-center gap-1 px-3 py-2 bg-amber-50 border border-amber-300 hover:bg-amber-100 text-amber-900 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  <span>ड्राफ्ट में भेजें</span>
                                </button>
                              )}
                              {onDeleteArticle && (
                                <button
                                  type="button"
                                  onClick={handleDeleteSelectedArticle}
                                  className="flex items-center gap-1 px-3 py-2 bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>डिलीट करें</span>
                                </button>
                              )}
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => setShowRevisionModal(true)}
                                className="flex items-center gap-1 px-3 py-2 bg-amber-50 border border-amber-300 hover:bg-amber-100 text-amber-900 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>संशोधन मांगें</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => setShowRejectModal(true)}
                                className="flex items-center gap-1 px-3 py-2 bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>अस्वीकृत करें</span>
                              </button>

                              {onDeleteArticle && (
                                <button
                                  type="button"
                                  onClick={handleDeleteSelectedArticle}
                                  className="flex items-center gap-1 px-3 py-2 bg-slate-100 border border-slate-200 hover:bg-rose-50 hover:text-rose-700 text-slate-600 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>हटाएं</span>
                                </button>
                              )}
                            </>
                          )}
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
                          {isEditing && (
                            <button
                              type="button"
                              onClick={() => setIsEditing(false)}
                              className="w-full sm:w-auto px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
                            >
                              संपादन रद्द
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={handlePublishClick}
                            className={`w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 sm:px-5 py-2.5 rounded-lg text-xs font-bold shadow-xs transition-colors cursor-pointer ${
                              selectedArticle?.status === 'PUBLISHED'
                                ? 'bg-blue-600 hover:bg-blue-700 text-white'
                                : 'bg-[#ED1727] hover:bg-red-700 text-white'
                            }`}
                          >
                            <CheckCircle className="w-4 h-4 shrink-0" />
                            <span>
                              {selectedArticle?.status === 'PUBLISHED'
                                ? isEditing
                                  ? 'लाइव अपडेट सहेजें'
                                  : 'प्रकाशित खबर रीएडिट करें →'
                                : isEditing
                                ? 'क्रॉस-चेक पूर्ण — लाइव प्रकाशित करें'
                                : 'संपादित कर लाइव प्रकाशित करें →'}
                            </span>
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="lg:col-span-8 bg-white p-12 rounded-2xl border border-slate-200 text-center space-y-3">
                <FileText className="w-12 h-12 text-slate-300 mx-auto" />
                <h3 className="text-base font-bold text-slate-700">कोई स्टोरी चयनित नहीं है</h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  समीक्षा या संपादन हेतु बाईं कतार से किसी खबर का चयन करें या ऊपर '+ नया समाचार जोड़ें' पर क्लिक करें।
                </p>
                <button
                  type="button"
                  onClick={handleStartNewArticle}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#ED1727] hover:bg-red-700 text-white rounded-lg text-xs font-bold shadow-xs transition-colors"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>+ नया समाचार जोड़ें</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* MODAL 1: Revision Request */}
      {showRevisionModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-5 space-y-4 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                <RotateCcw className="w-4 h-4 text-amber-600" />
                <span>संवाददाता से संशोधन मांगें</span>
              </h3>
              <button onClick={() => setShowRevisionModal(false)} className="text-slate-400 hover:text-slate-600">
                ✕
              </button>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                संशोधन निर्देश / अपेक्षित सुधार:
              </label>
              <textarea
                value={revisionComments}
                onChange={(e) => setRevisionComments(e.target.value)}
                rows={3}
                placeholder="उदा. कृपया तहसीलदार का पक्ष शामिल करें या बयान की पुष्टि करें..."
                className="w-full text-xs p-2.5 border border-slate-300 rounded-lg bg-slate-50"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowRevisionModal(false)}
                className="px-3 py-1.5 text-xs text-slate-600 font-semibold"
              >
                रद्द करें
              </button>
              <button
                type="button"
                onClick={handleRevisionSubmit}
                className="px-4 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-lg shadow-xs"
              >
                संशोधन हेतु भेजें
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Reject with Mandatory Reason Code */}
      {showRejectModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-5 space-y-4 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="font-bold text-sm text-rose-700 flex items-center gap-1.5">
                <XCircle className="w-4 h-4 text-rose-600" />
                <span>स्टोरी अस्वीकृत करें (अनिवार्य कारण)</span>
              </h3>
              <button onClick={() => setShowRejectModal(false)} className="text-slate-400 hover:text-slate-600">
                ✕
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                अस्वीकृति का प्राथमिक कारण (Reason Code):
              </label>
              <select
                value={rejectReasonCode}
                onChange={(e) => setRejectReasonCode(e.target.value)}
                className="w-full text-xs p-2 border border-slate-300 rounded-lg bg-white font-medium"
              >
                {REJECTION_REASONS.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.labelHindi}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                विस्तृत संपादकीय टिप्पणी:
              </label>
              <textarea
                value={rejectExplanation}
                onChange={(e) => setRejectExplanation(e.target.value)}
                rows={3}
                placeholder="उदा. रिपोर्ट में दूसरे पक्ष का कोई संदर्भ नहीं है तथा दावा अपुष्ट है..."
                className="w-full text-xs p-2.5 border border-slate-300 rounded-lg bg-slate-50"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowRejectModal(false)}
                className="px-3 py-1.5 text-xs text-slate-600 font-semibold"
              >
                रद्द करें
              </button>
              <button
                type="button"
                onClick={handleRejectSubmit}
                className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg shadow-xs"
              >
                अस्वीकृत करें
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: Schedule Publication */}
      {showScheduleModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-sm w-full p-5 space-y-4 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-indigo-600" />
                <span>प्रकाशन शेड्यूल करें</span>
              </h3>
              <button onClick={() => setShowScheduleModal(false)} className="text-slate-400 hover:text-slate-600">
                ✕
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                प्रकाशन का दिनांक व समय:
              </label>
              <input
                type="datetime-local"
                value={scheduledDateTime}
                onChange={(e) => setScheduledDateTime(e.target.value)}
                className="w-full text-xs p-2.5 border border-slate-300 rounded-lg bg-white"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowScheduleModal(false)}
                className="px-3 py-1.5 text-xs text-slate-600 font-semibold"
              >
                रद्द करें
              </button>
              <button
                type="button"
                onClick={handleScheduleSubmit}
                disabled={!scheduledDateTime}
                className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg shadow-xs disabled:opacity-50"
              >
                शेड्यूल सुरक्षित करें
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: Reassign Article */}
      {showReassignModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-sm w-full p-5 space-y-4 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-blue-600" />
                <span>स्टोरी अन्य डेस्क संपादक को सौंपें</span>
              </h3>
              <button onClick={() => setShowReassignModal(false)} className="text-slate-400 hover:text-slate-600">
                ✕
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                डेस्क संपादक चुनें:
              </label>
              <select
                value={targetEditorId}
                onChange={(e) => setTargetEditorId(e.target.value)}
                className="w-full text-xs p-2.5 border border-slate-300 rounded-lg bg-white"
              >
                <option value="">-- संपादक का चयन करें --</option>
                <option value="usr-desk-chief">मुख्य संपादक (Chief Desk)</option>
                <option value="usr-desk-bhopal">भोपाल डेस्क इंचार्ज</option>
                <option value="usr-desk-indore">इंदौर डेस्क इंचार्ज</option>
                <option value="usr-desk-crime">अपराध डेस्क सब-एडिटर</option>
                {reporters.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.assignedDistricts?.join(', ') || 'स्टाफ'})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowReassignModal(false)}
                className="px-3 py-1.5 text-xs text-slate-600 font-semibold"
              >
                रद्द करें
              </button>
              <button
                type="button"
                onClick={handleReassignSubmit}
                disabled={!targetEditorId}
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-xs disabled:opacity-50"
              >
                असाइन करें
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 5: Internal Editorial Note */}
      {showNotesModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-5 space-y-4 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4 text-emerald-600" />
                <span>आंतरिक संपादकीय टिप्पणी जोड़ें (Internal Desk Note)</span>
              </h3>
              <button onClick={() => setShowNotesModal(false)} className="text-slate-400 hover:text-slate-600">
                ✕
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                गोपनीय डेस्क टिप्पणी (यह जनता या पाठक को नहीं दिखेगी):
              </label>
              <textarea
                value={internalNoteText}
                onChange={(e) => setInternalNoteText(e.target.value)}
                rows={3}
                placeholder="उदा. रिपोर्टर ने फोन पर पुष्टि की है कि फुटेज शाम 5 बजे तक उपलब्ध हो जाएगी..."
                className="w-full text-xs p-2.5 border border-slate-300 rounded-lg bg-slate-50"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNotesModal(false)}
                className="px-3 py-1.5 text-xs text-slate-600 font-semibold"
              >
                रद्द करें
              </button>
              <button
                type="button"
                onClick={handleSaveNotesSubmit}
                disabled={!internalNoteText.trim()}
                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-xs disabled:opacity-50"
              >
                टिप्पणी सहेजें
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 6: Broadcast Breaking Alert */}
      {showBroadcastModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-5 space-y-4 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center gap-2 text-red-600 font-bold text-sm">
                <Radio className="w-5 h-5 animate-spin" />
                <span>राज्यव्यापी ब्रेकिंग अलर्ट जारी करें</span>
              </div>
              <button onClick={() => setShowBroadcastModal(false)} className="text-slate-400 hover:text-slate-600">
                ✕
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                प्रसारण क्षेत्र (Target Coverage):
              </label>
              <select
                value={broadcastDistrict}
                onChange={(e) => setBroadcastDistrict(e.target.value)}
                className="w-full text-xs p-2 border border-slate-300 rounded-lg bg-white"
              >
                <option value="पूरा मध्य प्रदेश">पूरा मध्य प्रदेश (समस्त 55 जिले)</option>
                <option value="भोपाल संभाग">भोपाल संभाग</option>
                <option value="इंदौर संभाग">इंदौर संभाग</option>
                <option value="ग्वालियर-चंबल">ग्वालियर-चंबल संभाग</option>
                <option value="महाकोशल व विंध्य">महाकोशल व विंध्य संभाग</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                ब्रेकिंग अलर्ट का शीर्षक (Short Push Headline) *
              </label>
              <input
                type="text"
                value={broadcastHeadline}
                onChange={(e) => setBroadcastHeadline(e.target.value)}
                placeholder="उदा. बड़ी खबर: मध्य प्रदेश में मौसम विभाग का भारी बारिश का रेड अलर्ट..."
                className="w-full text-xs font-bold p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-red-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowBroadcastModal(false)}
                className="px-3 py-1.5 text-xs text-slate-600 font-semibold"
              >
                रद्द करें
              </button>
              <button
                type="button"
                onClick={handleTriggerBroadcast}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-lg shadow-sm"
              >
                🚨 अलर्ट प्रसारित करें
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DRAWER: Reporter Directory & Performance */}
      {showReporterDrawer && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex justify-end">
          <div className="bg-white w-full max-w-lg h-full overflow-y-auto p-5 space-y-4 shadow-2xl border-l border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-blue-600" />
                <h3 className="font-bold text-base text-slate-900">
                  संवाददाता डायरेक्टरी एवं प्रदर्शन
                </h3>
              </div>
              <button
                onClick={() => {
                  setShowReporterDrawer(false);
                  setSelectedReporter(null);
                }}
                className="text-slate-400 hover:text-slate-600 font-bold px-2 py-1"
              >
                ✕
              </button>
            </div>

            {selectedReporter ? (
              <div className="space-y-4">
                <button
                  onClick={() => setSelectedReporter(null)}
                  className="text-xs text-blue-600 font-bold hover:underline flex items-center gap-1"
                >
                  ← समस्त संवाददाताओं की सूची पर लौटें
                </button>

                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-bold text-sm text-slate-900">{selectedReporter.name}</h4>
                      <p className="text-xs text-slate-500">
                        {selectedReporter.assignedDistricts?.join(', ') || selectedReporter.assignedDivision || 'मध्य प्रदेश'}
                      </p>
                    </div>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        selectedReporter.status === 'ACTIVE'
                          ? 'bg-emerald-100 text-emerald-800'
                          : selectedReporter.status === 'SUSPENDED'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {selectedReporter.status || 'ACTIVE'}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="bg-white p-2 rounded border border-slate-200">
                      <div className="font-bold text-slate-900">{selectedReporter.totalStoriesFiled || 0}</div>
                      <div className="text-[10px] text-slate-500">कुल सबमिट</div>
                    </div>
                    <div className="bg-white p-2 rounded border border-slate-200">
                      <div className="font-bold text-emerald-600">{selectedReporter.totalStoriesPublished || 0}</div>
                      <div className="text-[10px] text-slate-500">प्रकाशित</div>
                    </div>
                    <div className="bg-white p-2 rounded border border-slate-200">
                      <div className="font-bold text-blue-600">
                        {selectedReporter.approvalRate ||
                          (selectedReporter.totalStoriesFiled
                            ? Math.round(
                                ((selectedReporter.totalStoriesPublished || 0) /
                                  selectedReporter.totalStoriesFiled) *
                                  100
                              )
                            : 0)}
                        %
                      </div>
                      <div className="text-[10px] text-slate-500">स्वीकृति दर</div>
                    </div>
                  </div>

                  {/* Change Status Buttons */}
                  <div className="space-y-1.5 pt-2 border-t border-slate-200">
                    <span className="text-xs font-bold text-slate-700 block">सत्यापन स्थिति बदलें:</span>
                    <div className="flex flex-wrap gap-2 text-xs">
                      {(['ACTIVE', 'TRAINEE', 'PENDING', 'SUSPENDED'] as const).map((st) => (
                        <button
                          key={st}
                          onClick={() => {
                            if (onUpdateReporterStatus) {
                              onUpdateReporterStatus(selectedReporter.id, st);
                            }
                            setSelectedReporter({ ...selectedReporter, status: st });
                          }}
                          className={`px-2.5 py-1 rounded text-xs font-bold transition-colors ${
                            selectedReporter.status === st
                              ? 'bg-slate-900 text-white'
                              : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Beats Management */}
                  <div className="space-y-1.5 pt-2 border-t border-slate-200">
                    <span className="text-xs font-bold text-slate-700 block">संबद्ध बीट्स / विषय:</span>
                    <div className="flex flex-wrap gap-1 text-xs">
                      {(selectedReporter.beats || ['स्थानीय प्रशासन', 'अपराध']).map((b, idx) => (
                        <span key={idx} className="bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded text-[11px] font-semibold">
                          #{b}
                        </span>
                      ))}
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="text"
                        placeholder="नया बीट जोड़ें (उदा. खेल, विकास)..."
                        value={newBeatInput}
                        onChange={(e) => setNewBeatInput(e.target.value)}
                        className="text-xs p-1.5 border border-slate-300 rounded bg-white flex-1"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newBeatInput.trim()) return;
                          const updated = [...(selectedReporter.beats || []), newBeatInput.trim()];
                          if (onAssignReporterBeats) {
                            onAssignReporterBeats(selectedReporter.id, updated);
                          }
                          setSelectedReporter({ ...selectedReporter, beats: updated });
                          setNewBeatInput('');
                        }}
                        className="px-2.5 py-1.5 bg-blue-600 text-white text-xs font-bold rounded"
                      >
                        जोड़ें
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                {reporters.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-8">कोई संवाददाता रिकॉर्ड नहीं मिला।</p>
                ) : (
                  reporters.map((rep) => (
                    <div
                      key={rep.id}
                      onClick={() => setSelectedReporter(rep)}
                      className="p-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl cursor-pointer transition-colors flex items-center justify-between"
                    >
                      <div>
                        <div className="font-bold text-xs text-slate-900 flex items-center gap-1.5">
                          <span>{rep.name}</span>
                          <span
                            className={`text-[9px] font-bold px-1.5 py-0.2 rounded ${
                              rep.status === 'ACTIVE'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {rep.status || 'ACTIVE'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {rep.assignedDistricts?.join(', ') || 'मध्य प्रदेश'} • {rep.phone}
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      )}
      {/* MODAL 7: Add Gallery Photo */}
      {showAddGalleryModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-5 space-y-4 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-red-600" />
                <span>अतिरिक्त फोटो गैलरी में जोड़ें</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowAddGalleryModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  फोटो URL दर्ज करें:
                </label>
                <input
                  type="text"
                  value={newGalleryUrl}
                  onChange={(e) => setNewGalleryUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full text-xs p-2 border border-slate-300 rounded-lg bg-white"
                />
              </div>

              <div className="text-center text-xs font-semibold text-slate-400">या</div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  कंप्यूटर / डिवाइस से फोटो फ़ाइल अपलोड करें:
                </label>
                <button
                  type="button"
                  onClick={() => galleryFileInputRef.current?.click()}
                  className="w-full py-2 px-3 border border-dashed border-blue-400 bg-blue-50/40 hover:bg-blue-50 text-blue-700 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Upload className="w-4 h-4" />
                  <span>फ़ोटो चुनें</span>
                </button>
                <input
                  type="file"
                  ref={galleryFileInputRef}
                  accept="image/*"
                  onChange={handleGalleryImageUpload}
                  className="hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  फोटो कैप्शन (वैकल्पिक):
                </label>
                <input
                  type="text"
                  value={newGalleryCaption}
                  onChange={(e) => setNewGalleryCaption(e.target.value)}
                  placeholder="उदा. राहत कार्य की अन्य तस्वीर"
                  className="w-full text-xs p-2 border border-slate-300 rounded-lg bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  फोटो साभार / क्रेडिट (वैकल्पिक):
                </label>
                <input
                  type="text"
                  value={newGalleryCredit}
                  onChange={(e) => setNewGalleryCredit(e.target.value)}
                  placeholder="उदा. बीएनडब्ल्यू ब्यूरो"
                  className="w-full text-xs p-2 border border-slate-300 rounded-lg bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  खबर में फोटो का स्थान (Photo Placement):
                </label>
                <select
                  value={newGalleryPlacement}
                  onChange={(e) => setNewGalleryPlacement(e.target.value as PhotoPlacement)}
                  className="w-full text-xs p-2 border border-indigo-300 rounded-lg bg-indigo-50/40 font-bold text-slate-800"
                >
                  {PHOTO_PLACEMENT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      📍 {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowAddGalleryModal(false)}
                className="px-3 py-1.5 text-xs text-slate-600 font-semibold"
              >
                रद्द करें
              </button>
              <button
                type="button"
                onClick={handleAddGalleryUrl}
                disabled={!newGalleryUrl.trim()}
                className="px-4 py-1.5 bg-[#ED1727] hover:bg-red-700 text-white text-xs font-bold rounded-lg shadow-xs disabled:opacity-50"
              >
                गैलरी में जोड़ें
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Source Website Cross-Check & Photo Extractor Popup Modal */}
      {showSourcePopup && selectedArticle && (selectedArticle.sourceUrl || selectedArticle.sourceFeedUrl) && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-5 md:p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <span className="p-2 bg-indigo-100 text-indigo-700 rounded-xl">
                  <Globe className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="font-black text-slate-900 text-base">मूल समाचार वेबसाइट पॉपअप (Source Cross-Check)</h3>
                  <p className="text-xs text-slate-500">
                    {selectedArticle.sourceName || 'RSS / बाह्य समाचार स्रोत'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSourcePopup(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
              <label className="text-[11px] font-bold text-slate-600 block">स्रोत वेबसाइट URL (जिस वेबसाइट से यह खबर आई है):</label>
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={selectedArticle.sourceUrl || selectedArticle.sourceFeedUrl || ''}
                  className="flex-1 p-2 bg-white border border-slate-300 rounded-lg text-xs font-mono text-slate-800"
                />
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(selectedArticle.sourceUrl || selectedArticle.sourceFeedUrl || '');
                    setCopiedSourceUrl(true);
                    setTimeout(() => setCopiedSourceUrl(false), 2000);
                  }}
                  className="px-3 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  {copiedSourceUrl ? <CheckCheck className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedSourceUrl ? 'कॉपी हुआ' : 'लिंक कॉपी'}</span>
                </button>
                <a
                  href={selectedArticle.sourceUrl || selectedArticle.sourceFeedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 bg-[#ED1727] hover:bg-red-700 text-white rounded-lg text-xs font-black flex items-center gap-1.5 shadow-sm"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>सीधे वेबसाइट पर जाएं ↗</span>
                </a>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-800">
                  उस वेबसाइट पर उपलब्ध समाचार फ़ोटो ({extractedSourcePhotos.length}):
                </h4>
                <button
                  type="button"
                  onClick={() => handleFetchSourcePhotos()}
                  disabled={isFetchingSourcePhotos}
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isFetchingSourcePhotos ? 'animate-spin' : ''}`} />
                  <span>{isFetchingSourcePhotos ? 'स्कैन जारी...' : 'वेबसाइट से ताज़ा फ़ोटो स्कैन करें'}</span>
                </button>
              </div>

              {extractedSourcePhotos.length === 0 ? (
                <div className="p-6 bg-slate-50 border border-dashed border-slate-300 rounded-xl text-center text-xs text-slate-500">
                  ऊपर "वेबसाइट से ताज़ा फ़ोटो स्कैन करें" दबाएं या "सीधे वेबसाइट पर जाएं ↗" से मूल पेज पर फ़ोटो देखें।
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-72 overflow-y-auto pr-1">
                  {extractedSourcePhotos.map((imgUrl, idx) => (
                    <div key={`pop-img-${idx}`} className="relative border border-slate-200 rounded-xl overflow-hidden bg-white shadow-2xs flex flex-col">
                      <img src={imgUrl} alt={`स्रोत फ़ोटो ${idx + 1}`} className="w-full h-28 object-cover" />
                      <button
                        type="button"
                        onClick={() => handleDeleteSourcePhoto(imgUrl)}
                        title="फ़ोटो हटाएं"
                        className="absolute top-1.5 right-1.5 bg-red-600/90 hover:bg-red-700 text-white rounded-full p-1 shadow-xs cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                      <div className="p-1.5 flex items-center gap-1 bg-slate-50 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => {
                            setEditedFeaturedImage(imgUrl);
                            if (!isEditing) setIsEditing(true);
                            setShowSourcePopup(false);
                            setDeskNotice({ type: 'success', text: 'स्रोत वेबसाइट से मुख्य कवर फ़ोटो सेट हो गई!' });
                          }}
                          className="flex-1 py-1 bg-red-600 hover:bg-red-700 text-white rounded text-[10px] font-bold cursor-pointer"
                        >
                          कवर फ़ोटो चुनें
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!galleryImages.some((g) => g.url === imgUrl)) {
                              setGalleryImages((prev) => [
                                ...prev,
                                {
                                  id: `pop-gal-${Date.now()}-${idx}`,
                                  url: imgUrl,
                                  caption: selectedArticle.sourceName || 'स्रोत फ़ोटो',
                                  credit: selectedArticle.sourceName || 'मूल वेबसाइट',
                                },
                              ]);
                            }
                            if (!isEditing) setIsEditing(true);
                          }}
                          className="flex-1 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-[10px] font-bold cursor-pointer"
                        >
                          + गैलरी
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <BrandConfirmModal
        isOpen={Boolean(confirmDeleteTarget)}
        title="खबर हटाने की पुष्टि करें"
        message={`क्या आप वाकई "${confirmDeleteTarget?.title || ''}" को समीक्षा कतार से हटाना चाहते हैं?`}
        confirmLabel="हाँ, हटाएं"
        onCancel={() => setConfirmDeleteTarget(null)}
        onConfirm={async () => {
          const target = confirmDeleteTarget;
          setConfirmDeleteTarget(null);
          if (!target || !onDeleteArticle) return;
          try {
            await onDeleteArticle(target.id);
            if (selectedArticleId === target.id) {
              const next = filteredArticles.find((x) => x.id !== target.id);
              setSelectedArticleId(next?.id || '');
            }
            setDeskNotice({ type: 'success', text: '✓ खबर सफलतापूर्वक हटाई गई।' });
          } catch (err: any) {
            setDeskNotice({ type: 'error', text: err?.message || 'खबर हटाने में समस्या आई।' });
          }
        }}
      />
    </div>
  );
};
