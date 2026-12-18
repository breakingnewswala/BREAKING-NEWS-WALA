import React, { useState } from 'react';
import {
  Coins,
  Search,
  CheckCircle2,
  ShieldCheck,
  History,
  BarChart3,
  Users,
} from 'lucide-react';
import { ReporterProfile } from '../../types';
import { StepAccordionHeader } from '../common/VerticalStepTabs';

export interface ReporterCoinManagementDeskProps {
  reporters: ReporterProfile[];
  onUpdateReporterCoins?: (reporterId: string, amountDelta: number, reason: string) => void;
}

export const ReporterCoinManagementDesk: React.FC<ReporterCoinManagementDeskProps> = ({
  reporters,
  onUpdateReporterCoins,
}) => {
  const [activeStep, setActiveStep] = useState<'overview' | 'wallets' | 'history' | null>('overview');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedReporter, setSelectedReporter] = useState<ReporterProfile | null>(null);
  const [customCoins, setCustomCoins] = useState<number>(100);
  const [coinReason, setCoinReason] = useState<string>('ताज़ा समाचार विशेष प्रोत्साहन');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [reporterBalances, setReporterBalances] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    reporters.forEach((r, idx) => {
      initial[r.id] = (r.totalStoriesPublished || 10) * 15 + ((idx * 85) % 350);
    });
    return initial;
  });

  const [transactionLog, setTransactionLog] = useState<
    Array<{ id: string; reporterName: string; amount: number; reason: string; timestamp: string }>
  >([
    {
      id: 'लेनदेन-1',
      reporterName: 'राजेश पटेल',
      amount: 100,
      reason: 'ई-उपार्जन पोर्टल विशेष ग्राउंड रिपोर्ट पुरस्कार',
      timestamp: 'आज, प्रातः 10:45 बजे',
    },
    {
      id: 'लेनदेन-2',
      reporterName: 'संजय वर्मा',
      amount: 50,
      reason: 'इंदौर मेट्रो गति परीक्षण तत्काल समाचार पुरस्कार',
      timestamp: 'आज, प्रातः 09:12 बजे',
    },
    {
      id: 'लेनदेन-3',
      reporterName: 'दीपक जोशी',
      amount: 150,
      reason: 'उज्जैन महाकाल महालोक विशेष भीड़ कवरेज',
      timestamp: 'कल, सायं 06:30 बजे',
    },
  ]);

  const filteredReporters = reporters.filter((r) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      r.name.toLowerCase().includes(q) ||
      r.assignedDistricts.some((d) => d.toLowerCase().includes(q)) ||
      (r.badgeNumber && r.badgeNumber.toLowerCase().includes(q))
    );
  });

  const totalCoinsInCirculation = Object.values(reporterBalances).reduce((a, b) => a + b, 0);

  const handleAwardCoins = (reporterId: string, amount: number, reason: string) => {
    const rep = reporters.find((r) => r.id === reporterId);
    if (!rep) return;

    const safeAmount = Math.max(1, Number(amount) || 0);
    setReporterBalances((prev) => ({
      ...prev,
      [reporterId]: (prev[reporterId] || 0) + safeAmount,
    }));

    const nowLabel = new Date().toLocaleTimeString('hi-IN', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const newTx = {
      id: `लेनदेन-${Date.now()}`,
      reporterName: rep.name,
      amount: safeAmount,
      reason: reason.trim() || 'संपादकीय प्रोत्साहन पुरस्कार',
      timestamp: `आज, ${nowLabel}`,
    };

    setTransactionLog((prev) => [newTx, ...prev]);
    onUpdateReporterCoins?.(reporterId, safeAmount, newTx.reason);

    setToastMessage(`संवाददाता ${rep.name} के वॉलेट में +${safeAmount} सिक्के सफलतापूर्वक जमा किए गए।`);
    window.setTimeout(() => setToastMessage(null), 4000);
    setSelectedReporter(null);
  };

  return (
    <div className="space-y-4">
      {/* 100% Hindi Mobile-First Header Banner */}
      <div className="bg-gradient-to-br from-amber-600 via-orange-600 to-amber-700 text-white p-4 sm:p-6 rounded-2xl shadow-md border border-amber-500 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="p-2.5 sm:p-3 bg-white/20 backdrop-blur-xs rounded-xl border border-white/30 text-white shrink-0">
              <Coins className="w-6 h-6 text-yellow-200" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <span className="inline-block px-2.5 py-0.5 bg-slate-950/90 text-amber-300 text-[10px] font-black rounded-full">
                मास्टर एडमिनिस्ट्रेशन
              </span>
              <h2 className="text-lg sm:text-xl font-black font-news-hero leading-snug">
                संवाददाता कॉइन व वॉलेट प्रबंधन डेस्क
              </h2>
              <p className="text-xs text-amber-50 leading-relaxed">
                फ़ील्ड संवाददाताओं के लिए पारिश्रमिक, समाचार प्रोत्साहन व वॉलेट रिचार्ज नियंत्रण कक्ष
              </p>
            </div>
          </div>

          <div className="bg-slate-950/45 backdrop-blur-xs px-4 py-3 rounded-xl border border-white/20 flex items-center justify-between lg:block lg:text-right shrink-0">
            <span className="text-[11px] font-bold text-amber-100 block">कुल वितरित संवाददाता सिक्के</span>
            <div className="text-2xl font-black text-amber-300">
              {totalCoinsInCirculation.toLocaleString('hi-IN')}{' '}
              <span className="text-xs font-bold text-amber-100">सिक्के</span>
            </div>
          </div>
        </div>

        {/* Governance Notice */}
        <div className="bg-slate-950/50 border border-amber-300/30 rounded-xl p-3 flex items-start gap-2 text-xs text-amber-50 leading-relaxed">
          <ShieldCheck className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
          <span>
            <strong>संचालन नियम:</strong> मास्टर एडमिन या पाठकों के लिए व्यक्तिगत संवाददाता वॉलेट नहीं है। यह व्यवस्था पूर्णतः फ़ील्ड संवाददाताओं के समाचार योगदान व प्रदर्शन प्रोत्साहन के लिए समर्पित है।
          </span>
        </div>

        {toastMessage && (
          <div className="p-3 bg-emerald-700/95 border border-emerald-400 rounded-xl text-xs font-bold text-white flex items-center justify-between gap-2 shadow-lg">
            <div className="flex items-center gap-2 min-w-0">
              <CheckCircle2 className="w-4 h-4 text-emerald-200 shrink-0" />
              <span className="break-words">{toastMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              className="text-white hover:text-emerald-200 font-bold cursor-pointer shrink-0"
              aria-label="बंद करें"
            >
              ✕
            </button>
          </div>
        )}
      </div>

      {/* Vertical Step-by-Step Accordion Tabs (1 to 3) — 100% Hindi */}
      <div className="space-y-2.5">
        {/* Step 1: Overview & Payout Rate */}
        <StepAccordionHeader
          stepNumber={1}
          label="अवलोकन व भुगतान दर"
          subtitle="पंजीकृत संवाददाता, औसत बैलेंस व विनिमय दर"
          icon={BarChart3}
          accent="amber"
          isActive={activeStep === 'overview'}
          onToggle={() => setActiveStep(activeStep === 'overview' ? null : 'overview')}
        />
        {activeStep === 'overview' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <span className="text-xs font-bold text-slate-500 block">पंजीकृत संवाददाता</span>
              <div className="text-2xl font-black text-slate-900 mt-1">
                {reporters.length.toLocaleString('hi-IN')}
              </div>
              <span className="text-[11px] text-emerald-700 font-bold mt-1 block">
                55 ज़िलों में सक्रिय वॉलेट्स
              </span>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <span className="text-xs font-bold text-slate-500 block">औसत संवाददाता बैलेंस</span>
              <div className="text-2xl font-black text-indigo-700 mt-1">
                {Math.round(totalCoinsInCirculation / Math.max(1, reporters.length)).toLocaleString('hi-IN')}
              </div>
              <span className="text-[11px] text-slate-500 font-bold mt-1 block">
                सिक्के प्रति संवाददाता
              </span>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <span className="text-xs font-bold text-slate-500 block">निकासी / भुगतान दर</span>
              <div className="text-2xl font-black text-emerald-600 mt-1">₹1 = 2 सिक्के</div>
              <span className="text-[11px] text-slate-500 font-bold mt-1 block">
                मानक संवाददाता भुगतान विनिमय
              </span>
            </div>
          </div>
        )}

        {/* Step 2: Reporter Wallets & Coin Allocation */}
        <StepAccordionHeader
          stepNumber={2}
          label="संवाददाता वॉलेट्स व त्वरित आवंटन"
          subtitle="खोजें, बैलेंस देखें व सीधे प्रोत्साहन सिक्के दें"
          icon={Users}
          badge={filteredReporters.length}
          accent="amber"
          isActive={activeStep === 'wallets'}
          onToggle={() => setActiveStep(activeStep === 'wallets' ? null : 'wallets')}
        />
        {activeStep === 'wallets' && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">संवाददाता वॉलेट्स व सिक्का बैलेंस सूची</h3>
                <p className="text-xs text-slate-500">संवाददाता को चुनें और सीधे प्रोत्साहन सिक्के आवंटित करें</p>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="संवाददाता या ज़िला खोजें..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-amber-500 focus:outline-none"
                />
              </div>
            </div>

            {filteredReporters.length === 0 ? (
              <div className="p-8 text-center space-y-1.5">
                <Users className="w-9 h-9 text-slate-300 mx-auto" />
                <p className="text-xs font-bold text-slate-700">अभी कोई संवाददाता वॉलेट उपलब्ध नहीं है</p>
                <p className="text-[11px] text-slate-500">
                  जैसे ही संवाददाता मान्यता प्राप्त करेंगे, उनके वॉलेट यहाँ दिखेंगे।
                </p>
              </div>
            ) : (
              <>
                {/* Mobile Card Layout (Zero Squeezed Columns) */}
                <div className="md:hidden divide-y divide-slate-100">
                  {filteredReporters.map((rep) => {
                    const balance = reporterBalances[rep.id] || 0;
                    return (
                      <div key={rep.id} className="p-3.5 space-y-3">
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <img
                              src={rep.avatar}
                              alt={rep.name}
                              className="w-10 h-10 rounded-full object-cover border border-slate-300 shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="font-bold text-slate-900 text-sm truncate">{rep.name}</div>
                              <span className="text-[11px] text-slate-500 block truncate">
                                {rep.badgeNumber} • {rep.phone}
                              </span>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="text-base font-black text-amber-600 block">
                              {balance.toLocaleString('hi-IN')}
                            </span>
                            <span className="text-[10px] font-bold text-slate-500">सिक्के</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <div className="flex flex-wrap gap-1">
                            {rep.assignedDistricts.slice(0, 3).map((d) => (
                              <span
                                key={d}
                                className="px-2 py-0.5 bg-blue-50 text-blue-700 font-bold rounded-full text-[10px]"
                              >
                                {d}
                              </span>
                            ))}
                          </div>
                          <span className="font-bold text-slate-600">
                            प्रकाशित: {rep.totalStoriesPublished} खबरें
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          <button
                            type="button"
                            onClick={() => handleAwardCoins(rep.id, 50, 'ताज़ा समाचार तत्काल पुरस्कार')}
                            className="py-2 bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 rounded-xl text-xs font-black cursor-pointer"
                          >
                            +50
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAwardCoins(rep.id, 100, 'विशेष खोजपूर्ण रिपोर्ट पुरस्कार')}
                            className="py-2 bg-amber-100 hover:bg-amber-200 border border-amber-400 text-amber-950 rounded-xl text-xs font-black cursor-pointer"
                          >
                            +100
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedReporter(rep)}
                            className="py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold cursor-pointer"
                          >
                            मनचाहा जोड़ें
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table Layout */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                        <th className="py-3 px-4">संवाददाता</th>
                        <th className="py-3 px-3">आवंटित ज़िले</th>
                        <th className="py-3 px-3">प्रकाशित खबरें</th>
                        <th className="py-3 px-3">वर्तमान बैलेंस</th>
                        <th className="py-3 px-4 text-right">त्वरित आवंटन</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredReporters.map((rep) => {
                        const balance = reporterBalances[rep.id] || 0;
                        return (
                          <tr key={rep.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-3">
                                <img
                                  src={rep.avatar}
                                  alt={rep.name}
                                  className="w-9 h-9 rounded-full object-cover border border-slate-300 shrink-0"
                                />
                                <div>
                                  <div className="font-bold text-slate-900 text-sm">{rep.name}</div>
                                  <span className="text-[10px] text-slate-500">
                                    {rep.badgeNumber} • {rep.phone}
                                  </span>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-3">
                              <div className="flex flex-wrap gap-1">
                                {rep.assignedDistricts.slice(0, 3).map((d) => (
                                  <span
                                    key={d}
                                    className="px-1.5 py-0.5 bg-blue-50 text-blue-700 font-bold rounded text-[10px]"
                                  >
                                    {d}
                                  </span>
                                ))}
                              </div>
                            </td>
                            <td className="py-3 px-3 font-semibold text-slate-700">
                              {rep.totalStoriesPublished} खबरें
                            </td>
                            <td className="py-3 px-3">
                              <div className="flex items-center gap-1.5">
                                <span className="text-base font-black text-amber-600">
                                  {balance.toLocaleString('hi-IN')}
                                </span>
                                <span className="text-[11px] font-bold text-slate-500">सिक्के</span>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleAwardCoins(rep.id, 50, 'ताज़ा समाचार तत्काल पुरस्कार')}
                                  className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-800 rounded-lg text-[11px] font-bold transition-colors cursor-pointer"
                                >
                                  +50
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleAwardCoins(rep.id, 100, 'विशेष खोजपूर्ण रिपोर्ट पुरस्कार')}
                                  className="px-2.5 py-1 bg-amber-100 hover:bg-amber-200 border border-amber-400 text-amber-900 rounded-lg text-[11px] font-bold transition-colors cursor-pointer"
                                >
                                  +100
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setSelectedReporter(rep)}
                                  className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[11px] font-bold transition-colors cursor-pointer"
                                >
                                  मनचाहा रिचार्ज
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}

        {/* Step 3: Recent Coin Allocation History */}
        <StepAccordionHeader
          stepNumber={3}
          label="हालिया कॉइन आवंटन व प्रोत्साहन इतिहास"
          subtitle="ताज़ा लेनदेन व ऑडिट विवरण"
          icon={History}
          badge={transactionLog.length}
          accent="amber"
          isActive={activeStep === 'history'}
          onToggle={() => setActiveStep(activeStep === 'history' ? null : 'history')}
        />
        {activeStep === 'history' && (
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-amber-600 shrink-0" />
                <h3 className="font-bold text-slate-900 text-sm">हालिया कॉइन आवंटन विवरण</h3>
              </div>
              <span className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full font-bold">
                लाइव ऑडिट लॉग
              </span>
            </div>

            <div className="divide-y divide-slate-100 text-xs">
              {transactionLog.map((tx) => (
                <div key={tx.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <span className="font-bold text-slate-900 block">{tx.reporterName}</span>
                    <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">{tx.reason}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-black text-emerald-600 text-sm block">+{tx.amount} सिक्के</span>
                    <span className="block text-[10px] text-slate-500 mt-0.5">{tx.timestamp}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Custom Recharge Modal (100% Hindi) */}
      {selectedReporter && (
        <div className="fixed inset-0 z-[70] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 min-w-0">
                <Coins className="w-5 h-5 text-amber-600 shrink-0" />
                <h3 className="font-bold text-slate-900 text-base leading-snug">
                  {selectedReporter.name} को सिक्के आवंटित करें
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReporter(null)}
                className="text-slate-400 hover:text-slate-700 font-bold p-1 cursor-pointer shrink-0"
                aria-label="बंद करें"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">सिक्कों की संख्या</label>
                <input
                  type="number"
                  min="10"
                  step="10"
                  value={customCoins}
                  onChange={(e) => setCustomCoins(Number(e.target.value))}
                  className="w-full p-2.5 border border-slate-300 rounded-xl font-bold text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">आवंटन का कारण / विवरण</label>
                <input
                  type="text"
                  value={coinReason}
                  onChange={(e) => setCoinReason(e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-amber-500 focus:outline-none"
                  placeholder="उदा. ग्राउंड रिपोर्टिंग प्रोत्साहन, ताज़ा समाचार कवरेज"
                />
              </div>

              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-[11px] leading-relaxed">
                ये सिक्के तुरंत संवाददाता के डिजिटल वॉलेट में जुड़ जाएंगे और मासिक भुगतान के समय नकद पारिश्रमिक में बदले जा सकेंगे।
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedReporter(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer"
                >
                  रद्द करें
                </button>
                <button
                  type="button"
                  onClick={() => handleAwardCoins(selectedReporter.id, customCoins, coinReason)}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl shadow-sm cursor-pointer"
                >
                  सिक्के आवंटित करें
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
