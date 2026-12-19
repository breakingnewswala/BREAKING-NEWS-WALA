import React, { useEffect, useState } from 'react';
import { QrCode, Upload, Trash2, CheckCircle2, AlertCircle, Lock, Eye, Save, Loader2 } from 'lucide-react';
import { getStoredAccessToken } from '../../services/apiClient';

interface DonationQrConfigState {
  qrImageUrl: string;
  upiId: string;
  label: string;
  enabled: boolean;
  cashfreeConfigured: boolean;
  cashfreeEnvironment: string;
  updatedAt: string | null;
}

export const DonationQrSettingsCard: React.FC = () => {
  const [config, setConfig] = useState<DonationQrConfigState>({
    qrImageUrl: '',
    upiId: '',
    label: 'स्वतंत्र पत्रकारिता हेतु प्रत्यक्ष UPI / QR सहयोग',
    enabled: false,
    cashfreeConfigured: false,
    cashfreeEnvironment: 'production',
    updatedAt: null,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ text: string; isError?: boolean } | null>(null);

  const loadConfig = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/v1/public/donation-config', { cache: 'no-store' });
      const json = await res.json();
      if (json?.data) {
        setConfig({
          qrImageUrl: String(json.data.qrImageUrl || ''),
          upiId: String(json.data.upiId || ''),
          label: String(json.data.label || 'स्वतंत्र पत्रकारिता हेतु प्रत्यक्ष UPI / QR सहयोग'),
          enabled: Boolean(json.data.enabled),
          cashfreeConfigured: Boolean(json.data.cashfreeConfigured),
          cashfreeEnvironment: String(json.data.cashfreeEnvironment || 'production'),
          updatedAt: json.data.updatedAt || null,
        });
      }
    } catch {
      setStatusMsg({ text: 'QR सेटिंग्स लोड करने में समस्या आई।', isError: true });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadConfig();
  }, []);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setStatusMsg({ text: 'कृपया केवल PNG, JPG या WebP इमेज चुनें।', isError: true });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 720;
        let width = img.width;
        let height = img.height;
        if (width > maxSide || height > maxSide) {
          const ratio = Math.min(maxSide / width, maxSide / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/png', 0.92);
          setConfig((prev) => ({
            ...prev,
            qrImageUrl: dataUrl,
            enabled: true,
          }));
          setStatusMsg({ text: 'QR इमेज तैयार है — लाइव करने के लिए "QR कोड सहेजें व लाइव करें" दबाएं।' });
        }
      };
      img.onerror = () => setStatusMsg({ text: 'इमेज पढ़ी नहीं जा सकी।', isError: true });
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSave = async (overridePayload?: Partial<DonationQrConfigState>) => {
    setSaving(true);
    setStatusMsg(null);
    const token = getStoredAccessToken();
    const payload = {
      qrImageUrl: overridePayload?.qrImageUrl !== undefined ? overridePayload.qrImageUrl : config.qrImageUrl,
      upiId: overridePayload?.upiId !== undefined ? overridePayload.upiId : config.upiId,
      label: overridePayload?.label !== undefined ? overridePayload.label : config.label,
      enabled: overridePayload?.enabled !== undefined ? overridePayload.enabled : config.enabled,
    };

    try {
      const res = await fetch('/api/v1/admin/donation-config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatusMsg({
          text: json?.error?.message || json?.message || 'QR कोड सहेजने में समस्या आई।',
          isError: true,
        });
        return;
      }
      if (json?.data) {
        setConfig((prev) => ({
          ...prev,
          qrImageUrl: String(json.data.qrImageUrl || ''),
          upiId: String(json.data.upiId || ''),
          label: String(json.data.label || prev.label),
          enabled: Boolean(json.data.enabled),
          updatedAt: json.data.updatedAt || new Date().toISOString(),
        }));
      }
      setStatusMsg({
        text: payload.enabled && payload.qrImageUrl
          ? 'QR कोड सफलतापूर्वक सहेजा गया और सब्सक्रिप्शन पेज पर लाइव (स्पष्ट) कर दिया गया!'
          : 'QR कोड अब ब्लर / प्रतीक्षारत मोड में सेट कर दिया गया है।',
      });
    } catch {
      setStatusMsg({ text: 'सर्वर से संपर्क नहीं हो सका।', isError: true });
    } finally {
      setSaving(false);
    }
  };

  const isLive = Boolean(config.enabled && config.qrImageUrl);

  return (
    <div className="rounded-2xl bg-slate-900 text-white border border-slate-700 p-4 sm:p-5 shadow-md space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-400/20 border border-amber-400/40 flex items-center justify-center">
            <QrCode className="w-5 h-5 text-amber-300" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-black text-white">
              स्वतंत्र पत्रकारिता सहयोग — QR कोड नियंत्रण (मास्टर एडमिन)
            </h3>
            <p className="text-[11px] text-slate-400">
              जब तक आप यहाँ QR कोड जोड़कर चालू नहीं करेंगे, सार्वजनिक पेज पर QR भाग ब्लर (धुंधला) रहेगा।
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold border flex items-center gap-1 ${
              isLive
                ? 'bg-emerald-950/70 text-emerald-300 border-emerald-500/50'
                : 'bg-amber-950/70 text-amber-300 border-amber-500/50'
            }`}
          >
            {isLive ? <Eye className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
            {isLive ? 'QR कोड लाइव है' : 'अभी ब्लर है'}
          </span>

          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
              config.cashfreeConfigured
                ? 'bg-sky-950/70 text-sky-300 border-sky-500/50'
                : 'bg-slate-800 text-slate-300 border-slate-600'
            }`}
          >
            Cashfree: {config.cashfreeConfigured ? `सक्रिय (${config.cashfreeEnvironment})` : 'सीक्रेट कुंजी प्रतीक्षारत'}
          </span>
        </div>
      </div>

      {loading ? (
        <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>QR सेटिंग्स लोड हो रही हैं...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-[auto_1fr] gap-5 items-start">
          {/* Preview Box */}
          <div className="relative mx-auto md:mx-0 w-40 h-40 rounded-xl bg-white border-2 border-amber-300/80 p-2 flex items-center justify-center overflow-hidden shrink-0">
            {isLive ? (
              <img
                src={config.qrImageUrl}
                alt="QR कोड प्रीव्यू"
                className="w-full h-full object-contain rounded"
              />
            ) : (
              <>
                <QrCode className="w-24 h-24 text-slate-900 blur-md opacity-60" />
                <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm flex flex-col items-center justify-center text-center p-2">
                  <Lock className="w-5 h-5 text-amber-300 mb-1" />
                  <span className="text-[10px] font-bold text-white">सार्वजनिक पेज पर ब्लर</span>
                </div>
              </>
            )}
          </div>

          {/* Controls */}
          <div className="space-y-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <label className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>QR कोड इमेज अपलोड करें</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>

              <label className="inline-flex items-center gap-2 bg-slate-800 border border-slate-700 px-3 py-2 rounded-xl cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.enabled}
                  onChange={(e) => setConfig((prev) => ({ ...prev, enabled: e.target.checked }))}
                  className="accent-emerald-500"
                />
                <span className="font-bold text-slate-200">सार्वजनिक पेज पर स्पष्ट दिखाएं</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  या QR इमेज URL (वैकल्पिक)
                </label>
                <input
                  type="text"
                  value={config.qrImageUrl.startsWith('data:') ? '' : config.qrImageUrl}
                  onChange={(e) => setConfig((prev) => ({ ...prev, qrImageUrl: e.target.value }))}
                  placeholder={config.qrImageUrl.startsWith('data:') ? 'इमेज अपलोड हो चुकी है' : 'https://.../qr.png'}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  UPI आईडी (वैकल्पिक)
                </label>
                <input
                  type="text"
                  value={config.upiId}
                  onChange={(e) => setConfig((prev) => ({ ...prev, upiId: e.target.value }))}
                  placeholder="जैसे breakingnewswala@upi"
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs outline-none focus:border-amber-400"
                />
              </div>
            </div>

            {statusMsg && (
              <div
                className={`p-2.5 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 ${
                  statusMsg.isError
                    ? 'bg-red-950/70 border border-red-500/50 text-red-200'
                    : 'bg-emerald-950/70 border border-emerald-500/50 text-emerald-200'
                }`}
              >
                {statusMsg.isError ? (
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{statusMsg.text}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave()}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-black flex items-center gap-1.5 cursor-pointer"
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>QR कोड सहेजें व लाइव करें</span>
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave({ qrImageUrl: '', enabled: false })}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-red-900/60 border border-slate-700 text-slate-200 font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>हटाएं व Blur रखें</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
