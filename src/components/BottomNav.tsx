import React from 'react';
import { Home, Newspaper, PenSquare, User, ShieldCheck, Radio, Flame, Video } from 'lucide-react';
import { AppRole } from '../types';

export type NavTab =
  | 'home'
  | 'taza'
  | 'video-feed'
  | 'epaper'
  | 'reporter'
  | 'newsroom'
  | 'admin'
  | 'desk'
  | 'search'
  | 'profile'
  | 'graphics'
  | 'videos'
  | 'ai-newsroom'
  | 'subscription'
  | 'policies';

export type PolicySectionKey =
  | 'privacy'
  | 'terms'
  | 'payments'
  | 'refund'
  | 'grievance'
  | 'editorial'
  | 'about'
  | 'contact'
  | 'disclaimer'
  | 'advertising'
  | 'sitemap';

interface BottomNavProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  currentRole: AppRole;
  pendingQueueCount?: number;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onTabChange,
  currentRole,
  pendingQueueCount = 0,
}) => {
  const isPrivileged = ['MASTER_ADMIN', 'ADMIN', 'EDITOR', 'REPORTER'].includes(currentRole);

  const getDeskTarget = (): NavTab => {
    switch (currentRole) {
      case 'MASTER_ADMIN':
      case 'ADMIN':
        return 'admin';
      case 'EDITOR':
        return 'newsroom';
      case 'REPORTER':
        return 'reporter';
      default:
        return 'home';
    }
  };

  const getDeskLabel = () => {
    switch (currentRole) {
      case 'MASTER_ADMIN':
      case 'ADMIN':
        return 'एडमिन';
      case 'EDITOR':
        return 'न्यूज़रूम';
      case 'REPORTER':
        return 'रिपोर्टर';
      default:
        return 'लाइव';
    }
  };

  const isDeskActive = isPrivileged && (
    activeTab === 'desk' || activeTab === 'reporter' || activeTab === 'newsroom' || activeTab === 'admin'
  );

  return (
    <nav className="block md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200 shadow-lg">
      <div className="max-w-md mx-auto grid grid-cols-5 h-14">
        {/* 1. Home (होम) */}
        <button
          onClick={() => onTabChange('home')}
          className={`flex flex-col items-center justify-center relative transition-colors ${
            activeTab === 'home' ? 'text-[#ED1727]' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Home className="w-5 h-5" />
          <span className={`text-[11px] mt-0.5 ${activeTab === 'home' ? 'font-bold' : 'font-medium'}`}>
            होम
          </span>
          {activeTab === 'home' && (
            <div className="absolute top-0 w-8 h-[2px] bg-[#ED1727] rounded-full" />
          )}
        </button>

        {/* 2. TAZA (ताज़ा - Full-Screen Swipe Feed) */}
        <button
          onClick={() => onTabChange('taza')}
          className={`flex flex-col items-center justify-center relative transition-colors ${
            activeTab === 'taza' ? 'text-[#ED1727]' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Flame className={`w-5 h-5 ${activeTab === 'taza' ? 'text-[#ED1727]' : 'text-amber-500'}`} />
          <span className={`text-[10px] leading-tight mt-0.5 whitespace-nowrap ${activeTab === 'taza' ? 'font-bold text-[#ED1727]' : 'font-medium'}`}>
            ताज़ा खबरें
          </span>
          {activeTab === 'taza' && (
            <div className="absolute top-0 w-8 h-[2px] bg-[#ED1727] rounded-full" />
          )}
        </button>

        {/* 3. VIDEO (वीडियो - URL-Based Facebook & Instagram Feed) */}
        <button
          onClick={() => onTabChange('video-feed')}
          className={`flex flex-col items-center justify-center relative transition-colors ${
            activeTab === 'video-feed' ? 'text-[#ED1727]' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Video className="w-5 h-5" />
          <span className={`text-[11px] mt-0.5 tracking-tight ${activeTab === 'video-feed' ? 'font-bold text-[#ED1727]' : 'font-medium'}`}>
            VIDEO
          </span>
          {activeTab === 'video-feed' && (
            <div className="absolute top-0 w-8 h-[2px] bg-[#ED1727] rounded-full" />
          )}
        </button>

        {/* 4. Privileged Desk OR E-Paper for Readers */}
        {isPrivileged ? (
          <button
            onClick={() => onTabChange(getDeskTarget())}
            className={`flex flex-col items-center justify-center relative transition-colors ${
              isDeskActive ? 'text-[#ED1727]' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <div className="relative">
              {['MASTER_ADMIN', 'ADMIN'].includes(currentRole) ? (
                <ShieldCheck className="w-5 h-5 text-amber-500" />
              ) : (
                <PenSquare className="w-5 h-5" />
              )}
              {['ADMIN', 'MASTER_ADMIN'].includes(currentRole) && pendingQueueCount > 0 && (
                <span className="absolute -top-1 -right-2 bg-red-600 text-white text-[10px] font-bold px-1.5 py-0.2 rounded-full min-w-4 text-center">
                  {pendingQueueCount}
                </span>
              )}
            </div>
            <span className={`text-[11px] mt-0.5 ${isDeskActive ? 'font-bold' : 'font-medium'}`}>
              {getDeskLabel()}
            </span>
            {isDeskActive && (
              <div className="absolute top-0 w-8 h-[2px] bg-[#ED1727] rounded-full" />
            )}
          </button>
        ) : (
          <button
            onClick={() => onTabChange('epaper')}
            className={`flex flex-col items-center justify-center relative transition-colors ${
              activeTab === 'epaper' ? 'text-[#ED1727]' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Newspaper className="w-5 h-5" />
            <span className={`text-[11px] mt-0.5 ${activeTab === 'epaper' ? 'font-bold' : 'font-medium'}`}>
              ई-पेपर
            </span>
            {activeTab === 'epaper' && (
              <div className="absolute top-0 w-8 h-[2px] bg-[#ED1727] rounded-full" />
            )}
          </button>
        )}

        {/* 5. Profile (प्रोफ़ाइल) */}
        <button
          onClick={() => onTabChange('profile')}
          className={`flex flex-col items-center justify-center relative transition-colors ${
            activeTab === 'profile' ? 'text-[#ED1727]' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <User className="w-5 h-5" />
          <span className={`text-[11px] mt-0.5 ${activeTab === 'profile' ? 'font-bold' : 'font-medium'}`}>
            प्रोफ़ाइल
          </span>
          {activeTab === 'profile' && (
            <div className="absolute top-0 w-8 h-[2px] bg-[#ED1727] rounded-full" />
          )}
        </button>
      </div>
    </nav>
  );
};
