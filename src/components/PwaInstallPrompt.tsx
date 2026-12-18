import React, { useEffect, useState } from 'react';
import { Download, Smartphone, CheckCircle2, X } from 'lucide-react';
import {
  hasNativeInstallPrompt,
  isPwaStandalone,
  subscribePwaInstall,
  triggerPwaInstall,
} from '../utils/pwaInstall';

function usePwaInstallState() {
  const [standalone, setStandalone] = useState(() => isPwaStandalone());
  const [canPrompt, setCanPrompt] = useState(() => hasNativeInstallPrompt());
  const [manualTip, setManualTip] = useState(false);

  useEffect(() => {
    const sync = () => {
      setStandalone(isPwaStandalone());
      setCanPrompt(hasNativeInstallPrompt());
    };
    sync();
    return subscribePwaInstall(sync);
  }, []);

  const handleInstall = async () => {
    const result = await triggerPwaInstall();
    if (result === 'manual') {
      setManualTip(true);
    }
  };

  return { standalone, canPrompt, manualTip, setManualTip, handleInstall };
}

/**
 * Chrome / Browser Floating Install Popup (auto-appears when not in standalone PWA mode)
 */
export const PwaInstallPopup: React.FC = () => {
  const { standalone, manualTip, setManualTip, handleInstall } = usePwaInstallState();
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem('bnw_pwa_popup_dismissed') === '1';
    } catch {
      return false;
    }
  });

  if (standalone || dismissed) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem('bnw_pwa_popup_dismissed', '1');
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed bottom-[68px] md:bottom-5 right-3 left-3 md:left-auto md:max-w-sm z-40 bg-slate-900 text-white rounded-2xl shadow-2xl border border-slate-700 p-3.5 animate-in fade-in slide-in-from-bottom-4 duration-300">
      <div className="flex items-start gap-3">
        <img
          src="/brand/favicon.png"
          alt="BREAKING NEWS WALA"
          width={44}
          height={44}
          decoding="async"
          className="w-11 h-11 rounded-xl bg-white p-1 shrink-0 object-contain border border-slate-700"
        />
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-black text-white truncate">
              वेब ऐप इंस्टॉल करें (Chrome App)
            </p>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="बंद करें"
              className="text-slate-300 hover:text-white min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
            तेज़ खबरें, ई-पेपर व ब्रेकिंग अलर्ट सीधे होम स्क्रीन पर पाएं।
          </p>

          {manualTip && (
            <p className="text-[10px] text-amber-300 mt-1.5 bg-slate-800 px-2 py-1 rounded border border-slate-700">
              Chrome मेन्यू (⋮) खोलें → <strong>"Install app"</strong> या{' '}
              <strong>"Add to Home screen"</strong> पर टैप करें।
            </p>
          )}

          <div className="flex items-center gap-2 mt-2.5">
            <button
              type="button"
              onClick={handleInstall}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-[#ED1727] hover:bg-red-700 text-white text-[11px] font-extrabold rounded-lg transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{manualTip ? 'दोबारा प्रयास करें' : 'वेब ऐप इंस्टॉल करें'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setManualTip(false);
                handleDismiss();
              }}
              className="px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 hover:text-white cursor-pointer"
            >
              बाद में
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * Permanent Web App Install Card inside Profile Screen
 */
export const PwaInstallProfileCard: React.FC = () => {
  const { standalone, manualTip, handleInstall } = usePwaInstallState();

  return (
    <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center shrink-0">
          <Smartphone className="w-5 h-5 text-[#ED1727]" />
        </div>
        <div>
          <h3 className="text-xs font-black text-slate-900 flex items-center gap-2">
            <span>वेब ऐप (Web App / PWA) इंस्टॉल</span>
            {standalone && (
              <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-bold inline-flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                इंस्टॉल्ड
              </span>
            )}
          </h3>
          <p className="text-[11px] text-slate-600 mt-0.5">
            {standalone
              ? 'आप पहले से BREAKING NEWS WALA वेब ऐप मोड में उपयोग कर रहे हैं।'
              : 'बिना Play Store के सीधे Chrome से अपने फ़ोन या डेस्कटॉप पर ऐप की तरह इंस्टॉल करें।'}
          </p>
          {manualTip && !standalone && (
            <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 mt-2">
              Chrome के ऊपरी दाएँ मेन्यू (<strong>⋮</strong>) पर क्लिक करें →{' '}
              <strong>"Add to Home screen"</strong> या <strong>"Install app"</strong> चुनें।
            </p>
          )}
        </div>
      </div>

      {!standalone && (
        <button
          type="button"
          onClick={handleInstall}
          className="shrink-0 flex items-center justify-center gap-1.5 px-4 py-2 bg-[#ED1727] hover:bg-red-700 text-white text-xs font-extrabold rounded-xl shadow-xs transition-colors cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>वेब ऐप इंस्टॉल करें</span>
        </button>
      )}
    </div>
  );
};

/**
 * Permanent Web App Install Item inside Mobile/Desktop NavDrawer Menu
 */
export const PwaInstallMenuButton: React.FC<{ onAfterAction?: () => void }> = ({
  onAfterAction,
}) => {
  const { standalone, manualTip, handleInstall } = usePwaInstallState();

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        onClick={async () => {
          await handleInstall();
          if (standalone) onAfterAction?.();
        }}
        className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl font-extrabold bg-gradient-to-r from-red-50 to-amber-50 border border-red-200 text-[#ED1727] hover:from-red-100 hover:to-amber-100 transition-colors cursor-pointer"
      >
        <span className="flex items-center gap-2.5">
          <Smartphone className="w-4 h-4 text-[#ED1727]" />
          <span>{standalone ? 'वेब ऐप सक्रिय है (PWA)' : 'वेब ऐप इंस्टॉल करें (App)'}</span>
        </span>
        {standalone ? (
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
        ) : (
          <Download className="w-4 h-4 text-[#ED1727]" />
        )}
      </button>
      {manualTip && !standalone && (
        <p className="text-[10px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 leading-snug">
          Chrome मेन्यू (<strong>⋮</strong>) → <strong>"Install app"</strong> /{' '}
          <strong>"Add to Home screen"</strong> चुनें।
        </p>
      )}
    </div>
  );
};
