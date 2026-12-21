import React from 'react';
import { Volume2, ChevronRight } from 'lucide-react';

export interface BreakingTickerNewsItem {
  id: string;
  headline: string;
  districtName?: string;
}

interface BreakingNewsTickerProps {
  headline?: string;
  districtName?: string;
  items?: BreakingTickerNewsItem[];
  onClick?: (articleId?: string) => void;
}

export const BreakingNewsTicker: React.FC<BreakingNewsTickerProps> = ({
  headline,
  districtName,
  items = [],
  onClick,
}) => {
  const tickerItems: BreakingTickerNewsItem[] =
    items.length > 0
      ? items
      : headline
      ? [{ id: 'single', headline, districtName }]
      : [];

  if (tickerItems.length === 0) return null;

  // Duplicate list once for seamless continuous left-to-right marquee loop
  const loopedItems = [...tickerItems, ...tickerItems];

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-4 pt-2">
      <div
        className="bg-gradient-to-r from-red-50 via-amber-50/60 to-red-50 border border-red-200 rounded-xl shadow-2xs px-2.5 sm:px-3 py-1.5 flex items-center gap-2 overflow-hidden"
        role="alert"
      >
        {/* Pulsing Badge — Compact "अलर्ट" on mobile so headlines remain readable */}
        <span className="shrink-0 bg-[#ED1727] text-white text-[10px] sm:text-[11px] font-news-stylish px-2 sm:px-2.5 py-0.5 rounded-md shadow-xs flex items-center gap-1 z-10">
          <Volume2 className="w-3 h-3 animate-pulse shrink-0" />
          <span className="sm:hidden">अलर्ट</span>
          <span className="hidden sm:inline">ब्रेकिंग न्यूज़ अलर्ट</span>
        </span>

        {/* Continuous Scrolling News Strip (Safe-Zone Contained) */}
        <div className="flex-1 min-w-0 overflow-hidden relative">
          <div className="animate-bnw-marquee-ltr flex items-center gap-6">
            {loopedItems.map((item, idx) => (
              <button
                key={`${item.id}-${idx}`}
                type="button"
                onClick={() => onClick?.(item.id === 'single' ? undefined : item.id)}
                className="flex items-center gap-2 text-xs md:text-sm font-semibold text-slate-900 hover:text-[#ED1727] transition-colors whitespace-nowrap cursor-pointer shrink-0"
              >
                {item.districtName && (
                  <span className="font-bold text-[11px] text-[#ED1727] bg-white border border-red-200 px-1.5 py-0.5 rounded">
                    {item.districtName}
                  </span>
                )}
                <span>{item.headline}</span>
                <span className="text-red-400 font-black px-1">•</span>
              </button>
            ))}
          </div>
        </div>

        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0 hidden sm:block" />
      </div>
    </div>
  );
};
