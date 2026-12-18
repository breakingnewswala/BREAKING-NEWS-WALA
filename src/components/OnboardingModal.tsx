import React, { useState } from 'react';
import {
  Camera,
  CheckCircle2,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Trash2,
  UserCheck,
  PenTool,
  Loader2,
  X,
} from 'lucide-react';
import { AuthUser, apiClient } from '../services/apiClient';
import { DISTRICTS } from '../data/mockNewsData';

interface OnboardingModalProps {
  user: AuthUser;
  mode: 'READER' | 'REPORTER' | 'ADMIN';
  onCompleted: (updatedUser: AuthUser) => void;
  onDismiss?: () => void;
}

const INDIAN_STATES = [
  'मध्य प्रदेश',
  'उत्तर प्रदेश',
  'राजस्थान',
  'छत्तीसगढ़',
  'महाराष्ट्र',
  'बिहार',
  'दिल्ली',
  'गुजरात',
  'अन्य',
];

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  user,
  mode,
  onCompleted,
  onDismiss,
}) => {
  const [fullName, setFullName] = useState(user.fullName || '');
  const [photoUrl, setPhotoUrl] = useState((user as any).photoUrl || '');
  const [state, setState] = useState(user.state || 'मध्य प्रदेश');
  const [homeDistrict, setHomeDistrict] = useState(user.homeDistrict || 'भोपाल');
  const [fullAddress, setFullAddress] = useState(user.fullAddress || '');
  const [whatsappNumber, setWhatsappNumber] = useState(user.whatsappNumber || '');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(Boolean(user.whatsappVerified));
  const [deliveryMode, setDeliveryMode] = useState<string>('');
  const [debugOtpHint, setDebugOtpHint] = useState<string | null>(null);

  // Reporter-specific fields
  const [reporterBeat, setReporterBeat] = useState('स्थानीय व जिला समाचार');
  const [reporterExperience, setReporterExperience] = useState('');
  const [reporterIdProof, setReporterIdProof] = useState('');

  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handlePhotoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('कृपया केवल इमेज फ़ाइल (JPG, PNG, WebP) चुनें।');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        setPhotoUrl(canvas.toDataURL('image/jpeg', 0.82));
        setErrorMsg(null);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const handleSendOtp = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    const digits = whatsappNumber.replace(/\D/g, '').slice(-10);
    if (!/^[6-9]\d{9}$/.test(digits)) {
      setErrorMsg('कृपया मान्य 10-अंकीय भारतीय WhatsApp नंबर दर्ज करें।');
      return;
    }

    setIsSendingOtp(true);
    try {
      const res = await apiClient.auth.sendWhatsappOtp(digits);
      setOtpSent(true);
      setDeliveryMode(res.deliveryMode);
      if (res.debugOtp) {
        setDebugOtpHint(res.debugOtp);
      }
      setInfoMsg(
        res.deliveryMode === 'WHATSAPP_LIVE'
          ? `आपके WhatsApp (${res.maskedNumber}) पर 6-अंकीय OTP भेज दिया गया है।`
          : `OTP अनुरोध दर्ज हो गया है (${res.maskedNumber})। WhatsApp API लाइव होते ही रीयल-टाइम OTP डिलीवरी सक्रिय हो जाएगी।`
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'OTP भेजने में समस्या आई।');
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    setErrorMsg(null);
    const digits = whatsappNumber.replace(/\D/g, '').slice(-10);
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setErrorMsg('कृपया 6-अंकीय OTP दर्ज करें।');
      return;
    }
    setIsVerifyingOtp(true);
    try {
      await apiClient.auth.verifyWhatsappOtp(digits, otpCode.trim());
      setOtpVerified(true);
      setInfoMsg('WhatsApp नंबर सफलतापूर्वक सत्यापित हो गया है!');
    } catch (err: any) {
      setErrorMsg(err?.message || 'OTP सत्यापन असफल रहा।');
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const digits = whatsappNumber.replace(/\D/g, '').slice(-10);

    if (!state.trim() || !homeDistrict.trim() || (!isAdminMode && !fullAddress.trim())) {
      setErrorMsg('कृपया राज्य, गृह ज़िला और संपूर्ण पता भरें।');
      return;
    }
    if (mode !== 'ADMIN' && !/^[6-9]\d{9}$/.test(digits)) {
      setErrorMsg('कृपया मान्य 10-अंकीय WhatsApp नंबर दर्ज करें।');
      return;
    }
    if (mode === 'REPORTER' && (!fullName.trim() || !reporterBeat.trim())) {
      setErrorMsg('कृपया संवाददाता का पूरा नाम और समाचार बीट दर्ज करें।');
      return;
    }

    setIsSubmitting(true);
    try {
      const updated = await apiClient.auth.completeOnboarding({
        mode: mode === 'ADMIN' ? 'REPORTER' : mode,
        fullName: fullName.trim() || user.fullName,
        ...(photoUrl.trim() ? { photoUrl: photoUrl.trim() } : {}),
        state,
        homeDistrict,
        fullAddress: fullAddress.trim(),
        whatsappNumber: digits || user.whatsappNumber || '',
        ...(mode === 'REPORTER' || mode === 'ADMIN'
          ? {
              reporterBeat: mode === 'ADMIN' ? 'मास्टर एडमिन / केंद्रीय संपादकीय डेस्क' : reporterBeat.trim(),
              reporterExperience: reporterExperience.trim(),
              reporterIdProof: reporterIdProof.trim(),
            }
          : {}),
      });
      try {
        localStorage.setItem(`bnw_onboarding_${user.id}_${mode}`, '1');
      } catch {
        // ignore
      }
      onCompleted(updated);
    } catch (err: any) {
      setErrorMsg(err?.message || 'जानकारी सहेजने में त्रुटि हुई।');
    } finally {
      setIsSubmitting(false);
    }
  };

  const isReporter = mode === 'REPORTER';
  const isAdminMode = mode === 'ADMIN';

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200 my-auto">
        {/* Header */}
        <div
          className={`px-5 py-4 text-white flex items-center justify-between ${
            isAdminMode
              ? 'bg-gradient-to-r from-slate-900 to-slate-800'
              : isReporter
              ? 'bg-gradient-to-r from-blue-900 to-indigo-900'
              : 'bg-gradient-to-r from-[#ED1727] to-red-800'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/15 rounded-xl">
              {isAdminMode ? <ShieldCheck className="w-5 h-5 text-amber-400" /> : isReporter ? <PenTool className="w-5 h-5" /> : <UserCheck className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black">
                {isAdminMode
                  ? 'मास्टर एडमिन / संपादकीय प्रोफ़ाइल'
                  : isReporter
                  ? 'अधिकृत संवाददाता (Reporter) पंजीकरण'
                  : 'पाठक प्रोफ़ाइल पूर्ण करें (Sign-Up)'}
              </h3>
              <p className="text-[11px] text-white/85">
                {isAdminMode
                  ? 'केंद्रीय न्यूज़ डेस्क, प्रकाशन अधिकार व संवाददाता प्रबंधन हेतु'
                  : isReporter
                  ? 'संवाददाता डेस्क सक्रिय करने हेतु आवश्यक जानकारी भरें'
                  : 'आपके क्षेत्र की खबरें व WhatsApp न्यूज़ अलर्ट पाने के लिए'}
              </p>
            </div>
          </div>
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="बंद करें"
              className="p-1 text-white/80 hover:text-white rounded-lg cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs">
          {errorMsg && (
            <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg font-bold">
              {errorMsg}
            </div>
          )}
          {infoMsg && (
            <div className="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg font-semibold">
              {infoMsg}
              {debugOtpHint && (
                <span className="block mt-1 text-[11px] font-black text-emerald-900">
                  डेव/टेस्ट OTP: {debugOtpHint}
                </span>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">पूरा नाम *</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="जैसे: राजेश शर्मा"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">ईमेल (लॉक किया हुआ)</label>
              <input
                type="email"
                value={user.email || ''}
                disabled
                className="w-full px-3 py-2 border border-slate-200 bg-slate-100 text-slate-500 rounded-xl cursor-not-allowed"
              />
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2.5">
            <label className="block font-bold text-slate-800">प्रोफ़ाइल फ़ोटो (वैकल्पिक)</label>
            <div className="flex items-center gap-3">
              <div className="w-14 h-14 rounded-full border-2 border-slate-300 bg-white overflow-hidden flex items-center justify-center shrink-0">
                {photoUrl ? (
                  <img src={photoUrl} alt="Profile preview" className="w-full h-full object-cover" />
                ) : (
                  <Camera className="w-6 h-6 text-slate-400" />
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 flex-1">
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer transition-colors">
                  <Camera className="w-3.5 h-3.5" />
                  <span>{photoUrl ? 'फ़ोटो बदलें' : 'फ़ोटो अपलोड करें'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoFileChange}
                    className="hidden"
                  />
                </label>
                {photoUrl && (
                  <button
                    type="button"
                    onClick={() => setPhotoUrl('')}
                    className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>हटाएं</span>
                  </button>
                )}
              </div>
            </div>
            <input
              type="url"
              value={photoUrl.startsWith('data:') ? '' : photoUrl}
              onChange={(e) => setPhotoUrl(e.target.value)}
              placeholder="या इमेज लिंक पेस्ट करें (https://...)"
              className="w-full px-3 py-2 border border-slate-300 bg-white rounded-xl text-xs focus:outline-hidden focus:ring-2 focus:ring-red-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">राज्य (State) *</label>
              <select
                value={state}
                onChange={(e) => setState(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white focus:outline-hidden focus:ring-2 focus:ring-red-500"
              >
                {INDIAN_STATES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {isReporter ? 'असाइन गृह ज़िला *' : 'गृह ज़िला (Home District) *'}
              </label>
              <select
                value={homeDistrict}
                onChange={(e) => setHomeDistrict(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white focus:outline-hidden focus:ring-2 focus:ring-red-500"
              >
                {DISTRICTS.map((d) => (
                  <option key={d.id} value={d.nameHi}>
                    {d.nameHi}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              <MapPin className="w-3.5 h-3.5 inline text-[#ED1727] mr-1" />
              {isReporter ? 'संपूर्ण ब्यूरो / आवासीय पता *' : 'संपूर्ण पता (Complete Address) *'}
            </label>
            <textarea
              rows={2}
              value={fullAddress}
              onChange={(e) => setFullAddress(e.target.value)}
              placeholder="मकान नं., गली/कॉलोनी, तहसील व पिनकोड..."
              className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-red-500"
            />
          </div>

          {isReporter && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">समाचार बीट *</label>
                <input
                  type="text"
                  value={reporterBeat}
                  onChange={(e) => setReporterBeat(e.target.value)}
                  placeholder="जैसे: राजनीति, अपराध, कृषि"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">प्रेस / आधार पहचान विवरण</label>
                <input
                  type="text"
                  value={reporterIdProof}
                  onChange={(e) => setReporterIdProof(e.target.value)}
                  placeholder="प्रेस कार्ड नं. / अनुभव"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          )}

          {/* WhatsApp Number + Real-Time OTP Verification */}
          <div className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label className="font-extrabold text-emerald-950 flex items-center gap-1.5">
                <MessageCircle className="w-4 h-4 text-emerald-600" />
                <span>WhatsApp नंबर (OTP सत्यापन) *</span>
              </label>
              {otpVerified && (
                <span className="text-[10px] font-black bg-emerald-600 text-white px-2 py-0.5 rounded-full flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  सत्यापित
                </span>
              )}
            </div>

            <p className="text-[11px] text-emerald-900 leading-snug">
              ताज़ा समाचार अलर्ट सीधे आपके WhatsApp पर मिलेंगे और आप इसी WhatsApp से हम तक खबर भी भेज सकेंगे।
            </p>

            <div className="flex items-center gap-2">
              <span className="px-2.5 py-2 bg-white border border-emerald-300 rounded-xl font-bold text-slate-700">
                +91
              </span>
              <input
                type="tel"
                maxLength={10}
                value={whatsappNumber}
                disabled={Boolean(user.whatsappVerified)}
                onChange={(e) => {
                  if (user.whatsappVerified) return;
                  setWhatsappNumber(e.target.value.replace(/\D/g, ''));
                  setOtpVerified(false);
                }}
                placeholder="10-अंकीय WhatsApp नंबर"
                className={`flex-1 px-3 py-2 border border-emerald-300 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-emerald-500 font-semibold ${
                  user.whatsappVerified ? 'bg-slate-100 text-slate-500 cursor-not-allowed' : 'bg-white'
                }`}
              />
              {!user.whatsappVerified && (
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={isSendingOtp}
                  className="shrink-0 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl cursor-pointer disabled:opacity-60"
                >
                  {isSendingOtp ? 'भेज रहे...' : otpSent ? 'पुनः भेजें' : 'OTP भेजें'}
                </button>
              )}
            </div>

            {otpSent && !otpVerified && (
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="6-अंकीय WhatsApp OTP"
                  className="flex-1 px-3 py-2 bg-white border border-emerald-300 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-emerald-500 font-bold tracking-widest"
                />
                <button
                  type="button"
                  onClick={handleVerifyOtp}
                  disabled={isVerifyingOtp}
                  className="shrink-0 px-3.5 py-2 bg-slate-900 hover:bg-black text-white font-bold rounded-xl cursor-pointer disabled:opacity-60"
                >
                  {isVerifyingOtp ? 'जांच...' : 'OTP सत्यापित करें'}
                </button>
              </div>
            )}
            {deliveryMode === 'GATEWAY_PENDING' && !otpVerified && (
              <p className="text-[10px] text-amber-800 font-semibold">
                नोट: WhatsApp OTP गेटवे कनेक्ट होते ही लाइव OTP डिलीवरी सक्रिय हो जाएगी; अभी आप नंबर सेव करके आगे बढ़ सकते हैं।
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className={`w-full py-2.5 px-4 rounded-xl text-white font-black text-xs shadow-md transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 ${
              isReporter ? 'bg-blue-700 hover:bg-blue-800' : 'bg-[#ED1727] hover:bg-red-700'
            }`}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>सहेजा जा रहा है...</span>
              </>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4" />
                <span>{isReporter ? 'संवाददाता प्रोफ़ाइल सक्रिय करें' : 'जानकारी सहेजें व आगे बढ़ें'}</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
