import React, { useEffect, useState } from 'react';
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
  Copy,
  Loader2,
} from 'lucide-react';

interface DonationConfig {
  qrImageUrl: string;
  upiId: string;
  label: string;
  enabled: boolean;
  cashfreeConfigured: boolean;
  cashfreeEnvironment: string;
  updatedAt: string | null;
}

function loadCashfreeSdk(): Promise<any> {
  return new Promise((resolve, reject) => {
    if ((window as any).Cashfree) {
      resolve((window as any).Cashfree);
      return;
    }
    const existing = document.querySelector<HTMLScriptElement>('script[data-bnw-cashfree-sdk]');
    if (existing) {
      existing.addEventListener('load', () => resolve((window as any).Cashfree));
      existing.addEventListener('error', () => reject(new Error('Cashfree SDK लोड नहीं हो सका।')));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
    script.async = true;
    script.setAttribute('data-bnw-cashfree-sdk', 'true');
    script.onload = () => resolve((window as any).Cashfree);
    script.onerror = () => reject(new Error('Cashfree SDK लोड नहीं हो सका।'));
    document.head.appendChild(script);
  });
}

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
    subtitle: 'निष्पक्ष व स्वतंत्र पत्रकारिता को आपका पहला संबल',
    accent: 'text-amber-300',
    border: 'border-amber-400/50 hover:border-amber-300',
    button: 'bg-amber-400 hover:bg-amber-300 text-slate-950',
    features: [
      'स्वतंत्र, निष्पक्ष व विज्ञापन-दबाव मुक्त पत्रकारिता में योगदान',
      'देशव्यापी ताज़ा खबरों व ग्राउंड रिपोर्टिंग का समर्थन',
      'डिजिटल ई-पेपर व ताज़ा अपडेट का निरंतर सहयोग',
      'व्हाट्सएप न्यूज़ अलर्ट सेवा का प्रोत्साहन',
    ],
  },
  {
    id: 'partner-501',
    amount: 501,
    title: 'जागरूक पाठक सहयोगी',
    badge: 'सर्वश्रेष्ठ विकल्प',
    subtitle: 'मैदानी पत्रकारों व खोजी खबरों हेतु सशक्त संबल',
    accent: 'text-sky-300',
    border: 'border-sky-400/70 hover:border-sky-300 ring-2 ring-sky-400/20',
    button: 'bg-[#344FD6] hover:bg-blue-600 text-white',
    features: [
      'लोकतंत्र समर्थक की सभी भूमिकाएं शामिल',
      'देशभर के फील्ड संवाददाताओं की ग्राउंड रिपोर्टिंग में सीधी मदद',
      'खोजी एवं जनहित पत्रकारिता अभियानों का विस्तार',
      'खबरीदास की कलम (साप्ताहिक समाचार) को विशेष संबल',
    ],
  },
  {
    id: 'guardian-1001',
    amount: 1001,
    title: 'स्वतंत्र पत्रकारिता प्रहरी',
    badge: 'सर्वोच्च सम्मान',
    subtitle: 'गहन खोजी रिपोर्ट, वीडियो कवरेज व जनहित अभियान की शक्ति',
    accent: 'text-rose-300',
    border: 'border-rose-400/60 hover:border-rose-300',
    button: 'bg-[#ED1727] hover:bg-red-700 text-white',
    features: [
      'जागरूक पाठक सहयोगी की सभी भूमिकाएं शामिल',
      'विशेष खोजी व वीडियो ग्राउंड रिपोर्ट श्रृंखलाओं को सीधा संबल',
      'ब्रेकिंग न्यूज़ वाला व खबरीदास की कलम की तकनीकी आत्मनिर्भरता में योगदान',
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
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [qrImageError, setQrImageError] = useState(false);
  const [upiCopied, setUpiCopied] = useState(false);
  const [donationConfig, setDonationConfig] = useState<DonationConfig>({
    qrImageUrl: '',
    upiId: '',
    label: 'स्वतंत्र पत्रकारिता हेतु प्रत्यक्ष UPI / QR सहयोग',
    enabled: false,
    cashfreeConfigured: false,
    cashfreeEnvironment: 'production',
    updatedAt: null,
  });

  useEffect(() => {
    let active = true;
    fetch('/api/v1/public/donation-config', { cache: 'no-store' })
      .then((res) => res.json())
      .then((json) => {
        const data = json?.data;
        if (active && data && typeof data === 'object') {
          setDonationConfig({
            qrImageUrl: String(data.qrImageUrl || ''),
            upiId: String(data.upiId || ''),
            label: String(data.label || 'स्वतंत्र पत्रकारिता हेतु प्रत्यक्ष UPI / QR सहयोग'),
            enabled: Boolean(data.enabled && data.qrImageUrl),
            cashfreeConfigured: Boolean(data.cashfreeConfigured),
            cashfreeEnvironment: String(data.cashfreeEnvironment || 'production'),
            updatedAt: data.updatedAt || null,
          });
          setQrImageError(false);
        }
      })
      .catch(() => {});

    // Verify Cashfree order status on redirect return (?order_id=...)
    const params = new URLSearchParams(window.location.search);
    const returnedOrderId = params.get('order_id');
    if (returnedOrderId) {
      fetch(`/api/v1/public/donations/cashfree-order/${encodeURIComponent(returnedOrderId)}`, {
        cache: 'no-store',
      })
        .then((res) => res.json())
        .then((json) => {
          if (!active) return;
          const st = json?.data?.orderStatus;
          if (st === 'PAID') {
            setCheckoutNotice(
              `हार्दिक धन्यवाद! आपका ₹${json.data.amount} का सहयोग सफलतापूर्वक प्राप्त हो गया है (ऑर्डर आईडी: ${json.data.orderId})।`
            );
          } else if (st) {
            setCheckoutError(
              `ऑर्डर ${returnedOrderId} की वर्तमान स्थिति: ${st}। यदि राशि कट गई हो तो कृपया WhatsApp पर सहायता लें।`
            );
          }
        })
        .catch(() => {});
    }

    return () => {
      active = false;
    };
  }, []);

  const isQrVisible = Boolean(donationConfig.enabled && donationConfig.qrImageUrl && !qrImageError);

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
    setCheckoutError(null);
  };

  const handleCustomAmountChange = (val: string) => {
    const cleaned = val.replace(/[^0-9]/g, '');
    setCustomAmountInput(cleaned);
    setCheckoutNotice(null);
    setCheckoutError(null);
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

  const handleProceedCashfree = async () => {
    setCheckoutNotice(null);
    setCheckoutError(null);
    if (effectiveAmount < MIN_DONATION_AMOUNT) {
      setValidationError(
        `न्यूनतम सहयोग राशि ₹${MIN_DONATION_AMOUNT} है — कृपया ₹${MIN_DONATION_AMOUNT} या उससे अधिक राशि चुनें अथवा दर्ज करें।`
      );
      return;
    }
    setValidationError(null);
    setIsProcessingPayment(true);
    try {
      const res = await fetch('/api/v1/public/donations/cashfree-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: effectiveAmount,
          customerName: donorName,
          customerPhone: donorPhone,
          customerCity: donorCity,
          returnUrl: `${window.location.origin}/subscription`,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.data?.paymentSessionId) {
        setCheckoutError(
          json?.error?.message ||
            json?.message ||
            'कैशफ्री पेमेंट गेटवे अभी सर्वर पर सक्रिय नहीं है। कृपया थोड़े समय बाद पुनः प्रयास करें।'
        );
        return;
      }

      const CashfreeFactory = await loadCashfreeSdk();
      const mode = json.data.environment === 'sandbox' ? 'sandbox' : 'production';
      const cashfree = CashfreeFactory({ mode });
      await cashfree.checkout({
        paymentSessionId: json.data.paymentSessionId,
        redirectTarget: '_self',
      });
    } catch (err: any) {
      setCheckoutError(err?.message || 'भुगतान प्रारंभ करने में समस्या आई। कृपया पुनः प्रयास करें।');
    } finally {
      setIsProcessingPayment(false);
    }
  };

  const handleCopyUpi = () => {
    if (!donationConfig.upiId) return;
    navigator.clipboard?.writeText(donationConfig.upiId).catch(() => {});
    setUpiCopied(true);
    setTimeout(() => setUpiCopied(false), 2000);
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

        {/* Dual Brand Highlight Logos (BREAKING NEWS WALA & खबरीदास की कलम) */}
        <div className="inline-flex items-center justify-center gap-4 sm:gap-6 bg-white/95 backdrop-blur-xs px-5 py-2.5 rounded-2xl shadow-xl border border-amber-300/60 mx-auto">
          <img
            src="/brand/bnw-logo-transparent.png"
            alt="ब्रेकिंग न्यूज़ वाला"
            className="h-10 sm:h-12 w-auto object-contain"
          />
          <span className="h-8 w-px bg-slate-300 shrink-0" aria-hidden="true" />
          <img
            src="/brand/khabridas-logo.png"
            alt="खबरीदास की कलम (साप्ताहिक समाचार)"
            className="h-11 sm:h-14 w-auto object-contain"
          />
        </div>

        <div className="block">
          <span className="inline-flex items-center gap-2 bg-red-600/20 border border-red-400/40 text-red-200 px-3.5 py-1 rounded-full text-xs font-bold">
            <Heart className="w-3.5 h-3.5 text-[#ED1727] fill-[#ED1727]" />
            <span>स्वतंत्र पत्रकारिता सहयोग अभियान</span>
          </span>
        </div>

        {/* Evenly Balanced Headline */}
        <h1 className="font-news-hero text-2xl sm:text-4xl lg:text-[42px] text-white leading-[1.28] max-w-3xl mx-auto">
          स्वतंत्र पत्रकारिता को जीवित रखने के लिए
          <span className="block text-[#FDE900] mt-1">आज हमारा साथ दें</span>
        </h1>

        <p className="text-sm sm:text-base text-slate-300 max-w-3xl mx-auto leading-relaxed">
          <strong className="text-white">आपकी मदद के बिना स्वतंत्र पत्रकारिता संभव नहीं है।</strong>{' '}
          हम किसी कॉरपोरेट या विज्ञापन दबाव के बजाय अपने पाठकों के भरोसे पर चलते हैं।
          आपका प्रत्येक सहयोग हमें पूरे देश की सच्ची, निष्पक्ष और निर्भीक खबरें
          आप तक पहुँचाने का साहस देता है।
        </p>

        <div className="flex flex-wrap items-center justify-center gap-4 pt-2 text-xs text-slate-200 font-semibold">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            निष्पक्ष, निर्भीक पत्रकारिता
          </span>
          <span className="flex items-center gap-1.5">
            <Newspaper className="w-4 h-4 text-amber-300" />
            ब्रेकिंग न्यूज़ वाला • खबरीदास की कलम
          </span>
          <span className="flex items-center gap-1.5">
            <Users className="w-4 h-4 text-sky-300" />
            देशव्यापी स्वतंत्र कवरेज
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

          {checkoutError && (
            <div className="p-3.5 rounded-xl bg-amber-950/70 border border-amber-500/60 text-amber-200 text-xs font-semibold leading-relaxed flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
              <span>{checkoutError}</span>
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
              disabled={effectiveAmount < MIN_DONATION_AMOUNT || isProcessingPayment}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-[#344FD6] to-indigo-600 hover:from-blue-600 hover:to-indigo-500 disabled:opacity-40 text-white text-sm font-black flex items-center justify-center gap-2 shadow-lg cursor-pointer transition-all"
            >
              {isProcessingPayment ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CreditCard className="w-4 h-4" />
              )}
              <span>
                {isProcessingPayment
                  ? 'भुगतान पेज खुल रहा है...'
                  : `₹${effectiveAmount > 0 ? effectiveAmount.toLocaleString('hi-IN') : '0'} का भुगतान करें`}
              </span>
            </button>
          </div>
          <p className="text-[11px] text-slate-400 text-center">
            {donationConfig.cashfreeConfigured
              ? 'सुरक्षित ऑनलाइन भुगतान सक्रिय है (UPI, डेबिट/क्रेडिट कार्ड, नेटबैंकिंग उपलब्ध)।'
              : 'सुरक्षित ऑनलाइन भुगतान सेवा शीघ्र ही यहाँ सक्रिय हो जाएगी।'}
          </p>
        </div>
      </section>

      {/* Direct QR Code Payment Box (Screenshot 2 Style) */}
      <section className="max-w-4xl mx-auto px-4 pb-10">
        <div className="rounded-2xl bg-gradient-to-r from-indigo-950 via-slate-900 to-slate-900 border border-indigo-400/40 p-5 sm:p-7 shadow-2xl grid grid-cols-1 md:grid-cols-[auto_1fr] gap-6 items-center">
          {/* QR Box (Blurred until Master Admin adds & enables QR code) */}
          <div className="relative mx-auto md:mx-0 bg-white p-3 rounded-2xl shadow-xl border-4 border-amber-300/80 w-48 h-48 sm:w-52 sm:h-52 flex flex-col items-center justify-center text-slate-900 shrink-0 overflow-hidden">
            {isQrVisible ? (
              <img
                src={donationConfig.qrImageUrl}
                alt="सीधे भुगतान हेतु आधिकारिक QR कोड"
                onError={() => setQrImageError(true)}
                className="w-full h-full object-contain rounded-lg"
              />
            ) : (
              <>
                <div className="flex flex-col items-center justify-center text-center blur-md opacity-60 select-none pointer-events-none">
                  <QrCode className="w-32 h-32 text-slate-900 stroke-[1.75]" />
                </div>
                <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm flex flex-col items-center justify-center text-center p-3 space-y-1.5">
                  <Lock className="w-6 h-6 text-amber-300" />
                  <span className="text-xs font-black text-white leading-tight">
                    QR कोड शीघ्र उपलब्ध होगा
                  </span>
                  <span className="text-[10px] font-semibold text-amber-200 leading-snug">
                    मास्टर एडमिन द्वारा QR कोड अपडेट होते ही यहाँ स्पष्ट दिखाई देगा।
                  </span>
                </div>
              </>
            )}
          </div>

          {/* QR Description & Receipt Button */}
          <div className="space-y-3 text-center md:text-left">
            <div className="inline-flex items-center gap-1.5 bg-amber-400/20 text-amber-300 border border-amber-400/40 px-2.5 py-0.5 rounded-full text-[11px] font-bold">
              <Award className="w-3.5 h-3.5" />
              {donationConfig.label}
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white">
              QR कोड स्कैन कर सीधे सहयोग करें
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {isQrVisible
                ? `बिना किसी लॉगिन या लंबी प्रक्रिया के किसी भी UPI ऐप (PhonePe, Google Pay, Paytm, BHIM) से यह QR कोड स्कैन कर सीधे भुगतान कर सकते हैं। भुगतान के बाद रसीद WhatsApp या ईमेल (${SUPPORT_EMAIL}) पर भेज दें।`
                : 'आधिकारिक भुगतान QR कोड मास्टर एडमिन द्वारा सत्यापित कर यहाँ शीघ्र लाइव किया जाएगा। सुरक्षा कारणों से तब तक इस स्थान को ब्लर (धुंधला) रखा गया है।'}
            </p>
            {isQrVisible && donationConfig.upiId && (
              <div className="inline-flex items-center gap-2 bg-slate-950/80 border border-slate-700 px-3 py-1.5 rounded-xl text-xs">
                <span className="text-slate-400">UPI आईडी:</span>
                <span className="font-mono font-bold text-amber-300">{donationConfig.upiId}</span>
                <button
                  type="button"
                  onClick={handleCopyUpi}
                  className="text-slate-300 hover:text-white cursor-pointer"
                  title="UPI आईडी कॉपी करें"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                {upiCopied && <span className="text-[10px] text-emerald-400 font-bold">कॉपी हुआ ✓</span>}
              </div>
            )}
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
      {/* Our Work & Special Exclusive Stories Showcase (Future Ready) */}
      <section className="max-w-4xl mx-auto px-4 pb-10">
        <div className="rounded-2xl bg-slate-900/90 border border-slate-700/80 p-5 sm:p-6 space-y-3 text-center sm:text-left">
          <div className="inline-flex items-center gap-1.5 bg-red-600/20 border border-red-400/40 text-red-200 px-3 py-1 rounded-full text-[11px] font-bold">
            <Sparkles className="w-3.5 h-3.5 text-[#FDE900]" />
            <span>हमारी कार्यशैली एवं विशेष खोजी रिपोर्ट्स</span>
          </div>
          <h2 className="text-lg sm:text-xl font-black text-white">
            हर सच के पीछे होती है मेहनत, समय और निष्पक्ष पड़ताल
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            <strong className="text-white">ब्रेकिंग न्यूज़ वाला</strong> एवं{' '}
            <strong className="text-amber-300">खबरीदास की कलम</strong> की टीमें बिना किसी डर या पक्षपात के
            आप तक ज़मीनी हक़ीक़त पहुँचाने के लिए निरंतर काम करती हैं। शीघ्र ही यहाँ हमारी
            प्रमुख <strong className="text-white">एक्सक्लूसिव एवं विशेष खोजी रिपोर्ट्स</strong> की श्रृंखला भी प्रदर्शित की जाएगी,
            ताकि हमारे हर समर्थक को यह स्पष्ट दिखे कि उनका सहयोग समाज में किस तरह बदलाव ला रहा है।
          </p>
        </div>
      </section>
    </div>
  );
};
