import React from 'react';
import {
  Menu,
  Search,
  User,
  Home,
  PenSquare,
  Building2,
  Lock,
  Flame,
  Video,
  Bell,
  Newspaper,
} from 'lucide-react';
import { AppRole } from '../types';
import { NavTab } from './BottomNav';

interface BnwMastheadProps {
  onOpenMenu: () => void;
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  onSearchClick: () => void;
  onProfileClick: () => void;
  currentRole: AppRole;
  accountRole?: AppRole;
  isAuthenticated?: boolean;
  onGoogleLogin?: () => void;
  userDisplayName?: string;
  userPhotoUrl?: string;
  pendingQueueCount?: number;
  unreadNotificationCount?: number;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  onNotificationClick?: () => void;
}

export const BnwMasthead: React.FC<BnwMastheadProps> = ({
  onOpenMenu,
  activeTab,
  onTabChange,
  onSearchClick,
  onProfileClick,
  currentRole,
  accountRole = currentRole,
  isAuthenticated = false,
  onGoogleLogin,
  userDisplayName,
  userPhotoUrl,
  pendingQueueCount = 0,
  unreadNotificationCount = 0,
  onNotificationClick,
}) => {
  const isMasterAccount = Boolean(isAuthenticated) && accountRole === 'MASTER_ADMIN';
  const isStaff = Boolean(isAuthenticated) && ['MASTER_ADMIN', 'ADMIN', 'EDITOR', 'REPORTER'].includes(currentRole);

  const getRoleBadge = () => {
    if (!isAuthenticated) return null;
    switch (currentRole) {
      case 'MASTER_ADMIN':
        return { label: 'मास्टर एडमिन', color: 'bg-amber-500 text-slate-950 font-extrabold' };
      case 'ADMIN':
        return { label: 'एडमिन', color: 'bg-red-600 text-white font-bold' };
      case 'EDITOR':
        return { label: 'संपादक', color: 'bg-indigo-600 text-white font-bold' };
      case 'REPORTER':
        return { label: 'रिपोर्टर', color: 'bg-blue-600 text-white font-bold' };
      default:
        return isMasterAccount
          ? { label: 'यूजर व्यू', color: 'bg-emerald-600 text-white font-bold' }
          : null;
    }
  };

  const roleBadge = getRoleBadge();

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200 shadow-xs">
      {/* Top Main Navigation Bar: fixed crisp single-row height (53px + 3px accent = 56px) */}
      <div className="max-w-7xl mx-auto px-3 sm:px-4 h-[53px] flex items-center justify-between gap-2">
        {/* Left Section: Menu Button + Brand Logo + Live Badge */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <button
            onClick={onOpenMenu}
            aria-label="मुख्य मेन्यू खोलें"
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-100 hover:bg-red-50 hover:text-red-600 border border-slate-200 text-slate-800 rounded-lg text-xs font-bold transition-all whitespace-nowrap shrink-0 group cursor-pointer"
          >
            <Menu className="w-4 h-4 text-[#ED1727] group-hover:scale-105 transition-transform" />
            <span className="font-extrabold tracking-wide">मेन्यू</span>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <div
              onClick={() => onTabChange('home')}
              className="flex items-center gap-2 cursor-pointer hover:opacity-95 transition-opacity shrink-0"
              title="BREAKING NEWS WALA"
            >
              <img
                src="/brand/logo.png"
                alt="BREAKING NEWS WALA"
                width={100}
                height={40}
                decoding="async"
                className="h-7 sm:h-8 md:h-9 w-auto object-contain"
                onError={(e) => {
                  const target = e.currentTarget;
                  target.style.display = 'none';
                  const sibling = target.nextElementSibling;
                  if (sibling) (sibling as HTMLElement).style.display = 'flex';
                }}
              />
              <div className="hidden flex-col items-start leading-none">
                <span className="text-base md:text-lg font-black tracking-tight text-red-600 font-news-hero whitespace-nowrap">
                  BREAKING NEWS WALA
                </span>
                <span className="text-[10px] font-news-stylish font-bold text-slate-700 tracking-wider whitespace-nowrap">
                  ब्रेकिंग न्यूज़ वाला • मध्य प्रदेश
                </span>
              </div>
            </div>

            <span
              className="h-6 sm:h-7 w-px bg-slate-300 shrink-0"
              aria-hidden="true"
            />

            <div
              onClick={() => onTabChange('home')}
              className="flex items-center cursor-pointer hover:opacity-95 transition-opacity shrink-0"
              title="खबरीदास की कलम (साप्ताहिक समाचार)"
            >
              <img
                src="/brand/khabridas-logo.png"
                alt="खबरीदास की कलम (साप्ताहिक समाचार)"
                width={60}
                height={40}
                decoding="async"
                className="h-8 sm:h-9 md:h-10 w-auto object-contain"
              />
            </div>
          </div>

          <div className="hidden lg:flex items-center gap-1.5 px-2 py-0.5 bg-red-50 border border-red-200 rounded-full shrink-0 whitespace-nowrap">
            <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse" />
            <span className="text-[10px] font-black tracking-wider text-red-600">LIVE</span>
          </div>
        </div>

        {/* Center Web & Tablet Navigation Links: Clean, Limited & Single-Line */}
        <nav className="hidden md:flex items-center gap-1 lg:gap-1.5 text-xs font-bold whitespace-nowrap">
          <button
            onClick={() => onTabChange('home')}
            className={`px-2 lg:px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'home'
                ? 'bg-red-50 text-[#ED1727]'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Home className="w-3.5 h-3.5 shrink-0" />
            <span>होम</span>
          </button>

          <button
            onClick={() => onTabChange('taza')}
            className={`px-2 lg:px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'taza'
                ? 'bg-red-50 text-[#ED1727]'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Flame className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span>ताज़ा खबरें</span>
          </button>

          <button
            onClick={() => onTabChange('video-feed')}
            className={`px-2 lg:px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'video-feed'
                ? 'bg-red-50 text-[#ED1727]'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Video className="w-3.5 h-3.5 text-red-600 shrink-0" />
            <span>वीडियो</span>
          </button>

          <button
            onClick={() => onTabChange('epaper')}
            className={`px-2 lg:px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'epaper'
                ? 'bg-red-50 text-[#ED1727]'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Newspaper className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span>ई-पेपर</span>
          </button>

          <button
            onClick={() => onTabChange('subscription')}
            className={`px-2.5 lg:px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer font-black ${
              activeTab === 'subscription'
                ? 'bg-[#ED1727] text-white shadow-xs'
                : 'bg-amber-50 text-red-700 border border-amber-300 hover:bg-amber-100'
            }`}
          >
            <span>सहयोग करें</span>
          </button>
        </nav>

        {/* Right Header Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {roleBadge && (
            <button
              onClick={onProfileClick}
              title="डैशबोर्ड / प्रोफ़ाइल खोलें"
              className={`text-[10px] sm:text-[11px] px-2.5 py-1 rounded-full whitespace-nowrap cursor-pointer transition-opacity hover:opacity-90 ${roleBadge.color}`}
            >
              {roleBadge.label}
            </button>
          )}

          <button
            onClick={onSearchClick}
            aria-label="खोजें"
            title="खबरें व जिले खोजें"
            className={`min-w-[36px] min-h-[36px] flex items-center justify-center p-1.5 sm:p-2 rounded-full transition-colors cursor-pointer ${
              activeTab === 'search'
                ? 'bg-red-50 text-[#ED1727] ring-1 ring-red-200'
                : 'text-slate-700 hover:text-red-600 hover:bg-slate-100'
            }`}
          >
            <Search className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>

          {/* Notification Alert Bell (Visible on Mobile & Web next to Search for all users) */}
          {(() => {
            const badgeCount = isStaff ? pendingQueueCount + unreadNotificationCount : unreadNotificationCount;
            return (
              <button
                onClick={onNotificationClick}
                title={badgeCount > 0 ? `${badgeCount} नई सूचनाएं उपलब्ध हैं!` : 'सूचनाएं व ब्रेकिंग अलर्ट'}
                className="relative min-w-[36px] min-h-[36px] flex items-center justify-center p-1.5 sm:p-2 text-slate-700 hover:text-red-600 hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
                aria-label="सूचनाएं व अलर्ट्स"
              >
                <Bell className="w-4 h-4 sm:w-5 sm:h-5" />
                {badgeCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 bg-[#ED1727] text-white text-[9px] font-black rounded-full h-4 min-w-[16px] px-1 flex items-center justify-center animate-pulse shadow-xs">
                    {badgeCount > 99 ? '99+' : badgeCount}
                  </span>
                )}
              </button>
            );
          })()}

          <button
            onClick={onProfileClick}
            aria-label="प्रोफ़ाइल / खाता"
            title={userDisplayName ? `${userDisplayName} — प्रोफ़ाइल खोलें` : 'प्रोफ़ाइल खोलें'}
            className={`hidden md:flex items-center gap-1.5 p-1.5 rounded-full transition-colors cursor-pointer ${
              activeTab === 'profile' || activeTab === 'admin'
                ? 'bg-amber-100 text-amber-900 ring-1 ring-amber-400'
                : 'text-slate-700 hover:text-red-600 hover:bg-slate-100'
            }`}
          >
            {userPhotoUrl ? (
              <img src={userPhotoUrl} alt={userDisplayName || 'प्रोफ़ाइल'} className="w-6 h-6 rounded-full object-cover border border-slate-300" />
            ) : (
              <User className="w-4 h-4 sm:w-5 sm:h-5" />
            )}
          </button>
        </div>
      </div>

      {/* Tri-color Accent Line (DEC-059: Red, Yellow, Blue) */}
      <div className="w-full flex h-[3px]">
        <div className="flex-1 bg-[#ED1727]" />
        <div className="flex-1 bg-[#FDE900]" />
        <div className="flex-1 bg-[#344FD6]" />
      </div>
    </header>
  );
};
