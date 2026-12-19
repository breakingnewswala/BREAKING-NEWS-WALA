import React, { useEffect, useState } from 'react';
import {
  Bell,
  MessageCircle,
  Send,
  Sparkles,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';
import { getStoredAccessToken } from '../../services/apiClient';

interface WaStatus {
  configured: boolean;
  senderNumber: string;
  wabaId: string;
  phoneNumberId: string;
  otpTemplateName: string;
  otpTemplateLang: string;
  subscriberCount: number;
  templateCount: number;
  oneWayBroadcastOnly: boolean;
}

export const MasterNotificationManagerCard: React.FC = () => {
  const [waStatus, setWaStatus] = useState<WaStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [testPhone, setTestPhone] = useState('');
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastUrl, setBroadcastUrl] = useState('https://breakingnewswala.com/');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; isError?: boolean } | null>(null);

  const authHeaders = () => {
    const token = getStoredAccessToken();
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const loadStatus = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/v1/admin/whatsapp/status', {
        headers: authHeaders(),
        cache: 'no-store',
      });
      const json = await res.json();
      if (json?.data) setWaStatus(json.data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStatus();
  }, []);

  const handleTestOtp = async () => {
    const digits = testPhone.replace(/\D/g, '');
    if (digits.length < 10) {
      setNotice({ text: 'कृपया सही 10 अंकों का मोबाइल नंबर दर्ज करें।', isError: true });
      return;
    }
    setBusyAction('otp');
    setNotice(null);
    try {
      const res = await fetch('/api/v1/admin/whatsapp/test-otp', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ phoneNumber: digits }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.data?.sent === false) {
        setNotice({
          text:
            json?.data?.error ||
            json?.error?.message ||
            'OTP नहीं भेजा जा सका। कृपया Firebase App Hosting में WHATSAPP_API_TOKEN और Template Language जांचें।',
          isError: true,
        });
        return;
      }
      setNotice({
        text: `✅ टेस्ट OTP (${json.data.otpCode}) सफलतापूर्वक +${digits} पर भेज दिया गया!`,
      });
    } catch {
      setNotice({ text: 'सर्वर से संपर्क नहीं हो सका।', isError: true });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSeedTemplates = async () => {
    setBusyAction('templates');
    setNotice(null);
    try {
      const res = await fetch('/api/v1/admin/whatsapp/seed-templates', {
        method: 'POST',
        headers: authHeaders(),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice({ text: json?.error?.message || 'टेम्पलेट निर्माण विफल।', isError: true });
        return;
      }
      setNotice({
        text: `✅ ${json?.data?.createdCount || 0} नए नोटिफिकेशन टेम्पलेट तैयार हो गए हैं (कुल: ${json?.data?.totalCount || 0})।`,
      });
      loadStatus();
    } catch {
      setNotice({ text: 'सर्वर से संपर्क नहीं हो सका।', isError: true });
    } finally {
      setBusyAction(null);
    }
  };

  const handleBroadcast = async () => {
    if (!broadcastTitle.trim()) {
      setNotice({ text: 'कृपया न्यूज़ अलर्ट का शीर्षक लिखें।', isError: true });
      return;
    }
    setBusyAction('broadcast');
    setNotice(null);
    try {
      const res = await fetch('/api/v1/admin/notify-article', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          title: broadcastTitle.trim(),
          url: broadcastUrl.trim() || 'https://breakingnewswala.com/',
          channels: { web: true, whatsapp: true },
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice({ text: json?.error?.message || 'ब्रॉडकास्ट विफल।', isError: true });
        return;
      }
      setNotice({ text: `✅ ${json?.data?.message || 'नोटिफिकेशन भेजा गया।'}` });
      setBroadcastTitle('');
    } catch {
      setNotice({ text: 'सर्वर से संपर्क नहीं हो सका।', isError: true });
    } finally {
      setBusyAction(null);
    }
  };

  const handleResetDatabase = async () => {
    const typed = window.prompt(
      'चेतावनी: इससे डेटाबेस की सभी पुरानी खबरें, लंबित कतार और सभी RSS लिंक हमेशा के लिए हट जाएंगे।\n\nजारी रखने के लिए RESET टाइप करें:'
    );
    if (typed !== 'RESET') return;
    setBusyAction('reset');
    setNotice(null);
    try {
      const res = await fetch('/api/v1/admin/reset-news-and-rss', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ confirmText: 'RESET' }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice({ text: json?.error?.message || 'डेटाबेस साफ़ करने में समस्या आई।', isError: true });
        return;
      }
      setNotice({
        text: `✅ डेटाबेस साफ़ हो गया! (${json?.data?.deletedArticles || 0} खबरें और ${json?.data?.deletedRssSources || 0} RSS फ़ीड्स हटाई गईं)। अब पेज रिफ्रेश कर ताज़ा RSS फ़ीड जोड़ें।`,
      });
    } catch {
      setNotice({ text: 'सर्वर से संपर्क नहीं हो सका।', isError: true });
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-red-100 text-[#ED1727] flex items-center justify-center">
            <Bell className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900">
              नोटिफिकेशन मैनेजर एवं WhatsApp ब्रॉडकास्ट (Master Admin)
            </h3>
            <p className="text-[11px] text-slate-500">
              एकतरफ़ा ब्रॉडकास्ट मोड (केवल OTP व न्यूज़ अलर्ट भेजने हेतु — रिप्लाई स्वीकार नहीं)
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={loadStatus}
          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold flex items-center gap-1 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>रीफ्रेश</span>
        </button>
      </div>

      {/* Live Status Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
          <span className="text-[10px] text-slate-500 block">WhatsApp टोकन</span>
          <strong className={waStatus?.configured ? 'text-emerald-700' : 'text-amber-700'}>
            {waStatus?.configured ? '✓ सक्रिय' : 'प्रतीक्षारत'}
          </strong>
        </div>
        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
          <span className="text-[10px] text-slate-500 block">आधिकारिक नंबर</span>
          <strong className="text-slate-900">{waStatus?.senderNumber || '+91 755-4141402'}</strong>
        </div>
        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
          <span className="text-[10px] text-slate-500 block">OTP टेम्पलेट</span>
          <strong className="text-indigo-700 truncate block">
            {waStatus?.otpTemplateName || 'सेट नहीं'}
          </strong>
        </div>
        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
          <span className="text-[10px] text-slate-500 block">सब्सक्राइबर / टेम्पलेट</span>
          <strong className="text-slate-900">
            {waStatus?.subscriberCount ?? 0} / {waStatus?.templateCount ?? 0}
          </strong>
        </div>
      </div>

      <div className="flex items-center gap-1.5 text-[11px] bg-emerald-50 border border-emerald-200 text-emerald-900 p-2.5 rounded-xl font-semibold">
        <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
        <span>
          यह चैनल केवल <strong>आउटबाउंड (एकतरफ़ा)</strong> सेटअप है: पाठकों को OTP और ताज़ा न्यूज़ अलर्ट भेजे जाते हैं।
        </span>
      </div>

      {/* Test OTP Diagnostics */}
      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
        <h4 className="font-bold text-slate-900 flex items-center gap-1.5">
          <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
          WhatsApp OTP लाइव टेस्ट (ऑटो भाषा/बटन रीट्राई सहित)
        </h4>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="tel"
            value={testPhone}
            onChange={(e) => setTestPhone(e.target.value)}
            placeholder="जैसे 919669802408 या 9669802408"
            className="flex-1 px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 outline-none focus:border-emerald-500"
          />
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={handleTestOtp}
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-black flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {busyAction === 'otp' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            <span>टेस्ट OTP भेजें</span>
          </button>
        </div>
      </div>

      {/* Quick Broadcast + Auto-Templates */}
      <div className="p-3 rounded-xl bg-indigo-50/60 border border-indigo-200 space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h4 className="font-bold text-indigo-950 flex items-center gap-1.5">
            <Bell className="w-3.5 h-3.5 text-indigo-600" />
            तुरंत वेब + WhatsApp न्यूज़ अलर्ट भेजें
          </h4>
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={handleSeedTemplates}
            className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <Sparkles className="w-3 h-3" />
            <span>ऑटो टेम्पलेट्स बनाएं</span>
          </button>
        </div>
        <input
          type="text"
          value={broadcastTitle}
          onChange={(e) => setBroadcastTitle(e.target.value)}
          placeholder="ब्रेकिंग न्यूज़ अलर्ट शीर्षक लिखें..."
          className="w-full px-3 py-2 rounded-lg border border-indigo-200 bg-white text-slate-900 outline-none focus:border-indigo-500"
        />
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="url"
            value={broadcastUrl}
            onChange={(e) => setBroadcastUrl(e.target.value)}
            placeholder="https://breakingnewswala.com/..."
            className="flex-1 px-3 py-2 rounded-lg border border-indigo-200 bg-white text-slate-900 font-mono text-[11px] outline-none"
          />
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={handleBroadcast}
            className="px-4 py-2 rounded-lg bg-[#ED1727] hover:bg-red-700 disabled:opacity-50 text-white font-black flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {busyAction === 'broadcast' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            <span>सभी को भेजें</span>
          </button>
        </div>
      </div>

      {/* Fresh Start: Clean Old Dirty News & RSS */}
      <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h4 className="font-black text-rose-900">डेटाबेस साफ़ करें (सारी पुरानी खबरें व RSS हटाएं)</h4>
          <p className="text-[11px] text-rose-700">
            डबल सब-हेडलाइन, पुरानी डेटलाइन और गलत फ़ोटो वाली सभी पुरानी खबरें हटाकर फ्रेश शुरुआत करें।
          </p>
        </div>
        <button
          type="button"
          disabled={busyAction !== null}
          onClick={handleResetDatabase}
          className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-black flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          {busyAction === 'reset' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
          <span>सारी खबरें व RSS हटाएं</span>
        </button>
      </div>

      {notice && (
        <div
          className={`p-2.5 rounded-xl text-[11px] font-bold flex items-start gap-1.5 ${
            notice.isError
              ? 'bg-red-50 border border-red-200 text-red-700'
              : 'bg-emerald-50 border border-emerald-200 text-emerald-800'
          }`}
        >
          {notice.isError ? (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{notice.text}</span>
        </div>
      )}
    </div>
  );
};
