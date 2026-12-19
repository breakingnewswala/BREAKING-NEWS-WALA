import React, { useState, useEffect, useMemo } from 'react';
import {
  EpaperEditionDoc,
  EpaperEditionStatus,
  DivisionItem,
  DistrictItem,
  ArticleDetail,
  AppRole,
} from '../../types';
import {
  Newspaper,
  Calendar,
  Grid,
  BookOpen,
  Plus,
  Search,
  Filter,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Layers,
  MapPin,
  Sparkles,
  Layout,
  Megaphone,
  UserCheck,
  Share2,
  ShieldCheck,
} from 'lucide-react';
import { DIVISIONS, DISTRICTS } from '../../data/mockNewsData';
import { EpaperEditionGrid } from './EpaperEditionGrid';
import { EpaperEditionCalendar } from './EpaperEditionCalendar';
import { EpaperCreationWizardModal } from './EpaperCreationWizardModal';
import { EpaperNewsSelectionDesk } from './EpaperNewsSelectionDesk';
import { EpaperTemplateManager } from './EpaperTemplateManager';
import { StepAccordionHeader } from '../common/VerticalStepTabs';
import { EpaperAdManager } from './EpaperAdManager';
import { EpaperReporterWorkspace } from './EpaperReporterWorkspace';
import { EpaperWhatsAppStudio } from './EpaperWhatsAppStudio';
import { EpaperAiNewsroomDesk } from './EpaperAiNewsroomDesk';
import { EpaperQualityDashboard } from './EpaperQualityDashboard';
import { EpaperHeaderTemplateManager } from './EpaperHeaderTemplateManager';
import { EpaperDesignerModal } from '../../screens/EpaperDesignerModal';

export interface EpaperStudioTabProps {
  districts?: DistrictItem[];
  divisions?: DivisionItem[];
  articles: ArticleDetail[];
  pendingArticles?: ArticleDetail[];
  currentRole?: AppRole | string;
  initialAction?: 'create' | 'drafts' | 'published' | 'templates' | 'header_templates' | 'archive';
  onOpenDesigner?: (editionId: string, pageNumber: number) => void;
}

export const EpaperStudioTab: React.FC<EpaperStudioTabProps> = ({
  districts = DISTRICTS,
  divisions = DIVISIONS,
  articles,
  pendingArticles = [],
  currentRole = 'ADMIN',
  initialAction,
  onOpenDesigner,
}) => {
  const [editions, setEditions] = useState<EpaperEditionDoc[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeSubView, setActiveSubView] = useState<'grid' | 'calendar' | 'news_desk' | 'templates' | 'header_templates' | 'ads' | 'reporter_workspace' | 'whatsapp_studio' | 'ai_newsroom' | 'quality_checker' | null>('grid');
  const [selectedEdition, setSelectedEdition] = useState<EpaperEditionDoc | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedDivision, setSelectedDivision] = useState<string>('all');
  const [selectedDistrict, setSelectedDistrict] = useState<string>('all');

  // Modals & Feedback
  const [showWizard, setShowWizard] = useState<boolean>(false);
  const [designerOpen, setDesignerOpen] = useState<boolean>(false);
  const [activeDesignerEditionId, setActiveDesignerEditionId] = useState<string | null>(null);
  const [activeDesignerPageNum, setActiveDesignerPageNum] = useState<number>(1);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Handle external navigation action signals
  useEffect(() => {
    if (initialAction === 'create') {
      setShowWizard(true);
    } else if (initialAction === 'drafts') {
      setSelectedStatus('DRAFT');
      setActiveSubView('grid');
    } else if (initialAction === 'published') {
      setSelectedStatus('PUBLISHED');
      setActiveSubView('grid');
    } else if (initialAction === 'templates') {
      setActiveSubView('templates');
    } else if (initialAction === 'header_templates') {
      setActiveSubView('header_templates');
    } else if (initialAction === 'archive') {
      setSelectedStatus('ARCHIVED');
      setActiveSubView('grid');
    }
  }, [initialAction]);

  const handleOpenDesigner = (editionId: string, pageNumber: number = 1) => {
    setActiveDesignerEditionId(editionId);
    setActiveDesignerPageNum(pageNumber);
    setDesignerOpen(true);
    if (onOpenDesigner) {
      onOpenDesigner(editionId, pageNumber);
    }
  };

  const showNotification = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  };

  // Load all editions from backend (client-side filtered for instant tab switching & accurate metrics)
  const loadEditions = async () => {
    setLoading(true);
    try {
      const { apiClient } = await import('../../services/apiClient');
      const res = await apiClient.epaper.getEditions({
        limit: 100,
      });
      if (res && Array.isArray(res.editions)) {
        setEditions(res.editions);
      } else if (res && Array.isArray(res.items)) {
        setEditions(res.items);
      }
    } catch {
      // In local dev without backend, keep existing
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEditions();
  }, []);

  // Dynamic cascading districts
  const availableDistricts = useMemo(() => {
    if (selectedDivision === 'all') return districts;
    return districts.filter((d) => d.divisionId === selectedDivision);
  }, [districts, selectedDivision]);

  // Client-side search & filtering
  const filteredEditions = useMemo(() => {
    return editions.filter((ed) => {
      if (selectedStatus !== 'all' && ed.status !== selectedStatus) return false;
      if (selectedDivision !== 'all' && ed.divisionId && ed.divisionId !== selectedDivision) return false;
      if (selectedDistrict !== 'all' && ed.districtId && ed.districtId !== selectedDistrict) return false;
      if (selectedDate && ed.publicationDate !== selectedDate) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = ed.title?.toLowerCase().includes(q);
        const matchesCode = ed.editionCode?.toLowerCase().includes(q);
        const matchesDistrict = ed.districtName?.toLowerCase().includes(q);
        return matchesTitle || matchesCode || matchesDistrict;
      }
      return true;
    });
  }, [editions, selectedStatus, selectedDivision, selectedDistrict, selectedDate, searchQuery]);

  // Summary Metrics
  const metrics = useMemo(() => {
    const total = editions.length;
    const published = editions.filter((e) => e.status === 'PUBLISHED').length;
    const draft = editions.filter((e) => e.status === 'DRAFT').length;
    const review = editions.filter((e) => ['EDITORIAL_REVIEW', 'LAYOUT_IN_PROGRESS', 'QUALITY_CHECK'].includes(e.status)).length;
    const archived = editions.filter((e) => e.status === 'ARCHIVED').length;
    const totalPages = editions.reduce((acc, e) => acc + (e.totalPages || 12), 0);
    return { total, published, draft, review, archived, totalPages };
  }, [editions]);

  const handleCreated = (newEdition: EpaperEditionDoc) => {
    setSelectedStatus('all');
    setSelectedDivision('all');
    setSelectedDistrict('all');
    setSelectedDate('');
    setSearchQuery('');
    setEditions((prev) => [newEdition, ...prev.filter((e) => e.id !== newEdition.id)]);
    showNotification(`नया संस्करण "${newEdition.title}" सफलतापूर्वक निर्मित हुआ!`);
    setSelectedEdition(newEdition);
    setActiveSubView('grid');
    loadEditions();
  };

  const handleDeleteEdition = async (editionId: string) => {
    try {
      const { apiClient } = await import('../../services/apiClient');
      await apiClient.epaper.deleteEdition(editionId);
      setEditions((prev) => prev.filter((e) => e.id !== editionId));
      showNotification('संस्करण सफलतापूर्वक हटाया गया।');
    } catch (err: any) {
      showNotification(err.message || 'संस्करण हटाने में त्रुटि हुई।', 'error');
    }
  };

  const handleStatusChange = async (edition: EpaperEditionDoc, nextStatus: EpaperEditionStatus) => {
    try {
      const { apiClient } = await import('../../services/apiClient');
      const updated = await apiClient.epaper.updateEditionStatus(edition.id, nextStatus, edition.version);
      setEditions((prev) => prev.map((e) => (e.id === edition.id ? updated : e)));
      showNotification(`संस्करण स्थिति परिवर्तित: ${nextStatus}`);
    } catch (err: any) {
      showNotification(err.message || 'स्थिति अद्यतन विफल रहा', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Notice */}
      {toast && (
        <div
          className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-between shadow-md transition-all ${
            toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
              : 'bg-red-50 border-red-300 text-red-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600" />
            )}
            <span>{toast.message}</span>
          </div>
          <button onClick={() => setToast(null)} className="text-slate-400 hover:text-slate-600">
            ×
          </button>
        </div>
      )}

      {/* Header Banner & Master Admin Entry Bar (100% Hindi, Mobile-First) */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 rounded-2xl p-4 sm:p-6 text-white shadow-md space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-2 text-blue-300 text-xs font-bold">
              <Newspaper className="w-4 h-4 shrink-0" />
              <span>ई-पेपर प्रबंधन प्रणाली • खबरीदास की कलम व ब्रेकिंग न्यूज़ वाला</span>
            </div>
            <h2 className="text-lg sm:text-xl font-black text-white leading-snug">
              खबरीदास की कलम पूर्ण ई-पेपर एवं व्हाट्सएप संस्करण केंद्र
            </h2>
            <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
              पूर्ण प्रिंट ई-पेपर (जेपीजी व उच्च गुणवत्ता पीडीएफ सहित) केवल <strong>खबरीदास की कलम (साप्ताहिक समाचार पत्र)</strong> के लिए है। <strong>ब्रेकिंग न्यूज़ वाला</strong> केवल एकल खबर व्हाट्सएप संस्करण (4:5, 1:1, 9:16) के रूप में संचालित होगा।
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => loadEditions()}
              className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer shrink-0"
              title="डेटा पुनः लोड करें"
              aria-label="डेटा पुनः लोड करें"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => setShowWizard(true)}
              className="flex-1 sm:flex-initial justify-center px-4 sm:px-5 py-2.5 rounded-xl bg-[#ED1727] hover:bg-red-700 text-white font-extrabold text-xs sm:text-sm flex items-center gap-1.5 shadow-lg transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[3] shrink-0" />
              <span>नया ई-पेपर बनाएँ</span>
            </button>
          </div>
        </div>

        {/* 1-4 Primary Edition Shortcuts as Clean Full-Width / Grid Tabs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs font-bold">
          <button
            type="button"
            onClick={() => {
              setSelectedStatus('DRAFT');
              setActiveSubView('grid');
            }}
            className={`px-3 py-2.5 rounded-xl border flex items-center justify-between transition-all cursor-pointer ${
              selectedStatus === 'DRAFT' && activeSubView === 'grid'
                ? 'bg-blue-600 border-blue-400 text-white shadow-sm'
                : 'bg-white/10 border-white/20 text-slate-100 hover:bg-white/20'
            }`}
          >
            <span className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-white/20 text-[10px] font-black flex items-center justify-center">1</span>
              <span>प्रारूप संस्करण</span>
            </span>
            <span className="px-2 py-0.5 rounded-full bg-black/25 text-[10px] font-black">{metrics.draft}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedStatus('PUBLISHED');
              setActiveSubView('grid');
            }}
            className={`px-3 py-2.5 rounded-xl border flex items-center justify-between transition-all cursor-pointer ${
              selectedStatus === 'PUBLISHED' && activeSubView === 'grid'
                ? 'bg-emerald-600 border-emerald-400 text-white shadow-sm'
                : 'bg-white/10 border-white/20 text-slate-100 hover:bg-white/20'
            }`}
          >
            <span className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-white/20 text-[10px] font-black flex items-center justify-center">2</span>
              <span>प्रकाशित संस्करण</span>
            </span>
            <span className="px-2 py-0.5 rounded-full bg-black/25 text-[10px] font-black">{metrics.published}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubView('templates')}
            className={`px-3 py-2.5 rounded-xl border flex items-center justify-between transition-all cursor-pointer ${
              activeSubView === 'templates'
                ? 'bg-purple-600 border-purple-400 text-white shadow-sm'
                : 'bg-white/10 border-white/20 text-slate-100 hover:bg-white/20'
            }`}
          >
            <span className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-white/20 text-[10px] font-black flex items-center justify-center">3</span>
              <span>टेम्पलेट लाइब्रेरी</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedStatus('ARCHIVED');
              setActiveSubView('grid');
            }}
            className={`px-3 py-2.5 rounded-xl border flex items-center justify-between transition-all cursor-pointer ${
              selectedStatus === 'ARCHIVED' && activeSubView === 'grid'
                ? 'bg-amber-600 border-amber-400 text-white shadow-sm'
                : 'bg-white/10 border-white/20 text-slate-100 hover:bg-white/20'
            }`}
          >
            <span className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-white/20 text-[10px] font-black flex items-center justify-center">4</span>
              <span>संस्करण अभिलेखागार</span>
            </span>
            <span className="px-2 py-0.5 rounded-full bg-black/25 text-[10px] font-black">{metrics.archived}</span>
          </button>
        </div>
      </div>

      {/* Summary Metrics Cards (100% Hindi) */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5">
        <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-2xs">
          <div className="text-[11px] text-slate-600 font-bold">कुल संस्करण</div>
          <div className="text-lg font-black text-slate-900 mt-0.5">{metrics.total}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-2xs">
          <div className="text-[11px] text-emerald-700 font-bold">प्रकाशित</div>
          <div className="text-lg font-black text-emerald-700 mt-0.5">{metrics.published}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-2xs">
          <div className="text-[11px] text-amber-700 font-bold">संपादकीय समीक्षा</div>
          <div className="text-lg font-black text-amber-700 mt-0.5">{metrics.review}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-2xs">
          <div className="text-[11px] text-blue-700 font-bold">प्रारूप</div>
          <div className="text-lg font-black text-blue-700 mt-0.5">{metrics.draft}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-2xs">
          <div className="text-[11px] text-slate-600 font-bold">अभिलेखागार</div>
          <div className="text-lg font-black text-slate-700 mt-0.5">{metrics.archived}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-2xs">
          <div className="text-[11px] text-indigo-700 font-bold">प्रबंधित पृष्ठ</div>
          <div className="text-lg font-black text-indigo-700 mt-0.5">{metrics.totalPages}</div>
        </div>
      </div>

      {/* Main Workspace Navigation & Filter Bar */}
      {activeSubView === 'news_desk' && selectedEdition ? (
        <EpaperNewsSelectionDesk
          edition={selectedEdition}
          articles={articles}
          onBack={() => {
            setActiveSubView('grid');
            loadEditions();
          }}
          onPageUpdated={() => {
            // refresh
          }}
          onOpenDesigner={handleOpenDesigner}
        />
      ) : (
        <div className="space-y-2.5">
          {/* 1. संस्करण ग्रिड */}
          <StepAccordionHeader
            stepNumber={1}
            label="संस्करण ग्रिड"
            subtitle="सभी ई-पेपर संस्करण खोजें व प्रबंधित करें"
            icon={Grid}
            badge={filteredEditions.length}
            accent="indigo"
            isActive={activeSubView === 'grid'}
            onToggle={() => setActiveSubView(activeSubView === 'grid' ? null : 'grid')}
          />
          {activeSubView === 'grid' && (
            <div className="space-y-3">
              {/* Filters */}
              <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-2xs space-y-3">
                <div className="relative">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="शीर्षक, कोड अथवा ज़िला खोजें..."
                  className="w-full text-xs px-3 py-1.5 pl-8 border border-slate-300 rounded-xl focus:ring-1 focus:ring-blue-500"
                />
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
              </div>

              {/* Cascading Filter Bar */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 pt-3 border-t border-slate-100 text-xs">
                {/* Division Filter */}
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">संभाग</label>
                <select
                  value={selectedDivision}
                  onChange={(e) => {
                    setSelectedDivision(e.target.value);
                    setSelectedDistrict('all');
                  }}
                  className="w-full text-xs px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white focus:ring-1 focus:ring-blue-500"
                >
                  <option value="all">सभी संभाग (10 संभाग)</option>
                  {divisions.map((div) => (
                    <option key={div.id} value={div.id}>
                      {div.nameHi || div.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* District Filter */}
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-1">ज़िला</label>
                <select
                  value={selectedDistrict}
                  onChange={(e) => setSelectedDistrict(e.target.value)}
                  className="w-full text-xs px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white focus:ring-1 focus:ring-blue-500"
                >
                  <option value="all">सभी जिले ({availableDistricts.length} जिले)</option>
                  {availableDistricts.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nameHi || d.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Status Filter */}
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-1">स्थिति</label>
                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className="w-full text-xs px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white focus:ring-1 focus:ring-blue-500"
                >
                  <option value="all">सभी स्थितियां</option>
                  <option value="DRAFT">प्रारूप</option>
                  <option value="EDITORIAL_REVIEW">संपादकीय समीक्षा</option>
                  <option value="LAYOUT_IN_PROGRESS">लेआउट प्रगति पर</option>
                  <option value="QUALITY_CHECK">गुणवत्ता जांच</option>
                  <option value="APPROVED">स्वीकृत</option>
                  <option value="PUBLISHED">प्रकाशित</option>
                  <option value="ARCHIVED">अभिलेखागार</option>
                </select>
              </div>

              {/* Date Filter */}
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-1">तिथि</label>
                <div className="flex items-center gap-1">
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="w-full text-xs px-2 py-1.5 border border-slate-300 rounded-lg bg-white focus:ring-1 focus:ring-blue-500"
                  />
                  {selectedDate && (
                    <button
                      onClick={() => setSelectedDate('')}
                      className="text-xs text-slate-400 hover:text-slate-600 px-1"
                      title="तिथि फ़िल्टर हटाएं"
                    >
                      ×
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Sub-view Grid Content */}
              <EpaperEditionGrid
                editions={filteredEditions}
                onOpenNewsDesk={(ed) => {
                  setSelectedEdition(ed);
                  setActiveSubView('news_desk');
                }}
                onOpenDesigner={handleOpenDesigner}
                onOpenQualityChecker={(ed) => {
                  setSelectedEdition(ed);
                  setActiveSubView('quality_checker');
                }}
                onDeleteEdition={handleDeleteEdition}
                onStatusChange={handleStatusChange}
                onCreateNew={() => setShowWizard(true)}
                currentRole={currentRole}
                loading={loading}
              />
            </div>
          )}

          {/* 2. प्रकाशन कैलेंडर */}
          <StepAccordionHeader
            stepNumber={2}
            label="प्रकाशन कैलेंडर"
            icon={Calendar}
            accent="indigo"
            isActive={activeSubView === 'calendar'}
            onToggle={() => setActiveSubView(activeSubView === 'calendar' ? null : 'calendar')}
          />
          {activeSubView === 'calendar' && (
            <EpaperEditionCalendar
              editions={editions}
              selectedDate={selectedDate || new Date().toISOString().split('T')[0]}
              onSelectDate={(date) => setSelectedDate(date)}
              onOpenNewsDesk={(ed) => {
                setSelectedEdition(ed);
                setActiveSubView('news_desk');
              }}
            />
          )}

          {/* 3. टेम्पलेट प्रबंधक */}
          <StepAccordionHeader
            stepNumber={3}
            label="टेम्पलेट प्रबंधक"
            icon={Layout}
            accent="indigo"
            isActive={activeSubView === 'templates'}
            onToggle={() => setActiveSubView(activeSubView === 'templates' ? null : 'templates')}
          />
          {activeSubView === 'templates' && (
            <EpaperTemplateManager
              onApplyTemplate={(tpl) => {
                if (selectedEdition) {
                  handleOpenDesigner(selectedEdition.id, tpl.pageNumberDefault || 1);
                } else if (editions.length > 0) {
                  handleOpenDesigner(editions[0].id, tpl.pageNumberDefault || 1);
                }
              }}
            />
          )}

          {/* 4. हेडर व फुटर स्टूडियो */}
          <StepAccordionHeader
            stepNumber={4}
            label="हेडर व फुटर स्टूडियो"
            subtitle="श्रेणीवार हेडर, एकल पंक्ति फुटर एवं व्हाट्सएप संस्करण"
            icon={Newspaper}
            accent="red"
            isActive={activeSubView === 'header_templates'}
            onToggle={() => setActiveSubView(activeSubView === 'header_templates' ? null : 'header_templates')}
          />
          {activeSubView === 'header_templates' && (
            <EpaperHeaderTemplateManager
              currentRole={currentRole}
              onSelectHeaderForPage={() => {
                if (selectedEdition) {
                  handleOpenDesigner(selectedEdition.id, 1);
                } else if (editions.length > 0) {
                  handleOpenDesigner(editions[0].id, 1);
                }
              }}
              onApplyToRole={async (tpl, scope) => {
                const targetEdition = selectedEdition || editions[0];
                if (!targetEdition) {
                  showNotification('कृपया पहले कम से कम एक ई-पेपर संस्करण बनाएं।', 'error');
                  return;
                }
                try {
                  const { apiClient } = await import('../../services/apiClient');
                  const pagesRes = await apiClient.epaper.getEditionPages(targetEdition.id);
                  const totalPgs = targetEdition.totalPages || pagesRes.length || 12;
                  const isFooter = tpl.templateKind === 'FOOTER' || tpl.id.startsWith('ftr-');
                  const matchingPages = pagesRes.filter((p) => {
                    const pNum = Number(p.pageNumber || 1);
                    if (scope === 'ALL_PAGES') return true;
                    if (scope === 'FIRST_PAGE' || scope === 'CURRENT_PAGE') return pNum === 1;
                    if (scope === 'LAST_PAGE') return pNum === totalPgs;
                    if (scope === 'INNER_PAGES') return pNum > 1 && pNum < totalPgs;
                    return false;
                  });
                  for (const pg of matchingPages) {
                    await apiClient.epaper.updatePage(pg.id, {
                      version: pg.version,
                      elements: pg.elements,
                      ...(isFooter
                        ? { footerTemplateId: tpl.id, customFooterConfig: tpl }
                        : { headerTemplateId: tpl.id, customHeaderConfig: tpl.config || tpl }),
                    });
                  }
                  showNotification(
                    `"${tpl.nameHi || tpl.name}" सफलतापूर्वक "${targetEdition.title}" के चयनित पृष्ठों पर लागू हुआ!`
                  );
                  loadEditions();
                } catch (err: any) {
                  showNotification(err.message || 'हेडर/फुटर लागू करने में त्रुटि हुई।', 'error');
                }
              }}
            />
          )}

          {/* 5. विज्ञापन एवं क्लासिफाइड */}
          <StepAccordionHeader
            stepNumber={5}
            label="विज्ञापन एवं क्लासिफाइड"
            icon={Megaphone}
            accent="indigo"
            isActive={activeSubView === 'ads'}
            onToggle={() => setActiveSubView(activeSubView === 'ads' ? null : 'ads')}
          />
          {activeSubView === 'ads' && (
            <EpaperAdManager
              editions={editions}
              onPlaceAdOnPage={(ad, editionId, pageNumber) => {
                handleOpenDesigner(editionId, pageNumber);
              }}
            />
          )}

          {/* 6. संवाददाता कार्यक्षेत्र */}
          <StepAccordionHeader
            stepNumber={6}
            label="संवाददाता कार्यक्षेत्र"
            icon={UserCheck}
            accent="indigo"
            isActive={activeSubView === 'reporter_workspace'}
            onToggle={() => setActiveSubView(activeSubView === 'reporter_workspace' ? null : 'reporter_workspace')}
          />
          {activeSubView === 'reporter_workspace' && (
            <EpaperReporterWorkspace
              currentRole={currentRole}
              onOpenReader={(edId, pageNum) => {
                handleOpenDesigner(edId, pageNum);
              }}
              categories={[]}
              districts={districts}
            />
          )}

          {/* 7. व्हाट्सएप संस्करण */}
          <StepAccordionHeader
            stepNumber={7}
            label="व्हाट्सएप संस्करण"
            subtitle="ब्रेकिंग न्यूज़ वाला (मुख्य) व खबरीदास की कलम — 4:5, 1:1, 9:16"
            icon={Share2}
            accent="emerald"
            isActive={activeSubView === 'whatsapp_studio'}
            onToggle={() => setActiveSubView(activeSubView === 'whatsapp_studio' ? null : 'whatsapp_studio')}
          />
          {activeSubView === 'whatsapp_studio' && (
            <EpaperWhatsAppStudio isAdminMode={true} />
          )}

          {/* 8. एआई न्यूज़ रूम */}
          <StepAccordionHeader
            stepNumber={8}
            label="एआई न्यूज़ रूम"
            icon={Sparkles}
            accent="amber"
            isActive={activeSubView === 'ai_newsroom'}
            onToggle={() => setActiveSubView(activeSubView === 'ai_newsroom' ? null : 'ai_newsroom')}
          />
          {activeSubView === 'ai_newsroom' && (
            <EpaperAiNewsroomDesk
              articles={articles}
              editions={editions}
              currentRole={currentRole}
              onOpenDesigner={handleOpenDesigner}
            />
          )}

          {/* 9. गुणवत्ता एवं प्रकाशन */}
          <StepAccordionHeader
            stepNumber={9}
            label="गुणवत्ता एवं प्रकाशन"
            icon={ShieldCheck}
            accent="emerald"
            isActive={activeSubView === 'quality_checker'}
            onToggle={() => setActiveSubView(activeSubView === 'quality_checker' ? null : 'quality_checker')}
          />
          {activeSubView === 'quality_checker' && (
            <EpaperQualityDashboard
              edition={selectedEdition}
              editions={editions}
              currentRole={currentRole}
              onOpenDesigner={handleOpenDesigner}
              onBack={() => {
                setActiveSubView('grid');
                loadEditions();
              }}
              onEditionUpdated={(updated) => {
                setSelectedEdition(updated);
                loadEditions();
              }}
            />
          )}
        </div>
      )}

      {/* Creation Wizard Modal */}
      <EpaperCreationWizardModal
        isOpen={showWizard}
        onClose={() => setShowWizard(false)}
        onCreated={handleCreated}
        divisions={divisions}
        districts={districts}
      />

      {/* 3-Panel Page Designer Modal */}
      {designerOpen && activeDesignerEditionId && (
        <EpaperDesignerModal
          isOpen={designerOpen}
          editionId={activeDesignerEditionId}
          initialPageNumber={activeDesignerPageNum}
          articles={articles}
          onClose={() => {
            setDesignerOpen(false);
            loadEditions();
          }}
          onPageSaved={() => {
            loadEditions();
          }}
          currentRole={currentRole}
        />
      )}
    </div>
  );
};
