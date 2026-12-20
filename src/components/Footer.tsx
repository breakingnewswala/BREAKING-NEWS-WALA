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
    <footer className="bg-slate-950 text-slate-300 text-xs mt-12 pb-16 md:pb-0 border-t-4 border-[#ED1727]">
      {/* Tri-color Accent Bar */}
      <div className="w-full flex h-[3px]">
        <div className="flex-1 bg-[#ED1727]" />
        <div className="flex-1 bg-[#FDE900]" />
        <div className="flex-1 bg-[#344FD6]" />
      </div>

      <div className="max-w-7xl mx-auto px-4 py-8 sm:py-10">
        {/* Top Dual-Brand Balanced Section: Left (BNW) | Partition | Right (Khabridas) */}
        <div className="flex flex-col items-center text-center space-y-5">
          <div className="w-full max-w-2xl grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6">
            {/* Left: BREAKING NEWS WALA */}
            <div className="flex flex-col items-center text-center gap-1.5">
              <img
                src="/brand/bnw-logo-transparent.png"
                alt="BREAKING NEWS WALA"
                width={140}
                height={56}
                loading="lazy"
                decoding="async"
                className="h-12 sm:h-14 w-auto object-contain"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
              <span className="text-[11px] sm:text-sm font-news-editorial font-bold text-yellow-300 tracking-wide block">
                निष्पक्ष, निर्भीक, सटीक
              </span>
            </div>

            {/* Center Partition Line */}
            <span className="w-px h-16 sm:h-20 bg-slate-700 shrink-0" aria-hidden="true" />

            {/* Right: Khabridas Ki Kalam */}
            <div className="flex flex-col items-center text-center gap-1">
              <img
                src="/brand/khabridas-logo.png"
                alt="खबरीदास की कलम (साप्ताहिक समाचार)"
                width={96}
                height={64}
                loading="lazy"
                decoding="async"
                className="h-14 sm:h-16 w-auto object-contain"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
              <span className="text-base sm:text-xl font-news-hero text-amber-300 tracking-wide block leading-tight">
                खबरीदास की कलम
              </span>
              <span className="text-[10px] sm:text-[11px] font-bold text-slate-300 block leading-snug">
                साप्ताहिक समाचार
              </span>
            </div>
          </div>

          <p className="text-slate-300 font-news-body font-medium leading-relaxed max-w-2xl text-xs">
            <strong className="text-white">ब्रेकिंग न्यूज़ वाला</strong> देश-दुनिया की हर बड़ी और
            ज़मीनी खबर आप तक पहुँचाता है, वहीं{' '}
            <strong className="text-amber-300">खबरीदास की कलम (साप्ताहिक समाचार)</strong>{' '}
            हमारा विशेष मध्य प्रदेश संस्करण है, जो राजधानी{' '}
            <strong className="text-white">भोपाल</strong> से संपादित होकर प्रदेश के सभी जिलों की
            आवाज़ को प्रमुखता से प्रकाशित करता है।
          </p>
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
              संपादक: <a href="mailto:editor@breakingnewswala.com" className="text-white font-semibold hover:underline">editor@breakingnewswala.com</a>
              <br />
              शिकायत निवारण: <a href="mailto:grievance@breakingnewswala.com" className="text-amber-300 font-semibold hover:underline">grievance@breakingnewswala.com</a>
            </p>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 flex flex-col items-center md:items-start gap-1.5">
            <div className="flex items-center gap-1.5 text-blue-400 font-bold text-xs">
              <Phone className="w-4 h-4 shrink-0" />
              <span>हेल्पलाइन / समाचार कक्ष</span>
            </div>
            <p className="text-[11px] text-slate-200 font-bold leading-relaxed">
              <a href="tel:+919669802408" className="hover:underline">96698-02408</a> / <a href="tel:+917554141402" className="hover:underline">0755-4141402</a>
            </p>
            <span className="text-[10px] text-slate-300">24×7 न्यूज़ डेस्क व पाठक सहायता</span>
          </div>
        </div>

        {/* Bottom Legal Copyright Bar (Balanced Mobile & Web + Made in ❤️ India) */}
        <div className="mt-6 pt-5 border-t border-slate-900 flex flex-col items-center justify-center gap-2.5 text-center text-slate-300 text-[11px]">
          <div className="leading-relaxed">
            © {new Date().getFullYear()} <strong className="text-white">ब्रेकिंग न्यूज़ वाला</strong> एवं{' '}
            <strong className="text-amber-300">खबरीदास की कलम (साप्ताहिक समाचार)</strong>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 text-slate-300 font-medium">
            <span>सर्वाधिकार सुरक्षित</span>
            <span className="text-slate-600">|</span>
            <span className="inline-flex items-center gap-1 font-bold text-slate-200">
              Made in <span className="text-red-500" aria-label="love">❤️</span> India
            </span>
          </div>

          <div className="flex flex-wrap lg:flex-nowrap items-center justify-center gap-2 sm:gap-3 text-[11px] lg:whitespace-nowrap">
            <button
              type="button"
              onClick={() => {
                onNavigateTab('subscription');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="text-amber-300 font-bold hover:text-amber-200 underline-offset-2 hover:underline cursor-pointer"
            >
              सहयोग करें (सब्सक्रिप्शन)
            </button>
            <span>•</span>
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

