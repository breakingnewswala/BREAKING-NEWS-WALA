import React, { useState, useEffect } from 'react';
import {
  User,
  Sparkles,
  Bookmark,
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
} from 'lucide-react';
import { AppRole, ArticleDetail, ReadingHistoryRecord } from '../types';
import { NavTab } from '../components/BottomNav';
import { auth, signInWithGoogle, logOut, getFirebaseAuthErrorMessage } from '../firebase';
import { User as FirebaseUser, onAuthStateChanged } from 'firebase/auth';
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

type ProfileSectionTab = 'overview' | 'saved' | 'notifications' | 'privacy' | 'support';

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
  const [activeProfileTab, setActiveProfileTab] = useState<ProfileSectionTab>('overview');
  const [isEditingProfile, setIsEditingProfile] = useState(false);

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
          <div className="flex items-center gap-3.5 min-w-0">
            {currentUser?.photoURL ? (
              <img
                src={currentUser.photoURL}
                alt={displayName}
                className="w-12 h-12 rounded-full border-2 border-amber-400/50 object-cover shadow-md shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-full bg-[#ED1727] text-white font-extrabold flex items-center justify-center text-lg shadow-md border-2 border-white/25 shrink-0">
                {displayName ? displayName[0] : 'अ'}
              </div>
            )}
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-extrabold tracking-tight truncate">
                  {displayName}
                </h2>
                <span className="text-[10px] font-extrabold bg-[#ED1727] text-white px-2.5 py-0.5 rounded-full shadow-2xs">
                  {isMasterAccount ? 'मास्टर एडमिन (Google Verified)' : currentUser ? 'Google सत्यापित' : authUser ? 'सत्यापित खाता' : 'सामान्य पाठक'}
                </span>
              </div>
              <p className="text-xs text-slate-300 truncate">
                {displayEmail ? `${displayEmail} • ` : ''}गृह ज़िला: {selectedHomeDistrict}
              </p>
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

      {/* Numbered 1-5 Profile Sub-Navigation Tabs */}
      <div className="bg-white border-b border-slate-200 sticky top-[56px] z-30 shadow-2xs">
        <div className="max-w-4xl mx-auto px-3 sm:px-4 py-2 grid grid-cols-5 gap-1 sm:gap-2 text-[10px] sm:text-xs font-bold">
          {(
            [
              { key: 'overview', num: 1, label: 'अवलोकन', Icon: User },
              { key: 'saved', num: 2, label: `सेव्ड (${bookmarkedArticles.length})`, Icon: Bookmark },
              { key: 'notifications', num: 3, label: 'सूचनाएं', Icon: Bell },
              { key: 'privacy', num: 4, label: 'इतिहास', Icon: History },
              { key: 'support', num: 5, label: 'सहायता', Icon: MessageSquare },
            ] as const
          ).map(({ key, num, label, Icon }) => {
            const active = activeProfileTab === key;
            return (
              <button
                key={key}
                onClick={() => setActiveProfileTab(key)}
                className={`py-2 px-1 sm:px-2.5 rounded-xl border flex flex-col sm:flex-row items-center justify-center gap-1 transition-all cursor-pointer ${
                  active
                    ? 'bg-red-50 border-[#ED1727] text-[#ED1727] shadow-2xs'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full text-[9px] font-black flex items-center justify-center shrink-0 ${
                    active ? 'bg-[#ED1727] text-white' : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {num}
                </span>
                <Icon className="w-3.5 h-3.5 hidden sm:inline shrink-0" />
                <span className="truncate max-w-full">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Body Container */}
      <div className="max-w-4xl mx-auto px-4 py-4 space-y-4">
        {/* TAB 1: OVERVIEW & WORKSPACES */}
        {activeProfileTab === 'overview' && (
          <div className="space-y-4">
            {/* Permanent Web App (PWA) Install Card */}
            <PwaInstallProfileCard />

            {/* Compact 2-Column Top Grid: Coin Wallet + Active Role Summary */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Coin Wallet Card */}
              <div className="bg-gradient-to-br from-amber-600 via-amber-700 to-orange-700 text-white p-4 rounded-xl shadow-sm flex items-center justify-between border border-amber-500/40">
                <div>
                  <span className="text-xs font-bold text-amber-50 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-yellow-200" />
                    पाठक रिवार्ड कॉइन्स (Wallet)
                  </span>
                  <div className="text-2xl font-black mt-1.5 flex items-baseline gap-1.5">
                    <span>{userCoins}</span>
                    <span className="text-xs font-bold text-amber-100">सिक्के</span>
                  </div>
                  <p className="text-[11px] text-amber-50/95 mt-1">
                    प्रति समाचार पढ़ने पर +5 सिक्के अर्जित होते हैं।
                  </p>
                </div>

                <div className="bg-black/20 backdrop-blur-xs p-2.5 rounded-xl border border-white/25 text-center shrink-0">
                  <Award className="w-6 h-6 mx-auto mb-0.5 text-yellow-200" />
                  <span className="text-[10px] font-extrabold block">सिल्वर स्तर</span>
                </div>
              </div>

              {/* Active Mode Summary Card */}
              {['MASTER_ADMIN', 'ADMIN'].includes(currentRole) ? (
                <div className="bg-slate-900 text-white p-4 rounded-xl shadow-sm flex flex-col justify-between space-y-2.5 border border-slate-800">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Shield className="w-4 h-4 text-amber-400" />
                      <h3 className="text-xs font-black text-amber-300">
                        मास्टर एडमिन नियंत्रण सक्रिय
                      </h3>
                    </div>
                    <span className="text-[10px] bg-amber-500 text-slate-950 font-black px-2 py-0.5 rounded-full">
                      सत्यापित
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300">
                    सभी संपादकीय डेस्क, ई-पेपर और स्टूडियो टूल्स नीचे टैब में उपलब्ध हैं।
                  </p>
                  {onNavigateTab && (
                    <button
                      onClick={() => onNavigateTab('admin')}
                      className="w-full py-2 px-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>मास्टर एडमिन डैशबोर्ड खोलें</span>
                    </button>
                  )}
                </div>
              ) : ['EDITOR', 'REPORTER'].includes(currentRole) ? (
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
                      ? 'केंद्रीय संपादकीय डेस्क (Newsroom) से स्टोरी समीक्षा एवं अनुमोदन करें।'
                      : 'संवाददाता फील्ड डेस्क (Reporter Portal) से समाचार व मीडिया भेजें।'}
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
              ) : (
                isLoggedIn && (
                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs flex flex-col justify-between space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                        <User className="w-4 h-4 text-[#ED1727]" />
                        <span>मेरी प्रोफ़ाइल जानकारी</span>
                      </h3>
                      <button
                        type="button"
                        onClick={() => setIsEditingProfile(true)}
                        className="text-[11px] font-bold text-[#344FD6] hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <PenTool className="w-3 h-3" />
                        <span>एडिट करें</span>
                      </button>
                    </div>
                    <div className="text-[11px] text-slate-600 space-y-1">
                      <p>
                        <strong>राज्य / ज़िला:</strong> {authUser?.state || 'मध्य प्रदेश'} •{' '}
                        {authUser?.homeDistrict || selectedHomeDistrict}
                      </p>
                      <p className="truncate">
                        <strong>पता:</strong> {authUser?.fullAddress || 'पता जोड़ने के लिए एडिट करें'}
                      </p>
                      <p>
                        <strong>WhatsApp:</strong>{' '}
                        {authUser?.whatsappNumber ? `+91 ${authUser.whatsappNumber}` : 'लिंक नहीं है'}
                      </p>
                    </div>
                  </div>
                )
              )}
            </div>

            {/* Remaining Operational Options Organized Cleanly Inside Profile Tab */}
            {['MASTER_ADMIN', 'ADMIN'].includes(currentRole) && onNavigateTab && (
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                    सभी संपादकीय व स्टूडियो मॉड्यूल्स (Quick Launch)
                  </h3>
                  <span className="text-[10px] text-slate-500 font-semibold">मास्टर एडमिन एक्सेस</span>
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

              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-1">
                <p>
                  <strong>शिकायत निवारण अधिकारी:</strong> सुश्री वंदना शर्मा (विधिक सलाहकार)
                </p>
                <p className="flex items-center gap-1 text-[11px]">
                  <Mail className="w-3.5 h-3.5 text-red-600" />
                  ईमेल: grievance@breakingnewswala.com
                </p>
                <p className="flex items-center gap-1 text-[11px]">
                  <Phone className="w-3.5 h-3.5 text-blue-600" />
                  हेल्पलाइन: 96698-02408 / 0755-4141402 (भोपाल ब्यूरो)
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {isEditingProfile && authUser && (
        <OnboardingModal
          user={authUser}
          mode={accountRole === 'REPORTER' ? 'REPORTER' : 'READER'}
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
