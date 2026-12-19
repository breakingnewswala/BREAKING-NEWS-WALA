import React, { useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Heart,
  Lock,
  MessageCircle,
  QrCode,
  ShieldCheck,
  Sparkles,
  AlertCircle,
  ArrowLeft,
  Newspaper,
  Users,
  Award,
} from 'lucide-react';

interface SubscriptionScreenProps {
  onBackClick?: () => void;
  onNavigatePolicy?: (sectionKey: any) => void;
}

interface DonationPlan {
  id: string;
  amount: number;
  title: string;
  badge: string;
  subtitle: string;
  accent: string;
  border: string;
  button: string;
  features: string[];
}

const PRESET_PLANS: DonationPlan[] = [
  {
    id: 'supporter-101',
    amount: 101,
    title: 'लोकतंत्र समर्थक',
    badge: 'लोकप्रिय शुरुआत',
    subtitle: 'दैनिक स्वतंत्र समाचार व स्थानीय रिपोर्टिंग को संबल',
    accent: 'text-amber-300',
    border: 'border-amber-400/50 hover:border-amber-300',
    button: 'bg-amber-400 hover:bg-amber-300 text-slate-950',
    features: [
      'स्वतंत्र, निष्पक्ष व विज्ञापन-दबाव मुक्त पत्रकारिता में योगदान',
      'मध्य प्रदेश के 55 जिलों की ज़मीनी खबरों का समर्थन',
      'डिजिटल ई-पेपर व ताज़ा अपडेट का निरंतर सहयोग',
      'व्हाट्सएप न्यूज़ अलर्ट सेवा का प्रोत्साहन',
    ],
  },
  {
    id: 'partner-501',
    amount: 501,
    title: 'जागरूक पाठक सहयोगी',
    badge: 'सर्वश्रेष्ठ विकल्प',
    subtitle: 'जमीनी रिपोर्टरों व 10-बिंदु तथ्य-जांच अभियान हेतु संबल',
    accent: 'text-sky-300',
    border: 'border-sky-400/70 hover:border-sky-300 ring-2 ring-sky-400/20',
    button: 'bg-[#344FD6] hover:bg-blue-600 text-white',
    features: [
      'लोकतंत्र समर्थक की सभी भूमिकाएं शामिल',
      'ज़िला व ग्रामीण संवाददाताओं की फ़ील्ड रिपोर्टिंग में सीधी मदद',
      'भ्रामक सूचनाओं के खिलाफ 10-बिंदु तथ्य-जांच का विस्तार',
      'खबरीदास की कलम (साप्ताहिक समाचार) को विशेष संबल',
    ],
  },
  {
    id: 'guardian-1001',
    amount: 1001,
    title: 'स्वतंत्र पत्रकारिता प्रहरी',
    badge: 'सर्वोच्च सम्मान',
    subtitle: 'खोजी पत्रकारिता, वीडियो कवरेज व जनहित अभियानों की शक्ति',
    accent: 'text-rose-300',
    border: 'border-rose-400/60 hover:border-rose-300',
    button: 'bg-[#ED1727] hover:bg-red-600 text-white',
    features: [
      'जागरूक पाठक सहयोगी की सभी भूमिकाएं शामिल',
      'गहन खोजी व जनहित पत्रकारिता श्रृंखलाओं को सीधा संबल',
      'ई-पेपर व डिजिटल स्टूडियो की तकनीकी आत्मनिर्भरता में योगदान',
      'संपादकीय टीम की ओर से आभार व डिजिटल सहयोग प्रशस्ति संदेश',
    ],
  },
];

const MIN_DONATION_AMOUNT = 101;
const SUPPORT_EMAIL = 'support@breakingnewswala.com';
const SUPPORT_WHATSAPP = '917554141402';

export const SubscriptionScreen: React.FC<SubscriptionScreenProps> = ({
  onBackClick,
  onNavigatePolicy,
}) => {
  const [selectedAmount, setSelectedAmount] = useState<number>(501);
  const [customAmountInput, setCustomAmountInput] = useState<string>('');
  const [donorName, setDonorName] = useState('');
  const [donorPhone, setDonorPhone] = useState('');
  const [donorCity, setDonorCity] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);
  const [qrImageError, setQrImageError] = useState(false);

  const effectiveAmount = (() => {
    if (customAmountInput.trim() !== '') {
      const parsed = Number(customAmountInput.replace(/[^0-9.]/g, ''));
      return Number.isFinite(parsed) ? Math.floor(parsed) : 0;
    }
    return selectedAmount;
  })();

  const handlePresetSelect = (amount: number) => {
    setSelectedAmount(amount);
    setCustomAmountInput('');
    setValidationError(null);
    setCheckoutNotice(null);
  };

  const handleCustomAmountChange = (val: string) => {
    const cleaned = val.replace(/[^0-9]/g, '');
    setCustomAmountInput(cleaned);
    setCheckoutNotice(null);
    if (cleaned === '') {
      setValidationError(null);
      return;
    }
    const num = Number(cleaned);
    if (num < MIN_DONATION_AMOUNT) {
      setValidationError(`न्यूनतम सहयोग राशि ₹${MIN_DONATION_AMOUNT} है — कृपया ₹${MIN_DONATION_AMOUNT} या उससे अधिक राशि दर्ज करें।`);
    } else {
      setValidationError(null);
    }
  };

  const handleProceedCashfree = () => {
    setCheckoutNotice(null);
    if (effectiveAmount < MIN_DONATION_AMOUNT) {
      setValidationError(
        `न्यूनतम सहयोग राशि ₹${MIN_DONATION_AMOUNT} है — कृपया ₹${MIN_DONATION_AMOUNT} या उससे अधिक राशि चुनें अथवा दर्ज करें।`
      );
      return;
    }
    setValidationError(null);
    setCheckoutNotice(
      `आपने ₹${effectiveAmount.toLocaleString('hi-IN')} का सहयोग चुना है। Cashfree पेमेंट गेटवे शीघ्र ही यहाँ लाइव जोड़ा जाएगा — अभी आप नीचे दिए गए QR कोड से सीधे भुगतान कर सकते हैं और रसीद WhatsApp पर भेज सकते हैं।`
    );
  };

  const handleSendQrReceiptWhatsApp = () => {
    const amt = effectiveAmount >= MIN_DONATION_AMOUNT ? `₹${effectiveAmount}` : '₹101+';
    const msg = `नमस्कार! मैंने स्वतंत्र पत्रकारिता के सहयोग हेतु *${amt}* का भुगतान किया है।\n${
      donorName ? `नाम: ${donorName}\n` : ''
    }${donorCity ? `शहर/जिला: ${donorCity}\n` : ''}${
      donorPhone ? `मोबाइल: ${donorPhone}\n` : ''
    }कृपया भुगतान की पुष्टि एवं रसीद प्रदान करें। — ब्रेकिंग न्यूज़ वाला • खबरीदास की कलम`;
    window.open(`https://api.whatsapp.com/send?phone=${SUPPORT_WHATSAPP}&text=${encodeURIComponent(msg)}`, '_blank');
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-[#0f172a] to-slate-950 text-white pb-24">
      {/* Top Hero Banner */}
      <section className="max-w-6xl mx-auto px-4 pt-6 sm:pt-10 pb-8 text-center space-y-4">
        {onBackClick && (
          <div className="flex justify-start mb-2">
            <button
              type="button"
              onClick={onBackClick}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-300 hover:text-white bg-white/10 hover:bg-white/15 px-3 py-1.5 rounded-full cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>मुख्य पृष्ठ पर जाएं</span>
            </button>
          </div>
        )}

        <div className="inline-flex items-center gap-2 bg-red-600/20 border border-red-400/40 text-red-200 px-3.5 py-1 rounded-full text-xs font-bold">
          <Heart className="w-3.5 h-3.5 text-[#ED1727] fill-[#ED1727]" />
          <span>स्वतंत्र पत्रकारिता सहयोग अभियान</span>
        </div>

        <h1 className="font-news-hero text-2xl sm:text-4xl lg:text-5xl text-white leading-tight max-w-4xl mx-auto">
          स्वतंत्र पत्रकारिता को जीवित रखने के लिए{' '}
          <span className="text-[#FDE900]">हमारा साथ दें</span>
        </h1>

        <p className="text-sm sm:text-base text-slate-300 max-w-3xl mx-auto leading-relaxed">
          <strong className="text-white">आपकी मदद के बिना स्वतंत्र पत्रकारिता नहीं हो सकती।</strong>{' '}
          हम किसी कॉरपोरेट या विज्ञापन दबाव के बजाय अपने पाठकों की ताक़त पर भरोसा करते हैं।
          आपका हर छोटा-बड़ा सहयोग हमें मध्य प्रदेश और देश की सच्ची, निष्पक्ष व ज़मीनी खबरें
          आप तक पहुँचाने का साहस देता है।
        </p>

        <div className="flex flex-wrap items-center justify-center gap-4 pt-2 text-xs text-slate-300">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            10-बिंदु तथ्य-जांच पत्रकारिता
          </span>
          <span className="flex items-center gap-1.5">
            <Newspaper className="w-4 h-4 text-amber-300" />
            ब्रेकिंग न्यूज़ वाला • खबरीदास की कलम
          </span>
          <span className="flex items-center gap-1.5">
            <Users className="w-4 h-4 text-sky-300" />
            55 जिलों की ज़मीनी आवाज़
          </span>
        </div>
      </section>

      {/* 3 Preset Plan Cards (₹101, ₹501, ₹1001) */}
      <section className="max-w-6xl mx-auto px-4 pb-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
          {PRESET_PLANS.map((plan) => {
            const isSelected = customAmountInput === '' && selectedAmount === plan.amount;
            return (
              <div
                key={plan.id}
                onClick={() => handlePresetSelect(plan.amount)}
                className={`rounded-2xl bg-slate-900/90 border-2 p-5 sm:p-6 flex flex-col justify-between cursor-pointer transition-all shadow-xl ${
                  isSelected
                    ? `${plan.border} scale-[1.01] bg-slate-900`
                    : 'border-slate-700/80 hover:border-slate-500'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-white/10 text-white">
                      {plan.badge}
                    </span>
                    {isSelected && (
                      <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-500 text-slate-950">
                        चयनित ✓
                      </span>
                    )}
                  </div>

                  <div>
                    <h2 className={`text-xl font-black ${plan.accent}`}>{plan.title}</h2>
                    <p className="text-xs text-slate-300 mt-1">{plan.subtitle}</p>
                  </div>

                  <div className="py-3 border-y border-slate-800 flex items-baseline gap-1.5">
                    <span className="text-4xl font-black text-white">
                      ₹{plan.amount.toLocaleString('hi-IN')}
                    </span>
                    <span className="text-xs text-slate-400">एकमुश्त / स्वैच्छिक सहयोग</span>
                  </div>

                  <ul className="space-y-2.5 text-xs text-slate-200">
                    {plan.features.map((feat, idx) => (
                      <li key={idx} className="flex items-start gap-2 leading-relaxed">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handlePresetSelect(plan.amount);
                    const el = document.getElementById('bnw-checkout-panel');
                    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }}
                  className={`mt-6 w-full py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer shadow ${plan.button}`}
                >
                  ₹{plan.amount} का सहयोग चुनें
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Manual / Custom Amount + Cashfree Ready Panel */}
      <section id="bnw-checkout-panel" className="max-w-4xl mx-auto px-4 pb-8">
        <div className="rounded-2xl bg-slate-900 border border-slate-700 p-5 sm:p-7 shadow-2xl space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#FDE900]" />
                <span>अपनी इच्छा से सहयोग राशि दर्ज करें</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                न्यूनतम सहयोग राशि <strong className="text-amber-300">₹101</strong> है — इससे ऊपर कोई भी राशि दर्ज की जा सकती है।
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-emerald-950/70 text-emerald-300 border border-emerald-700/60 px-2.5 py-1 rounded-full">
              <Lock className="w-3 h-3" />
              सुरक्षित भुगतान तैयारी
            </span>
          </div>

          {/* Preset Quick Pills + Custom Input */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-300">त्वरित राशि चुनें</label>
              <div className="flex items-center gap-2 flex-wrap">
                {[101, 501, 1001, 2101, 5101].map((amt) => {
                  const active = customAmountInput === '' && selectedAmount === amt;
                  return (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => handlePresetSelect(amt)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-black border cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#FDE900] text-slate-950 border-[#FDE900]'
                          : 'bg-slate-800 text-white border-slate-700 hover:bg-slate-700'
                      }`}
                    >
                      ₹{amt}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="custom-donation-input" className="block text-xs font-bold text-slate-300">
                मैनुअल राशि लिखें (न्यूनतम ₹101)
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-base font-black text-amber-300">
                  ₹
                </span>
                <input
                  id="custom-donation-input"
                  type="text"
                  inputMode="numeric"
                  value={customAmountInput}
                  onChange={(e) => handleCustomAmountChange(e.target.value)}
                  placeholder="जैसे 251, 1501, 5001..."
                  className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-slate-950 border border-slate-600 focus:border-[#FDE900] text-white text-sm font-black outline-none"
                />
              </div>
            </div>
          </div>

          {/* Optional Donor Details */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <input
              type="text"
              value={donorName}
              onChange={(e) => setDonorName(e.target.value)}
              placeholder="आपका नाम (वैकल्पिक)"
              className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder:text-slate-500 outline-none focus:border-slate-500"
            />
            <input
              type="tel"
              value={donorPhone}
              onChange={(e) => setDonorPhone(e.target.value)}
              placeholder="मोबाइल / WhatsApp नंबर (वैकल्पिक)"
              className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder:text-slate-500 outline-none focus:border-slate-500"
            />
            <input
              type="text"
              value={donorCity}
              onChange={(e) => setDonorCity(e.target.value)}
              placeholder="शहर / जिला (वैकल्पिक)"
              className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder:text-slate-500 outline-none focus:border-slate-500"
            />
          </div>

          {validationError && (
            <div className="p-3 rounded-xl bg-red-950/80 border border-red-500/60 text-red-200 text-xs font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
              <span>{validationError}</span>
            </div>
          )}

          {checkoutNotice && (
            <div className="p-3.5 rounded-xl bg-emerald-950/70 border border-emerald-500/50 text-emerald-200 text-xs font-semibold leading-relaxed">
              {checkoutNotice}
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-slate-800">
            <div>
              <span className="text-[11px] text-slate-400 block">चयनित सहयोग राशि</span>
              <span className="text-2xl font-black text-[#FDE900]">
                ₹{effectiveAmount > 0 ? effectiveAmount.toLocaleString('hi-IN') : '0'}
              </span>
            </div>

            <button
              type="button"
              onClick={handleProceedCashfree}
              disabled={effectiveAmount < MIN_DONATION_AMOUNT}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-[#344FD6] to-indigo-600 hover:from-blue-600 hover:to-indigo-500 disabled:opacity-40 text-white text-sm font-black flex items-center justify-center gap-2 shadow-lg cursor-pointer transition-all"
            >
              <CreditCard className="w-4 h-4" />
              <span>Cashfree से ऑनलाइन भुगतान (शीघ्र सक्रिय)</span>
            </button>
          </div>
          <p className="text-[11px] text-slate-400 text-center">
            Cashfree पेमेंट गेटवे पहले से स्वीकृत है और जल्द ही यहाँ सीधे ऑनलाइन चेकआउट (UPI, कार्ड, नेटबैंकिंग) के रूप में जोड़ा जाएगा।
          </p>
        </div>
      </section>

      {/* Direct QR Code Payment Box (Screenshot 2 Style) */}
      <section className="max-w-4xl mx-auto px-4 pb-10">
        <div className="rounded-2xl bg-gradient-to-r from-indigo-950 via-slate-900 to-slate-900 border border-indigo-400/40 p-5 sm:p-7 shadow-2xl grid grid-cols-1 md:grid-cols-[auto_1fr] gap-6 items-center">
          {/* QR Box */}
          <div className="mx-auto md:mx-0 bg-white p-3 rounded-2xl shadow-xl border-4 border-amber-300/80 w-48 h-48 sm:w-52 sm:h-52 flex flex-col items-center justify-center text-slate-900 shrink-0">
            {!qrImageError ? (
              <img
                src="/brand/donation-qr.png"
                alt="सीधे भुगतान हेतु QR कोड"
                onError={() => setQrImageError(true)}
                className="w-full h-full object-contain rounded-lg"
              />
            ) : (
              <div className="flex flex-col items-center justify-center text-center p-2 space-y-2">
                <QrCode className="w-20 h-20 text-slate-900 stroke-[1.5]" />
                <span className="text-[11px] font-black text-slate-900 leading-tight">
                  UPI QR कोड शीघ्र जोड़ा जाएगा
                </span>
                <span className="text-[9px] text-slate-500">
                  (`public/brand/donation-qr.png`)
                </span>
              </div>
            )}
          </div>

          {/* QR Description & Receipt Button */}
          <div className="space-y-3 text-center md:text-left">
            <div className="inline-flex items-center gap-1.5 bg-amber-400/20 text-amber-300 border border-amber-400/40 px-2.5 py-0.5 rounded-full text-[11px] font-bold">
              <Award className="w-3.5 h-3.5" />
              त्वरित एवं सीधा सहयोग
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white">
              QR कोड स्कैन कर सीधे सहयोग करें
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              स्वतंत्र पत्रकारिता को सहयोग करना बेहद सरल है। बिना किसी लॉगिन या लंबी प्रक्रिया के,
              किसी भी UPI ऐप (PhonePe, Google Pay, Paytm, BHIM) से यह QR कोड स्कैन कर सीधे भुगतान कर सकते हैं।
              भुगतान होने के बाद स्क्रीनशॉट या ट्रांज़ैक्शन नंबर हमें WhatsApp या ईमेल ({SUPPORT_EMAIL}) पर भेज दें —
              हमारी टीम आपको पुष्टि संदेश एवं डिजिटल आभार रसीद भेज देगी।
            </p>
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleSendQrReceiptWhatsApp}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5 shadow cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                <span>भुगतान रसीद WhatsApp पर भेजें</span>
              </button>
              {onNavigatePolicy && (
                <button
                  type="button"
                  onClick={() => onNavigatePolicy('payments')}
                  className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-slate-200 text-xs font-bold cursor-pointer"
                >
                  भुगतान व रिफंड नीति
                </button>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
