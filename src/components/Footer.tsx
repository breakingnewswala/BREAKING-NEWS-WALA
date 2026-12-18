import React, { useState } from 'react';
import {
  ShieldCheck,
  Mail,
  Phone,
  MapPin,
  Award,
  Globe,
  Radio,
  FileText,
  Building2,
  PenTool,
  Lock,
  X,
} from 'lucide-react';
import { CategoryItem, DistrictItem, DivisionItem, PolicySectionKey } from '../types';
import { NavTab } from './BottomNav';

interface FooterProps {
  categories: CategoryItem[];
  districts: DistrictItem[];
  divisions: DivisionItem[];
  onNavigateTab: (tab: NavTab) => void;
  onNavigatePolicy?: (sectionKey: PolicySectionKey) => void;
  onSelectCategory?: (catId: string) => void;
  onSelectDistrict?: (distId: string) => void;
}

export const Footer: React.FC<FooterProps> = ({
  categories,
  districts,
  divisions,
  onNavigateTab,
  onNavigatePolicy,
  onSelectCategory,
  onSelectDistrict,
}) => {
  const [isSitemapOpen, setIsSitemapOpen] = useState(false);

  const handleOpenPolicy = (key: PolicySectionKey) => {
    if (onNavigatePolicy) {
      onNavigatePolicy(key);
    } else {
      window.location.hash = `#${key}`;
      onNavigateTab('policies');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="bg-slate-950 text-slate-400 text-xs mt-12 pb-16 md:pb-0 border-t-4 border-[#ED1727]">
      {/* Tri-color Accent Bar */}
      <div className="w-full flex h-[3px]">
        <div className="flex-1 bg-[#ED1727]" />
        <div className="flex-1 bg-[#FDE900]" />
        <div className="flex-1 bg-[#344FD6]" />
      </div>

      <div className="max-w-7xl mx-auto px-4 py-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 text-center md:text-left">
          {/* Col 1: Brand & Head Office (2 cols wide on desktop) */}
          <div className="lg:col-span-2 space-y-5 flex flex-col items-center md:items-start">
            {/* Dual Logos with Partition Line (Larger & Centered on Mobile) */}
            <div className="flex flex-col sm:flex-row items-center justify-center md:justify-start gap-4 sm:gap-5 w-full">
              <div className="flex flex-col items-center md:items-start gap-1.5">
                <img
                  src="/brand/bnw-logo-transparent.png"
                  alt="BREAKING NEWS WALA"
                  className="h-14 sm:h-12 w-auto object-contain"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
                <div className="text-center md:text-left">
                  <span className="text-xs sm:text-sm font-news-editorial font-bold text-yellow-300 tracking-wider block mt-0.5">
                    निष्पक्ष, निर्भीक, सटीक
                  </span>
                </div>
              </div>

              <span
                className="w-24 h-px sm:w-px sm:h-14 bg-slate-700 shrink-0"
                aria-hidden="true"
              />

              <div className="flex flex-col items-center md:items-start gap-1.5">
                <img
                  src="/brand/khabridas-logo.png"
                  alt="खबरीदास की कलम (साप्ताहिक समाचार)"
                  className="h-16 sm:h-14 w-auto object-contain"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
                <div className="text-center md:text-left">
                  <span className="text-xl sm:text-2xl font-news-hero text-amber-300 tracking-wide block">
                    खबरीदास की कलम
                  </span>
                  <span className="text-[11px] font-bold text-slate-200 block">
                    डिजिटल व प्रिंट संस्करण (साप्ताहिक समाचार)
                  </span>
                </div>
              </div>
            </div>

            <p className="text-slate-300 font-news-body font-medium leading-relaxed md:pr-4 max-w-xl">
              <strong className="text-white">BREAKING NEWS WALA</strong> देश-दुनिया की हर बड़ी और
              ज़मीनी खबर आप तक पहुँचाता है, वहीं{' '}
              <strong className="text-amber-300">खबरीदास की कलम (साप्ताहिक समाचार)</strong>{' '}
              हमारा विशेष मध्य प्रदेश संस्करण है, जो राजधानी{' '}
              <strong className="text-white">भोपाल</strong> से संपादित होकर प्रदेश के सभी जिलों की
              आवाज़ को प्रमुखता से प्रकाशित करता है।
            </p>
          </div>

          {/* Col 2: Statutory Legal & Financial Policies */}
          <div className="space-y-3 flex flex-col items-center md:items-start">
            <h4 className="text-white font-news-editorial font-bold text-sm border-b border-slate-800 pb-2 flex items-center justify-center md:justify-start gap-2 w-full">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              कानूनी व वित्तीय नीतियां
            </h4>
            <ul className="space-y-2 text-[11px] flex flex-col items-center md:items-start">
              <li>
                <button
                  type="button"
                  onClick={() => handleOpenPolicy('privacy')}
                  className="hover:text-red-400 transition-colors text-left flex items-center gap-1.5 text-slate-300"
                >
                  <span className="text-emerald-500 font-bold">•</span>
                  <span>गोपनीयता नीति (DPDPA 2023)</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleOpenPolicy('terms')}
                  className="hover:text-red-400 transition-colors text-left flex items-center gap-1.5 text-slate-300"
                >
                  <span className="text-blue-500 font-bold">•</span>
                  <span>नियम एवं शर्तें (Terms of Service)</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleOpenPolicy('payments')}
                  className="hover:text-red-400 transition-colors text-left flex items-center gap-1.5 text-slate-300"
                >
                  <span className="text-purple-500 font-bold">•</span>
                  <span>भुगतान, रिफंड व रद्दीकरण नीति (Razorpay)</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleOpenPolicy('disclaimer')}
                  className="hover:text-red-400 transition-colors text-left flex items-center gap-1.5 text-slate-300"
                >
                  <span className="text-slate-400 font-bold">•</span>
                  <span>अस्वीकरण एवं कॉपीराइट (Disclaimer)</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleOpenPolicy('advertising')}
                  className="hover:text-red-400 transition-colors text-left flex items-center gap-1.5 text-slate-300"
                >
                  <span className="text-amber-500 font-bold">•</span>
                  <span>विज्ञापन एवं प्रायोजन नीति (Advertising)</span>
                </button>
              </li>
            </ul>
          </div>

          {/* Col 3: Editorial, Grievance & Contact */}
          <div className="space-y-3 flex flex-col items-center md:items-start">
            <h4 className="text-white font-news-editorial font-bold text-sm border-b border-slate-800 pb-2 flex items-center justify-center md:justify-start gap-2 w-full">
              <Building2 className="w-4 h-4 text-red-500" />
              संपादकीय व शिकायत निवारण
            </h4>
            <ul className="space-y-2 text-[11px] flex flex-col items-center md:items-start">
              <li>
                <button
                  type="button"
                  onClick={() => handleOpenPolicy('about')}
                  className="hover:text-red-400 transition-colors text-left flex items-center gap-1.5 text-slate-300"
                >
                  <span className="text-red-500 font-bold">•</span>
                  <span>हमारे बारे में (About Newsroom)</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleOpenPolicy('editorial')}
                  className="hover:text-red-400 transition-colors text-left flex items-center gap-1.5 text-slate-300"
                >
                  <span className="text-amber-400 font-bold">•</span>
                  <span>संपादकीय आचार संहिता व 10-बिंदु तथ्य-जांच</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleOpenPolicy('grievance')}
                  className="hover:text-red-400 transition-colors text-left flex items-center gap-1.5 text-slate-300"
                >
                  <span className="text-amber-500 font-bold">•</span>
                  <span>शिकायत निवारण अधिकारी (IT Rules 2021)</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleOpenPolicy('contact')}
                  className="hover:text-red-400 transition-colors text-left flex items-center gap-1.5 text-slate-300"
                >
                  <span className="text-blue-400 font-bold">•</span>
                  <span>संपर्क करें व 10 संभाग ब्यूरो नेटवर्क</span>
                </button>
              </li>
              <li className="pt-1 border-t border-slate-900">
                <button
                  type="button"
                  onClick={() => {
                    onNavigateTab('epaper');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="hover:text-red-400 transition-colors text-left flex items-center gap-1.5 text-slate-400"
                >
                  <FileText className="w-3.5 h-3.5 text-blue-400" />
                  <span>खबरीदास की कलम (साप्ताहिक समाचार) ई-पेपर</span>
                </button>
              </li>
            </ul>
          </div>
        </div>

        {/* 3 Contact Boxes (Web: 3 Columns, Mobile: 3 Stacked Boxes) */}
        <div className="mt-8 pt-6 border-t border-slate-800/80 grid grid-cols-1 md:grid-cols-3 gap-3 text-center md:text-left">
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 flex flex-col items-center md:items-start gap-1.5">
            <div className="flex items-center gap-1.5 text-red-400 font-bold text-xs">
              <MapPin className="w-4 h-4 shrink-0" />
              <span>मुख्य संपादकीय कार्यालय</span>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              1st Floor, Infront Of RKMP Railway Station, F-7, Dynasty Apartment, E-2, Arera Colony, Bhopal, Madhya Pradesh 462016
            </p>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 flex flex-col items-center md:items-start gap-1.5">
            <div className="flex items-center gap-1.5 text-amber-400 font-bold text-xs">
              <Mail className="w-4 h-4 shrink-0" />
              <span>आधिकारिक ईमेल संपर्क</span>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              संपादक: <span className="text-white font-semibold">editor@breakingnewswala.com</span>
              <br />
              जनसंपर्क: <span className="text-amber-300 font-semibold">press@khabridas.com</span>
            </p>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 flex flex-col items-center md:items-start gap-1.5">
            <div className="flex items-center gap-1.5 text-blue-400 font-bold text-xs">
              <Phone className="w-4 h-4 shrink-0" />
              <span>हेल्पलाइन / समाचार कक्ष</span>
            </div>
            <p className="text-[11px] text-slate-200 font-bold leading-relaxed">
              96698-02408 / 0755-4141402
            </p>
            <span className="text-[10px] text-slate-400">24×7 न्यूज़ डेस्क व पाठक सहायता</span>
          </div>
        </div>

        {/* Bottom Legal Copyright Bar (Single-Line Balanced) */}
        <div className="mt-6 pt-5 border-t border-slate-900 flex flex-col lg:flex-row items-center justify-between gap-3 text-center lg:text-left text-slate-400 text-[11px]">
          <div className="lg:whitespace-nowrap">
            © {new Date().getFullYear()} <strong className="text-white">BREAKING NEWS WALA</strong> एवं{' '}
            <strong className="text-amber-300">खबरीदास की कलम (साप्ताहिक समाचार)</strong>। सर्वाधिकार सुरक्षित।
          </div>

          <div className="flex flex-wrap lg:flex-nowrap items-center justify-center gap-2 sm:gap-3 text-[11px] lg:whitespace-nowrap">
            <button
              type="button"
              onClick={() => handleOpenPolicy('privacy')}
              className="hover:text-white underline-offset-2 hover:underline cursor-pointer"
            >
              गोपनीयता नीति (DPDPA 2023)
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={() => handleOpenPolicy('terms')}
              className="hover:text-white underline-offset-2 hover:underline cursor-pointer"
            >
              नियम व शर्तें
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={() => handleOpenPolicy('payments')}
              className="hover:text-white underline-offset-2 hover:underline cursor-pointer"
            >
              भुगतान व रिफंड नीति
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={() => handleOpenPolicy('grievance')}
              className="hover:text-white underline-offset-2 hover:underline cursor-pointer"
            >
              शिकायत निवारण
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={() => handleOpenPolicy('about')}
              className="hover:text-white underline-offset-2 hover:underline cursor-pointer"
            >
              हमारे बारे में
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={() => handleOpenPolicy('contact')}
              className="hover:text-white underline-offset-2 hover:underline cursor-pointer"
            >
              संपर्क करें
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Sitemap Modal */}
      {isSitemapOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white text-slate-900 rounded-2xl max-w-2xl w-full max-h-[85vh] overflow-y-auto shadow-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-news-editorial text-base sm:text-lg font-bold text-slate-950">
                पूर्ण पोर्टल साइटमैप (मध्य प्रदेश 10 संभाग व 55 जिले)
              </h3>
              <button
                type="button"
                onClick={() => setIsSitemapOpen(false)}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
                aria-label="बंद करें"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <h4 className="font-bold text-slate-800 mb-2">मुख्य समाचार श्रेणियां:</h4>
                <div className="flex flex-wrap gap-1.5">
                  {categories.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        if (onSelectCategory) onSelectCategory(c.id);
                        onNavigateTab('home');
                        setIsSitemapOpen(false);
                      }}
                      className="px-2.5 py-1 rounded bg-red-50 hover:bg-red-100 text-red-700 font-bold border border-red-200"
                    >
                      {c.nameHi}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-2.5">
                <h4 className="font-bold text-slate-800">संभागवार जिले:</h4>
                {divisions.map((div) => (
                  <div key={div.id} className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 space-y-1.5">
                    <span className="font-bold text-slate-900 block">
                      {div.nameHi} ({div.headquarters})
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {districts
                        .filter((d) => d.divisionId === div.id)
                        .map((d) => (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => {
                              if (onSelectDistrict) onSelectDistrict(d.id);
                              onNavigateTab('home');
                              setIsSitemapOpen(false);
                            }}
                            className="px-2 py-0.5 rounded bg-white border border-slate-200 hover:border-blue-400 text-slate-700 hover:text-blue-700 text-[11px] font-medium"
                          >
                            {d.nameHi}
                          </button>
                        ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setIsSitemapOpen(false)}
                className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-bold hover:bg-slate-800"
              >
                समझ गया / बंद करें
              </button>
            </div>
          </div>
        </div>
      )}
    </footer>
  );
};

