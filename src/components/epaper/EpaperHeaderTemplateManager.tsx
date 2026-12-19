import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  EpaperHeaderTemplateDoc,
  EpaperHeaderElement,
  EpaperBrandKey,
  EpaperHeaderCategory,
  AppRole,
} from '../../types';
import { DEFAULT_HEADER_TEMPLATES } from '../../data/defaultHeaderTemplates';
import { apiClient } from '../../services/apiClient';
import { WhatsAppEditionQuickPanel } from './WhatsAppEditionQuickPanel';
import {
  Newspaper,
  Layout,
  Plus,
  Search,
  CheckCircle2,
  AlertCircle,
  Copy,
  Trash2,
  Edit3,
  Check,
  X,
  Shield,
  ArrowUp,
  ArrowDown,
  Palette,
  RefreshCw,
  MessageSquareShare,
  Ruler,
} from 'lucide-react';

export interface EpaperHeaderTemplateManagerProps {
  currentRole?: AppRole | string;
  onSelectHeaderForPage?: (template: EpaperHeaderTemplateDoc) => void;
  onApplyToRole?: (
    template: EpaperHeaderTemplateDoc,
    scope: 'CURRENT_PAGE' | 'FIRST_PAGE' | 'INNER_PAGES' | 'LAST_PAGE' | 'ALL_PAGES'
  ) => void;
  initialKind?: 'all' | 'HEADER' | 'FOOTER' | 'WHATSAPP';
  isModal?: boolean;
  onClose?: () => void;
}

const STYLE_LABELS_HI: Record<string, string> = {
  CLASSIC: 'पारंपरिक',
  MODERN: 'आधुनिक',
  MINIMAL: 'न्यूनतम',
  BOLD: 'बोल्ड',
  SPECIAL: 'विशेषांक',
  CUSTOM: 'कस्टम',
};

const ROLE_LABELS_HI: Record<string, string> = {
  FIRST_PAGE: 'प्रथम पृष्ठ',
  INNER_PAGES: 'आंतरिक पृष्ठ',
  LAST_PAGE: 'अंतिम पृष्ठ',
  WHATSAPP: 'व्हाट्सएप कार्ड',
  ALL: 'सभी पृष्ठ',
};

const BRAND_LABELS_HI: Record<string, string> = {
  KHABRIDAS: 'खबरीदास की कलम',
  BNW: 'ब्रेकिंग न्यूज़ वाला',
  SHARED: 'साझा उपयोग',
};

const CATEGORY_LABELS_HI: Record<string, string> = {
  MASTHEAD: 'मुख्य मास्टहेड',
  BUSINESS: 'व्यापार / बिज़नेस',
  GOVERNANCE: 'शासन-प्रशासन',
  CITY: 'शहर / जिला',
  DIVISION: 'संभाग विशेष',
  DHARMA_SAMAJ: 'धर्म-समाज-संस्था',
  YUVA_SHIKSHA: 'युवा-शिक्षा-अलर्ट',
  SPORTS: 'खेल संसार',
  EDITORIAL: 'संपादकीय व विचार',
  SPECIAL: 'विशेषांक',
  IMPRINT_SINGLE: 'एकल पंक्ति इम्प्रिंट',
  WHATSAPP: 'व्हाट्सएप संस्करण',
  CUSTOM: 'कस्टम',
};

const ELEMENT_TYPE_LABELS_HI: Record<string, string> = {
  NEWSPAPER_NAME: 'अखबार का नाम',
  LOGO: 'लोगो प्रतीक',
  EDITION_NAME: 'संस्करण नाम',
  DATE: 'दिनांक व मूल्य',
  DAY: 'दिन व पंचांग',
  PAGE_NUMBER: 'पृष्ठ संख्या',
  TAGLINE: 'ध्येय वाक्य',
  REGISTRATION: 'पंजीकरण विवरण',
  WEBSITE: 'वेबसाइट पता',
  CONTACT: 'संपर्क व ईमेल',
  DIVIDER: 'विभाजक रेखा',
  DECORATIVE: 'सजावटी पट्टी',
  CUSTOM_TEXT: 'कस्टम पाठ',
  BACKGROUND: 'पृष्ठभूमि',
};

export const EpaperHeaderTemplateManager: React.FC<EpaperHeaderTemplateManagerProps> = ({
  currentRole = 'MASTER_ADMIN',
  onSelectHeaderForPage,
  onApplyToRole,
  initialKind = 'all',
  isModal = false,
  onClose,
}) => {
  const isMasterOrAdmin =
    ['MASTER_ADMIN', 'SUPER_ADMIN', 'ADMIN'].includes(String(currentRole).toUpperCase()) ||
    String(currentRole).toUpperCase().includes('ADMIN');

  const [templates, setTemplates] = useState<EpaperHeaderTemplateDoc[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [kindFilter, setKindFilter] = useState<'all' | 'HEADER' | 'FOOTER' | 'WHATSAPP'>(initialKind);
  const [brandFilter, setBrandFilter] = useState<'all' | EpaperBrandKey>('all');
  const [roleFilter, setRoleFilter] = useState<'all' | 'FIRST_PAGE' | 'INNER_PAGES' | 'LAST_PAGE' | 'LAST_PAGE_SINGLE' | 'WHATSAPP'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Editor Modal State
  const [isEditorOpen, setIsEditorOpen] = useState<boolean>(false);
  const [activeTemplate, setActiveTemplate] = useState<EpaperHeaderTemplateDoc | null>(null);
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [showMarginGuides, setShowMarginGuides] = useState<boolean>(true);

  const dragRef = useRef<{ id: string; startX: number; startY: number; elX: number; elY: number } | null>(null);

  const handleElementPointerDown = (e: React.PointerEvent, el: EpaperHeaderElement) => {
    e.stopPropagation();
    setSelectedElementId(el.id);
    dragRef.current = {
      id: el.id,
      startX: e.clientX,
      startY: e.clientY,
      elX: el.x,
      elY: el.y,
    };
  };

  const handleCanvasPointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current || !activeTemplate) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const newX = Math.max(0, Math.min(848 - 20, Math.round(dragRef.current.elX + dx)));
    const newY = Math.max(0, Math.min((activeTemplate.heightPt || 100) - 8, Math.round(dragRef.current.elY + dy)));

    setActiveTemplate((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        elements: prev.elements.map((item) =>
          item.id === dragRef.current?.id ? { ...item, x: newX, y: newY } : item
        ),
      };
    });
  };

  const handleCanvasPointerUp = () => {
    dragRef.current = null;
  };

  // Duplicate Modal State
  const [duplicateModalTarget, setDuplicateModalTarget] = useState<EpaperHeaderTemplateDoc | null>(null);
  const [duplicateName, setDuplicateName] = useState<string>('');

  // Load Templates from Database / Merge missing defaults cleanly
  const loadTemplates = async () => {
    setLoading(true);
    try {
      const fetched = await apiClient.epaper.getHeaderTemplates();
      if (fetched && fetched.length > 0) {
        const merged = [...fetched];
        for (const def of DEFAULT_HEADER_TEMPLATES) {
          if (!merged.some((item) => item.id === def.id)) {
            merged.push(def);
          }
        }
        setTemplates(merged);
      } else {
        setTemplates(DEFAULT_HEADER_TEMPLATES);
      }
    } catch {
      setTemplates(DEFAULT_HEADER_TEMPLATES);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTemplates();
  }, []);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  // Filtered Templates
  const filteredTemplates = useMemo(() => {
    if (kindFilter === 'WHATSAPP') return [];
    return templates.filter((tpl) => {
      const tplKind = tpl.templateKind || (tpl.id.startsWith('ftr-') ? 'FOOTER' : 'HEADER');
      const tplRole = tpl.targetPageRole || 'ALL';
      const tplBrand = tpl.brand || 'SHARED';
      const tplCategory = tpl.category || 'CUSTOM';

      const matchKind = kindFilter === 'all' || tplKind === kindFilter;
      const matchBrand = brandFilter === 'all' || tplBrand === brandFilter || tplBrand === 'SHARED';
      const matchRole =
        roleFilter === 'all'
          ? true
          : roleFilter === 'LAST_PAGE_SINGLE'
          ? tplKind === 'FOOTER' && Boolean(tpl.isSingleLine) && (tplRole === 'LAST_PAGE' || tplCategory === 'IMPRINT_SINGLE')
          : tplRole === roleFilter || tplRole === 'ALL';
      const matchCategory = categoryFilter === 'all' || tplCategory === categoryFilter;
      const matchType = typeFilter === 'all' || tpl.type === typeFilter;
      const q = searchQuery.toLowerCase().trim();
      const matchQuery =
        !q ||
        (tpl.nameHi && tpl.nameHi.toLowerCase().includes(q)) ||
        tpl.name.toLowerCase().includes(q) ||
        (tpl.description && tpl.description.toLowerCase().includes(q)) ||
        (CATEGORY_LABELS_HI[tplCategory] && CATEGORY_LABELS_HI[tplCategory].toLowerCase().includes(q));

      return matchKind && matchBrand && matchRole && matchCategory && matchType && matchQuery;
    });
  }, [templates, kindFilter, brandFilter, roleFilter, categoryFilter, typeFilter, searchQuery]);

  // Open Designer for New Header / Footer / Single-Line Footer
  const handleCreateNew = (mode: 'HEADER' | 'FOOTER' | 'SINGLE_LINE_FOOTER' = 'HEADER') => {
    const isFooter = mode === 'FOOTER' || mode === 'SINGLE_LINE_FOOTER';
    const isSingle = mode === 'SINGLE_LINE_FOOTER';
    const nowId = Date.now();
    const newId = `${isFooter ? 'ftr' : 'hdr'}-custom-${nowId}`;

    const newTpl: EpaperHeaderTemplateDoc = isSingle
      ? {
          id: newId,
          name: 'Single Line Last Page Imprint Footer',
          nameHi: 'नया एकल पंक्ति अंतिम पृष्ठ फुटर',
          type: 'MINIMAL',
          templateKind: 'FOOTER',
          targetPageRole: 'LAST_PAGE',
          brand: 'KHABRIDAS',
          category: 'IMPRINT_SINGLE',
          isSingleLine: true,
          aspectRatio: 'BROADSHEET',
          accentColor: '#0F172A',
          description: 'अंतिम पृष्ठ के लिए एकल पतली पंक्ति वाला वैधानिक प्रकाशक व मुद्रक फुटर।',
          heightPt: 28,
          backgroundColor: '#FFFFFF',
          borderColor: '#0F172A',
          hasTricolorRibbon: false,
          isDefault: false,
          isActive: true,
          version: 1,
          createdBy: 'master-admin',
          createdByName: 'मास्टर एडमिन',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          elements: [
            {
              id: `el-sl-rule-${nowId}`,
              type: 'DIVIDER',
              label: 'शीर्ष रेखा',
              x: 0,
              y: 2,
              width: 848,
              height: 1,
              backgroundColor: '#0F172A',
              zIndex: 2,
            },
            {
              id: `el-sl-txt-${nowId}`,
              type: 'REGISTRATION',
              label: 'एकल पंक्ति इम्प्रिंट',
              text: 'प्रकाशक एवं मुद्रक: [नाम] द्वारा स्वामी खबरीदास की कलम साप्ताहिक समाचार पत्र के लिए, [मुद्रणालय पता], भोपाल से मुद्रित एवं प्रकाशित। संपादक: [नाम] • पंजीयन क्र.: [क्र.] • ईमेल: editor@khabridas.com',
              x: 6,
              y: 6,
              width: 836,
              height: 18,
              fontSize: 7,
              fontFamily: '"Noto Sans Devanagari", sans-serif',
              fontWeight: '600',
              color: '#0F172A',
              textAlign: 'center',
              zIndex: 2,
            },
          ],
        }
      : isFooter
      ? {
          id: newId,
          name: 'Custom Newspaper Footer',
          nameHi: 'नया कस्टम अखबार फुटर',
          type: 'CUSTOM',
          templateKind: 'FOOTER',
          targetPageRole:
            roleFilter !== 'all' && roleFilter !== 'LAST_PAGE_SINGLE' ? roleFilter : 'INNER_PAGES',
          brand: brandFilter === 'BNW' ? 'BNW' : 'KHABRIDAS',
          category: 'CUSTOM',
          isSingleLine: false,
          aspectRatio: 'BROADSHEET',
          description: 'मास्टर एडमिन द्वारा निर्मित कस्टम फुटर डिज़ाइन।',
          heightPt: 44,
          backgroundColor: '#FFFFFF',
          borderColor: '#0F172A',
          hasTricolorRibbon: false,
          isDefault: false,
          isActive: true,
          version: 1,
          createdBy: 'master-admin',
          createdByName: 'मास्टर एडमिन',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          elements: [
            {
              id: `el-ftr-div-${nowId}`,
              type: 'DIVIDER',
              label: 'शीर्ष रेखा',
              x: 0,
              y: 2,
              width: 848,
              height: 2,
              backgroundColor: '#991B1B',
              zIndex: 1,
            },
            {
              id: `el-ftr-brand-${nowId}`,
              type: 'CUSTOM_TEXT',
              label: 'प्रकाशन व ब्रांड पाठ',
              text: 'खबरीदास की कलम (साप्ताहिक समाचार पत्र) • www.khabridas.com',
              x: 16,
              y: 12,
              width: 580,
              height: 20,
              fontSize: 10,
              fontWeight: '700',
              color: '#0F172A',
              textAlign: 'left',
              zIndex: 2,
            },
            {
              id: `el-ftr-pg-${nowId}`,
              type: 'PAGE_NUMBER',
              label: 'पृष्ठ संख्या',
              text: 'पृष्ठ {PAGE_NUMBER} | {DATE}',
              x: 610,
              y: 12,
              width: 220,
              height: 20,
              fontSize: 10,
              fontWeight: '800',
              color: '#991B1B',
              textAlign: 'right',
              zIndex: 2,
            },
          ],
        }
      : {
          id: newId,
          name: 'Custom Newspaper Header',
          nameHi: 'नया कस्टम अखबार हेडर',
          type: 'CUSTOM',
          templateKind: 'HEADER',
          targetPageRole:
            roleFilter !== 'all' && roleFilter !== 'LAST_PAGE_SINGLE' ? roleFilter : 'FIRST_PAGE',
          brand: brandFilter === 'BNW' ? 'BNW' : 'KHABRIDAS',
          category: categoryFilter !== 'all' ? (categoryFilter as EpaperHeaderCategory) : 'MASTHEAD',
          aspectRatio: 'BROADSHEET',
          description: 'मास्टर एडमिन द्वारा निर्मित कस्टम हेडर डिज़ाइन।',
          heightPt: 92,
          backgroundColor: '#FFFFFF',
          borderColor: '#0F172A',
          hasTricolorRibbon: false,
          isDefault: false,
          isActive: true,
          version: 1,
          createdBy: 'master-admin',
          createdByName: 'मास्टर एडमिन',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          elements: [
            {
              id: `el-logo-${nowId}`,
              type: 'LOGO',
              label: 'खबरीदास लोगो',
              logoUrl:
                brandFilter === 'BNW' ? '/brand/bnw-logo-transparent.png' : '/brand/khabridas-logo.png',
              x: 16,
              y: 12,
              width: 96,
              height: 62,
              backgroundColor: 'transparent',
              color: '#991B1B',
              text: brandFilter === 'BNW' ? 'ब' : 'ख',
              fontSize: 28,
              fontWeight: '900',
              textAlign: 'center',
              zIndex: 2,
            },
            {
              id: `el-title-${nowId}`,
              type: 'NEWSPAPER_NAME',
              label: 'समाचार पत्र का नाम',
              text: brandFilter === 'BNW' ? 'ब्रेकिंग न्यूज़ वाला' : 'खबरीदास की कलम',
              x: 124,
              y: 14,
              width: 460,
              height: 44,
              fontSize: 38,
              fontFamily: '"Rozha One", "Noto Sans Devanagari", serif',
              fontWeight: '900',
              color: '#0F172A',
              textAlign: 'left',
              zIndex: 2,
            },
            {
              id: `el-tagline-${nowId}`,
              type: 'TAGLINE',
              label: 'ध्येय वाक्य',
              text:
                brandFilter === 'BNW'
                  ? 'भारत के जिलों से, आपके दिलों तक'
                  : 'हिन्दी साप्ताहिक समाचार पत्र • खबरों का बेबाक पहरेदार',
              x: 126,
              y: 58,
              width: 480,
              height: 18,
              fontSize: 11,
              fontFamily: '"Noto Sans Devanagari", sans-serif',
              fontWeight: '700',
              color: '#991B1B',
              textAlign: 'left',
              zIndex: 2,
            },
            {
              id: `el-date-${nowId}`,
              type: 'DATE',
              label: 'दिनांक व पृष्ठ',
              text: 'भोपाल | {DATE} | पृष्ठ {PAGE_NUMBER}',
              x: 560,
              y: 16,
              width: 274,
              height: 22,
              fontSize: 10.5,
              fontWeight: '700',
              color: '#1E293B',
              textAlign: 'right',
              zIndex: 2,
            },
            {
              id: `el-div-${nowId}`,
              type: 'DIVIDER',
              label: 'विभाजक रेखा',
              x: 0,
              y: 88,
              width: 848,
              height: 2.5,
              backgroundColor: '#0F172A',
              zIndex: 1,
            },
          ],
        };

    setActiveTemplate(newTpl);
    setSelectedElementId(newTpl.elements[1]?.id || newTpl.elements[0]?.id || null);
    setIsEditorOpen(true);
  };

  // Open Designer for Existing Template
  const handleEditTemplate = (tpl: EpaperHeaderTemplateDoc) => {
    setActiveTemplate(JSON.parse(JSON.stringify(tpl)));
    setSelectedElementId(tpl.elements[0]?.id || null);
    setIsEditorOpen(true);
  };

  // Save Active Template
  const handleSaveActiveTemplate = async () => {
    if (!activeTemplate) return;
    setIsSaving(true);
    try {
      const saved = await apiClient.epaper.saveHeaderTemplate(activeTemplate);
      showToast(`टेम्पलेट "${saved.nameHi || saved.name}" सफलतापूर्वक सहेजा गया!`, 'success');
      setIsEditorOpen(false);
      loadTemplates();
    } catch (err: any) {
      showToast(err.message || 'टेम्पलेट सहेजने में त्रुटि हुई।', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Duplicate Template
  const handleDuplicateConfirm = async () => {
    if (!duplicateModalTarget) return;
    try {
      const dup = await apiClient.epaper.duplicateHeaderTemplate(
        duplicateModalTarget.id,
        duplicateName.trim()
      );
      showToast(`प्रतिलिपि "${dup.nameHi || dup.name}" तैयार हो गई!`, 'success');
      setDuplicateModalTarget(null);
      setDuplicateName('');
      loadTemplates();
    } catch (err: any) {
      showToast(err.message || 'प्रतिलिपि बनाने में त्रुटि हुई।', 'error');
    }
  };

  // Toggle Active Status
  const handleToggleActive = async (tpl: EpaperHeaderTemplateDoc) => {
    try {
      const updated = await apiClient.epaper.activateHeaderTemplate(tpl.id);
      showToast(`स्थिति परिवर्तित: ${updated.isActive ? 'सक्रिय' : 'निष्क्रिय'}`, 'success');
      loadTemplates();
    } catch (err: any) {
      showToast(err.message || 'स्थिति बदलने में त्रुटि हुई।', 'error');
    }
  };

  // Delete Template
  const handleDelete = async (tpl: EpaperHeaderTemplateDoc) => {
    if (['hdr-classic-01', 'hdr-modern-02', 'hdr-minimal-03'].includes(tpl.id)) {
      alert('यह मुख्य सिस्टम टेम्पलेट है। इसे निष्क्रिय किया जा सकता है, हटाया नहीं जा सकता।');
      return;
    }
    if (!window.confirm(`क्या आप वाकई "${tpl.nameHi || tpl.name}" को हटाना चाहते हैं?`)) {
      return;
    }
    try {
      await apiClient.epaper.deleteHeaderTemplate(tpl.id);
      showToast('टेम्पलेट सफलतापूर्वक हटाया गया।', 'success');
      loadTemplates();
    } catch (err: any) {
      showToast(err.message || 'हटाने में त्रुटि हुई।', 'error');
    }
  };

  // Set as Default
  const handleSetDefault = async (tpl: EpaperHeaderTemplateDoc) => {
    try {
      const updated = await apiClient.epaper.saveHeaderTemplate({ ...tpl, isDefault: true });
      showToast(`"${updated.nameHi || updated.name}" को डिफ़ॉल्ट बना दिया गया।`, 'success');
      loadTemplates();
    } catch (err: any) {
      showToast(err.message || 'डिफ़ॉल्ट सेट करने में त्रुटि हुई।', 'error');
    }
  };

  // Selected element in active editor
  const selectedElement = useMemo(() => {
    if (!activeTemplate || !selectedElementId) return null;
    return activeTemplate.elements.find((el) => el.id === selectedElementId) || null;
  }, [activeTemplate, selectedElementId]);

  const updateSelectedElement = (updates: Partial<EpaperHeaderElement>) => {
    if (!activeTemplate || !selectedElementId) return;
    setActiveTemplate({
      ...activeTemplate,
      elements: activeTemplate.elements.map((el) =>
        el.id === selectedElementId ? { ...el, ...updates } : el
      ),
    });
  };

  const handleAddHeaderElement = (type: EpaperHeaderElement['type']) => {
    if (!activeTemplate) return;
    const newId = `el-hdr-${Date.now()}`;
    const newEl: EpaperHeaderElement = {
      id: newId,
      type,
      label: ELEMENT_TYPE_LABELS_HI[type] || 'नया तत्व',
      text: type === 'DIVIDER' ? undefined : ELEMENT_TYPE_LABELS_HI[type] || 'नया पाठ',
      logoUrl:
        type === 'LOGO'
          ? activeTemplate.brand === 'BNW'
            ? '/brand/bnw-logo-transparent.png'
            : '/brand/khabridas-logo.png'
          : undefined,
      x: 20 + ((activeTemplate.elements.length * 15) % 180),
      y: Math.min(activeTemplate.heightPt - 20, 14 + ((activeTemplate.elements.length * 8) % 40)),
      width: type === 'DIVIDER' ? 848 : type === 'LOGO' ? 92 : 260,
      height: type === 'DIVIDER' ? 2 : type === 'LOGO' ? 56 : 24,
      fontSize: type === 'NEWSPAPER_NAME' ? 34 : activeTemplate.isSingleLine ? 7.5 : 10.5,
      fontFamily:
        type === 'NEWSPAPER_NAME'
          ? '"Rozha One", "Noto Sans Devanagari", serif'
          : '"Noto Sans Devanagari", sans-serif',
      fontWeight: '700',
      color: type === 'TAGLINE' ? '#991B1B' : '#0F172A',
      backgroundColor: type === 'DIVIDER' ? '#0F172A' : 'transparent',
      textAlign: activeTemplate.isSingleLine ? 'center' : 'left',
      zIndex: activeTemplate.elements.length + 1,
    };

    setActiveTemplate({
      ...activeTemplate,
      elements: [...activeTemplate.elements, newEl],
    });
    setSelectedElementId(newId);
  };

  const handleDeleteHeaderElement = (elId: string) => {
    if (!activeTemplate) return;
    setActiveTemplate({
      ...activeTemplate,
      elements: activeTemplate.elements.filter((el) => el.id !== elId),
    });
    if (selectedElementId === elId) {
      setSelectedElementId(activeTemplate.elements.find((el) => el.id !== elId)?.id || null);
    }
  };

  const handleDuplicateHeaderElement = (elId: string) => {
    if (!activeTemplate) return;
    const target = activeTemplate.elements.find((el) => el.id === elId);
    if (!target) return;
    const dup: EpaperHeaderElement = {
      ...JSON.parse(JSON.stringify(target)),
      id: `el-hdr-${Date.now()}`,
      x: target.x + 10,
      y: target.y + 8,
      zIndex: activeTemplate.elements.length + 1,
    };
    setActiveTemplate({
      ...activeTemplate,
      elements: [...activeTemplate.elements, dup],
    });
    setSelectedElementId(dup.id);
  };

  const handleReorderHeaderElement = (elId: string, direction: 'UP' | 'DOWN') => {
    if (!activeTemplate) return;
    const index = activeTemplate.elements.findIndex((el) => el.id === elId);
    if (index < 0) return;
    const targetIndex = direction === 'UP' ? index + 1 : index - 1;
    if (targetIndex < 0 || targetIndex >= activeTemplate.elements.length) return;
    const list = [...activeTemplate.elements];
    const temp = list[index];
    list[index] = list[targetIndex];
    list[targetIndex] = temp;
    setActiveTemplate({
      ...activeTemplate,
      elements: list.map((el, i) => ({ ...el, zIndex: i + 1 })),
    });
  };

  const headerCount = templates.filter(
    (t) => (t.templateKind || (t.id.startsWith('ftr-') ? 'FOOTER' : 'HEADER')) === 'HEADER'
  ).length;
  const footerCount = templates.filter(
    (t) => (t.templateKind || (t.id.startsWith('ftr-') ? 'FOOTER' : 'HEADER')) === 'FOOTER'
  ).length;
  const singleLineCount = templates.filter((t) => Boolean(t.isSingleLine)).length;

  return (
    <div className={`flex flex-col h-full bg-slate-50 text-slate-800 ${isModal ? 'p-0' : 'rounded-2xl border border-slate-200 overflow-hidden shadow-xs'}`}>
      {/* Toast Feedback */}
      {toast && (
        <div className="fixed top-5 right-5 z-[60]">
          <div
            className={`px-4 py-2.5 rounded-xl border text-xs font-bold shadow-xl flex items-center gap-2 ${
              toast.type === 'success'
                ? 'bg-emerald-900 border-emerald-600 text-emerald-100'
                : 'bg-red-900 border-red-600 text-red-100'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-400" />
            )}
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      {/* Header Bar — 100% Pure Hindi */}
      <div className="bg-white border-b border-slate-200 px-4 md:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-red-600 text-white shadow-sm shrink-0">
            <Newspaper className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base md:text-lg font-black text-slate-900 tracking-tight">
                ई-पेपर हेडर एवं फुटर डिज़ाइन स्टूडियो
              </h2>
              <span className="px-2.5 py-0.5 rounded-md bg-purple-100 text-purple-800 text-[11px] font-bold border border-purple-200 flex items-center gap-1">
                <Shield className="w-3 h-3" />
                <span>मास्टर एडमिन स्टूडियो</span>
              </span>
            </div>
            <p className="text-xs text-slate-600 font-medium mt-0.5 max-w-3xl leading-relaxed">
              <strong>खबरीदास की कलम</strong> (साप्ताहिक पूर्ण ई-पेपर) के लिए श्रेणीवार हेडर व एकल पंक्ति अंतिम पृष्ठ फुटर, तथा <strong>ब्रेकिंग न्यूज़ वाला</strong> व <strong>खबरीदास की कलम</strong> के व्हाट्सएप संस्करण (4:5, 1:1, 9:16) हेतु तैयार टेम्पलेट बनाएं, सहेजें और चुनें।
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadTemplates}
            disabled={loading}
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
            title="ताज़ा करें"
            aria-label="ताज़ा करें"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          {isMasterOrAdmin && kindFilter !== 'WHATSAPP' && (
            <>
              <button
                type="button"
                onClick={() => handleCreateNew('HEADER')}
                className="px-3 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>नया हेडर बनाएं</span>
              </button>
              <button
                type="button"
                onClick={() => handleCreateNew('FOOTER')}
                className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>नया फुटर बनाएं</span>
              </button>
              <button
                type="button"
                onClick={() => handleCreateNew('SINGLE_LINE_FOOTER')}
                className="px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>एकल पंक्ति फुटर</span>
              </button>
            </>
          )}

          {isModal && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="बंद करें"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Read-only banner if non-admin */}
      {!isMasterOrAdmin && (
        <div className="mx-4 md:mx-6 mt-4 p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs">
            <span className="font-bold block text-sm">केवल पठन अधिकार</span>
            <span>
              हेडर एवं फुटर टेम्पलेट निर्माण का अधिकार केवल मास्टर एडमिन को प्राप्त है। आप मौजूदा डिज़ाइनों को पृष्ठों पर चुनकर लागू कर सकते हैं।
            </span>
          </div>
        </div>
      )}

      {/* Primary Pure-Hindi Navigation & Filters */}
      <div className="px-4 md:px-6 py-3 bg-white border-b border-slate-200 space-y-2.5">
        {/* Row 1: Kind Tabs (Pure Hindi) + Page Role Tabs (Pure Hindi) */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl">
            {[
              { id: 'all', label: `सभी (${templates.length})` },
              { id: 'HEADER', label: `हेडर डिज़ाइन (${headerCount})` },
              { id: 'FOOTER', label: `फुटर डिज़ाइन (${footerCount})` },
              { id: 'WHATSAPP', label: 'व्हाट्सएप संस्करण', icon: MessageSquareShare },
            ].map((k) => {
              const Icon = k.icon;
              const isActive = kindFilter === k.id;
              return (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => setKindFilter(k.id as any)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer flex items-center gap-1.5 ${
                    isActive
                      ? k.id === 'WHATSAPP'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-red-600 text-white shadow-xs'
                      : 'text-slate-700 hover:text-slate-950'
                  }`}
                >
                  {Icon && <Icon className="w-3.5 h-3.5" />}
                  <span>{k.label}</span>
                </button>
              );
            })}
          </div>

          {kindFilter !== 'WHATSAPP' && (
            <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl">
              {[
                { id: 'all', label: 'सभी पृष्ठ' },
                { id: 'FIRST_PAGE', label: 'प्रथम पृष्ठ' },
                { id: 'INNER_PAGES', label: 'आंतरिक पृष्ठ' },
                { id: 'LAST_PAGE_SINGLE', label: `एकल पंक्ति अंतिम पृष्ठ (${singleLineCount})` },
                { id: 'LAST_PAGE', label: 'अंतिम पृष्ठ' },
                { id: 'WHATSAPP', label: 'व्हाट्सएप कार्ड' },
              ].map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setRoleFilter(r.id as any)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                    roleFilter === r.id
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Row 2: Brand Filter + Category Filter + Search */}
        {kindFilter !== 'WHATSAPP' && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              {/* Brand Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-slate-500">ब्रांड:</span>
                {[
                  { id: 'all', label: 'सभी ब्रांड' },
                  { id: 'KHABRIDAS', label: 'खबरीदास की कलम (साप्ताहिक व पूर्ण ई-पेपर)' },
                  { id: 'BNW', label: 'ब्रेकिंग न्यूज़ वाला (केवल व्हाट्सएप)' },
                ].map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setBrandFilter(b.id as any)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                      brandFilter === b.id
                        ? b.id === 'KHABRIDAS'
                          ? 'bg-amber-500 text-slate-950 border-amber-600 shadow-2xs'
                          : b.id === 'BNW'
                          ? 'bg-[#ED1727] text-white border-red-700 shadow-2xs'
                          : 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {b.label}
                  </button>
                ))}
              </div>

              {/* Search Input */}
              <div className="relative min-w-[230px] flex-1 max-w-xs">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2" />
                <input
                  type="text"
                  placeholder="हेडर, फुटर या श्रेणी खोजें..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-red-500"
                />
              </div>
            </div>

            {/* Row 3: Category-Wise Header Pills + Style Pills */}
            <div className="flex flex-wrap items-center gap-1 overflow-x-auto pb-0.5">
              <span className="text-[11px] font-bold text-slate-500 mr-1">श्रेणी:</span>
              {[
                { id: 'all', label: 'सभी श्रेणियां' },
                { id: 'MASTHEAD', label: 'मुख्य मास्टहेड' },
                { id: 'BUSINESS', label: 'व्यापार / बिज़नेस' },
                { id: 'GOVERNANCE', label: 'शासन-प्रशासन' },
                { id: 'CITY', label: 'शहर / जिला' },
                { id: 'DIVISION', label: 'संभाग विशेष' },
                { id: 'DHARMA_SAMAJ', label: 'धर्म-समाज-संस्था' },
                { id: 'YUVA_SHIKSHA', label: 'युवा-शिक्षा-अलर्ट' },
                { id: 'SPORTS', label: 'खेल संसार' },
                { id: 'EDITORIAL', label: 'संपादकीय व विचार' },
                { id: 'IMPRINT_SINGLE', label: 'एकल पंक्ति इम्प्रिंट' },
                { id: 'WHATSAPP', label: 'व्हाट्सएप संस्करण' },
                { id: 'SPECIAL', label: 'विशेषांक' },
                { id: 'CUSTOM', label: 'कस्टम' },
              ].map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer border ${
                    categoryFilter === cat.id
                      ? 'bg-red-600 text-white border-red-700 shadow-2xs'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[11px] font-bold text-slate-500 mr-1">शैली:</span>
              {[
                { id: 'all', label: 'सभी शैलियां' },
                { id: 'CLASSIC', label: 'पारंपरिक' },
                { id: 'MODERN', label: 'आधुनिक' },
                { id: 'MINIMAL', label: 'न्यूनतम' },
                { id: 'BOLD', label: 'बोल्ड' },
                { id: 'SPECIAL', label: 'विशेषांक' },
                { id: 'CUSTOM', label: 'कस्टम' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTypeFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer ${
                    typeFilter === tab.id
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Main Content Body */}
      <div className="flex-1 overflow-y-auto p-4 md:p-6">
        {kindFilter === 'WHATSAPP' ? (
          <WhatsAppEditionQuickPanel />
        ) : loading ? (
          <div className="flex flex-col items-center justify-center p-12 text-slate-400 space-y-3">
            <RefreshCw className="w-8 h-8 animate-spin text-red-600" />
            <span className="text-xs font-bold">हेडर एवं फुटर लाइब्रेरी लोड हो रही है...</span>
          </div>
        ) : filteredTemplates.length === 0 ? (
          <div className="p-12 text-center text-slate-500 bg-white rounded-2xl border border-dashed border-slate-300 space-y-2">
            <Layout className="w-10 h-10 mx-auto text-slate-300" />
            <p className="text-xs font-bold">चयनित फ़िल्टर के अनुसार कोई टेम्पलेट नहीं मिला।</p>
            <button
              type="button"
              onClick={() => {
                setBrandFilter('all');
                setRoleFilter('all');
                setCategoryFilter('all');
                setTypeFilter('all');
                setSearchQuery('');
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold cursor-pointer"
            >
              सभी फ़िल्टर हटाएं
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            {filteredTemplates.map((tpl) => {
              const tplKind = tpl.templateKind || (tpl.id.startsWith('ftr-') ? 'FOOTER' : 'HEADER');
              const isFooter = tplKind === 'FOOTER';
              const scale = isFooter ? 0.92 : 0.78;
              const previewHeight = Math.max(tpl.isSingleLine ? 44 : 62, Math.round(tpl.heightPt * scale) + 16);
              const tplRole = tpl.targetPageRole || 'ALL';
              const tplBrand = tpl.brand || 'SHARED';
              const tplCategory = tpl.category || 'CUSTOM';

              return (
                <div
                  key={tpl.id}
                  className="bg-white rounded-2xl border border-slate-200 hover:border-slate-300 shadow-xs hover:shadow-md transition-all flex flex-col overflow-hidden group"
                >
                  {/* Live Render Preview Box with Print Margin Guides */}
                  <div
                    style={{
                      backgroundColor: tpl.backgroundColor || '#FFFFFF',
                      borderColor: tpl.borderColor || '#0F172A',
                      minHeight: `${previewHeight}px`,
                    }}
                    className="relative px-3 py-2 border-b border-slate-200 flex flex-col justify-center overflow-hidden select-none"
                  >
                    {/* Subtle Print Margin Guides (Left/Right) */}
                    <div className="pointer-events-none absolute inset-y-0 left-2 border-l border-dashed border-sky-400/40" />
                    <div className="pointer-events-none absolute inset-y-0 right-2 border-r border-dashed border-sky-400/40" />

                    {/* Tricolor Ribbon */}
                    {tpl.hasTricolorRibbon && (
                      <div className="absolute top-0 left-0 right-0 h-1 flex">
                        <div className="w-1/3 bg-[#ED1727]" />
                        <div className="w-1/3 bg-[#FDE900]" />
                        <div className="w-1/3 bg-[#344FD6]" />
                      </div>
                    )}

                    {/* Inner proportional stage */}
                    <div
                      className="relative w-full mx-auto"
                      style={{ height: `${Math.max(24, Math.round(tpl.heightPt * scale))}px` }}
                    >
                      {tpl.elements.map((el) => {
                        if (el.type === 'DIVIDER') {
                          return (
                            <div
                              key={el.id}
                              style={{
                                backgroundColor: el.backgroundColor || '#0F172A',
                                height: `${Math.max(1, (el.height || 1.5) * scale)}px`,
                                top: `${el.y * scale}px`,
                                left: `${(el.x / 848) * 100}%`,
                                width: `${(el.width / 848) * 100}%`,
                                zIndex: el.zIndex || 1,
                              }}
                              className="absolute"
                            />
                          );
                        }

                        if (el.type === 'LOGO' && el.logoUrl) {
                          return (
                            <div
                              key={el.id}
                              style={{
                                left: `${(el.x / 848) * 100}%`,
                                top: `${el.y * scale}px`,
                                width: `${(el.width / 848) * 100}%`,
                                height: `${Math.max(20, el.height * scale)}px`,
                                backgroundColor:
                                  el.backgroundColor && el.backgroundColor !== 'transparent'
                                    ? el.backgroundColor
                                    : 'transparent',
                                zIndex: el.zIndex || 3,
                              }}
                              className="absolute flex items-center justify-center rounded p-0.5"
                            >
                              <img
                                src={el.logoUrl}
                                alt={el.label}
                                className="max-w-full max-h-full object-contain"
                              />
                            </div>
                          );
                        }

                        const rawText = (el.text || el.label || '')
                          .replace(/\{PAGE_NUMBER\}/g, '4')
                          .replace(/\{TOTAL_PAGES\}/g, '12')
                          .replace(/\{DATE\}/g, '19 दिसम्बर 2026');

                        return (
                          <div
                            key={el.id}
                            style={{
                              left: `${(el.x / 848) * 100}%`,
                              top: `${el.y * scale}px`,
                              width: `${(el.width / 848) * 100}%`,
                              height: `${Math.max(12, el.height * scale)}px`,
                              color: el.color || '#0F172A',
                              backgroundColor:
                                el.backgroundColor && el.backgroundColor !== 'transparent'
                                  ? el.backgroundColor
                                  : 'transparent',
                              fontSize: `${Math.max(
                                tpl.isSingleLine ? 6 : 7.5,
                                (el.fontSize || 11) * scale * 0.92
                              )}px`,
                              fontFamily: el.fontFamily || '"Noto Sans Devanagari", sans-serif',
                              fontWeight: el.fontWeight || 'normal',
                              textAlign: el.textAlign || 'left',
                              lineHeight: 1.15,
                              zIndex: el.zIndex || 2,
                            }}
                            className={`absolute px-1 rounded-xs flex items-center overflow-hidden ${
                              el.textAlign === 'center'
                                ? 'justify-center'
                                : el.textAlign === 'right'
                                ? 'justify-end'
                                : 'justify-start'
                            } ${el.type === 'LOGO' ? 'font-black rounded-md' : ''}`}
                          >
                            <span className="truncate w-full">{rawText}</span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Top Right Status Pills */}
                    <div className="absolute top-1.5 right-2 flex items-center gap-1">
                      {tpl.isDefault && (
                        <span className="px-2 py-0.5 bg-amber-500 text-white text-[9px] font-black rounded-full shadow-xs">
                          डिफ़ॉल्ट
                        </span>
                      )}
                      {tpl.isSingleLine && (
                        <span className="px-2 py-0.5 bg-slate-900 text-white text-[9px] font-bold rounded-full shadow-xs">
                          एकल पंक्ति
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 text-[9px] font-bold rounded-full ${
                          tpl.isActive
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {tpl.isActive ? 'सक्रिय' : 'निष्क्रिय'}
                      </span>
                    </div>
                  </div>

                  {/* Card Info & Actions (100% Pure Hindi) */}
                  <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                    <div>
                      <div className="flex items-start justify-between gap-2 flex-wrap">
                        <h3 className="text-sm font-black text-slate-900 group-hover:text-red-700 transition-colors leading-snug">
                          {tpl.nameHi || tpl.name}
                        </h3>
                        <div className="flex flex-wrap items-center gap-1">
                          <span
                            className={`text-[10px] font-extrabold px-2 py-0.5 rounded ${
                              isFooter
                                ? 'bg-indigo-100 text-indigo-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {isFooter ? 'फुटर' : 'हेडर'}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                              tplBrand === 'KHABRIDAS'
                                ? 'bg-amber-50 text-amber-900 border-amber-200'
                                : tplBrand === 'BNW'
                                ? 'bg-red-50 text-red-800 border-red-200'
                                : 'bg-slate-100 text-slate-700 border-slate-200'
                            }`}
                          >
                            {BRAND_LABELS_HI[tplBrand] || 'साझा उपयोग'}
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 bg-blue-50 text-blue-800 border border-blue-200 rounded">
                            {CATEGORY_LABELS_HI[tplCategory] || 'कस्टम'}
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 bg-slate-100 text-slate-700 rounded">
                            {ROLE_LABELS_HI[tplRole] || 'सभी पृष्ठ'}
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 bg-slate-50 border border-slate-200 text-slate-600 rounded">
                            {STYLE_LABELS_HI[tpl.type] || 'कस्टम'}
                          </span>
                          {tpl.audienceType === 'USER_FINAL' && (
                            <span className="text-[10px] font-bold px-2 py-0.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded">
                              दर्शक / अंतिम फिक्स
                            </span>
                          )}
                          {tpl.audienceType === 'REPORTER_OWN' && (
                            <span className="text-[10px] font-bold px-2 py-0.5 bg-purple-50 border border-purple-200 text-purple-800 rounded">
                              संवाददाता निजी क्रेडिट
                            </span>
                          )}
                        </div>
                      </div>

                      <p className="text-xs text-slate-600 line-clamp-2 mt-1.5 leading-relaxed">
                        {tpl.description || 'विशेष ई-पेपर हेडर/फुटर टेम्पलेट'}
                      </p>

                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 mt-2 font-semibold">
                        <span>ऊंचाई: {tpl.heightPt} बिंदु</span>
                        <span>•</span>
                        <span>तत्व: {tpl.elements?.length || 0}</span>
                        <span>•</span>
                        <span>संस्करण: {tpl.version || 1}</span>
                        {tpl.marginHorizontalPt && (
                          <>
                            <span>•</span>
                            <span className="text-sky-700">मार्जिन मानक: 15 मिमी</span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Actions Footer */}
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between flex-wrap gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(onSelectHeaderForPage || onApplyToRole) && (
                          <button
                            type="button"
                            onClick={() =>
                              onApplyToRole
                                ? onApplyToRole(tpl, 'CURRENT_PAGE')
                                : onSelectHeaderForPage?.(tpl)
                            }
                            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-all shadow-xs flex items-center gap-1 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>वर्तमान पृष्ठ पर लागू करें</span>
                          </button>
                        )}

                        {onApplyToRole && (
                          <select
                            defaultValue=""
                            onChange={(e) => {
                              const val = e.target.value as any;
                              if (!val) return;
                              onApplyToRole(tpl, val);
                              e.target.value = '';
                            }}
                            className="px-2 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 rounded-lg text-[11px] font-bold cursor-pointer outline-none"
                            title="पृष्ठ भूमिका के अनुसार लागू करें"
                          >
                            <option value="">पृष्ठ पर सेट करें ▾</option>
                            <option value="FIRST_PAGE">केवल प्रथम पृष्ठ</option>
                            <option value="INNER_PAGES">सभी आंतरिक पृष्ठ</option>
                            <option value="LAST_PAGE">केवल अंतिम पृष्ठ</option>
                            <option value="ALL_PAGES">संपूर्ण संस्करण</option>
                          </select>
                        )}

                        {!tpl.isDefault && isMasterOrAdmin && (
                          <button
                            type="button"
                            onClick={() => handleSetDefault(tpl)}
                            className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-bold transition-colors cursor-pointer"
                          >
                            डिफ़ॉल्ट बनाएं
                          </button>
                        )}

                        {isMasterOrAdmin && (
                          <button
                            type="button"
                            onClick={() => handleToggleActive(tpl)}
                            className="px-2 py-1.5 text-slate-500 hover:text-slate-900 text-[11px] font-bold cursor-pointer"
                          >
                            {tpl.isActive ? 'निष्क्रिय करें' : 'सक्रिय करें'}
                          </button>
                        )}
                      </div>

                      {isMasterOrAdmin && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setDuplicateModalTarget(tpl);
                              setDuplicateName(`${tpl.nameHi || tpl.name} (प्रतिलिपि)`);
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                            title="प्रतिलिपि बनाएं"
                            aria-label="प्रतिलिपि बनाएं"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEditTemplate(tpl)}
                            className="p-1.5 rounded-lg text-blue-600 hover:text-blue-800 hover:bg-blue-50 transition-colors cursor-pointer"
                            title="संपादित करें"
                            aria-label="संपादित करें"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(tpl)}
                            className="p-1.5 rounded-lg text-red-500 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                            title="हटाएं"
                            aria-label="हटाएं"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Duplicate Modal (Pure Hindi) */}
      {duplicateModalTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 border border-slate-200">
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <Copy className="w-4 h-4 text-blue-600" />
              <span>टेम्पलेट की प्रतिलिपि बनाएं</span>
            </h3>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                नई प्रतिलिपि का नाम दर्ज करें:
              </label>
              <input
                type="text"
                value={duplicateName}
                onChange={(e) => setDuplicateName(e.target.value)}
                placeholder="जैसे: इंदौर शहर विशेष हेडर"
                className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500 font-bold"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDuplicateModalTarget(null)}
                className="px-4 py-2 text-xs font-bold text-slate-500 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                रद्द करें
              </button>
              <button
                type="button"
                onClick={handleDuplicateConfirm}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
              >
                प्रतिलिपि सहेजें
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-Screen Visual Header/Footer Designer Studio Modal (Pure Hindi) */}
      {isEditorOpen && activeTemplate && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex flex-col overflow-hidden">
          {/* Studio Top Control Bar */}
          <div className="bg-slate-900 border-b border-slate-800 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-white shrink-0">
            <div className="flex items-center gap-3">
              <div className="p-1.5 bg-red-600 rounded-lg">
                <Newspaper className="w-4 h-4 text-white" />
              </div>
              <div>
                <input
                  type="text"
                  value={activeTemplate.nameHi || activeTemplate.name}
                  onChange={(e) =>
                    setActiveTemplate({ ...activeTemplate, nameHi: e.target.value })
                  }
                  className="text-sm font-black text-white bg-transparent border-b border-dashed border-slate-600 hover:border-white focus:border-red-500 focus:outline-hidden px-1 min-w-[260px]"
                />
                <div className="text-[11px] text-slate-400">
                  मास्टर एडमिन डिज़ाइन स्टूडियो • मानक ब्रॉडशीट चौड़ाई 848 बिंदु
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              {/* Brand */}
              <select
                value={activeTemplate.brand || 'KHABRIDAS'}
                onChange={(e) =>
                  setActiveTemplate({ ...activeTemplate, brand: e.target.value as EpaperBrandKey })
                }
                className="bg-slate-800 border border-slate-700 rounded-lg px-2 py-1.5 text-xs font-bold text-amber-300 outline-none cursor-pointer"
              >
                <option value="KHABRIDAS">खबरीदास की कलम</option>
                <option value="BNW">ब्रेकिंग न्यूज़ वाला</option>
                <option value="SHARED">साझा उपयोग</option>
              </select>

              {/* Kind */}
              <select
                value={activeTemplate.templateKind || 'HEADER'}
                onChange={(e) =>
                  setActiveTemplate({
                    ...activeTemplate,
                    templateKind: e.target.value as 'HEADER' | 'FOOTER',
                  })
                }
                className="bg-slate-800 border border-slate-700 rounded-lg px-2 py-1.5 text-xs font-bold text-white outline-none cursor-pointer"
              >
                <option value="HEADER">हेडर</option>
                <option value="FOOTER">फुटर</option>
              </select>

              {/* Category */}
              <select
                value={activeTemplate.category || 'MASTHEAD'}
                onChange={(e) =>
                  setActiveTemplate({
                    ...activeTemplate,
                    category: e.target.value as EpaperHeaderCategory,
                  })
                }
                className="bg-slate-800 border border-slate-700 rounded-lg px-2 py-1.5 text-xs font-bold text-sky-300 outline-none cursor-pointer"
              >
                {Object.entries(CATEGORY_LABELS_HI).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>

              {/* Page Role */}
              <select
                value={activeTemplate.targetPageRole || 'FIRST_PAGE'}
                onChange={(e) =>
                  setActiveTemplate({
                    ...activeTemplate,
                    targetPageRole: e.target.value as any,
                  })
                }
                className="bg-slate-800 border border-slate-700 rounded-lg px-2 py-1.5 text-xs font-bold text-emerald-300 outline-none cursor-pointer"
              >
                <option value="FIRST_PAGE">प्रथम पृष्ठ</option>
                <option value="INNER_PAGES">आंतरिक पृष्ठ</option>
                <option value="LAST_PAGE">अंतिम पृष्ठ</option>
                <option value="WHATSAPP">व्हाट्सएप कार्ड</option>
                <option value="ALL">सभी पृष्ठ</option>
              </select>

              {/* Audience Type: Viewer/Final vs Reporter Own Story */}
              <select
                value={activeTemplate.audienceType || 'BOTH'}
                onChange={(e) =>
                  setActiveTemplate({
                    ...activeTemplate,
                    audienceType: e.target.value as 'USER_FINAL' | 'REPORTER_OWN' | 'BOTH',
                  })
                }
                className="bg-slate-800 border border-slate-700 rounded-lg px-2 py-1.5 text-xs font-bold text-rose-300 outline-none cursor-pointer"
                title="डाउनलोड करने वाले के अनुसार उपयोग"
              >
                <option value="BOTH">दर्शक व रिपोर्टर दोनों</option>
                <option value="USER_FINAL">दर्शक / ई-पेपर अंतिम (फिक्स)</option>
                <option value="REPORTER_OWN">संवाददाता (स्वयं की खबर)</option>
              </select>

              {/* Height (supports 24pt single-line imprint footers!) */}
              <div className="flex items-center gap-1.5 bg-slate-800 px-2.5 py-1.5 rounded-lg border border-slate-700">
                <span className="text-slate-400 font-bold">ऊंचाई:</span>
                <input
                  type="number"
                  min={24}
                  max={160}
                  value={activeTemplate.heightPt}
                  onChange={(e) =>
                    setActiveTemplate({
                      ...activeTemplate,
                      heightPt: Math.max(24, Math.min(160, parseInt(e.target.value, 10) || 60)),
                    })
                  }
                  className="w-12 bg-slate-900 border border-slate-700 rounded px-1 py-0.5 font-mono text-center font-bold text-white"
                />
              </div>

              {/* Bg color */}
              <div className="flex items-center gap-1.5 bg-slate-800 px-2 py-1.5 rounded-lg border border-slate-700">
                <Palette className="w-3.5 h-3.5 text-slate-400" />
                <input
                  type="color"
                  value={activeTemplate.backgroundColor || '#FFFFFF'}
                  onChange={(e) =>
                    setActiveTemplate({ ...activeTemplate, backgroundColor: e.target.value })
                  }
                  className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent"
                  title="पृष्ठभूमि रंग"
                />
              </div>

              {/* Single-Line Toggle */}
              <label className="flex items-center gap-1 text-[11px] font-bold bg-slate-800 px-2.5 py-1.5 rounded-lg border border-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(activeTemplate.isSingleLine)}
                  onChange={(e) =>
                    setActiveTemplate({
                      ...activeTemplate,
                      isSingleLine: e.target.checked,
                      heightPt: e.target.checked ? Math.min(activeTemplate.heightPt, 32) : activeTemplate.heightPt,
                    })
                  }
                />
                <span>एकल पंक्ति</span>
              </label>

              {/* Tricolor Toggle */}
              <label className="flex items-center gap-1 text-[11px] font-bold bg-slate-800 px-2.5 py-1.5 rounded-lg border border-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(activeTemplate.hasTricolorRibbon)}
                  onChange={(e) =>
                    setActiveTemplate({ ...activeTemplate, hasTricolorRibbon: e.target.checked })
                  }
                />
                <span>तिरंगा पट्टी</span>
              </label>

              {/* Margin Guide Toggle */}
              <button
                type="button"
                onClick={() => setShowMarginGuides((v) => !v)}
                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                  showMarginGuides
                    ? 'bg-sky-900/70 border-sky-500 text-sky-200'
                    : 'bg-slate-800 border-slate-700 text-slate-400'
                }`}
              >
                <Ruler className="w-3.5 h-3.5" />
                <span>मार्जिन</span>
              </button>

              <button
                type="button"
                onClick={handleSaveActiveTemplate}
                disabled={isSaving}
                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-md cursor-pointer disabled:opacity-50"
              >
                <Check className="w-4 h-4" />
                <span>{isSaving ? 'सहेजा जा रहा है...' : 'सहेजें'}</span>
              </button>

              <button
                type="button"
                onClick={() => setIsEditorOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                title="बंद करें"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Studio Body */}
          <div className="flex-1 flex overflow-hidden">
            {/* Left Palette */}
            <div className="w-60 bg-slate-900 border-r border-slate-800 p-4 flex flex-col shrink-0 overflow-y-auto space-y-4">
              <span className="text-xs font-black text-slate-300">
                नया तत्व जोड़ें
              </span>
              <div className="space-y-1.5 text-xs font-bold">
                {(
                  [
                    'NEWSPAPER_NAME',
                    'LOGO',
                    'TAGLINE',
                    'EDITION_NAME',
                    'DATE',
                    'PAGE_NUMBER',
                    'REGISTRATION',
                    'WEBSITE',
                    'CONTACT',
                    'DIVIDER',
                    'DECORATIVE',
                    'CUSTOM_TEXT',
                  ] as EpaperHeaderElement['type'][]
                ).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => handleAddHeaderElement(t)}
                    className="w-full text-left px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl transition-all border border-slate-700/60 cursor-pointer"
                  >
                    + {ELEMENT_TYPE_LABELS_HI[t]}
                  </button>
                ))}
              </div>

              <div className="pt-4 border-t border-slate-800 space-y-2">
                <span className="text-[11px] font-black text-slate-400">
                  परतें ({activeTemplate.elements.length})
                </span>
                <div className="space-y-1 max-h-56 overflow-y-auto">
                  {activeTemplate.elements.map((el) => (
                    <div
                      key={el.id}
                      onClick={() => setSelectedElementId(el.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center justify-between cursor-pointer ${
                        el.id === selectedElementId
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      <span className="truncate max-w-[130px]">
                        {el.label || ELEMENT_TYPE_LABELS_HI[el.type] || el.type}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleReorderHeaderElement(el.id, 'UP');
                          }}
                          title="ऊपर लाएं"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleReorderHeaderElement(el.id, 'DOWN');
                          }}
                          title="नीचे भेजें"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Center Canvas Stage */}
            <div className="flex-1 bg-slate-950 flex flex-col items-center justify-center p-6 overflow-auto relative">
              <div className="text-[11px] font-bold text-slate-400 mb-3">
                लाइव पूर्वावलोकन (चौड़ाई: 848 बिंदु • ऊंचाई: {activeTemplate.heightPt} बिंदु) — तत्व को खींचकर स्थान बदलें
              </div>

              <div
                style={{
                  width: '848px',
                  height: `${activeTemplate.heightPt}px`,
                  backgroundColor: activeTemplate.backgroundColor || '#FFFFFF',
                  borderColor: activeTemplate.borderColor || '#0F172A',
                }}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                onPointerLeave={handleCanvasPointerUp}
                className="relative rounded-xs shadow-2xl border overflow-hidden select-none"
              >
                {showMarginGuides && (
                  <>
                    <div className="pointer-events-none absolute inset-y-0 left-3 border-l border-dashed border-sky-500/70 z-50" />
                    <div className="pointer-events-none absolute inset-y-0 right-3 border-r border-dashed border-sky-500/70 z-50" />
                  </>
                )}

                {activeTemplate.hasTricolorRibbon && (
                  <div className="absolute top-0 left-0 right-0 h-1 flex z-10">
                    <div className="w-1/3 bg-[#ED1727]" />
                    <div className="w-1/3 bg-[#FDE900]" />
                    <div className="w-1/3 bg-[#344FD6]" />
                  </div>
                )}

                {activeTemplate.elements.map((el) => {
                  const isSelected = el.id === selectedElementId;
                  if (el.type === 'DIVIDER') {
                    return (
                      <div
                        key={el.id}
                        onPointerDown={(e) => handleElementPointerDown(e, el)}
                        style={{
                          top: `${el.y}px`,
                          left: `${el.x}px`,
                          width: `${el.width}px`,
                          height: `${Math.max(1, el.height || 2)}px`,
                          backgroundColor: el.backgroundColor || '#0F172A',
                          zIndex: isSelected ? 40 : el.zIndex || 1,
                        }}
                        className={`absolute cursor-move ${
                          isSelected ? 'ring-2 ring-blue-500' : 'hover:ring-1 hover:ring-blue-300'
                        }`}
                      />
                    );
                  }

                  if (el.type === 'LOGO' && el.logoUrl) {
                    return (
                      <div
                        key={el.id}
                        onPointerDown={(e) => handleElementPointerDown(e, el)}
                        style={{
                          top: `${el.y}px`,
                          left: `${el.x}px`,
                          width: `${el.width}px`,
                          height: `${el.height}px`,
                          backgroundColor:
                            el.backgroundColor && el.backgroundColor !== 'transparent'
                              ? el.backgroundColor
                              : 'transparent',
                          zIndex: isSelected ? 40 : el.zIndex || 2,
                        }}
                        className={`absolute cursor-move flex items-center justify-center rounded p-0.5 ${
                          isSelected ? 'ring-2 ring-blue-500 bg-blue-500/10' : 'hover:ring-1 hover:ring-blue-400'
                        }`}
                      >
                        <img
                          src={el.logoUrl}
                          alt={el.label}
                          className="max-w-full max-h-full object-contain pointer-events-none"
                        />
                      </div>
                    );
                  }

                  return (
                    <div
                      key={el.id}
                      onPointerDown={(e) => handleElementPointerDown(e, el)}
                      style={{
                        top: `${el.y}px`,
                        left: `${el.x}px`,
                        width: `${el.width}px`,
                        height: `${el.height}px`,
                        color: el.color || '#0F172A',
                        backgroundColor:
                          el.backgroundColor && el.backgroundColor !== 'transparent'
                            ? el.backgroundColor
                            : 'transparent',
                        fontSize: `${el.fontSize || 12}px`,
                        fontFamily: el.fontFamily || '"Noto Sans Devanagari", sans-serif',
                        fontWeight: el.fontWeight || 'normal',
                        textAlign: el.textAlign || 'left',
                        zIndex: isSelected ? 40 : el.zIndex || 2,
                      }}
                      className={`absolute cursor-move flex items-center px-1 rounded-xs ${
                        el.textAlign === 'center'
                          ? 'justify-center'
                          : el.textAlign === 'right'
                          ? 'justify-end'
                          : 'justify-start'
                      } ${
                        isSelected
                          ? 'ring-2 ring-blue-600 bg-blue-500/10'
                          : 'hover:ring-1 hover:ring-blue-400/80'
                      }`}
                    >
                      <span className="truncate w-full">{el.text || el.label}</span>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 text-[11px] text-slate-400">
                मुद्रण मानक: 32.9 × 52 सेमी ब्रॉडशीट • दाएं व बाएं 15 मिमी सुरक्षित मार्जिन • शुद्ध देवनागरी रेंडरिंग
              </div>
            </div>

            {/* Right Inspector (Pure Hindi) */}
            <div className="w-76 bg-slate-900 border-l border-slate-800 p-4 flex flex-col shrink-0 overflow-y-auto space-y-4 text-white">
              <span className="text-xs font-black text-slate-300">तत्व गुण संपादक</span>

              {selectedElement ? (
                <div className="space-y-3.5 text-xs">
                  <div className="flex items-center justify-between pb-2.5 border-b border-slate-800">
                    <div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-900 text-blue-200 border border-blue-700">
                        {ELEMENT_TYPE_LABELS_HI[selectedElement.type] || selectedElement.type}
                      </span>
                      <h4 className="font-bold text-white mt-1">{selectedElement.label}</h4>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleDuplicateHeaderElement(selectedElement.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                        title="प्रतिलिपि"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteHeaderElement(selectedElement.id)}
                        className="p-1.5 rounded-lg text-red-400 hover:text-red-300 hover:bg-red-950/60 cursor-pointer"
                        title="हटाएं"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Brand Logo Picker for LOGO element */}
                  {selectedElement.type === 'LOGO' && (
                    <div className="space-y-1.5">
                      <label className="block text-[10px] font-bold text-slate-400">
                        ब्रांड लोगो चुनें:
                      </label>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            updateSelectedElement({ logoUrl: '/brand/khabridas-logo.png' })
                          }
                          className={`p-1.5 rounded-lg border text-[10px] font-bold cursor-pointer ${
                            selectedElement.logoUrl === '/brand/khabridas-logo.png'
                              ? 'border-amber-400 bg-amber-950/50 text-amber-200'
                              : 'border-slate-700 bg-slate-800 text-slate-300'
                          }`}
                        >
                          खबरीदास लोगो
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateSelectedElement({ logoUrl: '/brand/bnw-logo-transparent.png' })
                          }
                          className={`p-1.5 rounded-lg border text-[10px] font-bold cursor-pointer ${
                            selectedElement.logoUrl === '/brand/bnw-logo-transparent.png'
                              ? 'border-red-400 bg-red-950/50 text-red-200'
                              : 'border-slate-700 bg-slate-800 text-slate-300'
                          }`}
                        >
                          ब्रेकिंग न्यूज़ वाला
                        </button>
                      </div>
                    </div>
                  )}

                  {selectedElement.type !== 'DIVIDER' && (
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 mb-1">
                        पाठ सामग्री:
                      </label>
                      <textarea
                        rows={activeTemplate.isSingleLine ? 3 : 2}
                        value={selectedElement.text || ''}
                        onChange={(e) => updateSelectedElement({ text: e.target.value })}
                        className="w-full text-xs px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-white font-medium focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <div className="bg-slate-800/80 p-2 rounded-lg border border-slate-700">
                      <label className="block text-[10px] font-bold text-slate-400 mb-0.5">बाएं से दूरी</label>
                      <input
                        type="number"
                        value={Math.round(selectedElement.x)}
                        onChange={(e) =>
                          updateSelectedElement({ x: parseFloat(e.target.value) || 0 })
                        }
                        className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs font-mono font-bold text-white"
                      />
                    </div>
                    <div className="bg-slate-800/80 p-2 rounded-lg border border-slate-700">
                      <label className="block text-[10px] font-bold text-slate-400 mb-0.5">ऊपर से दूरी</label>
                      <input
                        type="number"
                        value={Math.round(selectedElement.y)}
                        onChange={(e) =>
                          updateSelectedElement({ y: parseFloat(e.target.value) || 0 })
                        }
                        className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs font-mono font-bold text-white"
                      />
                    </div>
                    <div className="bg-slate-800/80 p-2 rounded-lg border border-slate-700">
                      <label className="block text-[10px] font-bold text-slate-400 mb-0.5">चौड़ाई</label>
                      <input
                        type="number"
                        value={Math.round(selectedElement.width)}
                        onChange={(e) =>
                          updateSelectedElement({ width: parseFloat(e.target.value) || 10 })
                        }
                        className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs font-mono font-bold text-white"
                      />
                    </div>
                    <div className="bg-slate-800/80 p-2 rounded-lg border border-slate-700">
                      <label className="block text-[10px] font-bold text-slate-400 mb-0.5">ऊंचाई</label>
                      <input
                        type="number"
                        value={Math.round(selectedElement.height)}
                        onChange={(e) =>
                          updateSelectedElement({ height: parseFloat(e.target.value) || 1 })
                        }
                        className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs font-mono font-bold text-white"
                      />
                    </div>
                  </div>

                  {/* Quick Align Buttons */}
                  <div className="grid grid-cols-4 gap-1 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => updateSelectedElement({ x: 12 })}
                      className="py-1.5 bg-slate-800 hover:bg-slate-700 rounded border border-slate-700 cursor-pointer"
                    >
                      बाएं
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateSelectedElement({
                          x: Math.round(Math.max(12, (848 - selectedElement.width) / 2)),
                        })
                      }
                      className="py-1.5 bg-slate-800 hover:bg-slate-700 rounded border border-slate-700 cursor-pointer"
                    >
                      मध्य
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateSelectedElement({
                          x: Math.round(Math.max(12, 848 - selectedElement.width - 12)),
                        })
                      }
                      className="py-1.5 bg-slate-800 hover:bg-slate-700 rounded border border-slate-700 cursor-pointer"
                    >
                      दाएं
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSelectedElement({ x: 6, width: 836 })}
                      className="py-1.5 bg-indigo-900/70 hover:bg-indigo-800 rounded border border-indigo-700 cursor-pointer"
                    >
                      पूर्ण
                    </button>
                  </div>

                  {selectedElement.type !== 'DIVIDER' && (
                    <>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="bg-slate-800/80 p-2 rounded-lg border border-slate-700">
                          <label className="block text-[10px] font-bold text-slate-400 mb-0.5">अक्षर आकार</label>
                          <input
                            type="number"
                            min={6}
                            max={72}
                            step={0.5}
                            value={selectedElement.fontSize || 12}
                            onChange={(e) =>
                              updateSelectedElement({
                                fontSize: parseFloat(e.target.value) || 10,
                              })
                            }
                            className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs font-mono font-bold text-white"
                          />
                        </div>
                        <div className="bg-slate-800/80 p-2 rounded-lg border border-slate-700">
                          <label className="block text-[10px] font-bold text-slate-400 mb-0.5">मोटाई</label>
                          <select
                            value={String(selectedElement.fontWeight || '700')}
                            onChange={(e) =>
                              updateSelectedElement({ fontWeight: e.target.value })
                            }
                            className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs font-bold text-white"
                          >
                            <option value="400">सामान्य</option>
                            <option value="600">मध्यम</option>
                            <option value="700">गहरा</option>
                            <option value="900">अति गहरा</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div className="bg-slate-800/80 p-2 rounded-lg border border-slate-700 flex items-center justify-between">
                          <span className="text-[10px] font-bold text-slate-400">अक्षर रंग:</span>
                          <input
                            type="color"
                            value={selectedElement.color || '#0F172A'}
                            onChange={(e) => updateSelectedElement({ color: e.target.value })}
                            className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                          />
                        </div>
                        <div className="bg-slate-800/80 p-2 rounded-lg border border-slate-700 flex items-center justify-between">
                          <span className="text-[10px] font-bold text-slate-400">पृष्ठभूमि:</span>
                          <div className="flex items-center gap-1">
                            <input
                              type="color"
                              value={
                                selectedElement.backgroundColor === 'transparent'
                                  ? '#FFFFFF'
                                  : selectedElement.backgroundColor || '#FFFFFF'
                              }
                              onChange={(e) =>
                                updateSelectedElement({ backgroundColor: e.target.value })
                              }
                              className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                            />
                            <button
                              type="button"
                              onClick={() => updateSelectedElement({ backgroundColor: 'transparent' })}
                              className="text-[9px] text-slate-400 hover:text-white px-1 cursor-pointer"
                              title="पारदर्शी"
                            >
                              ×
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-1 bg-slate-800 p-1 rounded-lg border border-slate-700">
                        {[
                          { id: 'left', label: 'बाएं' },
                          { id: 'center', label: 'मध्य' },
                          { id: 'right', label: 'दाएं' },
                        ].map((al) => (
                          <button
                            key={al.id}
                            type="button"
                            onClick={() => updateSelectedElement({ textAlign: al.id as any })}
                            className={`py-1 rounded text-center font-bold cursor-pointer ${
                              selectedElement.textAlign === al.id
                                ? 'bg-blue-600 text-white'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            {al.label}
                          </button>
                        ))}
                      </div>
                    </>
                  )}

                  {selectedElement.type === 'DIVIDER' && (
                    <div className="bg-slate-800/80 p-2 rounded-lg border border-slate-700 flex items-center justify-between">
                      <span className="text-[10px] font-bold text-slate-400">रेखा का रंग:</span>
                      <input
                        type="color"
                        value={selectedElement.backgroundColor || '#0F172A'}
                        onChange={(e) =>
                          updateSelectedElement({ backgroundColor: e.target.value })
                        }
                        className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                      />
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-6 text-center text-slate-500 text-xs font-bold">
                  कैनवास पर किसी तत्व पर क्लिक करें
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
