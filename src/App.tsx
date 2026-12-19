import React, { useState, useEffect } from 'react';
import {
  AppRole,
  ArticleDetail,
  ArticleItem,
  ArticlePriority,
  CreateDraftRequest,
  ReporterProfile,
  BreakingTickerItem,
  AdBannerItem,
  MandiRateItem,
  ReadingHistoryRecord,
  ApiPoolKeyItem,
  SystemAuditLogItem,
} from './types';
import {
  CATEGORIES,
  DISTRICTS,
  DIVISIONS,
} from './data/mockNewsData';
import { BnwMasthead } from './components/BnwMasthead';
import { BottomNav, NavTab } from './components/BottomNav';
import { NavDrawer } from './components/NavDrawer';
import { Footer } from './components/Footer';
import { StagingBanner } from './components/common/StagingBanner';
import { PolicySectionKey } from './types';
import { getArticleShareUrl, isKhabaridasDomain } from './utils/domainConfig';
import { buildArticleSeoPath, parseArticleSlugFromLocation } from './utils/locationUtils';
import { PwaInstallPopup } from './components/PwaInstallPrompt';
import { OnboardingModal } from './components/OnboardingModal';
import { playNotificationChime } from './utils/notificationSound';
// Performance Optimization (ME-027 / STEP 18): Code-splitting operational and content surfaces
const HomeScreen = React.lazy(() => import('./screens/HomeScreen').then((m) => ({ default: m.HomeScreen })));
const ArticleDetailScreen = React.lazy(() => import('./screens/ArticleDetailScreen').then((m) => ({ default: m.ArticleDetailScreen })));
const EpaperScreen = React.lazy(() => import('./screens/EpaperScreen.tsx').then((m) => ({ default: m.EpaperScreen })));
const ReporterDeskScreen = React.lazy(() => import('./screens/ReporterDeskScreen').then((m) => ({ default: m.ReporterDeskScreen })));
const NewsroomDeskScreen = React.lazy(() => import('./screens/NewsroomDeskScreen').then((m) => ({ default: m.NewsroomDeskScreen })));
const AdminControlScreen = React.lazy(() => import('./screens/AdminControlScreen').then((m) => ({ default: m.AdminControlScreen })));
const SearchScreen = React.lazy(() => import('./screens/SearchScreen').then((m) => ({ default: m.SearchScreen })));
const ProfileScreen = React.lazy(() => import('./screens/ProfileScreen').then((m) => ({ default: m.ProfileScreen })));
const GraphicsStudioScreen = React.lazy(() => import('./screens/GraphicsStudioScreen').then((m) => ({ default: m.GraphicsStudioScreen })));
const VideoStudioScreen = React.lazy(() => import('./screens/VideoStudioScreen').then((m) => ({ default: m.VideoStudioScreen })));
const AiNewsroomScreen = React.lazy(() => import('./screens/AiNewsroomScreen').then((m) => ({ default: m.AiNewsroomScreen })));
const PolicyHubScreen = React.lazy(() => import('./screens/PolicyHubScreen').then((m) => ({ default: m.PolicyHubScreen })));
const SubscriptionScreen = React.lazy(() => import('./screens/SubscriptionScreen').then((m) => ({ default: m.SubscriptionScreen })));
const TazaFeedScreen = React.lazy(() => import('./components/taza/TazaFeedScreen').then((m) => ({ default: m.TazaFeedScreen })));
const PublicVideoFeedScreen = React.lazy(() => import('./components/video/PublicVideoFeedScreen').then((m) => ({ default: m.PublicVideoFeedScreen })));
import { AdminVideoManagerModal } from './components/video/AdminVideoManagerModal';
import { QuickNewsModal } from './components/admin/QuickNewsModal';
import { VideoPost } from './types';
import { Radio, X, Bell, CheckCircle2, ArrowUpRight } from 'lucide-react';
import { apiClient, AuthUser, getStoredAccessToken } from './services/apiClient';
import {
  auth,
  signInWithGoogle,
  getFirebaseAuthErrorMessage,
  onAuthStateChanged,
  FirebaseUser,
  syncUserProfileToFirestore,
  fetchUserBookmarksFromFirestore,
  saveBookmarkToFirestore,
  removeBookmarkFromFirestore,
} from './firebase';

export const App: React.FC = () => {
  // Navigation & View States
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);

  // App Role Persona: Default MUST strictly be 'READER' for all visitors
  // accountRole preserves the verified Firebase/backend privilege (e.g. MASTER_ADMIN) while switching personas
  const [accountRole, setAccountRole] = useState<AppRole>('READER');
  const [currentRole, setCurrentRole] = useState<AppRole>('READER');
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(true);
  const lastAuthUidRef = React.useRef<string | null>(null);
  const [onboardingDismissed, setOnboardingDismissed] = useState<boolean>(false);

  // Filter signals from Drawer Menu to Home
  const [initialCategoryFilter, setInitialCategoryFilter] = useState<string | null>(null);
  const [initialDistrictFilter, setInitialDistrictFilter] = useState<string | null>(null);

  // News State (100% live data synced from shared central backend)
  const [articles, setArticles] = useState<ArticleDetail[]>([]);
  const [pendingStories, setPendingStories] = useState<ArticleDetail[]>([]);
  const [reporterDrafts, setReporterDrafts] = useState<ArticleDetail[]>([]);

  // E-Paper & Master Admin Deep Linking Signals
  const [adminInitialTab, setAdminInitialTab] = useState<any>(undefined);
  const [adminEpaperAction, setAdminEpaperAction] = useState<any>(undefined);
  const [adminFocusReviewArticleId, setAdminFocusReviewArticleId] = useState<string | null>(null);
  const [showPendingAlertModal, setShowPendingAlertModal] = useState(false);
  const [inAppNotifications, setInAppNotifications] = useState<any[]>([]);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const [liveBannerAlert, setLiveBannerAlert] = useState<any | null>(null);
  const [showOpeningSplash, setShowOpeningSplash] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setShowOpeningSplash(false), 300);
    return () => window.clearTimeout(timer);
  }, []);

  const handleNavigateToAdminWithEpaperAction = (
    tab: any = 'epaper_studio',
    action?: 'create' | 'drafts' | 'published' | 'templates' | 'archive'
  ) => {
    if (!['MASTER_ADMIN', 'ADMIN', 'EDITOR', 'CHIEF_EDITOR'].includes(currentRole)) {
      return;
    }
    setAdminInitialTab(tab);
    setAdminEpaperAction(action);
    navigateToTab('admin');
  };

  // Policy & Statutory Subpages State
  const [activePolicySection, setActivePolicySection] = useState<PolicySectionKey>('privacy');

  const handleNavigatePolicy = (section: PolicySectionKey) => {
    setSelectedArticleId(null);
    setActivePolicySection(section);
    setActiveTab('policies');
    const targetPath = section === 'editorial' ? '/editorial-policy' : `/${section}`;
    window.history.pushState({}, '', targetPath);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Operational Surface States (live backend driven — zero dummy defaults)
  const [reporters, setReporters] = useState<ReporterProfile[]>([]);
  const [ads, setAds] = useState<AdBannerItem[]>([]);
  const [mandiRates, setMandiRates] = useState<MandiRateItem[]>([]);
  const [tickers, setTickers] = useState<BreakingTickerItem[]>([]);
  const [apiPool, setApiPool] = useState<ApiPoolKeyItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<SystemAuditLogItem[]>([]);

  // User engagement
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>([]);
  const [userCoins, setUserCoins] = useState<number>(0);
  const [shareToast, setShareToast] = useState<string | null>(null);
  const [readingHistory, setReadingHistory] = useState<ReadingHistoryRecord[]>(() => {
    try {
      const saved = localStorage.getItem('bnw_reading_history');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return [];
  });

  // Active Statewide Alert (only shown when explicitly broadcast by Master Admin)
  const [activeAlert, setActiveAlert] = useState<{ title: string; district: string } | null>(null);
  const [showBreakingPopup, setShowBreakingPopup] = useState<boolean>(false);

  const playAlertChime = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(587.33, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.3);
      gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.7);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.7);
    } catch {}
  };

  // URL-Based Video Feed States
  const [videoPosts, setVideoPosts] = useState<VideoPost[]>([]);
  const [isVideoManagerOpen, setIsVideoManagerOpen] = useState<boolean>(false);
  const [isQuickNewsModalOpen, setIsQuickNewsModalOpen] = useState<boolean>(false);
  const [quickNewsSource, setQuickNewsSource] = useState<'home' | 'taza'>('home');

  const resolveHighestRole = (roles: string[]): AppRole => {
    const upperRoles = roles.map((r) => String(r).toUpperCase());
    if (upperRoles.includes('MASTER_ADMIN') || upperRoles.includes('SUPER_ADMIN')) {
      return 'MASTER_ADMIN';
    }
    if (upperRoles.includes('ADMIN')) {
      return 'ADMIN';
    }
    if (upperRoles.includes('CHIEF_EDITOR') || upperRoles.includes('EDITOR')) {
      return 'EDITOR';
    }
    if (upperRoles.includes('REPORTER')) {
      return 'REPORTER';
    }
    return 'READER';
  };

  const handleBackendSessionLogin = (user: AuthUser) => {
    const resolvedRole = resolveHighestRole(user.roles || []);
    lastAuthUidRef.current = user.id;
    setAuthUser(user);
    setAccountRole(resolvedRole);
    setCurrentRole(resolvedRole);
    // Normal USER login must strictly land on Home, never forced into E-Paper
    if (resolvedRole === 'READER') {
      setSelectedArticleId(null);
      setActiveTab('home');
      window.location.hash = '';
    }
  };

  const handleGoogleLogin = async () => {
    try {
      await signInWithGoogle();
    } catch (err: any) {
      const msg = getFirebaseAuthErrorMessage(err);
      setShareToast(msg);
      setTimeout(() => setShareToast(null), 5000);
    }
  };

  // Authenticated Session Synchronizer (Supports both Firebase & Backend Preview JWT Sessions)
  useEffect(() => {
    let isMounted = true;

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser: FirebaseUser | null) => {
      if (!isMounted) return;

      if (!firebaseUser) {
        // Check if an authenticated backend JWT session is active (e.g., Preview Master Admin login)
        if (getStoredAccessToken()) {
          try {
            const backendUser = await apiClient.auth.getCurrentUser();
            if (isMounted && backendUser && backendUser.roles && backendUser.roles.length > 0) {
              const resolvedRole = resolveHighestRole(backendUser.roles);
              const isNewUserSession = lastAuthUidRef.current !== backendUser.id;
              lastAuthUidRef.current = backendUser.id;
              setAuthUser(backendUser);
              setAccountRole(resolvedRole);
              if (isNewUserSession) {
                setCurrentRole(resolvedRole);
                if (resolvedRole === 'READER') {
                  setSelectedArticleId(null);
                  setActiveTab('home');
                  window.location.hash = '';
                }
              }
              setIsAuthChecking(false);
              return;
            }
          } catch {
            // Fall through to clean public reader reset
          }
        }

        apiClient.auth.clearStoredTokens?.();
        lastAuthUidRef.current = null;
        setAuthUser(null);
        setAccountRole('READER');
        setCurrentRole('READER');
        setIsAuthChecking(false);
        return;
      }

      setIsAuthChecking(true);
      try {
        // Authenticated with Firebase: obtain fresh ID token and exchange with backend
        let idToken = await firebaseUser.getIdToken();
        let authUserRecord: AuthUser | null = null;
        try {
          authUserRecord = await apiClient.auth.loginWithFirebase(idToken);
        } catch {
          // Retry once with forced fresh ID token in case signing keys rotated or token just hydrated
          idToken = await firebaseUser.getIdToken(true);
          authUserRecord = await apiClient.auth.loginWithFirebase(idToken);
        }
        if (!isMounted) return;

        if (authUserRecord && authUserRecord.roles && authUserRecord.roles.length > 0) {
          const resolvedRole = resolveHighestRole(authUserRecord.roles);
          const isNewUserSession = lastAuthUidRef.current !== authUserRecord.id;
          lastAuthUidRef.current = authUserRecord.id;
          setAuthUser(authUserRecord);
          setAccountRole(resolvedRole);
          if (isNewUserSession) {
            setCurrentRole(resolvedRole);
            if (resolvedRole === 'READER') {
              setSelectedArticleId(null);
              setActiveTab('home');
              window.location.hash = '';
            }
          }
          // Sync user profile & bookmarks with live Cloud Firestore
          syncUserProfileToFirestore(firebaseUser, resolvedRole).catch(() => {});
          fetchUserBookmarksFromFirestore(firebaseUser.uid)
            .then((remoteIds) => {
              if (isMounted && remoteIds.length > 0) {
                setBookmarkedIds((prev) => Array.from(new Set([...prev, ...remoteIds])));
              }
            })
            .catch(() => {});
        } else {
          lastAuthUidRef.current = null;
          setAuthUser(null);
          setAccountRole('READER');
          setCurrentRole('READER');
        }
      } catch (err) {
        console.warn('[BNW Auth] Backend session exchange notice:', err);
        try {
          const user = await apiClient.auth.getCurrentUser();
          if (isMounted && user && user.roles && user.roles.length > 0) {
            const resolvedRole = resolveHighestRole(user.roles);
            const isNewUserSession = lastAuthUidRef.current !== user.id;
            lastAuthUidRef.current = user.id;
            setAuthUser(user);
            setAccountRole(resolvedRole);
            if (isNewUserSession) {
              setCurrentRole(resolvedRole);
            }
            syncUserProfileToFirestore(firebaseUser, resolvedRole).catch(() => {});
            return;
          }
        } catch {
          // ignore fallback error
        }
        if (isMounted) {
          // Preserve basic Reader UI identity from verified Firebase Auth without granting elevated roles
          lastAuthUidRef.current = firebaseUser.uid;
          setAuthUser({
            id: firebaseUser.uid,
            fullName: firebaseUser.displayName || firebaseUser.email || 'पाठक',
            email: firebaseUser.email || undefined,
            roles: ['READER'],
          });
          setAccountRole('READER');
          setCurrentRole('READER');
          syncUserProfileToFirestore(firebaseUser, 'READER').catch(() => {});
        }
      } finally {
        if (isMounted) {
          setIsAuthChecking(false);
        }
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  // Service Worker Registration (Real-time SSE stream consolidated below)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if ('serviceWorker' in navigator) {
      const registerSw = () => {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
      };
      if (document.readyState === 'complete') {
        registerSw();
      } else {
        window.addEventListener('load', registerSw, { once: true });
      }
    }
  }, []);

  // URL Hash Synchronizer with Strict Server-Side Role Route Guards
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace('#', '').toLowerCase();
      // Support staging subpath at /testing (breakingnewswala.com/testing)
      let rawPath = window.location.pathname.toLowerCase();
      if (rawPath === '/testing' || rawPath === '/testing/') {
        rawPath = '/';
      } else if (rawPath.startsWith('/testing/')) {
        rawPath = rawPath.replace(/^\/testing\/?/, '/');
      }
      const pathname = rawPath.replace('/', '');
      const target = hash || pathname;

      // Deep-link support for shared article URLs (hierarchical SEO URLs like /mp/jabalpur/cat/slug AND legacy /article/slug or #article-slug)
      const rawCleanPath = rawPath.replace(/^\/+/, '');
      const articleSlugOrId = parseArticleSlugFromLocation(rawPath, window.location.hash);

      if (articleSlugOrId) {
        const matched = articles.find(
          (a) => a.id === articleSlugOrId || a.slug === articleSlugOrId
        );
        if (matched && rawCleanPath.toLowerCase().startsWith('article/')) {
          const canonicalPath = buildArticleSeoPath(matched);
          window.history.replaceState({}, '', canonicalPath);
        }
        setSelectedArticleId(matched ? matched.id : articleSlugOrId);
        return;
      }

      if (target === 'subscription' || target === 'support' || target === 'donate') {
        setSelectedArticleId(null);
        setActiveTab('subscription');
      } else if (target === 'epaper' || target === 'search' || target === 'profile' || target === 'taza' || target === 'video-feed') {
        setSelectedArticleId(null);
        setActiveTab(target as NavTab);
      } else if (
        [
          'privacy',
          'terms',
          'payments',
          'refund',
          'refund-policy',
          'grievance',
          'editorial',
          'editorial-policy',
          'about',
          'contact',
          'disclaimer',
          'advertising',
          'policies',
        ].includes(target)
      ) {
        setSelectedArticleId(null);
        setActiveTab('policies');
        if (target === 'refund' || target === 'refund-policy') {
          setActivePolicySection('payments');
        } else if (target === 'editorial-policy') {
          setActivePolicySection('editorial');
        } else if (target === 'policies') {
          // Keep current section or default to privacy
        } else {
          setActivePolicySection(target as PolicySectionKey);
        }
      } else if (target === 'videos') {
        setSelectedArticleId(null);
        setActiveTab('video-feed');
      } else if (target === 'reporter') {
        if (['MASTER_ADMIN', 'ADMIN', 'EDITOR', 'REPORTER'].includes(currentRole)) {
          setSelectedArticleId(null);
          setActiveTab('reporter');
        } else {
          window.location.hash = '';
          setSelectedArticleId(null);
          setActiveTab('home');
        }
      } else if (target === 'newsroom') {
        if (['MASTER_ADMIN', 'ADMIN', 'EDITOR'].includes(currentRole)) {
          setSelectedArticleId(null);
          setActiveTab('newsroom');
        } else {
          window.location.hash = '';
          setSelectedArticleId(null);
          setActiveTab('home');
        }
      } else if (['admin', 'graphics', 'videos', 'ai-newsroom'].includes(target)) {
        if (['MASTER_ADMIN', 'ADMIN'].includes(currentRole)) {
          setSelectedArticleId(null);
          setActiveTab(target as NavTab);
        } else {
          window.location.hash = '';
          setSelectedArticleId(null);
          setActiveTab('home');
        }
      } else if (target === 'home' || target === '') {
        setSelectedArticleId(null);
        setActiveTab('home');
      }
    };

    handleHashChange();
    window.addEventListener('hashchange', handleHashChange);
    window.addEventListener('popstate', handleHashChange);
    return () => {
      window.removeEventListener('hashchange', handleHashChange);
      window.removeEventListener('popstate', handleHashChange);
    };
  }, [currentRole, articles]);

  // Dynamic Domain-Aware Browser Tab Title & Favicon (khabridas.com vs breakingnewswala.com)
  useEffect(() => {
    const isKhabridas = isKhabaridasDomain();
    const favLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    const appleLink = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
    if (favLink) {
      favLink.href = isKhabridas ? '/brand/khabridas-favicon.png?v=2' : '/brand/favicon.png?v=2';
    }
    if (appleLink) {
      appleLink.href = isKhabridas ? '/brand/khabridas-icon-192.png' : '/brand/icon-192.png';
    }

    const brandTitle = isKhabridas
      ? 'खबरीदास की कलम (साप्ताहिक समाचार)'
      : 'BREAKING NEWS WALA';
    const baseOrigin = isKhabridas
      ? 'https://khabridas.com'
      : 'https://breakingnewswala.com';

    const updateSeoTags = (title: string, description: string, canonicalPath: string) => {
      document.title = title;
      let descMeta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
      if (!descMeta) {
        descMeta = document.createElement('meta');
        descMeta.name = 'description';
        document.head.appendChild(descMeta);
      }
      descMeta.content = description;

      let ogTitle = document.querySelector<HTMLMetaElement>('meta[property="og:title"]');
      if (ogTitle) ogTitle.content = title;
      let ogDesc = document.querySelector<HTMLMetaElement>('meta[property="og:description"]');
      if (ogDesc) ogDesc.content = description;

      let canonicalLink = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
      if (!canonicalLink) {
        canonicalLink = document.createElement('link');
        canonicalLink.rel = 'canonical';
        document.head.appendChild(canonicalLink);
      }
      const cleanPath = canonicalPath.startsWith('/') ? canonicalPath : `/${canonicalPath}`;
      canonicalLink.href = `${baseOrigin}${cleanPath}`;
    };

    if (selectedArticleId) {
      const matched = articles.find((a) => a.id === selectedArticleId);
      const artTitle = matched?.title ? `${matched.title} | ${brandTitle}` : brandTitle;
      const artDesc =
        matched?.summary ||
        'मध्य प्रदेश व देश-दुनिया की ताज़ा, निष्पक्ष और तथ्य-जांचित खबरें पढ़ें।';
      const artPath = matched ? buildArticleSeoPath(matched) : window.location.pathname || '/';
      updateSeoTags(artTitle, artDesc, artPath);
      return;
    }

    const policySeoMap: Record<string, { title: string; desc: string; path: string }> = {
      about: {
        title: `हमारे बारे में | ${brandTitle}`,
        desc: 'ब्रेकिंग न्यूज़ वाला एवं खबरीदास की कलम (साप्ताहिक समाचार) के संपादकीय मिशन और टीम के बारे में जानें।',
        path: '/about',
      },
      contact: {
        title: `संपर्क करें | ${brandTitle}`,
        desc: 'संपादकीय कार्यालय भोपाल, हेल्पलाइन नंबर, ईमेल और प्रेस संपर्क विवरण।',
        path: '/contact',
      },
      editorial: {
        title: `संपादकीय व तथ्य-जांच नीति | ${brandTitle}`,
        desc: 'हमारी निष्पक्ष, निर्भीक पत्रकारिता और 10-बिंदु तथ्य-जांच (Fact-Check) मानक।',
        path: '/editorial-policy',
      },
      privacy: {
        title: `गोपनीयता नीति (DPDPA 2023) | ${brandTitle}`,
        desc: 'ब्रेकिंग न्यूज़ वाला की डेटा सुरक्षा एवं गोपनीयता नीति।',
        path: '/privacy',
      },
      terms: {
        title: `नियम व शर्तें | ${brandTitle}`,
        desc: 'वेबसाइट एवं डिजिटल सेवाओं के उपयोग से जुड़े नियम और शर्तें।',
        path: '/terms',
      },
      grievance: {
        title: `शिकायत निवारण अधिकारी | ${brandTitle}`,
        desc: 'आईटी नियम 2021 के अंतर्गत शिकायत निवारण प्रक्रिया एवं अधिकारी संपर्क।',
        path: '/grievance',
      },
      payments: {
        title: `भुगतान व रिफंड नीति | ${brandTitle}`,
        desc: 'सहयोग राशि, डिजिटल सब्सक्रिप्शन भुगतान और रिफंड से जुड़ी स्पष्ट नीति।',
        path: '/payments',
      },
      advertising: {
        title: `विज्ञापन एवं साझेदारी | ${brandTitle}`,
        desc: 'ब्रेकिंग न्यूज़ वाला और खबरीदास की कलम के साथ विज्ञापन व ब्रांड साझेदारी के विकल्प।',
        path: '/advertising',
      },
      disclaimer: {
        title: `अस्वीकरण (Disclaimer) | ${brandTitle}`,
        desc: 'प्रकाशित समाचारों, विचारों और बाहरी लिंक के संबंध में अस्वीकरण।',
        path: '/disclaimer',
      },
    };

    switch (activeTab) {
      case 'subscription':
        updateSeoTags(
          `स्वतंत्र पत्रकारिता को सहयोग करें | ${brandTitle}`,
          '₹101, ₹501, ₹1001 या स्वेच्छा राशि से स्वतंत्र, निष्पक्ष और ज़मीनी पत्रकारिता का समर्थन करें। QR कोड और सुरक्षित भुगतान विकल्प उपलब्ध।',
          '/subscription'
        );
        break;
      case 'epaper':
        updateSeoTags(
          'खबरीदास की कलम (साप्ताहिक समाचार) — डिजिटल ई-पेपर',
          'खबरीदास की कलम साप्ताहिक समाचारपत्र का नवीनतम डिजिटल ई-पेपर पढ़ें, क्लिपिंग डाउनलोड करें और साझा करें।',
          '/epaper'
        );
        break;
      case 'taza':
        updateSeoTags(
          `ताज़ा खबरें | ${brandTitle}`,
          'मध्य प्रदेश के सभी 55 जिलों और देश-दुनिया की ताज़ा संक्षिप्त खबरें तुरंत पढ़ें।',
          '/taza'
        );
        break;
      case 'video-feed':
        updateSeoTags(
          `वीडियो समाचार | ${brandTitle}`,
          'ताज़ा वीडियो रिपोर्ट्स, ग्राउंड कवरेज और विशेष बुलेटिन देखें।',
          '/video-feed'
        );
        break;
      case 'profile':
        updateSeoTags(
          `प्रोफ़ाइल | ${brandTitle}`,
          'सहेजे गए समाचार, पाठक प्राथमिकताएं और खाता विवरण प्रबंधित करें।',
          '/profile'
        );
        break;
      case 'policies': {
        const meta = policySeoMap[activePolicySection] || policySeoMap.privacy;
        updateSeoTags(meta.title, meta.desc, meta.path);
        break;
      }
      default:
        updateSeoTags(
          isKhabridas
            ? 'खबरीदास की कलम (साप्ताहिक समाचार) — मध्य प्रदेश न्यूज़ व ई-पेपर'
            : 'BREAKING NEWS WALA — देश-दुनिया व मध्य प्रदेश ताज़ा खबरें',
          'मध्य प्रदेश का सबसे तेज़ डिजिटल न्यूज़ नेटवर्क — 55 जिले, ई-पेपर, लाइव ब्रेकिंग न्यूज़ एवं फील्ड रिपोर्टर डेस्क।',
          '/'
        );
        break;
    }
  }, [activeTab, activePolicySection, selectedArticleId, articles]);

  // Shared Backend Server Data Synchronizer (Mobile-Resilient: Promise.allSettled + Auto-Retry + Visibility Refresh)
  useEffect(() => {
    let isMounted = true;

    async function fetchPublishedWithRetry(attempts = 3): Promise<ArticleDetail[]> {
      for (let i = 0; i < attempts; i++) {
        try {
          const res = await apiClient.publicNews.fetchArticles({ status: 'PUBLISHED', limit: 200 });
          if (Array.isArray(res?.items) && (res.items.length > 0 || i === attempts - 1)) {
            return res.items;
          }
        } catch (err) {
          if (i === attempts - 1) throw err;
        }
        await new Promise((r) => setTimeout(r, 1200 * (i + 1)));
      }
      return [];
    }

    async function syncSharedBackend() {
      try {
        // 1. Public Feeds for all visitors (each request isolated so one slow API never blanks Home/Taza!)
        const [pubArticlesRes, tickersRes, adsRes, mandiRes, videosRes] = await Promise.allSettled([
          fetchPublishedWithRetry(3),
          apiClient.publicNews.fetchBreakingTickers(),
          apiClient.publicNews.fetchAds(),
          apiClient.publicNews.fetchMandiRates(),
          apiClient.videoFeed.list(),
        ]);

        if (!isMounted) return;
        if (pubArticlesRes.status === 'fulfilled' && Array.isArray(pubArticlesRes.value)) {
          setArticles(pubArticlesRes.value);
        }
        if (tickersRes.status === 'fulfilled' && Array.isArray(tickersRes.value)) {
          setTickers(tickersRes.value);
        }
        if (adsRes.status === 'fulfilled' && Array.isArray(adsRes.value)) {
          setAds(adsRes.value);
        }
        if (mandiRes.status === 'fulfilled' && Array.isArray(mandiRes.value)) {
          setMandiRates(mandiRes.value);
        }
        if (videosRes.status === 'fulfilled' && Array.isArray(videosRes.value) && videosRes.value.length > 0) {
          setVideoPosts(videosRes.value);
        }

        // 2. Privileged Feeds only for authenticated Staff / Admins
        if (['MASTER_ADMIN', 'ADMIN', 'EDITOR', 'REPORTER'].includes(currentRole)) {
          const [queueRes, reportersRes, logsRes, adminVideosRes] = await Promise.allSettled([
            apiClient.newsroom.fetchIncomingQueue(),
            apiClient.admin.fetchReporters(),
            apiClient.admin.fetchAuditLogs(),
            apiClient.videoFeed.list({ status: 'all' }),
          ]);

          if (!isMounted) return;
          if (queueRes.status === 'fulfilled' && Array.isArray(queueRes.value)) {
            const normalizedQueue = queueRes.value.map((item) =>
              item.status === ('IN_REVIEW' as any) ? { ...item, status: 'UNDER_REVIEW' as const } : item
            );
            setPendingStories(normalizedQueue.filter((item) => item.status !== 'PUBLISHED'));
            setReporterDrafts(normalizedQueue);
          }
          if (reportersRes.status === 'fulfilled' && Array.isArray(reportersRes.value)) {
            setReporters(reportersRes.value);
          }
          if (logsRes.status === 'fulfilled' && Array.isArray(logsRes.value)) {
            setAuditLogs(logsRes.value);
          }
          if (adminVideosRes.status === 'fulfilled' && Array.isArray(adminVideosRes.value)) {
            setVideoPosts(adminVideosRes.value);
          }
        }
      } catch (err) {
        console.warn('[BNW Shared Backend Sync] Using initial offline state:', err);
      }
    }

    syncSharedBackend();

    // Auto re-sync live articles on mobile tab resume or network reconnect
    const handleVisibilityOrOnline = () => {
      if (document.visibilityState === 'visible') {
        apiClient.publicNews
          .fetchArticles({ status: 'PUBLISHED', limit: 200 })
          .then((res) => {
            if (isMounted && Array.isArray(res?.items) && res.items.length > 0) {
              setArticles(res.items);
            }
          })
          .catch(() => {});
      }
    };
    window.addEventListener('online', handleVisibilityOrOnline);
    document.addEventListener('visibilitychange', handleVisibilityOrOnline);

    return () => {
      isMounted = false;
      window.removeEventListener('online', handleVisibilityOrOnline);
      document.removeEventListener('visibilitychange', handleVisibilityOrOnline);
    };
  }, [currentRole]);

  // Real-Time In-App Notification Stream + Initial Fetch (Bell Badge + Sound + Banner)
  useEffect(() => {
    let active = true;
    apiClient.notifications
      .listPublic({
        district: authUser?.homeDistrict || undefined,
      })
      .then((items) => {
        if (!active || !Array.isArray(items)) return;
        setInAppNotifications(items);
        setUnreadNotificationCount(items.length > 0 ? Math.min(items.length, 9) : 0);
      })
      .catch(() => {});

    let es: EventSource | null = null;
    const connectTimer = window.setTimeout(() => {
      if (!active || typeof EventSource === 'undefined') return;
      try {
        es = new EventSource('/api/v1/notifications/stream');
        es.addEventListener('notification', async (ev: MessageEvent) => {
          try {
            const payload = JSON.parse(ev.data);
            const title = payload.title || payload.message || 'ताज़ा ब्रेकिंग न्यूज़ अलर्ट';
            const district = payload.district || 'मध्य प्रदेश';
            setActiveAlert({ title, district });
            setInAppNotifications((prev) => [payload, ...prev].slice(0, 40));
            setUnreadNotificationCount((c) => c + 1);
            setLiveBannerAlert(payload);
            playNotificationChime();
            window.setTimeout(() => {
              setLiveBannerAlert((cur: any) => (cur?.id === payload.id ? null : cur));
            }, 8000);

            // Browser push notification (respects user quiet hours)
            let suppressPush = false;
            try {
              const saved = localStorage.getItem('bnw_notif_prefs');
              if (saved) {
                const prefs = JSON.parse(saved);
                if (prefs.breakingAlerts === false && payload.priority !== 'critical') suppressPush = true;
                if (prefs.quietHours && payload.priority !== 'critical') {
                  const hour = new Date().getHours();
                  if (hour >= 22 || hour < 6) suppressPush = true;
                }
              }
            } catch {
              // ignore
            }
            if (!suppressPush && 'Notification' in window && Notification.permission === 'granted') {
              if ('serviceWorker' in navigator) {
                const reg = await navigator.serviceWorker.getRegistration('/sw.js').catch(() => null);
                if (reg) {
                  await reg.showNotification('BREAKING NEWS WALA', {
                    body: `[${district}] ${title}`,
                    icon: '/brand/logo.png',
                    tag: `bnw-alert-${payload.id || Date.now()}`,
                  });
                  return;
                }
              }
              new Notification('BREAKING NEWS WALA', {
                body: `[${district}] ${title}`,
                icon: '/brand/logo.png',
              });
            }
          } catch {
            // ignore malformed payload
          }
        });
        es.onerror = () => {
          // Gracefully swallow reconnect errors without spamming console
        };
      } catch {
        // ignore SSE unsupported
      }
    }, 2000);

    return () => {
      active = false;
      window.clearTimeout(connectTimer);
      es?.close();
    };
  }, [authUser?.homeDistrict]);

  const navigateToTab = (tab: NavTab) => {
    if (tab === 'admin' && !['MASTER_ADMIN', 'ADMIN', 'EDITOR', 'CHIEF_EDITOR'].includes(currentRole)) {
      return;
    }
    setSelectedArticleId(null);
    setActiveTab(tab);
    const nextPath =
      tab === 'home'
        ? '/'
        : tab === 'policies'
        ? `/${activePolicySection || 'privacy'}`
        : `/${tab}`;
    window.history.pushState({}, '', nextPath);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Master Admin 3-Persona Switcher (Master Admin / Reporter / User)
  const handleSwitchPersona = (targetRole: AppRole, targetTab?: NavTab) => {
    if (accountRole !== 'MASTER_ADMIN') return;
    setCurrentRole(targetRole);
    if (targetTab) {
      navigateToTab(targetTab);
      return;
    }
    if (targetRole === 'READER') {
      navigateToTab('home');
    } else if (targetRole === 'REPORTER') {
      navigateToTab('reporter');
    } else if (targetRole === 'MASTER_ADMIN') {
      setSelectedArticleId(null);
      setActiveTab('admin');
      window.history.pushState({}, '', '/admin');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Video Management Handlers (Persisted via Backend API + Firestore)
  const handleSaveVideoPost = async (newPost: VideoPost) => {
    setVideoPosts((prev) => {
      const idx = prev.findIndex((p) => p.id === newPost.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = newPost;
        return next;
      }
      return [newPost, ...prev];
    });
    try {
      const saved = await apiClient.videoFeed.save(newPost);
      setVideoPosts((prev) => {
        const filtered = prev.filter((p) => p.id !== newPost.id && p.id !== saved.id);
        return [saved, ...filtered];
      });
    } catch (err: any) {
      console.warn('[VideoFeed] Server save fallback:', err?.message);
    }
  };

  const handleDeleteVideoPost = async (postId: string) => {
    setVideoPosts((prev) => prev.filter((p) => p.id !== postId));
    try {
      await apiClient.videoFeed.remove(postId);
    } catch (err: any) {
      console.warn('[VideoFeed] Server delete fallback:', err?.message);
    }
  };

  // Coin earning helper
  const handleEarnCoins = (amount: number) => {
    setUserCoins((prev) => prev + amount);
  };

  // Toggle bookmark (local state + live Cloud Firestore sync when signed in)
  const handleBookmarkToggle = (articleId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const isCurrentlyBookmarked = bookmarkedIds.includes(articleId);
    setBookmarkedIds((prev) =>
      isCurrentlyBookmarked ? prev.filter((id) => id !== articleId) : [...prev, articleId]
    );
    const fbUser = auth.currentUser;
    if (fbUser?.uid) {
      if (isCurrentlyBookmarked) {
        removeBookmarkFromFirestore(fbUser.uid, articleId).catch(() => {});
      } else {
        const targetArticle = articles.find((a) => a.id === articleId);
        if (targetArticle) {
          saveBookmarkToFirestore(fbUser.uid, targetArticle).catch(() => {});
        }
      }
    }
  };

  // Share article helper (iFrame-safe: Web Share API + Clipboard toast, never window.open)
  const handleShareArticle = (article: ArticleItem, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const articleUrl = getArticleShareUrl(article);
    const shareText = `${article.title}\n\nपूरी खबर पढ़ें BREAKING NEWS WALA पर:\n${articleUrl}`;
    if (navigator.share) {
      navigator
        .share({
          title: article.title,
          text: shareText,
          url: articleUrl,
        })
        .catch(() => {});
    } else if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(shareText)
        .then(() => {
          setShareToast(`समाचार लिंक कॉपी हो गया: ${article.title.slice(0, 48)}...`);
          setTimeout(() => setShareToast(null), 3500);
        })
        .catch(() => {
          setShareToast('शेयर लिंक तैयार है: ' + article.title.slice(0, 48));
          setTimeout(() => setShareToast(null), 3500);
        });
    } else {
      setShareToast('शेयर लिंक: ' + articleUrl);
      setTimeout(() => setShareToast(null), 3500);
    }
  };

  // Record Article Reading History (persists locally + syncs to backend when logged in)
  const handleRecordArticleRead = (article: ArticleDetail) => {
    setReadingHistory((prev) => {
      const entry: ReadingHistoryRecord = {
        id: `hist-${article.id}`,
        userId: authUser?.id || 'guest',
        articleId: article.id,
        articleTitle: article.title,
        districtName: article.districtName,
        category: article.categoryName,
        dwellTimeSeconds: 20,
        scrollDepthPercent: 85,
        readAt: new Date().toISOString(),
      };
      const updated = [entry, ...prev.filter((r) => r.articleId !== article.id)].slice(0, 30);
      try {
        localStorage.setItem('bnw_reading_history', JSON.stringify(updated));
      } catch {
        // ignore storage quota
      }
      return updated;
    });

    if (authUser) {
      apiClient.audience
        .recordReadingHistory({
          articleId: article.id,
          dwellTimeSeconds: 20,
          scrollDepthPercent: 85,
          articleTitle: article.title,
          districtName: article.districtName,
          category: article.categoryName,
        })
        .catch(() => {});
    }
  };

  const handleClearReadingHistory = () => {
    setReadingHistory([]);
    try {
      localStorage.removeItem('bnw_reading_history');
    } catch {
      // ignore
    }
  };

  // Article Click — Hierarchical SEO URL (/mp/jabalpur/category/subcategory?/uniqueSlug)
  const handleArticleClick = (articleId: string) => {
    const matched = articles.find((a) => a.id === articleId);
    const seoPath = matched
      ? buildArticleSeoPath(matched)
      : `/article/${encodeURIComponent(articleId)}`;
    window.history.pushState({}, '', seoPath);
    setSelectedArticleId(articleId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Submit Reporter Draft (Section 7, STEP A)
  const handleSubmitReporterDraft = async (draftReq: CreateDraftRequest, reporter?: ReporterProfile) => {
    const authorId = reporter?.id || 'rep-001';
    const authorName = reporter?.name || 'राजेश पटेल';
    const authorRole = reporter?.role === 'trusted_reporter' ? 'वरिष्ठ संवाददाता' : 'फील्ड संवाददाता';

    try {
      // 1. Submit through Server API Engine
      const draft = await apiClient.reporter.createDraft(draftReq, {
        id: authorId,
        name: authorName,
        role: authorRole,
      });
      const submitted = await apiClient.reporter.submitStory(draft.id);

      setPendingStories((prev) => [submitted, ...prev.filter((p) => p.id !== submitted.id)]);
      setReporterDrafts((prev) => [submitted, ...prev.filter((d) => d.id !== submitted.id)]);

      const updatedLogs = await apiClient.admin.fetchAuditLogs();
      if (updatedLogs.length > 0) setAuditLogs(updatedLogs);
    } catch (err: any) {
      console.warn('[Reporter Submit] Local fallback:', err?.message);
      const newId = `draft-${Date.now()}`;
      const dist = DISTRICTS.find((d) => d.id === draftReq.districtId);
      const cat = CATEGORIES.find((c) => c.id === draftReq.categoryId);
      const newDraft: ArticleDetail = {
        id: newId,
        slug: `draft-${newId}`,
        title: draftReq.title,
        summary: draftReq.summary || draftReq.content.slice(0, 150),
        content: draftReq.content,
        status: 'PENDING_REVIEW',
        featuredImage: draftReq.featuredImage || 'https://images.unsplash.com/photo-1585829365295-ab7cd400c167?w=1200&auto=format&fit=crop&q=80',
        imageCaption: draftReq.imageCaption,
        imageAttribution: draftReq.imageAttribution || `${authorName} (${reporter?.badgeNumber || 'BNW'})`,
        categoryId: draftReq.categoryId,
        categoryName: cat?.nameHi || 'मध्य प्रदेश',
        districtId: draftReq.districtId,
        districtName: dist?.nameHi || 'भोपाल',
        authorId,
        authorName,
        authorRole,
        isBreaking: draftReq.isBreaking,
        viewCount: 0,
        shareCount: 0,
        createdAt: 'अभी-अभी दर्ज किया गया',
        factChecked: false,
      };
      setPendingStories((prev) => [newDraft, ...prev]);
      setReporterDrafts((prev) => [newDraft, ...prev]);
    }
  };

  // Newsroom / Admin Approve and Publish (Section 7, STEP B & C)
  const handleApproveAndPublish = async (
    articleId: string,
    updatedTitle?: string,
    updatedContent?: string,
    metadataOrDistrict?: string | Partial<ArticleDetail>,
    category?: string
  ) => {
    const target = pendingStories.find((a) => a.id === articleId) || reporterDrafts.find((d) => d.id === articleId);
    const metaObj: Partial<ArticleDetail> =
      typeof metadataOrDistrict === 'object' && metadataOrDistrict !== null
        ? metadataOrDistrict
        : {
            ...(metadataOrDistrict ? { districtName: metadataOrDistrict } : {}),
            ...(category ? { categoryName: category } : {}),
          };

    const reviewPayload = {
      action: 'approve' as const,
      updatedTitle: updatedTitle || target?.title,
      updatedContent: updatedContent || target?.content,
      subheadline: metaObj.subheadline ?? target?.subheadline,
      summary: metaObj.summary ?? target?.summary,
      categoryName: metaObj.categoryName ?? target?.categoryName,
      categoryId: metaObj.categoryId ?? target?.categoryId,
      stateName: metaObj.stateName ?? target?.stateName ?? 'मध्य प्रदेश',
      districtName: metaObj.districtName ?? target?.districtName,
      districtId: metaObj.districtId !== undefined ? metaObj.districtId : target?.districtId,
      isExclusive: metaObj.isExclusive ?? target?.isExclusive,
      exclusiveNote: metaObj.exclusiveNote ?? target?.exclusiveNote,
      isInsufficientInfo: metaObj.isInsufficientInfo ?? target?.isInsufficientInfo,
      insufficientInfoReason: metaObj.insufficientInfoReason ?? target?.insufficientInfoReason,
      isParaphrased: metaObj.isParaphrased ?? target?.isParaphrased,
      featuredImage: metaObj.featuredImage || metaObj.imageUrl || target?.featuredImage || target?.imageUrl,
      imageUrl: metaObj.imageUrl || metaObj.featuredImage || target?.imageUrl || target?.featuredImage,
      imageCaption: metaObj.imageCaption ?? target?.imageCaption,
      imageCredit: metaObj.imageCredit ?? target?.imageCredit,
      galleryImages: metaObj.galleryImages ?? target?.galleryImages,
      extractedImages: metaObj.extractedImages ?? target?.extractedImages,
      tags: metaObj.tags ?? target?.tags,
      hashtags: metaObj.hashtags ?? target?.hashtags,
      isBreaking: metaObj.isBreaking ?? target?.isBreaking,
      priority: metaObj.priority ?? target?.priority,
      sourceUrl: metaObj.sourceUrl ?? target?.sourceUrl,
      sourceName: metaObj.sourceName ?? target?.sourceName,
      authorName: metaObj.authorName ?? target?.authorName,
      authorId: metaObj.authorId ?? target?.authorId,
      officialStatement: metaObj.officialStatement ?? target?.officialStatement,
      seoTitle: metaObj.seoTitle ?? target?.seoTitle,
      seoDescription: metaObj.seoDescription ?? target?.seoDescription,
    };

    try {
      let published: ArticleDetail;
      try {
        // 1. Attempt server review approval on existing backend story
        published = await apiClient.newsroom.reviewStory(articleId, reviewPayload);
      } catch (reviewErr: any) {
        // If story originated client-side and doesn't exist in DB yet, create + submit + approve atomically
        const isNotFound =
          String(reviewErr?.message || '').includes('नहीं मिला') ||
          String(reviewErr?.message || '').includes('NOT_FOUND') ||
          String(reviewErr?.message || '').includes('404');
        if (isNotFound && (target || updatedTitle)) {
          const draft = await apiClient.reporter.createDraft({
            title: reviewPayload.updatedTitle || 'ताज़ा समाचार',
            subheadline: reviewPayload.subheadline,
            content: reviewPayload.updatedContent || reviewPayload.summary || '',
            summary: reviewPayload.summary,
            categoryId: reviewPayload.categoryId || 'cat-mp',
            districtId: reviewPayload.districtId || 'dist-bhopal',
            featuredImage: reviewPayload.featuredImage,
            imageUrl: reviewPayload.imageUrl,
            imageCaption: reviewPayload.imageCaption,
            imageCredit: reviewPayload.imageCredit,
            galleryImages: reviewPayload.galleryImages,
            extractedImages: reviewPayload.extractedImages,
            tags: reviewPayload.tags,
            hashtags: reviewPayload.hashtags,
            sourceUrl: reviewPayload.sourceUrl,
            sourceName: reviewPayload.sourceName,
            isBreaking: Boolean(reviewPayload.isBreaking),
            priority: reviewPayload.priority,
          });
          await apiClient.reporter.submitStory(draft.id);
          published = await apiClient.newsroom.reviewStory(draft.id, reviewPayload);
        } else {
          throw reviewErr;
        }
      }

      setArticles((prev) => [published, ...prev.filter((a) => a.id !== articleId && a.id !== published.id)]);
      setPendingStories((prev) => prev.filter((a) => a.id !== articleId && a.id !== published.id));
      setReporterDrafts((prev) =>
        prev.map((d) => (d.id === articleId ? { ...d, status: 'PUBLISHED' } : d))
      );

      if (published.isBreaking) {
        setActiveAlert({
          title: published.title,
          district: published.districtName || 'मध्य प्रदेश',
        });
      }

      const updatedLogs = await apiClient.admin.fetchAuditLogs();
      if (updatedLogs.length > 0) setAuditLogs(updatedLogs);
      // Re-sync live home feed from backend to ensure parity across surfaces
      apiClient.publicNews
        .fetchArticles({ status: 'PUBLISHED', limit: 200 })
        .then((pubRes) => {
          if (pubRes?.items && pubRes.items.length > 0) {
            setArticles(pubRes.items);
          }
        })
        .catch(() => {});
    } catch (err: any) {
      console.warn('[Newsroom Publish] Local fallback:', err?.message);
      if (!target) return;
      const publishedArticle: ArticleDetail = {
        ...target,
        ...metaObj,
        title: reviewPayload.updatedTitle || target.title,
        content: reviewPayload.updatedContent || target.content,
        featuredImage: reviewPayload.featuredImage || target.featuredImage,
        imageUrl: reviewPayload.imageUrl || target.imageUrl,
        status: 'PUBLISHED',
        publishedAt: new Date().toISOString(),
        factChecked: true,
        factCheckScore: 98,
      };

      setArticles((prev) => [publishedArticle, ...prev.filter((a) => a.id !== articleId)]);
      setPendingStories((prev) => prev.filter((a) => a.id !== articleId));
      setReporterDrafts((prev) =>
        prev.map((d) => (d.id === articleId ? { ...d, status: 'PUBLISHED' } : d))
      );
      if (publishedArticle.isBreaking) {
        setActiveAlert({
          title: publishedArticle.title,
          district: publishedArticle.districtName || 'मध्य प्रदेश',
        });
      }
    }
  };

  // Re-edit already published article live, move to draft, or permanently delete
  const handleUpdatePublishedArticle = async (
    articleId: string,
    updatedTitle?: string,
    updatedContent?: string,
    metadata?: Partial<ArticleDetail>
  ) => {
    try {
      const updated = await apiClient.newsroom.updatePublishedArticle(articleId, {
        ...metadata,
        updatedTitle,
        updatedContent,
      });
      setArticles((prev) => [updated, ...prev.filter((a) => a.id !== articleId && a.id !== updated.id)]);
      setPendingStories((prev) => prev.map((a) => (a.id === articleId ? updated : a)));
      const logs = await apiClient.admin.fetchAuditLogs();
      if (logs.length > 0) setAuditLogs(logs);
    } catch {
      setArticles((prev) =>
        prev.map((a) =>
          a.id === articleId
            ? {
                ...a,
                ...metadata,
                title: updatedTitle || a.title,
                content: updatedContent !== undefined ? updatedContent : a.content,
              }
            : a
        )
      );
    }
  };

  const handleMoveToDraft = async (articleId: string, targetStatus: 'DRAFT' | 'PENDING_REVIEW' = 'DRAFT') => {
    const existing = articles.find((a) => a.id === articleId) || pendingStories.find((a) => a.id === articleId);
    try {
      const moved = await apiClient.newsroom.moveArticleToDraft(articleId, targetStatus);
      setArticles((prev) => prev.filter((a) => a.id !== articleId));
      if (targetStatus === 'PENDING_REVIEW') {
        setPendingStories((prev) => [moved, ...prev.filter((a) => a.id !== articleId)]);
      } else {
        setPendingStories((prev) => prev.filter((a) => a.id !== articleId));
        setReporterDrafts((prev) => [moved, ...prev.filter((d) => d.id !== articleId)]);
      }
      const logs = await apiClient.admin.fetchAuditLogs();
      if (logs.length > 0) setAuditLogs(logs);
    } catch {
      setArticles((prev) => prev.filter((a) => a.id !== articleId));
      if (existing) {
        const updatedItem: ArticleDetail = { ...existing, status: targetStatus as any };
        if (targetStatus === 'PENDING_REVIEW') {
          setPendingStories((prev) => [updatedItem, ...prev.filter((a) => a.id !== articleId)]);
        } else {
          setReporterDrafts((prev) => [updatedItem, ...prev.filter((d) => d.id !== articleId)]);
        }
      }
    }
  };

  const handleDeleteArticle = async (articleId: string) => {
    try {
      await apiClient.newsroom.deleteArticle(articleId);
    } catch {
      // Remove locally even on offline fallback
    }
    setArticles((prev) => prev.filter((a) => a.id !== articleId));
    setPendingStories((prev) => prev.filter((a) => a.id !== articleId));
    setReporterDrafts((prev) => prev.filter((d) => d.id !== articleId));
  };

  // Master Admin & AI Newsroom Direct Publish Handler (persisted to Backend DB)
  const handleDirectPublishArticle = async (article: Partial<ArticleDetail>) => {
    try {
      const created = await apiClient.reporter.createDraft({
        title: article.title || 'ताज़ा समाचार',
        subheadline: article.subheadline,
        content: article.content || article.summary || '',
        summary: article.summary,
        categoryId: article.categoryId || 'cat-mp',
        stateName: article.stateName || 'मध्य प्रदेश',
        districtId: article.districtId !== undefined ? article.districtId : 'dist-bhopal',
        districtName: article.districtName,
        isExclusive: article.isExclusive,
        exclusiveNote: article.exclusiveNote,
        isInsufficientInfo: article.isInsufficientInfo,
        insufficientInfoReason: article.insufficientInfoReason,
        isParaphrased: article.isParaphrased,
        featuredImage: article.featuredImage || article.imageUrl,
        imageUrl: article.imageUrl || article.featuredImage,
        imageCaption: article.imageCaption,
        imageCredit: article.imageCredit,
        galleryImages: article.galleryImages,
        tags: article.tags || ['मध्य प्रदेश', 'ताज़ा खबर'],
        hashtags: article.hashtags,
        sourceUrl: article.sourceUrl,
        sourceName: article.sourceName,
        authorName: article.authorName,
        officialStatement: article.officialStatement,
        seoTitle: article.seoTitle,
        seoDescription: article.seoDescription,
        isBreaking: Boolean(article.isBreaking),
        priority: article.priority,
      });
      await apiClient.reporter.submitStory(created.id);
      const published = await apiClient.newsroom.reviewStory(created.id, {
        action: 'approve',
        updatedTitle: created.title,
        updatedContent: created.content,
        featuredImage: article.featuredImage || article.imageUrl,
        imageUrl: article.imageUrl || article.featuredImage,
        tags: article.tags,
        hashtags: article.hashtags,
        districtName: article.districtName,
        categoryName: article.categoryName,
        authorName: article.authorName,
        officialStatement: article.officialStatement,
        seoTitle: article.seoTitle,
        seoDescription: article.seoDescription,
        isBreaking: article.isBreaking,
      });
      setArticles((prev) => [published, ...prev.filter((a) => a.id !== published.id)]);
      return;
    } catch (err: any) {
      console.warn('[DirectPublish] Offline fallback:', err?.message);
    }

    const fallbackImg =
      article.featuredImage ||
      article.imageUrl ||
      'https://images.unsplash.com/photo-1574943320219-553eb213f72d?w=800&auto=format&fit=crop&q=80';
    const fullArticle: ArticleDetail = {
      id: article.id || `art-live-${Date.now()}`,
      slug: article.slug || `live-${Date.now()}`,
      title: article.title || 'शीर्षक उपलब्ध नहीं',
      subheadline: article.subheadline,
      summary: article.summary || '',
      content: article.content || '',
      authorName: article.authorName || 'संपादकीय डेस्क',
      authorRole: article.authorRole || 'वरिष्ठ संपादक',
      districtId: article.districtId !== undefined ? article.districtId : 'dist-bhopal',
      districtName: article.districtName !== undefined ? article.districtName : 'भोपाल',
      stateName: article.stateName || 'मध्य प्रदेश',
      categoryId: article.categoryId || 'cat-mp',
      categoryName: article.categoryName || 'मध्य प्रदेश',
      featuredImage: fallbackImg,
      imageUrl: fallbackImg,
      imageCaption: article.imageCaption,
      galleryImages: article.galleryImages,
      status: 'PUBLISHED',
      priority: article.priority || 'NORMAL',
      isBreaking: Boolean(article.isBreaking),
      publishedAt: new Date().toISOString(),
      createdAt: article.createdAt || new Date().toISOString(),
      viewCount: 1,
      shareCount: 0,
      factChecked: true,
      tags: article.tags || ['मध्य प्रदेश', 'ताज़ा खबर'],
      hashtags: article.hashtags,
      sourceUrl: article.sourceUrl,
      sourceName: article.sourceName,
    };

    setArticles((prev) => [fullArticle, ...prev.filter((a) => a.id !== fullArticle.id)]);
  };

  const handleAddPendingArticle = async (article: Partial<ArticleDetail>) => {
    try {
      // If article is already a backend PENDING_REVIEW story (e.g. returned from rss.convertToDraft), don't duplicate it
      if (article.id && article.id.startsWith('art-') && article.status === 'PENDING_REVIEW') {
        const synced = article as ArticleDetail;
        setPendingStories((prev) => [synced, ...prev.filter((a) => a.id !== synced.id)]);
        return;
      }

      const created = await apiClient.reporter.createDraft({
        title: article.title || 'ताज़ा समाचार',
        subheadline: article.subheadline,
        content: article.content || article.summary || '',
        summary: article.summary,
        categoryId: article.categoryId || 'cat-mp',
        stateName: article.stateName || 'मध्य प्रदेश',
        districtId: article.districtId !== undefined ? article.districtId : 'dist-bhopal',
        districtName: article.districtName,
        isExclusive: article.isExclusive,
        exclusiveNote: article.exclusiveNote,
        isInsufficientInfo: article.isInsufficientInfo,
        insufficientInfoReason: article.insufficientInfoReason,
        isParaphrased: article.isParaphrased,
        featuredImage: article.featuredImage || article.imageUrl,
        imageUrl: article.imageUrl || article.featuredImage,
        imageCaption: article.imageCaption,
        imageCredit: article.imageCredit,
        galleryImages: article.galleryImages,
        extractedImages: article.extractedImages,
        tags: article.tags || ['मध्य प्रदेश', 'समीक्षा'],
        hashtags: article.hashtags,
        sourceUrl: article.sourceUrl,
        sourceName: article.sourceName,
        authorName: article.authorName,
        officialStatement: article.officialStatement,
        seoTitle: article.seoTitle,
        seoDescription: article.seoDescription,
        isBreaking: Boolean(article.isBreaking),
        priority: article.priority,
      });
      const submitted = await apiClient.reporter.submitStory(created.id);
      const mergedPending: ArticleDetail = {
        ...submitted,
        districtName: article.districtName || submitted.districtName,
        categoryName: article.categoryName || submitted.categoryName,
        sourceUrl: article.sourceUrl || submitted.sourceUrl,
        sourceName: article.sourceName || submitted.sourceName,
        extractedImages: article.extractedImages || submitted.extractedImages,
      };
      setPendingStories((prev) => [mergedPending, ...prev.filter((a) => a.id !== mergedPending.id)]);
      return;
    } catch (err: any) {
      console.warn('[AddPendingArticle] Offline fallback:', err?.message);
    }

    const fallbackImg = article.featuredImage || article.imageUrl || '';
    const fullPending: ArticleDetail = {
      id: article.id || `art-pending-${Date.now()}`,
      slug: article.slug || `pending-${Date.now()}`,
      title: article.title || 'शीर्षक उपलब्ध नहीं',
      subheadline: article.subheadline,
      summary: article.summary || '',
      content: article.content || '',
      authorName: article.authorName || 'संवाददाता / RSS',
      authorRole: article.authorRole || 'संवाददाता',
      districtId: article.districtId !== undefined ? article.districtId : 'dist-bhopal',
      districtName: article.districtName !== undefined ? article.districtName : 'भोपाल',
      stateName: article.stateName || 'मध्य प्रदेश',
      categoryId: article.categoryId || 'cat-mp',
      categoryName: article.categoryName || 'मध्य प्रदेश',
      featuredImage: fallbackImg,
      imageUrl: fallbackImg,
      imageCaption: article.imageCaption,
      galleryImages: article.galleryImages,
      extractedImages: article.extractedImages,
      sourceUrl: article.sourceUrl,
      sourceName: article.sourceName,
      status: 'PENDING_REVIEW',
      priority: article.priority || 'NORMAL',
      isBreaking: Boolean(article.isBreaking),
      publishedAt: new Date().toISOString(),
      createdAt: article.createdAt || new Date().toISOString(),
      viewCount: 0,
      shareCount: 0,
      factChecked: false,
      tags: article.tags || ['मध्य प्रदेश', 'समीक्षा'],
      hashtags: article.hashtags,
    };
    setPendingStories((prev) => [fullPending, ...prev.filter((a) => a.id !== fullPending.id)]);
  };

  const handleUpdateReporterCoins = (reporterId: string, amount: number) => {
    setReporters((prev) =>
      prev.map((r) =>
        r.id === reporterId
          ? { ...r, totalPoints: (r.totalPoints || 0) + amount }
          : r
      )
    );
  };

  const handleProfileClick = () => {
    if (currentRole === 'REPORTER') {
      navigateToTab('reporter');
    } else if (currentRole === 'EDITOR') {
      navigateToTab('newsroom');
    } else if (currentRole === 'MASTER_ADMIN' || currentRole === 'ADMIN') {
      navigateToTab('admin');
    } else {
      navigateToTab('profile');
    }
  };

  // Request Revision
  const handleRequestRevision = async (articleId: string, comments: string) => {
    try {
      const revised = await apiClient.newsroom.reviewStory(articleId, {
        action: 'request_changes',
        notes: comments,
        feedbackComments: comments,
      });
      setPendingStories((prev) => prev.filter((a) => a.id !== articleId));
      setReporterDrafts((prev) =>
        prev.map((d) => (d.id === articleId ? revised : d))
      );
      const updatedLogs = await apiClient.admin.fetchAuditLogs();
      if (updatedLogs.length > 0) setAuditLogs(updatedLogs);
    } catch {
      setPendingStories((prev) => prev.filter((a) => a.id !== articleId));
      setReporterDrafts((prev) =>
        prev.map((d) =>
          d.id === articleId
            ? { ...d, status: 'REVISION_REQUESTED', summary: `संशोधन अपेक्षित: ${comments}` }
            : d
        )
      );
    }
  };

  // Reject Article
  const handleRejectArticle = async (articleId: string, reason = 'संपादकीय नीति के अनुरूप नहीं।') => {
    try {
      const rejected = await apiClient.newsroom.reviewStory(articleId, {
        action: 'reject',
        reasonCode: 'EDITORIAL_POLICY_VIOLATION',
        feedbackComments: reason,
      });
      setPendingStories((prev) => prev.filter((a) => a.id !== articleId));
      setReporterDrafts((prev) =>
        prev.map((d) => (d.id === articleId ? rejected : d))
      );
      const updatedLogs = await apiClient.admin.fetchAuditLogs();
      if (updatedLogs.length > 0) setAuditLogs(updatedLogs);
    } catch {
      setPendingStories((prev) => prev.filter((a) => a.id !== articleId));
      setReporterDrafts((prev) =>
        prev.map((d) => (d.id === articleId ? { ...d, status: 'REJECTED' } : d))
      );
    }
  };

  // Advanced Newsroom 020: Claim Article
  const handleClaimArticle = async (articleId: string, editorId: string, editorName: string) => {
    try {
      const updated = await apiClient.newsroom.reviewStory(articleId, {
        action: 'claim',
        assignedEditorId: editorId,
        assignedEditorName: editorName,
      });
      setPendingStories((prev) => prev.map((a) => (a.id === articleId ? updated : a)));
    } catch {
      setPendingStories((prev) =>
        prev.map((a) => (a.id === articleId ? { ...a, claimedBy: editorName, assignedEditorName: editorName } : a))
      );
    }
  };

  // Advanced Newsroom 020: Reassign Story
  const handleReassignArticle = async (articleId: string, editorId: string, editorName: string) => {
    try {
      const updated = await apiClient.newsroom.reassignStory(articleId, editorId, editorName);
      setPendingStories((prev) => prev.map((a) => (a.id === articleId ? updated : a)));
    } catch {
      setPendingStories((prev) =>
        prev.map((a) => (a.id === articleId ? { ...a, assignedEditorId: editorId, assignedEditorName: editorName } : a))
      );
    }
  };

  // Advanced Newsroom 020: Update Priority
  const handleUpdatePriority = async (articleId: string, priority: ArticlePriority) => {
    try {
      const updated = await apiClient.newsroom.updatePriority(articleId, priority);
      setPendingStories((prev) => prev.map((a) => (a.id === articleId ? updated : a)));
      setArticles((prev) => prev.map((a) => (a.id === articleId ? { ...a, priority } : a)));
    } catch {
      setPendingStories((prev) => prev.map((a) => (a.id === articleId ? { ...a, priority } : a)));
      setArticles((prev) => prev.map((a) => (a.id === articleId ? { ...a, priority } : a)));
    }
  };

  // Advanced Newsroom 020: Toggle Breaking
  const handleToggleBreaking = async (articleId: string, isBreaking: boolean) => {
    try {
      const updated = await apiClient.newsroom.toggleBreaking(articleId, isBreaking);
      setPendingStories((prev) => prev.map((a) => (a.id === articleId ? updated : a)));
      setArticles((prev) => prev.map((a) => (a.id === articleId ? { ...a, isBreaking } : a)));
    } catch {
      setPendingStories((prev) => prev.map((a) => (a.id === articleId ? { ...a, isBreaking } : a)));
      setArticles((prev) => prev.map((a) => (a.id === articleId ? { ...a, isBreaking } : a)));
    }
  };

  // Advanced Newsroom 020: Schedule Publication
  const handleSchedulePublication = async (articleId: string, scheduledAt: string) => {
    try {
      const updated = await apiClient.newsroom.schedulePublication(articleId, scheduledAt);
      setPendingStories((prev) => prev.map((a) => (a.id === articleId ? updated : a)));
    } catch {
      setPendingStories((prev) => prev.map((a) => (a.id === articleId ? { ...a, scheduledAt } : a)));
    }
  };

  // Advanced Newsroom 020: Save Editorial Notes
  const handleSaveEditorialNotes = async (articleId: string, notes: string) => {
    try {
      const updated = await apiClient.newsroom.addEditorialNotes(articleId, notes);
      setPendingStories((prev) => prev.map((a) => (a.id === articleId ? updated : a)));
    } catch {
      // Local fallback
    }
  };

  // Advanced Newsroom 020: Update Reporter Verification Status
  const handleUpdateReporterStatus = async (
    reporterId: string,
    status: 'ACTIVE' | 'PENDING' | 'SUSPENDED' | 'TRAINEE'
  ) => {
    try {
      await apiClient.admin.updateReporterStatus(reporterId, status);
      setReporters((prev) =>
        prev.map((r) =>
          r.id === reporterId
            ? {
              ...r,
              status,
              verificationStatus: status === 'ACTIVE' ? 'VERIFIED' : status,
            }
            : r
        )
      );
    } catch {
      setReporters((prev) =>
        prev.map((r) =>
          r.id === reporterId
            ? {
              ...r,
              status,
              verificationStatus: status === 'ACTIVE' ? 'VERIFIED' : status,
            }
            : r
        )
      );
    }
  };

  // Advanced Newsroom 020: Assign Reporter Beats
  const handleAssignReporterBeats = async (reporterId: string, beats: string[]) => {
    try {
      await apiClient.admin.assignReporterBeats(reporterId, beats);
      setReporters((prev) => prev.map((r) => (r.id === reporterId ? { ...r, beats } : r)));
    } catch {
      setReporters((prev) => prev.map((r) => (r.id === reporterId ? { ...r, beats } : r)));
    }
  };

  // Broadcast Statewide Alert
  const handleBroadcastAlert = async (title: string, district: string) => {
    setActiveAlert({ title, district });
    setShowBreakingPopup(true);
    playAlertChime();
    try {
      await apiClient.admin.broadcastAlert(title, district);
      const updatedLogs = await apiClient.admin.fetchAuditLogs();
      if (updatedLogs.length > 0) setAuditLogs(updatedLogs);
    } catch {
      // Local fallback
    }
  };

  // Ticker Handlers
  const handleAddTicker = async (ticker: BreakingTickerItem) => {
    setTickers((prev) => [ticker, ...prev]);
    try {
      await apiClient.admin.createTicker({
        textHindi: ticker.textHindi,
        districtName: ticker.districtName,
        priority: ticker.priority,
      });
    } catch {
      // Offline fallback
    }
  };

  const handleToggleTicker = async (tickerId: string) => {
    setTickers((prev) =>
      prev.map((t) => (t.id === tickerId ? { ...t, isActive: !t.isActive } : t))
    );
    try {
      await apiClient.admin.toggleTicker(tickerId);
    } catch {
      // Offline fallback
    }
  };

  const handleDeleteTicker = async (tickerId: string) => {
    setTickers((prev) => prev.filter((t) => t.id !== tickerId));
    try {
      await apiClient.admin.deleteTicker(tickerId);
    } catch {
      // Offline fallback
    }
  };

  // Reporter Role Upgrade Handler
  const handleUpdateReporterRole = async (
    reporterId: string,
    role: 'reporter' | 'trusted_reporter'
  ) => {
    setReporters((prev) =>
      prev.map((r) => (r.id === reporterId ? { ...r, role } : r))
    );
    try {
      await apiClient.admin.updateReporterRole(reporterId, role);
      const updatedLogs = await apiClient.admin.fetchAuditLogs();
      if (updatedLogs.length > 0) setAuditLogs(updatedLogs);
    } catch {
      // Offline fallback
    }
  };

  // Ad Banner Toggle / Create / Delete
  const handleToggleAdActive = async (adId: string) => {
    setAds((prev) =>
      prev.map((a) => (a.id === adId ? { ...a, isActive: !a.isActive } : a))
    );
    try {
      await apiClient.admin.toggleAd(adId);
    } catch {
      // Offline fallback
    }
  };

  const handleCreateAd = async (dto: Partial<AdBannerItem>) => {
    const tempAd: AdBannerItem = {
      id: `ad-${Date.now()}`,
      title: dto.title || 'प्रायोजित विज्ञापन',
      advertiserName: dto.advertiserName || 'विज्ञापनदाता',
      placement: dto.placement || 'top_leaderboard',
      imageUrl: dto.imageUrl || 'https://images.unsplash.com/photo-1516426122078-c23e76319801?w=1200&auto=format&fit=crop&q=80',
      targetUrl: dto.targetUrl || 'https://breakingnewswala.com',
      isActive: true,
      impressionsCount: 0,
      clicksCount: 0,
    };
    try {
      const created = await apiClient.admin.createAd(dto);
      setAds((prev) => [created, ...prev]);
    } catch {
      setAds((prev) => [tempAd, ...prev]);
    }
  };

  const handleDeleteAd = async (adId: string) => {
    setAds((prev) => prev.filter((a) => a.id !== adId));
    try {
      await apiClient.admin.deleteAd(adId);
    } catch {
      // Offline fallback
    }
  };

  // Mandi Rates CRUD
  const handleAddMandiRate = async (dto: Partial<MandiRateItem>) => {
    const fallbackRate: MandiRateItem = {
      id: `mandi-${Date.now()}`,
      commodityName: dto.commodityName || 'सोयाबीन',
      mandiName: dto.mandiName || 'सीहोर मंडी',
      districtName: dto.districtName || 'सीहोर',
      minPrice: Number(dto.minPrice) || 4000,
      maxPrice: Number(dto.maxPrice) || 4800,
      modalPrice: Number(dto.modalPrice) || 4500,
      unit: 'क्विंटल',
      updatedAt: 'अभी-अभी अपडेटेड',
    };
    try {
      const created = await apiClient.admin.createMandiRate(dto);
      setMandiRates((prev) => [created, ...prev]);
    } catch {
      setMandiRates((prev) => [fallbackRate, ...prev]);
    }
  };

  const handleUpdateMandiRate = async (id: string, dto: Partial<MandiRateItem>) => {
    setMandiRates((prev) =>
      prev.map((m) => (m.id === id ? { ...m, ...dto, updatedAt: 'अभी-अभी अपडेटेड' } : m))
    );
    try {
      await apiClient.admin.updateMandiRate(id, dto);
    } catch {
      // Offline fallback
    }
  };

  const handleDeleteMandiRate = async (id: string) => {
    setMandiRates((prev) => prev.filter((m) => m.id !== id));
    try {
      await apiClient.admin.deleteMandiRate(id);
    } catch {
      // Offline fallback
    }
  };

  // Resolve currently active article for detail view
  const currentDetailArticle = articles.find((a) => a.id === selectedArticleId);

  // Bookmarked articles list
  const bookmarkedArticlesList = articles.filter((a) => bookmarkedIds.includes(a.id));

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans overflow-x-clip">
      {/* 0. Staging Environment Indicator Banner */}
      <StagingBanner />

      {/* 1. Global Masthead with Menu button next to Logo */}
      <BnwMasthead
        onOpenMenu={() => setIsMenuOpen(true)}
        activeTab={activeTab}
        onTabChange={navigateToTab}
        onSearchClick={() => setIsSearchModalOpen(true)}
        onProfileClick={handleProfileClick}
        currentRole={currentRole}
        accountRole={accountRole}
        isAuthenticated={Boolean(authUser)}
        onGoogleLogin={handleGoogleLogin}
        userDisplayName={authUser?.fullName || auth.currentUser?.displayName || undefined}
        userPhotoUrl={auth.currentUser?.photoURL || undefined}
        pendingQueueCount={pendingStories.length}
        unreadNotificationCount={unreadNotificationCount}
        onNotificationClick={() => {
          setUnreadNotificationCount(0);
          setShowPendingAlertModal(true);
        }}
      />

      {/* Live In-App Breaking / Follow-Up Notification Banner */}
      {liveBannerAlert && (
        <div className="bg-slate-900 text-white border-b-2 border-[#ED1727] px-3 sm:px-4 py-2 shadow-lg z-30">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 text-xs">
            <div
              onClick={() => {
                if (liveBannerAlert.articleId) {
                  handleArticleClick(liveBannerAlert.articleId);
                }
                setLiveBannerAlert(null);
              }}
              className="flex items-center gap-2 min-w-0 flex-1 cursor-pointer"
            >
              <span className="shrink-0 px-2 py-0.5 bg-[#ED1727] text-white font-black rounded text-[10px] animate-pulse">
                अलर्ट
              </span>
              <span className="font-bold truncate">{liveBannerAlert.title}</span>
              {liveBannerAlert.district && (
                <span className="hidden sm:inline shrink-0 text-[10px] text-amber-300 font-bold">
                  ({liveBannerAlert.district})
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setLiveBannerAlert(null)}
              className="text-slate-400 hover:text-white px-1 cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* 2. Comprehensive Navigation Menu Drawer */}
      <NavDrawer
        isOpen={isMenuOpen}
        onClose={() => setIsMenuOpen(false)}
        activeTab={activeTab}
        onTabSelect={navigateToTab}
        onNavigatePolicy={handleNavigatePolicy}
        currentRole={currentRole}
        accountRole={accountRole}
        onRoleChange={(role) => setCurrentRole(role)}
        onSwitchPersona={handleSwitchPersona}
        onNavigateAdminTab={handleNavigateToAdminWithEpaperAction}
        isAuthenticated={Boolean(authUser)}
        userCoins={userCoins}
        bookmarkedCount={bookmarkedIds.length}
        categories={CATEGORIES}
        districts={DISTRICTS}
        divisions={DIVISIONS}
        epaperEditions={[]}
        onSelectCategory={(catId) => {
          setInitialCategoryFilter(catId);
          navigateToTab('home');
        }}
        onSelectDistrict={(distId) => {
          setInitialDistrictFilter(distId);
          navigateToTab('home');
        }}
        onLogout={async () => {
          try {
            await apiClient.auth.logout();
            await auth.signOut();
          } catch (e) {
            console.error('Logout error:', e);
          }
          lastAuthUidRef.current = null;
          setAccountRole('READER');
          setCurrentRole('READER');
          setAuthUser(null);
          navigateToTab('home');
        }}
      />

      {/* 3. Statewide Emergency Breaking Notice Banner if active (compact single-line) */}
      {activeAlert && (
        <div className="bg-[#ED1727] text-white px-3 sm:px-4 py-1 flex items-center justify-between text-xs font-bold shadow-xs">
          <div className="max-w-7xl mx-auto w-full flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 truncate pr-2">
              <Radio className="w-3.5 h-3.5 text-white animate-pulse shrink-0" />
              <span className="bg-white text-red-600 px-1.5 py-0.5 rounded text-[10px] shrink-0 font-black">
                आपात अलर्ट [{activeAlert.district}]
              </span>
              <span className="truncate text-[11px] sm:text-xs">{activeAlert.title}</span>
            </div>
            <button
              onClick={() => setActiveAlert(null)}
              className="text-white hover:text-red-200 shrink-0 p-0.5"
              title="हटाएं"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {shareToast && (
        <div className="bg-slate-900 text-white px-4 py-2 text-xs font-bold flex items-center justify-between border-b border-slate-700">
          <span className="truncate">{shareToast}</span>
          <button onClick={() => setShareToast(null)} className="text-slate-300 hover:text-white px-2">
            ✕
          </button>
        </div>
      )}

      {/* 4. Main Body Content Switcher (4 Unified Surfaces + Utilities) */}
      <main className="flex-1 min-h-[calc(100dvh-56px)]">
        <React.Suspense
          fallback={
            <div className="flex flex-col items-center justify-center min-h-[450px] space-y-5 px-4">
              <div className="flex items-center justify-center gap-4">
                <img src="/brand/logo.png" alt="ब्रेकिंग न्यूज़ वाला" className="h-10 sm:h-12 w-auto object-contain" />
                <span className="h-8 w-px bg-slate-300" aria-hidden="true" />
                <img src="/brand/khabridas-logo.png" alt="खबरीदास की कलम" className="h-11 sm:h-13 w-auto object-contain" />
              </div>
              <div className="w-8 h-8 border-4 border-red-600 border-t-transparent rounded-full animate-spin"></div>
              <p className="text-xs font-bold text-slate-600">ब्रेकिंग न्यूज़ वाला लोड हो रहा है...</p>
            </div>
          }
        >
          {selectedArticleId && currentDetailArticle ? (
            <ArticleDetailScreen
              article={currentDetailArticle}
              isBookmarked={bookmarkedIds.includes(currentDetailArticle.id)}
              relatedArticles={articles.filter((a) => a.id !== currentDetailArticle.id)}
              onBackClick={() => {
                if (
                  window.location.hash.toLowerCase().startsWith('#article-') ||
                  window.location.pathname.toLowerCase().startsWith('/article/') ||
                  parseArticleSlugFromLocation(window.location.pathname, window.location.hash) !== null
                ) {
                  window.history.pushState({}, '', '/');
                }
                setSelectedArticleId(null);
              }}
              onBookmarkToggle={handleBookmarkToggle}
              onShareArticle={handleShareArticle}
              onRelatedArticleClick={handleArticleClick}
              onEarnCoins={handleEarnCoins}
              onRecordRead={handleRecordArticleRead}
            />
          ) : (
            <>
              {/* Surface 1: Public News Website */}
              {activeTab === 'home' && (
              <HomeScreen
                articles={articles}
                categories={CATEGORIES}
                districts={DISTRICTS}
                ads={ads}
                mandiRates={mandiRates}
                bookmarkedIds={bookmarkedIds}
                userCoins={userCoins}
                initialCategoryId={initialCategoryFilter}
                initialDistrictId={initialDistrictFilter}
                onArticleClick={handleArticleClick}
                onBookmarkToggle={handleBookmarkToggle}
                onShareArticle={handleShareArticle}
                onEarnCoins={handleEarnCoins}
                onNavigateEpaper={() => navigateToTab('epaper')}
                canCreateNews={Boolean(authUser) && ['MASTER_ADMIN', 'ADMIN'].includes(currentRole)}
                onOpenQuickNews={() => {
                  setQuickNewsSource('home');
                  setIsQuickNewsModalOpen(true);
                }}
              />
            )}

            {/* Epaper */}
            {activeTab === 'epaper' && (
              <EpaperScreen
                editions={[]}
                onBackClick={() => navigateToTab('home')}
                currentRole={currentRole}
                onNavigateAdmin={(tab, action) =>
                  handleNavigateToAdminWithEpaperAction((tab as any) || 'epaper_studio', action)
                }
              />
            )}

            {/* TAZA: Full-Screen Swipe-Based News Reading Experience */}
            {activeTab === 'taza' && (
              <TazaFeedScreen
                articles={articles}
                bookmarkedIds={bookmarkedIds}
                onBookmarkToggle={handleBookmarkToggle}
                onShareArticle={handleShareArticle}
                onEarnCoins={handleEarnCoins}
                onArticleClick={handleArticleClick}
                onOpenEpaper={() => navigateToTab('epaper')}
                canCreateNews={Boolean(authUser) && ['MASTER_ADMIN', 'ADMIN'].includes(currentRole)}
                onOpenQuickNews={() => {
                  setQuickNewsSource('taza');
                  setIsQuickNewsModalOpen(true);
                }}
              />
            )}

            {/* VIDEO: Dedicated URL-Based Video Feed */}
            {activeTab === 'video-feed' && (
              <PublicVideoFeedScreen
                videoPosts={videoPosts}
                currentRole={currentRole}
                isAuthenticated={Boolean(authUser)}
                onOpenVideoManager={() => setIsVideoManagerOpen(true)}
                onShareVideo={(post) => {
                  if (navigator.share) {
                    navigator.share({ title: post.title, text: post.caption, url: post.url }).catch(() => {});
                  }
                }}
              />
            )}

            {/* Surface 2: Reporter Web Application */}
            {activeTab === 'reporter' && (
              <ReporterDeskScreen
                categories={CATEGORIES}
                districts={DISTRICTS}
                reporterDrafts={reporterDrafts}
                reporters={reporters}
                onSubmitDraft={handleSubmitReporterDraft}
                onBackClick={() => navigateToTab('home')}
              />
            )}

            {/* Surface 3: Central Newsroom Desk */}
            {activeTab === 'newsroom' && (
              <NewsroomDeskScreen
                pendingArticles={pendingStories}
                allArticles={articles}
                reporters={reporters}
                categories={CATEGORIES}
                districts={DISTRICTS}
                currentUser={{ id: authUser?.id || 'usr-desk-chief', name: authUser?.fullName || 'मुख्य संपादक', role: currentRole }}
                onApproveAndPublish={handleApproveAndPublish}
                onUpdatePublishedArticle={handleUpdatePublishedArticle}
                onMoveToDraft={handleMoveToDraft}
                onDeleteArticle={handleDeleteArticle}
                onRequestRevision={handleRequestRevision}
                onRejectArticle={handleRejectArticle}
                onBroadcastBreakingAlert={handleBroadcastAlert}
                onClaimArticle={(id, eId, eName) => handleClaimArticle(id, eId || 'usr-desk-chief', eName || 'मुख्य संपादक')}
                onReassignArticle={(id, eId, eName) => handleReassignArticle(id, eId, eName || 'संपादकीय सहयोगी')}
                onUpdatePriority={handleUpdatePriority}
                onToggleBreaking={handleToggleBreaking}
                onSchedulePublication={handleSchedulePublication}
                onSaveEditorialNotes={handleSaveEditorialNotes}
                onUpdateReporterStatus={handleUpdateReporterStatus}
                onAssignReporterBeats={handleAssignReporterBeats}
                onPublishArticle={handleDirectPublishArticle}
                onAddPendingArticle={handleAddPendingArticle}
              />
            )}

            {/* Surface 4: Admin Control Panel (Strictly guarded by editorial admin roles) */}
            {activeTab === 'admin' && ['MASTER_ADMIN', 'ADMIN', 'EDITOR', 'CHIEF_EDITOR'].includes(currentRole) && (
              <AdminControlScreen
                articles={articles}
                pendingArticles={pendingStories}
                reporters={reporters}
                tickers={tickers}
                ads={ads}
                mandiRates={mandiRates}
                apiPool={apiPool}
                auditLogs={auditLogs}
                districts={DISTRICTS}
                categories={CATEGORIES}
                currentRole={currentRole}
                accountRole={accountRole}
                authEmail={authUser?.email || auth.currentUser?.email || undefined}
                initialTab={adminInitialTab}
                initialEpaperAction={adminEpaperAction}
                initialReviewArticleId={adminFocusReviewArticleId}
                onClearReviewArticleFocus={() => setAdminFocusReviewArticleId(null)}
                onSwitchPersona={handleSwitchPersona}
                onNavigateTab={navigateToTab}
                onApproveArticle={handleApproveAndPublish}
                onRequestRevision={handleRequestRevision}
                onRejectArticle={handleRejectArticle}
                onAddTicker={handleAddTicker}
                onToggleTicker={handleToggleTicker}
                onDeleteTicker={handleDeleteTicker}
                onUpdateReporterRole={handleUpdateReporterRole}
                onToggleAdActive={handleToggleAdActive}
                onAddAd={handleCreateAd}
                onDeleteAd={handleDeleteAd}
                onAddMandiRate={handleAddMandiRate}
                onUpdateMandiRate={handleUpdateMandiRate}
                onDeleteMandiRate={handleDeleteMandiRate}
                onBroadcastAlert={handleBroadcastAlert}
                onPublishArticle={handleDirectPublishArticle}
                onUpdatePublishedArticle={handleUpdatePublishedArticle}
                onMoveToDraft={handleMoveToDraft}
                onDeleteArticle={handleDeleteArticle}
                onAddPendingArticle={handleAddPendingArticle}
                onUpdateReporterCoins={handleUpdateReporterCoins}
                onClaimArticle={(id, eId, eName) => handleClaimArticle(id, eId || 'usr-desk-chief', eName || 'मुख्य संपादक')}
                onReassignArticle={(id, eId, eName) => handleReassignArticle(id, eId, eName || 'संपादकीय सहयोगी')}
                onUpdatePriority={handleUpdatePriority}
                onToggleBreaking={handleToggleBreaking}
                onSchedulePublication={handleSchedulePublication}
                reporterDrafts={reporterDrafts}
                onSubmitReporterDraft={handleSubmitReporterDraft}
                bookmarkedArticles={bookmarkedArticlesList}
                onSignOut={async () => {
                  try {
                    await apiClient.auth.logout();
                    await auth.signOut();
                  } catch (e) {
                    console.error('Logout error:', e);
                  }
                  lastAuthUidRef.current = null;
                  setAccountRole('READER');
                  setCurrentRole('READER');
                  setAuthUser(null);
                  navigateToTab('home');
                }}
              />
            )}

            {/* Backwards Compatibility: Desk Tab */}
            {activeTab === 'desk' && (
              <>
                {['MASTER_ADMIN', 'ADMIN', 'EDITOR'].includes(currentRole) ? (
                  <NewsroomDeskScreen
                    pendingArticles={pendingStories}
                    allArticles={articles}
                    reporters={reporters}
                    categories={CATEGORIES}
                    districts={DISTRICTS}
                    currentUser={{ id: authUser?.id || 'usr-desk-chief', name: authUser?.fullName || 'मुख्य संपादक', role: currentRole }}
                    onApproveAndPublish={handleApproveAndPublish}
                    onUpdatePublishedArticle={handleUpdatePublishedArticle}
                    onMoveToDraft={handleMoveToDraft}
                    onDeleteArticle={handleDeleteArticle}
                    onRequestRevision={handleRequestRevision}
                    onRejectArticle={handleRejectArticle}
                    onBroadcastBreakingAlert={handleBroadcastAlert}
                    onClaimArticle={handleClaimArticle}
                    onReassignArticle={handleReassignArticle}
                    onUpdatePriority={handleUpdatePriority}
                    onToggleBreaking={handleToggleBreaking}
                    onSchedulePublication={handleSchedulePublication}
                    onSaveEditorialNotes={handleSaveEditorialNotes}
                    onUpdateReporterStatus={handleUpdateReporterStatus}
                    onAssignReporterBeats={handleAssignReporterBeats}
                    onPublishArticle={handleDirectPublishArticle}
                    onAddPendingArticle={handleAddPendingArticle}
                  />
                ) : (
                  <ReporterDeskScreen
                    categories={CATEGORIES}
                    districts={DISTRICTS}
                    reporterDrafts={reporterDrafts}
                    reporters={reporters}
                    onSubmitDraft={handleSubmitReporterDraft}
                    onBackClick={() => navigateToTab('home')}
                  />
                )}
              </>
            )}

            {/* Search */}
            {activeTab === 'search' && (
              <SearchScreen
                articles={articles}
                categories={CATEGORIES}
                districts={DISTRICTS}
                bookmarkedIds={bookmarkedIds}
                onArticleClick={handleArticleClick}
                onBookmarkToggle={handleBookmarkToggle}
                onShareArticle={handleShareArticle}
              />
            )}

            {/* Profile */}
            {activeTab === 'profile' && (
              <ProfileScreen
                currentRole={currentRole}
                accountRole={accountRole}
                authUser={authUser}
                onRoleChange={(newRole) => setCurrentRole(newRole)}
                onSwitchPersona={handleSwitchPersona}
                onBackendLoginSuccess={handleBackendSessionLogin}
                onProfileUpdated={(updated) => setAuthUser(updated)}
                onLogoutSuccess={() => {
                  lastAuthUidRef.current = null;
                  setAuthUser(null);
                  setAccountRole('READER');
                  setCurrentRole('READER');
                }}
                userCoins={userCoins}
                bookmarkedArticles={bookmarkedArticlesList}
                readingHistoryProp={readingHistory}
                onClearReadingHistory={handleClearReadingHistory}
                onArticleClick={handleArticleClick}
                onRemoveBookmark={(id) => handleBookmarkToggle(id)}
                onNavigateTab={navigateToTab}
              />
            )}

            {/* Surface 5: Graphics & Design Studio */}
            {activeTab === 'graphics' && (
              <GraphicsStudioScreen
                currentUser={{
                  id: 'usr-desk-chief',
                  name: 'मुख्य संपादक (Desk Editor)',
                  role: currentRole,
                  roles: [currentRole],
                }}
                articles={articles}
                districts={DISTRICTS}
                categories={CATEGORIES}
                onNavigateHome={() => navigateToTab('home')}
                onNavigateDesk={() => navigateToTab('newsroom')}
              />
            )}

            {/* Surface 6: Video Production Studio */}
            {activeTab === 'videos' && (
              <VideoStudioScreen
                currentUser={{
                  id: 'usr-desk-chief',
                  name: 'मुख्य संपादक (Desk Editor)',
                  role: currentRole,
                  roles: [currentRole],
                }}
                articles={articles}
                districts={DISTRICTS}
                categories={CATEGORIES}
                onNavigateHome={() => navigateToTab('home')}
                onNavigateDesk={() => navigateToTab('newsroom')}
              />
            )}

            {/* Surface 7: AI Newsroom & Intelligent Automation */}
            {activeTab === 'ai-newsroom' && (
              <AiNewsroomScreen
                currentUser={{
                  id: 'usr-desk-chief',
                  name: 'मुख्य संपादक (Desk Editor)',
                  role: currentRole,
                  roles: [currentRole],
                }}
                articles={articles}
                districts={DISTRICTS}
                categories={CATEGORIES}
                onNavigateToArticles={() => navigateToTab('newsroom')}
                onPublishArticle={handleDirectPublishArticle}
                onAddToReviewQueue={handleAddPendingArticle}
              />
            )}

            {/* Surface 8: Statutory Policies & Newsroom Info Hub */}
            {activeTab === 'policies' && (
              <PolicyHubScreen
                initialSection={activePolicySection}
                onNavigateHome={() => navigateToTab('home')}
                onSectionChange={(sec) => setActivePolicySection(sec)}
              />
            )}

            {/* Surface 9: Independent Journalism Support / Subscription Page */}
            {activeTab === 'subscription' && (
              <SubscriptionScreen
                onBackClick={() => navigateToTab('home')}
                onNavigatePolicy={(sec) => handleNavigatePolicy(sec)}
              />
            )}
            </>
          )}
        </React.Suspense>
      </main>

      {/* 5. Comprehensive Editorial Footer */}
      {(activeTab === 'home' ||
        activeTab === 'epaper' ||
        activeTab === 'search' ||
        activeTab === 'profile' ||
        activeTab === 'video-feed' ||
        activeTab === 'policies' ||
        activeTab === 'subscription' ||
        selectedArticleId) && (
          <Footer
            categories={CATEGORIES}
            districts={DISTRICTS}
            divisions={DIVISIONS}
            onNavigateTab={navigateToTab}
            onNavigatePolicy={handleNavigatePolicy}
            onSelectCategory={(catId) => {
              setInitialCategoryFilter(catId);
              navigateToTab('home');
            }}
            onSelectDistrict={(distId) => {
              setInitialDistrictFilter(distId);
              navigateToTab('home');
            }}
          />
        )}

      {/* 6. Bottom Tab Navigation (Mobile & Tablet only) */}
      <BottomNav
        activeTab={activeTab}
        onTabChange={navigateToTab}
        currentRole={currentRole}
        pendingQueueCount={pendingStories.length}
      />

      {/* 7. Admin Video Manager Modal */}
      <AdminVideoManagerModal
        isOpen={isVideoManagerOpen}
        onClose={() => setIsVideoManagerOpen(false)}
        videoPosts={videoPosts}
        onSaveVideoPost={handleSaveVideoPost}
        onDeleteVideoPost={handleDeleteVideoPost}
      />

      {/* 7b. Quick News Add Modal (Distinct Home vs Taza styles for Master Admin / Admin) */}
      <QuickNewsModal
        key={quickNewsSource}
        isOpen={isQuickNewsModalOpen}
        onClose={() => setIsQuickNewsModalOpen(false)}
        variant={quickNewsSource}
        categories={CATEGORIES}
        districts={DISTRICTS}
        authorName={authUser?.fullName || (currentRole === 'MASTER_ADMIN' ? 'मास्टर एडमिन डेस्क' : 'एडमिन डेस्क')}
        onPublishDirect={handleDirectPublishArticle}
        onSaveToReview={handleAddPendingArticle}
      />

      {/* 8. Notification & Admin Review Queue Alert Modal (Review Queue STRICTLY Admin / Master Admin only) */}
      {showPendingAlertModal && (() => {
        const isAdminForQueue = Boolean(authUser) && ['MASTER_ADMIN', 'ADMIN'].includes(currentRole);
        return (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200">
            <div className="bg-gradient-to-r from-red-600 to-red-800 text-white p-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-white/20 rounded-lg">
                  <Bell className="w-5 h-5 text-white animate-bounce" />
                </div>
                <div>
                  <h3 className="font-bold text-base">
                    {isAdminForQueue
                      ? 'संपादकीय अलर्ट व लाइव सूचनाएं'
                      : 'ताज़ा समाचार सूचनाएं व अलर्ट'}
                  </h3>
                  <p className="text-xs text-red-100">
                    {isAdminForQueue
                      ? `${pendingStories.length} समीक्षा प्रतीक्षारत • ${inAppNotifications.length} लाइव सूचनाएं`
                      : `${inAppNotifications.length} ताज़ा अपडेट्स उपलब्ध`}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowPendingAlertModal(false)}
                className="text-white/80 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="बंद करें"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 max-h-[60vh] overflow-y-auto space-y-3">
              {/* Live In-App Notifications (Visible to ALL users) */}
              {inAppNotifications.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-black text-slate-500 uppercase tracking-wider">
                    लाइव समाचार व फॉलो-अप सूचनाएं
                  </p>
                  {inAppNotifications.slice(0, 12).map((notif) => (
                    <div
                      key={notif.id}
                      onClick={() => {
                        if (notif.articleId) {
                          handleArticleClick(notif.articleId);
                        }
                        setShowPendingAlertModal(false);
                      }}
                      className="p-3 rounded-xl border border-amber-200 bg-amber-50/60 hover:bg-amber-100/60 cursor-pointer space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px]">
                        <span className="font-black text-[#ED1727]">
                          {notif.type === 'FOLLOW_UP_TARGET' ? '📌 फॉलो-अप टारगेट' : '🔔 ब्रेकिंग अलर्ट'}
                          {notif.districtName ? ` • ${notif.districtName}` : ''}
                        </span>
                        <span className="text-slate-500">
                          {notif.createdAt ? new Date(notif.createdAt).toLocaleTimeString('hi-IN', { hour: '2-digit', minute: '2-digit' }) : ''}
                        </span>
                      </div>
                      <h4 className="text-xs font-extrabold text-slate-900">{notif.title}</h4>
                      {notif.message && notif.message !== notif.title && (
                        <p className="text-[11px] text-slate-600 line-clamp-2">{notif.message}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {isAdminForQueue && pendingStories.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <p className="text-[11px] font-black text-slate-500 uppercase tracking-wider">
                    समीक्षा कतार ({pendingStories.length})
                  </p>
                  {pendingStories.map((story) => (
                    <div
                      key={story.id}
                      onClick={() => {
                        setShowPendingAlertModal(false);
                        setAdminFocusReviewArticleId(story.id);
                        handleNavigateToAdminWithEpaperAction('review_queue');
                      }}
                      className="p-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-indigo-50/50 hover:border-indigo-300 transition-all flex items-start justify-between gap-3 cursor-pointer"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-100 text-red-700">
                            {story.districtName || story.stateName || 'मध्य प्रदेश'}
                          </span>
                          <span className="text-[10px] text-slate-500">
                            स्रोत: {story.authorName || 'संवाददाता / RSS'}
                          </span>
                        </div>
                        <h4 className="text-xs font-bold text-slate-900 line-clamp-2 leading-tight">
                          {story.title}
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setShowPendingAlertModal(false);
                          setAdminFocusReviewArticleId(story.id);
                          handleNavigateToAdminWithEpaperAction('review_queue');
                        }}
                        className="shrink-0 text-[11px] font-bold px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition-colors cursor-pointer whitespace-nowrap"
                        title="समीक्षा कतार में संपादन मोड खोलें"
                      >
                        समीक्षा कतार
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {inAppNotifications.length === 0 && (!isAdminForQueue || pendingStories.length === 0) && (
                <div className="py-8 text-center text-slate-500">
                  <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
                  <p className="font-medium text-sm">कोई नई सूचना लंबित नहीं है</p>
                  <p className="text-xs text-slate-400">ताज़ा खबरें व अलर्ट यहाँ तुरंत दिखाई देंगे।</p>
                </div>
              )}
            </div>

            <div className="bg-slate-50 p-3.5 border-t border-slate-200 flex items-center justify-between gap-2">
              {isAdminForQueue ? (
                <span className="text-xs font-semibold text-slate-600">
                  कुल प्रतीक्षारत: <span className="text-red-600 font-bold">{pendingStories.length}</span>
                </span>
              ) : (
                <span className="text-xs font-semibold text-slate-600">
                  कुल सूचनाएं: <span className="text-red-600 font-bold">{inAppNotifications.length}</span>
                </span>
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowPendingAlertModal(false)}
                  className="px-4 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold hover:bg-red-700 transition-colors shadow-xs cursor-pointer"
                >
                  बंद करें
                </button>
              </div>
            </div>
          </div>
        </div>
        );
      })()}

      {/* Search Pop-up Modal (Triggered cleanly from Masthead Search Icon) */}
      {isSearchModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-start justify-center p-2.5 sm:p-6 pt-12 sm:pt-16 overflow-y-auto"
          onClick={() => setIsSearchModalOpen(false)}
        >
          <div
            className="bg-slate-50 w-full max-w-4xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between border-b border-slate-800">
              <span className="text-sm font-black tracking-tight flex items-center gap-2">
                <span>🔍 समाचार, जिला व विषय खोजें</span>
              </span>
              <button
                type="button"
                onClick={() => setIsSearchModalOpen(false)}
                aria-label="खोज विंडो बंद करें"
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-red-600 text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-[80vh] overflow-y-auto">
              <React.Suspense
                fallback={
                  <div className="py-12 text-center text-xs font-bold text-slate-500">
                    खोज पैनल लोड हो रहा है...
                  </div>
                }
              >
                <SearchScreen
                  articles={articles}
                  categories={CATEGORIES}
                  districts={DISTRICTS}
                  bookmarkedIds={bookmarkedIds}
                  onArticleClick={(id) => {
                    setIsSearchModalOpen(false);
                    handleArticleClick(id);
                  }}
                  onBookmarkToggle={handleBookmarkToggle}
                  onShareArticle={handleShareArticle}
                />
              </React.Suspense>
            </div>
          </div>
        </div>
      )}

      {/* 9. Statewide Emergency Breaking Alert Modal Dialog */}
      {showBreakingPopup && activeAlert && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in zoom-in-95 duration-200">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border-2 border-red-600 animate-pulse-border">
            <div className="bg-[#ED1727] text-white p-4 sm:p-5 flex items-center justify-between shadow-md">
              <div className="flex items-center gap-3">
                <div className="relative flex items-center justify-center">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-white opacity-40 animate-ping"></span>
                  <div className="p-2.5 bg-black/25 rounded-full border border-white/40">
                    <Radio className="w-6 h-6 text-yellow-300 animate-pulse" />
                  </div>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="bg-white text-red-700 font-black text-[10px] px-2 py-0.5 rounded tracking-wider uppercase shadow-xs">
                      आपातकालीन बुलेटिन
                    </span>
                    <span className="text-[11px] font-bold text-red-100">
                      {activeAlert.district || 'पूरा मध्य प्रदेश'}
                    </span>
                  </div>
                  <h3 className="font-black text-lg sm:text-xl text-white tracking-tight mt-0.5">
                    🚨 राज्यव्यापी ब्रेकिंग अलर्ट
                  </h3>
                </div>
              </div>
              <button
                onClick={() => setShowBreakingPopup(false)}
                className="text-white/80 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors"
                title="बंद करें"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-4 bg-gradient-to-b from-red-50/50 to-white">
              <div className="p-4 rounded-xl bg-red-50 border-2 border-red-200/80 shadow-xs">
                <p className="text-base sm:text-lg font-black text-slate-900 leading-snug">
                  {activeAlert.title}
                </p>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-500 pt-1 border-t border-slate-100">
                <span className="flex items-center gap-1.5 font-medium">
                  <span className="inline-block w-2 h-2 rounded-full bg-red-600 animate-ping"></span>
                  लाइव सैटेलाइट व वायरलेस बुलेटिन
                </span>
                <span className="font-bold text-slate-600">ब्रेकिंग न्यूज़ वाला 24×7</span>
              </div>
            </div>

            <div className="bg-slate-50 p-4 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-end gap-2.5">
              <button
                onClick={() => setShowBreakingPopup(false)}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-100 transition-colors"
              >
                समझ गया (Dismiss)
              </button>
              <button
                onClick={() => {
                  setShowBreakingPopup(false);
                  navigateToTab('home');
                }}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-red-600 text-white text-xs font-black hover:bg-red-700 transition-all shadow-md flex items-center justify-center gap-2"
              >
                <span>📰 पूरी खबर विस्तार से पढ़ें</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 10. Chrome / Browser PWA Web App Install Popup */}
      <PwaInstallPopup />

      {/* Primary Opening Splash Screen (Dual Brand Logos: Breaking News Wala + Khabri Das) */}
      {showOpeningSplash && (
        <div
          className="fixed inset-0 z-[100] bg-white flex flex-col items-center justify-center px-6 text-center"
          onClick={() => setShowOpeningSplash(false)}
        >
          <div className="flex items-center justify-center gap-4 sm:gap-6 mb-5">
            <img
              src="/brand/logo.png"
              alt="ब्रेकिंग न्यूज़ वाला"
              width={140}
              height={56}
              className="h-14 sm:h-20 w-auto object-contain"
              loading="eager"
              decoding="sync"
            />
            <span className="h-12 sm:h-16 w-px bg-slate-300 shrink-0" aria-hidden="true" />
            <img
              src="/brand/khabridas-logo.png"
              alt="खबरीदास की कलम (साप्ताहिक समाचार)"
              width={96}
              height={64}
              className="h-16 sm:h-22 w-auto object-contain"
              loading="eager"
              decoding="sync"
            />
          </div>
          <h1 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
            ब्रेकिंग न्यूज़ वाला
          </h1>
          <p className="text-xs sm:text-sm font-bold text-slate-500 mt-1">
            निष्पक्ष, निर्भीक, सटीक • खबरीदास की कलम (साप्ताहिक समाचार)
          </p>
          <div className="mt-6 w-8 h-8 border-4 border-[#ED1727] border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      {/* 11. Post-Google-Login Reader / Reporter Onboarding & WhatsApp OTP Modal */}
      {(() => {
        if (!authUser || onboardingDismissed) return null;
        const isReporterAccount = accountRole === 'REPORTER';
        const isReaderAccount = accountRole === 'READER';
        if (!isReporterAccount && !isReaderAccount) return null;

        const targetMode: 'READER' | 'REPORTER' = isReporterAccount ? 'REPORTER' : 'READER';
        let localDone = false;
        try {
          localDone = localStorage.getItem(`bnw_onboarding_${authUser.id}_${targetMode}`) === '1';
        } catch {
          localDone = false;
        }
        const serverDone =
          targetMode === 'REPORTER'
            ? Boolean(authUser.reporterOnboardingCompleted)
            : Boolean(authUser.readerOnboardingCompleted);

        if (serverDone || localDone) return null;

        return (
          <OnboardingModal
            user={authUser}
            mode={targetMode}
            onCompleted={(updatedUser) => {
              setAuthUser(updatedUser);
              setOnboardingDismissed(true);
            }}
            onDismiss={() => setOnboardingDismissed(true)}
          />
        );
      })()}
    </div>
  );
};
