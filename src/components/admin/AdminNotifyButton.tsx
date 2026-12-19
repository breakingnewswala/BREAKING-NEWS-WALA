import React, { useState } from 'react';
import { Bell, MessageCircle, Send, X, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { getStoredAccessToken } from '../../services/apiClient';

interface AdminNotifyButtonProps {
  articleId: string;
  articleTitle: string;
  articleUrl?: string;
  compact?: boolean;
}

export const AdminNotifyButton: React.FC<AdminNotifyButtonProps> = ({
  articleId,
  articleTitle,
  articleUrl,
  compact = false,
}) => {
  const [open, setOpen] = useState(false);
  const [sendWeb, setSendWeb] = useState(true);
  const [sendWhatsApp, setSendWhatsApp] = useState(true);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ text: string; isError?: boolean } | null>(null);

  const handleDispatch = async () => {
    if (!sendWeb && !sendWhatsApp) {
      setResult({ text: 'कृपया कम से कम एक माध्यम (वेब या WhatsApp) चुनें।', isError: true });
      return;
    }
    setSending(true);
    setResult(null);
    try {
      const token = getStoredAccessToken();
      const res = await fetch('/api/v1/admin/notify-article', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          articleId,
          title: articleTitle,
          url: articleUrl || `${window.location.origin}/article/${articleId}`,
          channels: { web: sendWeb, whatsapp: sendWhatsApp },
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setResult({
          text: json?.error?.message || json?.message || 'नोटिफिकेशन भेजने में समस्या आई।',
          isError: true,
        });
        return;
      }
      // Also trigger local browser notification preview if allowed
      if (sendWeb && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        try {
          new Notification('ब्रेकिंग न्यूज़ वाला', { body: articleTitle, icon: '/brand/icon-192.png' });
        } catch {}
      }
      setResult({
        text: json?.data?.message || 'नोटिफिकेशन सफलतापूर्वक पाठकों को भेज दिया गया!',
      });
    } catch {
      setResult({ text: 'सर्वर से संपर्क नहीं हो सका।', isError: true });
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setResult(null);
          setOpen(true);
        }}
        title="पाठकों को वेब + WhatsApp नोटिफिकेशन भेजें (Master Admin)"
        aria-label="नोटिफिकेशन भेजें"
        className={
          compact
            ? 'p-1.5 rounded-full text-amber-600 hover:bg-amber-50 transition-colors cursor-pointer'
            : 'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-black transition-colors whitespace-nowrap shrink-0 cursor-pointer'
        }
      >
        <Bell className={compact ? 'w-4 h-4' : 'w-3.5 h-3.5'} />
        {!compact && <span>अलर्ट भेजें</span>}
      </button>

      {open && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            setOpen(false);
          }}
          className="fixed inset-0 z-[90] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white text-slate-900 rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden"
          >
            <div className="bg-slate-950 text-white px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-black">
                <Bell className="w-4 h-4 text-amber-300" />
                <span>पाठकों को न्यूज़ नोटिफिकेशन भेजें</span>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 text-xs">
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 font-bold text-slate-800 line-clamp-2">
                {articleTitle}
              </div>

              <label className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendWeb}
                  onChange={(e) => setSendWeb(e.target.checked)}
                  className="accent-[#ED1727] w-4 h-4"
                />
                <Bell className="w-4 h-4 text-[#ED1727] shrink-0" />
                <div>
                  <span className="font-bold text-slate-900 block">वेब / ब्राउज़र पुश नोटिफिकेशन</span>
                  <span className="text-[10px] text-slate-500">सभी सक्रिय वेब पाठकों को तुरंत अलर्ट</span>
                </div>
              </label>

              <label className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendWhatsApp}
                  onChange={(e) => setSendWhatsApp(e.target.checked)}
                  className="accent-emerald-600 w-4 h-4"
                />
                <MessageCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                <div>
                  <span className="font-bold text-slate-900 block">WhatsApp न्यूज़ अलर्ट (+91 755-4141402)</span>
                  <span className="text-[10px] text-slate-500">पंजीकृत WhatsApp सब्सक्राइबर को टेम्पलेट अलर्ट</span>
                </div>
              </label>

              {result && (
                <div
                  className={`p-2.5 rounded-xl text-[11px] font-bold flex items-start gap-1.5 ${
                    result.isError
                      ? 'bg-red-50 border border-red-200 text-red-700'
                      : 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                  }`}
                >
                  {result.isError ? (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span>{result.text}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                >
                  बंद करें
                </button>
                <button
                  type="button"
                  disabled={sending}
                  onClick={handleDispatch}
                  className="px-4 py-2 rounded-xl bg-[#ED1727] hover:bg-red-700 disabled:opacity-50 text-white font-black flex items-center gap-1.5 cursor-pointer"
                >
                  {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  <span>अभी नोटिफिकेशन भेजें</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
