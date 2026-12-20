import React, { useState, useEffect } from 'react';
import {
  User,
  Sparkles,
  Bookmark,
  Heart,
  Bell,
  Shield,
  CheckCircle2,
  Lock,
  Phone,
  Mail,
  Award,
  LogIn,
  LogOut,
  History,
  Download,
  Trash2,
  RefreshCw,
  MessageSquare,
  Check,
  Crown,
  PenTool,
  Building2,
  Newspaper,
  Palette,
  Video,
  Bot,
  Eye,
  EyeOff,
} from 'lucide-react';
import { AppRole, ArticleDetail, ReadingHistoryRecord } from '../types';
import { NavTab } from '../components/BottomNav';
import {
  auth,
  signInWithGoogle,
  signInWithEmail,
  signUpWithEmail,
  logOut,
  getFirebaseAuthErrorMessage,
} from '../firebase';
import { User as FirebaseUser, onAuthStateChanged } from 'firebase/auth';
import { getLikedArticleIds, toggleLikedArticle, subscribeLikedArticles } from '../utils/likedArticles';
import { MasterNotificationManagerCard } from '../components/admin/MasterNotificationManagerCard';
import { apiClient, AuthUser } from '../services/apiClient';
import { PwaInstallProfileCard } from '../components/PwaInstallPrompt';
import { OnboardingModal } from '../components/OnboardingModal';

interface ProfileScreenProps {
  currentRole: AppRole;
  accountRole?: AppRole;
  authUser?: AuthUser | null;
  onRoleChange: (role: AppRole) => void;
  onSwitchPersona?: (role: AppRole, targetTab?: NavTab) => void;
  onBackendLoginSuccess?: (user: AuthUser) => void;
  onProfileUpdated?: (user: AuthUser) => void;
  onLogoutSuccess?: () => void;
  userCoins: number;
  bookmarkedArticles: ArticleDetail[];
  readingHistoryProp?: ReadingHistoryRecord[];
  onClearReadingHistory?: () => void;
  onArticleClick: (articleId: string) => void;
  onRemoveBookmark: (articleId: string) => void;
  onNavigateTab?: (tab: NavTab) => void;
}

type ProfileSectionTab = 'overview' | 'saved' | 'liked' | 'notifications' | 'notif_manager' | 'privacy' | 'support';

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  currentRole,
  accountRole = currentRole,
  authUser = null,
  onRoleChange,
  onSwitchPersona,
  onBackendLoginSuccess,
  onProfileUpdated,
  onLogoutSuccess,
  userCoins,
  bookmarkedArticles,
  readingHistoryProp = [],
  onClearReadingHistory,
  onArticleClick,
  onRemoveBookmark,
  onNavigateTab,
}) => {
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(auth.currentUser);
  const [isAuthLoading, setIsAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuccess, setAuthSuccess] = useState<string | null>(null);
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [activeProfileTab, setActiveProfileTab] = useState<ProfileSectionTab | null>('overview');
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [likedIds, setLikedIds] = useState<string[]>(() => getLikedArticleIds());
  const [likedArticlesList, setLikedArticlesList] = useState<ArticleDetail[]>([]);

  useEffect(() => {
    const syncLiked = (ids: string[]) => {
      setLikedIds(ids);
      if (ids.length === 0) {
        setLikedArticlesList([]);
        return;
      }
      apiClient.publicNews
        .fetchArticles({ status: 'PUBLISHED', limit: 200 })
        .then((res) => {
          const items = Array.isArray(res?.items) ? res.items : [];
          setLikedArticlesList(items.filter((a) => ids.includes(a.id)));
        })
        .catch(() => {});
    };
    syncLiked(getLikedArticleIds());
    return subscribeLikedArticles(syncLiked);
  }, []);
  const [isCoinRechargeOpen, setIsCoinRechargeOpen] = useState(false);

  const [breakingAlerts, setBreakingAlerts] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('bnw_notif_prefs');
      if (saved) return JSON.parse(saved).breakingAlerts !== false;
    } catch {
      // ignore
    }
    return true;
  });
  const [districtAlerts, setDistrictAlerts] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('bnw_notif_prefs');
      if (saved) return JSON.parse(saved).districtAlerts !== false;
    } catch {
      // ignore
    }
    return true;
  });
  const [quietHours, setQuietHours] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('bnw_notif_prefs');
      if (saved) return Boolean(JSON.parse(saved).quietHours);
    } catch {
      // ignore
    }
    return false;
  });
  const [pushPermission, setPushPermission] = useState<string>(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );
  const [notifFeedback, setNotifFeedback] = useState<string | null>(null);
  const [selectedHomeDistrict] = useState('भोपाल (Bhopal)');

  // Master Execution 026: Audience Intelligence & Engagement States
  const [readingHistory, setReadingHistory] = useState<ReadingHistoryRecord[]>([]);
  const [dpdpaMessage, setDpdpaMessage] = useState<string | null>(null);
  const [feedbackCategory, setFeedbackCategory] = useState<
    'fact_error' | 'typo_grammar' | 'offensive_content' | 'app_bug' | 'general_feedback'
  >('general_feedback');
  const [feedbackComments, setFeedbackComments] = useState('');
  const [feedbackCorrection, setFeedbackCorrection] = useState('');
  const [feedbackSuccess, setFeedbackSuccess] = useState<string | null>(null);

  const isMasterAccount = accountRole === 'MASTER_ADMIN';
  const isLoggedIn = Boolean(currentUser || authUser);
  const displayName = currentUser?.displayName || authUser?.fullName || 'अतिथि पाठक';
  const displayEmail = currentUser?.email || authUser?.email || '';

  useEffect(() => {
    if (authUser) {
      apiClient.audience.getReadingHistory(20).then(setReadingHistory).catch(() => {});
      apiClient.audience
        .getUserPreferences()
        .then((p) => {
          if (p.breakingAlertsEnabled !== undefined) setBreakingAlerts(p.breakingAlertsEnabled);
          if (p.districtAlertsEnabled !== undefined) setDistrictAlerts(p.districtAlertsEnabled);
          if (p.quietHoursEnabled !== undefined) setQuietHours(p.quietHoursEnabled);
        })
        .catch(() => {});
    }
  }, [authUser]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user: FirebaseUser | null) => {
      setCurrentUser(user);
      if (user) {
        setAuthError(null);
      }
    });
    return () => unsubscribe();
  }, []);

  const mergedReadingHistory = React.useMemo(() => {
    const map = new Map<string, ReadingHistoryRecord>();
    readingHistoryProp.forEach((r) => map.set(r.articleId, r));
    readingHistory.forEach((r) => {
      if (!map.has(r.articleId)) map.set(r.articleId, r);
    });
    return Array.from(map.values());
  }, [readingHistoryProp, readingHistory]);

  const handleClearHistory = async () => {
    try {
      await apiClient.audience.clearReadingHistory().catch(() => {});
      setReadingHistory([]);
      onClearReadingHistory?.();
      setDpdpaMessage('आपका पठन इतिहास सफलतापूर्वक साफ़ कर दिया गया है।');
    } catch {
      setReadingHistory([]);
      onClearReadingHistory?.();
      setDpdpaMessage('आपका पठन इतिहास साफ़ कर दिया गया है।');
    }
  };

  const handleExportData = async () => {
    try {
      const data = await apiClient.audience.exportPrivacyData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bnw-dpdpa-data-export-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setDpdpaMessage('DPDPA 2023 डेटा एक्सपोर्ट पैकेज सफलतापूर्वक डाउनलोड हो गया।');
    } catch {
      setDpdpaMessage('डेटा एक्सपोर्ट पैकेज जनरेट करने में त्रुटि।');
    }
  };

  const handleResetPersonalization = async () => {
    try {
      await apiClient.audience.resetPersonalization();
      setDpdpaMessage('आपकी वैयक्तिकरण प्राथमिकताएं तटस्थ डिफ़ॉल्ट पर रीसेट कर दी गई हैं।');
    } catch {
      setDpdpaMessage('वैयक्तिकरण रीसेट करने में त्रुटि।');
    }
  };

  const handleDeleteAccountRequest = async () => {
    if (!window.confirm('क्या आप 30 दिनों की अनुग्रह अवधि के साथ खाता विलोपन अनुरोध दर्ज करना चाहते हैं?')) return;
    try {
      const res = await apiClient.audience.requestAccountDeletion('पाठक द्वारा अनुरोध');
      setDpdpaMessage(res.messageHi || 'खाता विलोपन अनुरोध दर्ज कर लिया गया है।');
    } catch {
      setDpdpaMessage('खाता विलोपन अनुरोध में त्रुटि।');
    }
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackComments.trim()) return;
    try {
      await apiClient.audience.submitFeedback({
        category: feedbackCategory,
        comments: feedbackComments,
        suggestedCorrection: feedbackCorrection || undefined,
      });
      setFeedbackSuccess('आपकी प्रतिक्रिया/तथ्य संशोधन संपादकीय डेस्क को प्रेषित कर दिया गया है।');
      setFeedbackComments('');
      setFeedbackCorrection('');
    } catch (err: any) {
      setFeedbackSuccess(err.message || 'फीडबैक प्रेषण विफल।');
    }
  };

  const handleGoogleSignIn = async () => {
    setIsAuthLoading(true);
    setAuthError(null);
    setAuthSuccess(null);
    try {
      const user = await signInWithGoogle();
      if (user) {
        setCurrentUser(user);
      }
    } catch (error: any) {
      setAuthError(getFirebaseAuthErrorMessage(error));
    } finally {
      setIsAuthLoading(false);
    }
  };

  const handleEmailAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsAuthLoading(true);
    setAuthError(null);
    setAuthSuccess(null);
    const trimmedEmail = emailInput.trim();
    if (!trimmedEmail || !passwordInput) {
      setAuthError('कृपया ईमेल आईडी और पासवर्ड दोनों दर्ज करें।');
      setIsAuthLoading(false);
      return;
    }
    try {
      const user =
        authMode === 'signup'
          ? await signUpWithEmail(trimmedEmail, passwordInput)
          : await signInWithEmail(trimmedEmail, passwordInput);
      if (user) {
        setCurrentUser(user);
        setPasswordInput('');
        setAuthSuccess(
          authMode === 'signup'
            ? 'आपका पाठक खाता सफलतापूर्वक बन गया है!'
            : 'सफलतापूर्वक साइन इन हो गया।'
        );
      }
    } catch (error: any) {
      // Fallback for backend-only staff accounts (Email/Password on /api/v1/auth/login)
      if (authMode === 'signin' && (error?.code === 'auth/user-not-found' || error?.code === 'auth/invalid-credential')) {
        try {
          const backendUser = await apiClient.auth.login(trimmedEmail, passwordInput);
          if (backendUser) {
            setPasswordInput('');
            onBackendLoginSuccess?.(backendUser);
            setAuthSuccess('सफलतापूर्वक साइन इन हो गया।');
            return;
          }
        } catch {
          // Keep original Firebase error for clarity
        }
      }
      setAuthError(getFirebaseAuthErrorMessage(error));
    } finally {
      setIsAuthLoading(false);
    }
  };

  const handleNotificationPreferenceChange = async (
    nextBreaking: boolean,
    nextDistrict: boolean,
    nextQuiet: boolean
  ) => {
    setBreakingAlerts(nextBreaking);
    setDistrictAlerts(nextDistrict);
    setQuietHours(nextQuiet);
    try {
      localStorage.setItem(
        'bnw_notif_prefs',
        JSON.stringify({
          breakingAlerts: nextBreaking,
          districtAlerts: nextDistrict,
          quietHours: nextQuiet,
        })
      );
    } catch {
      // ignore storage quota errors
    }
    try {
      await apiClient.audience.updateUserPreferences({
        breakingAlertsEnabled: nextBreaking,
        districtAlertsEnabled: nextDistrict,
        quietHoursEnabled: nextQuiet,
      });
      setNotifFeedback('सूचना प्राथमिकताएं सर्वर पर सहेजी गईं।');
    } catch {
      setNotifFeedback('सूचना प्राथमिकताएं ब्राउज़र में सहेजी गईं।');
    }
  };

  const handleEnableBrowserPush = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifFeedback('यह ब्राउज़र वेब पुश नोटिफिकेशन का समर्थन नहीं करता।');
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      setPushPermission(perm);
      if (perm === 'granted') {
        await fetch('/api/v1/notifications/register-token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            platform: 'web',
            deviceModel: navigator.userAgent.slice(0, 60),
          }),
        }).catch(() => {});

        if ('serviceWorker' in navigator) {
          const reg = await navigator.serviceWorker.ready.catch(() => null);
          if (reg) {
            await reg.showNotification('BREAKING NEWS WALA अलर्ट सक्रिय', {
              body: 'अब आपको मध्य प्रदेश की हर ब्रेकिंग न्यूज़ तत्काल प्राप्त होगी।',
              icon: '/brand/logo.png',
            });
          }
        }
        setNotifFeedback('ब्राउज़र पुश नोटिफिकेशन सफलतापूर्वक सक्रिय हो गए हैं।');
      } else {
        setNotifFeedback('ब्राउज़र सेटिंग्स से नोटिफिकेशन अनुमति दें।');
      }
    } catch {
      setNotifFeedback('पुश नोटिफिकेशन सक्रिय करने में त्रुटि हुई।');
    }
  };

  const handleSignOut = async () => {
    try {
      await logOut().catch(() => {});
      await apiClient.auth.logout();
      onRoleChange('READER');
      onLogoutSuccess?.();
    } catch (error) {
      console.error('Sign Out Failed:', error);
    }
  };

  return (
    <div className="bg-slate-50 min-h-screen pb-24 md:pb-12">
      {/* Compact Header Profile Identity */}
      <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 text-white px-4 py-4 border-b border-slate-800">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3.5">
          <div className="flex items-start sm:items-center gap-3 min-w-0 w-full">
            {(authUser as any)?.photoUrl || currentUser?.photoURL ? (
              <img
                src={(authUser as any)?.photoUrl || currentUser?.photoURL || ''}
                alt={displayName}
                className="w-12 h-12 rounded-full border-2 border-amber-400/50 object-cover shadow-md shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-full bg-[#ED1727] text-white font-extrabold flex items-center justify-center text-lg shadow-md border-2 border-white/25 shrink-0">
                {displayName ? displayName[0] : 'अ'}
              </div>
            )}
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-extrabold tracking-tight break-words">
                  {displayName}
                </h2>
                <span className="text-[10px] font-extrabold bg-[#ED1727] text-white px-2.5 py-0.5 rounded-full shadow-2xs shrink-0">
                  {isMasterAccount ? 'मास्टर एडमिन (Google Verified)' : currentUser ? 'Google सत्यापित' : authUser ? 'सत्यापित खाता' : 'सामान्य पाठक'}
                </span>
              </div>
              <p className="text-xs text-slate-300 break-words leading-relaxed">
                {displayEmail ? <span className="break-all">{displayEmail} • </span> : null}
                {authUser?.state || 'मध्य प्रदेश'} • {authUser?.homeDistrict || selectedHomeDistrict}
              </p>
              {isLoggedIn && (authUser?.whatsappNumber || authUser?.fullAddress) && (
                <p className="text-[11px] text-slate-400 break-words leading-relaxed">
                  {authUser?.whatsappNumber ? `WhatsApp: +91 ${authUser.whatsappNumber}` : ''}
                  {authUser?.whatsappNumber && authUser?.fullAddress ? ' • ' : ''}
                  {authUser?.fullAddress || ''}
                </p>
              )}
            </div>
          </div>

          <div className="shrink-0 w-full sm:w-auto flex items-center gap-2 justify-start sm:justify-end">
            {isLoggedIn ? (
              <>
                <button
                  onClick={() => setIsEditingProfile(true)}
                  className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold rounded-xl transition-colors cursor-pointer"
                >
                  <PenTool className="w-3.5 h-3.5" />
                  <span>प्रोफ़ाइल संपादित करें</span>
                </button>
                <button
                  onClick={handleSignOut}
                  className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3.5 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-bold rounded-xl transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>लॉग आउट</span>
                </button>
              </>
            ) : (
              <button
                onClick={handleGoogleSignIn}
                disabled={isAuthLoading}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2 bg-white hover:bg-slate-100 text-slate-900 text-xs font-extrabold rounded-xl shadow-md transition-colors cursor-pointer"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                </svg>
                <span>{isAuthLoading ? 'लॉगिन हो रहा है...' : 'Google से लॉगिन करें'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Inline Auth Feedback Banner (No window.alert) */}
      {authError && (
        <div className="bg-rose-50 border-b border-rose-200 px-4 py-2.5">
          <div className="max-w-4xl mx-auto flex items-center justify-between gap-3 text-xs text-rose-800 font-semibold">
            <span>{authError}</span>
            <button
              onClick={() => setAuthError(null)}
              className="text-rose-600 hover:text-rose-900 font-bold shrink-0 px-1.5"
              aria-label="त्रुटि संदेश बंद करें"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {authSuccess && (
        <div className="bg-emerald-50 border-b border-emerald-200 px-4 py-2.5">
          <div className="max-w-4xl mx-auto flex items-center justify-between gap-3 text-xs text-emerald-800 font-semibold">
            <span>{authSuccess}</span>
            <button
              onClick={() => setAuthSuccess(null)}
              className="text-emerald-700 hover:text-emerald-950 font-bold shrink-0 px-1.5"
              aria-label="संदेश बंद करें"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Top Container: Reader Coin Reward + Vertical 1-5 Accordion Tabs */}
      <div className="max-w-4xl mx-auto px-4 py-4 space-y-3">
        {/* Email & Password + Google Login Box (for Readers & App Review Testers) */}
        {!isLoggedIn && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <div>
                <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                  <LogIn className="w-4 h-4 text-[#ED1727]" />
                  <span>{authMode === 'signin' ? 'ईमेल और पासवर्ड से लॉगिन करें' : 'नया पाठक खाता बनाएं'}</span>
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  सभी नए खाते सामान्य &apos;पाठक&apos; (Reader / User) भूमिका में खुलते हैं।
                </p>
              </div>
              <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('signin');
                    setAuthError(null);
                  }}
                  className={`px-3 py-1 rounded-md cursor-pointer transition-colors ${
                    authMode === 'signin' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  साइन इन
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('signup');
                    setAuthError(null);
                  }}
                  className={`px-3 py-1 rounded-md cursor-pointer transition-colors ${
                    authMode === 'signup' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  नया खाता
                </button>
              </div>
            </div>

            <form onSubmit={handleEmailAuthSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="bnw-login-email" className="block font-bold text-slate-700 mb-1">
                    ईमेल आईडी (Email ID)
                  </label>
                  <input
                    id="bnw-login-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-[#344FD6] focus:outline-hidden"
                  />
                </div>
                <div>
                  <label htmlFor="bnw-login-password" className="block font-bold text-slate-700 mb-1">
                    पासवर्ड (Password)
                  </label>
                  <div className="relative">
                    <input
                      id="bnw-login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                      required
                      minLength={authMode === 'signup' ? 6 : 1}
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      placeholder="अपना पासवर्ड दर्ज करें"
                      className="w-full px-3 py-2.5 pr-10 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-[#344FD6] focus:outline-hidden"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'पासवर्ड छुपाएं' : 'पासवर्ड देखें'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="submit"
                  disabled={isAuthLoading}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-[#ED1727] hover:bg-red-700 disabled:opacity-60 text-white font-extrabold rounded-xl shadow-xs transition-colors cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>
                    {isAuthLoading
                      ? 'प्रमाणीकरण हो रहा है...'
                      : authMode === 'signup'
                      ? 'ईमेल से खाता बनाएं (Sign Up)'
                      : 'ईमेल व पासवर्ड से साइन इन करें'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={isAuthLoading}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
                >
                  <span>Google से लॉगिन करें</span>
                </button>
              </div>
            </form>
          </div>
        )}
        {/* Top Reader Coin Reward Card (English Only + Recharge Coins) */}
        <div className="bg-gradient-to-br from-amber-600 via-amber-700 to-orange-700 text-white p-4 rounded-2xl shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-amber-500/40">
          <div className="flex items-center gap-3">
            <div className="bg-black/20 backdrop-blur-xs p-2.5 rounded-xl border border-white/25 text-center shrink-0">
              <Award className="w-6 h-6 mx-auto text-yellow-200" />
            </div>
            <div>
              <span className="text-xs font-extrabold text-amber-50 flex items-center gap-1.5 uppercase tracking-wide">
                <Sparkles className="w-3.5 h-3.5 text-yellow-200" />
                Reader Coin Reward
              </span>
              <div className="text-2xl font-black mt-0.5 flex items-baseline gap-1.5">
                <span>{userCoins}</span>
                <span className="text-xs font-bold text-amber-100">Coins</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsCoinRechargeOpen(true)}
            className="w-full sm:w-auto px-4 py-2 bg-white hover:bg-amber-50 text-amber-900 font-black text-xs rounded-xl shadow-xs transition-colors cursor-pointer shrink-0"
          >
            Recharge Coins
          </button>
        </div>

        {/* 1. TAB 1 HEADER: अवलोकन */}
        <button
          type="button"
          onClick={() => setActiveProfileTab(activeProfileTab === 'overview' ? null : 'overview')}
          className={`w-full px-4 py-3 rounded-xl border flex items-center justify-between text-xs font-extrabold transition-all cursor-pointer ${
            activeProfileTab === 'overview'
              ? 'bg-red-50 border-[#ED1727] text-[#ED1727] shadow-xs'
              : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <span
              className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center ${
                activeProfileTab === 'overview' ? 'bg-[#ED1727] text-white' : 'bg-slate-200 text-slate-700'
              }`}
            >
              1
            </span>
            <User className="w-4 h-4" />
            <span>अवलोकन</span>
          </span>
          <span className="text-[11px]">{activeProfileTab === 'overview' ? '▲' : '▼'}</span>
        </button>

        {/* TAB 1 BODY: OVERVIEW & WORKSPACES */}
        {activeProfileTab === 'overview' && (
          <div className="space-y-4 pl-0 sm:pl-2">
            {/* Permanent Web App (PWA) Install Card */}
            <PwaInstallProfileCard />

            {/* Active Role Summary (Editor / Reporter only — Admin already accessible from bottom/top nav) */}
            {['EDITOR', 'REPORTER'].includes(currentRole) && (
            <div className="grid grid-cols-1 gap-4">
              <div className="bg-white p-4 rounded-xl border border-blue-200 shadow-2xs flex flex-col justify-between space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-blue-600" />
                      अधिकृत संपादकीय कार्यक्षेत्र
                    </h3>
                    <span className="text-[10px] bg-blue-100 text-blue-800 font-bold px-2 py-0.5 rounded-full">
                      {currentRole === 'EDITOR' ? 'संपादक' : 'संवाददाता'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600">
                    {currentRole === 'EDITOR'
                      ? 'केंद्रीय संपादकीय डेस्क से समाचार समीक्षा एवं अनुमोदन करें।'
                      : 'संवाददाता डेस्क से समाचार व मीडिया भेजें।'}
                  </p>
                  {onNavigateTab && (
                    <button
                      onClick={() => onNavigateTab(currentRole === 'EDITOR' ? 'newsroom' : 'reporter')}
                      className="w-full py-2 px-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer"
                    >
                      {currentRole === 'EDITOR' ? 'न्यूज़रूम डेस्क खोलें' : 'रिपोर्टर डेस्क खोलें'}
                    </button>
                  )}
                </div>
            </div>
            )}

            {/* Remaining Operational Options Organized Cleanly Inside Profile Tab */}
            {['MASTER_ADMIN', 'ADMIN'].includes(currentRole) && onNavigateTab && (
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <h3 className="text-xs font-black text-slate-900">
                    सभी संपादकीय व स्टूडियो मॉड्यूल
                  </h3>
                  <span className="text-[10px] text-slate-500 font-semibold">मास्टर एडमिन सुविधा</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 text-xs font-bold">
                  <button
                    onClick={() => onNavigateTab('newsroom')}
                    className="p-2.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 flex flex-col items-center gap-1 transition-colors"
                  >
                    <Building2 className="w-4 h-4" />
                    <span>न्यूज़रूम डेस्क</span>
                  </button>
                  <button
                    onClick={() => onNavigateTab('reporter')}
                    className="p-2.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 flex flex-col items-center gap-1 transition-colors"
                  >
                    <PenTool className="w-4 h-4" />
                    <span>रिपोर्टर डेस्क</span>
                  </button>
                  <button
                    onClick={() => onNavigateTab('epaper')}
                    className="p-2.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 flex flex-col items-center gap-1 transition-colors"
                  >
                    <Newspaper className="w-4 h-4" />
                    <span>ई-पेपर (Admin)</span>
                  </button>
                  <button
                    onClick={() => onNavigateTab('graphics')}
                    className="p-2.5 rounded-lg bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 flex flex-col items-center gap-1 transition-colors"
                  >
                    <Palette className="w-4 h-4" />
                    <span>ग्राफ़िक्स स्टूडियो</span>
                  </button>
                  <button
                    onClick={() => onNavigateTab('videos')}
                    className="p-2.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 flex flex-col items-center gap-1 transition-colors"
                  >
                    <Video className="w-4 h-4" />
                    <span>वीडियो स्टूडियो</span>
                  </button>
                  <button
                    onClick={() => onNavigateTab('ai-newsroom')}
                    className="p-2.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 flex flex-col items-center gap-1 transition-colors"
                  >
                    <Bot className="w-4 h-4" />
                    <span>AI न्यूज़ रूम</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 2. TAB 2 HEADER: सेव्ड */}
        <button
          type="button"
          onClick={() => setActiveProfileTab(activeProfileTab === 'saved' ? null : 'saved')}
          className={`w-full px-4 py-3 rounded-xl border flex items-center justify-between text-xs font-extrabold transition-all cursor-pointer ${
            activeProfileTab === 'saved'
              ? 'bg-red-50 border-[#ED1727] text-[#ED1727] shadow-xs'
              : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <span
              className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center ${
                activeProfileTab === 'saved' ? 'bg-[#ED1727] text-white' : 'bg-slate-200 text-slate-700'
              }`}
            >
              2
            </span>
            <Bookmark className="w-4 h-4" />
            <span>सेव्ड ({bookmarkedArticles.length})</span>
          </span>
          <span className="text-[11px]">{activeProfileTab === 'saved' ? '▲' : '▼'}</span>
        </button>

        {/* TAB 2: SAVED BOOKMARKS */}
        {activeProfileTab === 'saved' && (
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Bookmark className="w-4 h-4 text-red-600" />
                सहेजे गए समाचार (Saved Bookmarks)
              </h3>
              <span className="text-xs font-bold text-slate-600">{bookmarkedArticles.length} समाचार</span>
            </div>

            {bookmarkedArticles.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                अभी आपने कोई समाचार बुकमार्क नहीं किया है।
              </p>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {bookmarkedArticles.map((art) => (
                  <div
                    key={art.id}
                    className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between gap-2 hover:bg-slate-100 transition-colors"
                  >
                    <div onClick={() => onArticleClick(art.id)} className="flex-1 min-w-0 cursor-pointer">
                      <span className="text-[10px] font-bold text-[#344FD6] uppercase">
                        {art.districtName}
                      </span>
                      <h4 className="text-xs font-bold text-slate-900 truncate">{art.title}</h4>
                    </div>
                    <button
                      onClick={() => onRemoveBookmark(art.id)}
                      className="text-xs text-red-600 hover:text-red-800 font-semibold shrink-0 px-2 py-1"
                    >
                      हटाएं
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 2b: LIKED / FAVORITE ARTICLES (पसंदीदा खबरें) */}
        <button
          type="button"
          onClick={() => setActiveProfileTab(activeProfileTab === 'liked' ? null : 'liked')}
          className={`w-full px-4 py-3 rounded-xl border text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
            activeProfileTab === 'liked'
              ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
              : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <span
              className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center ${
                activeProfileTab === 'liked' ? 'bg-[#ED1727] text-white' : 'bg-rose-100 text-rose-700'
              }`}
            >
              ♥
            </span>
            <Heart className="w-4 h-4 text-[#ED1727] fill-[#ED1727]" />
            <span>पसंदीदा खबरें ({likedIds.length})</span>
          </span>
          <span className="text-[11px]">{activeProfileTab === 'liked' ? '▲' : '▼'}</span>
        </button>

        {activeProfileTab === 'liked' && (
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Heart className="w-4 h-4 text-[#ED1727] fill-[#ED1727]" />
                आपकी पसंदीदा खबरें (Liked News)
              </h3>
              <span className="text-xs font-bold text-slate-600">{likedIds.length} खबरें</span>
            </div>

            {likedArticlesList.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                अभी आपने किसी खबर पर हार्ट (❤️) नहीं दबाया है। किसी भी खबर को लाइक करने पर वह यहाँ दिखाई देगी।
              </p>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {likedArticlesList.map((art) => (
                  <div
                    key={art.id}
                    className="p-2.5 bg-rose-50/40 border border-rose-200/70 rounded-lg flex items-center justify-between gap-2 hover:bg-rose-50 transition-colors"
                  >
                    <div onClick={() => onArticleClick(art.id)} className="flex-1 min-w-0 cursor-pointer">
                      <span className="text-[10px] font-bold text-[#ED1727]">
                        {art.districtName || art.stateName || 'मध्य प्रदेश'}
                      </span>
                      <h4 className="text-xs font-bold text-slate-900 truncate">{art.title}</h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleLikedArticle(art.id)}
                      className="text-xs text-rose-600 hover:text-rose-800 font-semibold shrink-0 px-2 py-1 cursor-pointer"
                    >
                      हटाएं
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Master Admin Only: Notification Manager + WhatsApp Broadcast + DB Clean */}
        {['MASTER_ADMIN', 'ADMIN'].includes(currentRole) && (
          <>
            <button
              type="button"
              onClick={() => setActiveProfileTab(activeProfileTab === 'notif_manager' ? null : 'notif_manager')}
              className={`w-full px-4 py-3 rounded-xl border text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                activeProfileTab === 'notif_manager'
                  ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                  : 'bg-amber-50/70 text-amber-950 border-amber-300 hover:bg-amber-100/70'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <span className="w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center bg-[#ED1727] text-white">
                  ★
                </span>
                <span>नोटिफिकेशन मैनेजर व WhatsApp ब्रॉडकास्ट (Master Admin)</span>
              </span>
              <span className="text-[11px]">{activeProfileTab === 'notif_manager' ? '▲' : '▼'}</span>
            </button>
            {activeProfileTab === 'notif_manager' && <MasterNotificationManagerCard />}
          </>
        )}

        {/* 3. TAB 3 HEADER: सूचनाएं */}
        <button
          type="button"
          onClick={() => setActiveProfileTab(activeProfileTab === 'notifications' ? null : 'notifications')}
          className={`w-full px-4 py-3 rounded-xl border flex items-center justify-between text-xs font-extrabold transition-all cursor-pointer ${
            activeProfileTab === 'notifications'
              ? 'bg-red-50 border-[#ED1727] text-[#ED1727] shadow-xs'
              : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <span
              className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center ${
                activeProfileTab === 'notifications' ? 'bg-[#ED1727] text-white' : 'bg-slate-200 text-slate-700'
              }`}
            >
              3
            </span>
            <Bell className="w-4 h-4" />
            <span>सूचनाएं</span>
          </span>
          <span className="text-[11px]">{activeProfileTab === 'notifications' ? '▲' : '▼'}</span>
        </button>

        {/* TAB 3: NOTIFICATIONS & PREFERENCES */}
        {activeProfileTab === 'notifications' && (
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Bell className="w-4 h-4 text-amber-600" />
                सूचनाएं एवं लाइव पुश अलर्ट प्राथमिकताएं
              </h3>
              <button
                type="button"
                onClick={handleEnableBrowserPush}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  pushPermission === 'granted'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-[#ED1727] hover:bg-red-700 text-white'
                }`}
              >
                {pushPermission === 'granted'
                  ? '✓ ब्राउज़र पुश अलर्ट सक्रिय'
                  : 'पुश अलर्ट सक्षम करें (Enable Push)'}
              </button>
            </div>

            {notifFeedback && (
              <div className="px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg text-[11px] font-semibold text-amber-900">
                {notifFeedback}
              </div>
            )}

            <div className="space-y-3 text-xs">
              <label className="flex items-center justify-between cursor-pointer p-2 rounded-lg hover:bg-slate-50">
                <div>
                  <p className="font-bold text-slate-800">राज्यव्यापी ब्रेकिंग अलर्ट्स</p>
                  <p className="text-[11px] text-slate-500">
                    मध्य प्रदेश की अति-महत्वपूर्ण खबरों के तत्काल लाइव SSE / पुश अलर्ट्स
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={breakingAlerts}
                  onChange={(e) => handleNotificationPreferenceChange(e.target.checked, districtAlerts, quietHours)}
                  className="w-4 h-4 text-red-600 rounded"
                />
              </label>

              <label className="flex items-center justify-between cursor-pointer p-2 rounded-lg hover:bg-slate-50">
                <div>
                  <p className="font-bold text-slate-800">गृह ज़िला बुलेटिन अलर्ट्स</p>
                  <p className="text-[11px] text-slate-500">
                    आपके गृह ज़िले ({selectedHomeDistrict}) की दैनिक खबरें
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={districtAlerts}
                  onChange={(e) => handleNotificationPreferenceChange(breakingAlerts, e.target.checked, quietHours)}
                  className="w-4 h-4 text-red-600 rounded"
                />
              </label>

              <label className="flex items-center justify-between cursor-pointer p-2 rounded-lg hover:bg-slate-50">
                <div>
                  <p className="font-bold text-slate-800">शांत समय (Quiet Hours)</p>
                  <p className="text-[11px] text-slate-500">
                    रात्रि 10:00 बजे से प्रातः 06:00 बजे तक केवल आपात अलर्ट्स
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={quietHours}
                  onChange={(e) => handleNotificationPreferenceChange(breakingAlerts, districtAlerts, e.target.checked)}
                  className="w-4 h-4 text-red-600 rounded"
                />
              </label>
            </div>
          </div>
        )}

        {/* 4. TAB 4 HEADER: इतिहास */}
        <button
          type="button"
          onClick={() => setActiveProfileTab(activeProfileTab === 'privacy' ? null : 'privacy')}
          className={`w-full px-4 py-3 rounded-xl border flex items-center justify-between text-xs font-extrabold transition-all cursor-pointer ${
            activeProfileTab === 'privacy'
              ? 'bg-red-50 border-[#ED1727] text-[#ED1727] shadow-xs'
              : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <span
              className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center ${
                activeProfileTab === 'privacy' ? 'bg-[#ED1727] text-white' : 'bg-slate-200 text-slate-700'
              }`}
            >
              4
            </span>
            <History className="w-4 h-4" />
            <span>इतिहास</span>
          </span>
          <span className="text-[11px]">{activeProfileTab === 'privacy' ? '▲' : '▼'}</span>
        </button>

        {/* TAB 4: READING HISTORY & DPDPA */}
        {activeProfileTab === 'privacy' && (
          <div className="space-y-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <History className="w-4 h-4 text-indigo-600" />
                  पठन इतिहास (Reading History)
                </h3>
                {mergedReadingHistory.length > 0 && (
                  <button
                    onClick={handleClearHistory}
                    className="text-xs text-red-600 hover:text-red-700 font-bold flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>इतिहास साफ़ करें</span>
                  </button>
                )}
              </div>

              {mergedReadingHistory.length === 0 ? (
                <p className="text-xs text-slate-500 py-3 text-center">
                  हाल ही में पढ़ा गया कोई समाचार उपलब्ध नहीं है।
                </p>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {mergedReadingHistory.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => onArticleClick(item.articleId)}
                      className="p-2 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-xs cursor-pointer hover:bg-slate-100 transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="text-[10px] font-bold text-indigo-600">
                          {item.districtName || 'मध्य प्रदेश'}
                        </span>
                        <h5 className="font-bold text-slate-900 truncate">{item.articleTitle}</h5>
                      </div>
                      <span className="text-[10px] text-slate-500 shrink-0">
                        {item.dwellTimeSeconds ? `${item.dwellTimeSeconds}s पढ़ा` : 'अवलोकन'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5 border-b border-slate-100 pb-2">
                <Shield className="w-4 h-4 text-emerald-600" />
                डिजिटल व्यक्तिगत डेटा संरक्षण (DPDPA 2023) अधिकार
              </h3>

              <p className="text-xs text-slate-600 leading-relaxed">
                भारतीय डिजिटल व्यक्तिगत डेटा संरक्षण अधिनियम (DPDPA 2023) के अंतर्गत आपको अपने डेटा पोर्टेबिलिटी, विलोपन एवं तटस्थ वैयक्तिकरण का पूर्ण अधिकार प्राप्त है।
              </p>

              {dpdpaMessage && (
                <div className="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-xs flex items-center gap-2">
                  <Check className="w-4 h-4 shrink-0 text-emerald-600" />
                  <span>{dpdpaMessage}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                <button
                  onClick={handleExportData}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-bold border border-slate-200 transition-colors"
                >
                  <Download className="w-3.5 h-3.5 text-blue-600" />
                  <span>डेटा एक्सपोर्ट</span>
                </button>
                <button
                  onClick={handleResetPersonalization}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-bold border border-slate-200 transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-amber-600" />
                  <span>वैयक्तिकरण रीसेट</span>
                </button>
                <button
                  onClick={handleDeleteAccountRequest}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 bg-red-50 hover:bg-red-100 text-red-700 rounded-lg text-xs font-bold border border-red-200 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5 text-red-600" />
                  <span>खाता विलोपन</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 5. TAB 5 HEADER: सहायता */}
        <button
          type="button"
          onClick={() => setActiveProfileTab(activeProfileTab === 'support' ? null : 'support')}
          className={`w-full px-4 py-3 rounded-xl border flex items-center justify-between text-xs font-extrabold transition-all cursor-pointer ${
            activeProfileTab === 'support'
              ? 'bg-red-50 border-[#ED1727] text-[#ED1727] shadow-xs'
              : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <span
              className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center ${
                activeProfileTab === 'support' ? 'bg-[#ED1727] text-white' : 'bg-slate-200 text-slate-700'
              }`}
            >
              5
            </span>
            <MessageSquare className="w-4 h-4" />
            <span>सहायता</span>
          </span>
          <span className="text-[11px]">{activeProfileTab === 'support' ? '▲' : '▼'}</span>
        </button>

        {/* TAB 5: SUPPORT & GRIEVANCE */}
        {activeProfileTab === 'support' && (
          <div className="space-y-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5 border-b border-slate-100 pb-2">
                <MessageSquare className="w-4 h-4 text-blue-600" />
                पाठक फीडबैक एवं तथ्य संशोधन (Correction Request)
              </h3>

              <form onSubmit={handleSubmitFeedback} className="space-y-2.5 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">फीडबैक श्रेणी *</label>
                    <select
                      value={feedbackCategory}
                      onChange={(e: any) => setFeedbackCategory(e.target.value)}
                      className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="fact_error">तथ्य त्रुटि / संशोधन (Fact Error)</option>
                      <option value="typo_grammar">वर्तनी / व्याकरण (Typo / Grammar)</option>
                      <option value="offensive_content">आपत्तिजनक सामग्री (Offensive)</option>
                      <option value="app_bug">ऐप / तकनीकी त्रुटि (App Bug)</option>
                      <option value="general_feedback">सामान्य सुझाव (General Feedback)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">प्रस्तावित संशोधन (वैकल्पिक)</label>
                    <input
                      type="text"
                      value={feedbackCorrection}
                      onChange={(e) => setFeedbackCorrection(e.target.value)}
                      placeholder="सही तथ्य अथवा लिंक..."
                      className="w-full p-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">विस्तृत विवरण / टिप्पणी *</label>
                  <textarea
                    value={feedbackComments}
                    onChange={(e) => setFeedbackComments(e.target.value)}
                    rows={2}
                    placeholder="कृपया विस्तृत विवरण लिखें..."
                    className="w-full p-2 border border-slate-300 rounded-lg"
                    required
                  />
                </div>

                {feedbackSuccess && <p className="text-emerald-700 font-bold text-xs">{feedbackSuccess}</p>}

                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold text-xs shadow-xs transition-colors"
                >
                  फीडबैक प्रेषित करें
                </button>
              </form>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-2.5 text-xs text-slate-600">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5 border-b border-slate-100 pb-2">
                <Shield className="w-4 h-4 text-emerald-600" />
                संपादकीय संहिता एवं शिकायत निवारण (IT Rules 2021)
              </h3>

              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-1.5">
                <p>
                  <strong>शिकायत निवारण अधिकारी:</strong> अधिवक्ता राजेश सक्सेना (नोडल विधिक अधिकारी)
                </p>
                <p className="flex items-center gap-1 text-[11px]">
                  <Mail className="w-3.5 h-3.5 text-red-600 shrink-0" />
                  <span>ईमेल: </span>
                  <a href="mailto:grievance@breakingnewswala.com" className="text-red-700 font-semibold hover:underline">
                    grievance@breakingnewswala.com
                  </a>
                </p>
                <p className="flex items-center gap-1 text-[11px]">
                  <Mail className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>संपादकीय: </span>
                  <a href="mailto:editor@breakingnewswala.com" className="text-slate-800 font-semibold hover:underline">
                    editor@breakingnewswala.com
                  </a>
                </p>
                <p className="flex items-center gap-1 text-[11px]">
                  <Phone className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  <span>हेल्पलाइन: </span>
                  <a href="tel:+919669802408" className="font-semibold hover:underline">96698-02408</a>
                  <span> / </span>
                  <a href="tel:+917554141402" className="font-semibold hover:underline">0755-4141402</a>
                </p>
                <p className="text-[11px] text-slate-600">
                  <strong>मुख्यालय:</strong> 1st Floor, Infront Of RKMP Railway Station, F-7, Dynasty Apartment, E-2, Arera Colony, Bhopal, MP 462016
                </p>
                {onNavigateTab && (
                  <button
                    type="button"
                    onClick={() => {
                      window.location.hash = '#contact';
                      onNavigateTab('policies');
                    }}
                    className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-[#344FD6] hover:underline cursor-pointer"
                  >
                    संपर्क करें व नीतियां पेज खोलें →
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {isCoinRechargeOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-2xl border border-slate-200 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>Recharge Coins</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsCoinRechargeOpen(false)}
                className="text-slate-500 hover:text-slate-900 font-bold px-1.5 cursor-pointer"
              >
                ✕
              </button>
            </div>
            <p className="text-slate-600 leading-relaxed">
              Current Balance: <strong className="text-slate-900">{userCoins} Coins</strong>. Coins can be used for subscriptions & premium editions once Razorpay/UPI gateway is activated.
            </p>
            <div className="grid grid-cols-3 gap-2">
              {[
                { coins: 100, price: '₹49' },
                { coins: 250, price: '₹99' },
                { coins: 600, price: '₹199' },
              ].map((pack) => (
                <button
                  key={pack.coins}
                  type="button"
                  onClick={() => setIsCoinRechargeOpen(false)}
                  className="p-2.5 rounded-xl border border-amber-200 bg-amber-50/70 hover:bg-amber-100 text-center cursor-pointer"
                >
                  <span className="block font-black text-slate-900">{pack.coins} Coins</span>
                  <span className="block text-[11px] font-bold text-amber-800 mt-0.5">{pack.price}</span>
                </button>
              ))}
            </div>
            <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5 font-semibold">
              Payment Gateway (Razorpay / UPI) integration is ready to activate — recharge packs will process live once merchant keys are connected.
            </p>
          </div>
        </div>
      )}

      {isEditingProfile && authUser && (
        <OnboardingModal
          user={authUser}
          mode={
            isMasterAccount || ['MASTER_ADMIN', 'ADMIN', 'EDITOR', 'CHIEF_EDITOR'].includes(accountRole)
              ? 'ADMIN'
              : accountRole === 'REPORTER'
              ? 'REPORTER'
              : 'READER'
          }
          onCompleted={(updated) => {
            onProfileUpdated?.(updated);
            setIsEditingProfile(false);
          }}
          onDismiss={() => setIsEditingProfile(false)}
        />
      )}
    </div>
  );
};
