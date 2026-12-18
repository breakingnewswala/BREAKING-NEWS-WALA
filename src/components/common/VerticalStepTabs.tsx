import React from 'react';

export interface StepTabItem<T extends string = string> {
  id: T;
  label: string;
  subtitle?: string;
  icon?: React.ComponentType<{ className?: string }>;
  badge?: string | number;
  renderContent: () => React.ReactNode;
}

interface VerticalStepTabsProps<T extends string = string> {
  items: StepTabItem<T>[];
  activeId: T | null;
  onChange: (id: T | null) => void;
  variant?: 'light' | 'dark';
  accent?: 'red' | 'emerald' | 'indigo' | 'amber' | 'slate';
  allowCollapse?: boolean;
  className?: string;
}

const ACCENT_STYLES: Record<
  NonNullable<VerticalStepTabsProps['accent']>,
  {
    lightActive: string;
    lightBadge: string;
    darkActive: string;
    darkBadge: string;
  }
> = {
  red: {
    lightActive: 'bg-red-50 border-[#ED1727] text-[#ED1727] shadow-xs',
    lightBadge: 'bg-[#ED1727] text-white',
    darkActive: 'bg-red-950/60 border-red-500 text-red-200 shadow-xs',
    darkBadge: 'bg-red-600 text-white',
  },
  emerald: {
    lightActive: 'bg-emerald-50 border-emerald-600 text-emerald-800 shadow-xs',
    lightBadge: 'bg-emerald-600 text-white',
    darkActive: 'bg-emerald-950/60 border-emerald-500 text-emerald-200 shadow-xs',
    darkBadge: 'bg-emerald-600 text-white',
  },
  indigo: {
    lightActive: 'bg-indigo-50 border-indigo-600 text-indigo-800 shadow-xs',
    lightBadge: 'bg-indigo-600 text-white',
    darkActive: 'bg-indigo-950/60 border-indigo-500 text-indigo-200 shadow-xs',
    darkBadge: 'bg-indigo-600 text-white',
  },
  amber: {
    lightActive: 'bg-amber-50 border-amber-500 text-amber-900 shadow-xs',
    lightBadge: 'bg-amber-500 text-slate-950',
    darkActive: 'bg-amber-950/50 border-amber-400 text-amber-200 shadow-xs',
    darkBadge: 'bg-amber-400 text-slate-950',
  },
  slate: {
    lightActive: 'bg-slate-900 border-slate-900 text-white shadow-xs',
    lightBadge: 'bg-white text-slate-900',
    darkActive: 'bg-slate-800 border-slate-400 text-white shadow-xs',
    darkBadge: 'bg-white text-slate-950',
  },
};

export interface StepAccordionHeaderProps {
  stepNumber: number;
  label: string;
  subtitle?: string;
  icon?: React.ComponentType<{ className?: string }>;
  badge?: string | number;
  isActive: boolean;
  onToggle: () => void;
  variant?: 'light' | 'dark';
  accent?: 'red' | 'emerald' | 'indigo' | 'amber' | 'slate';
}

export const StepAccordionHeader: React.FC<StepAccordionHeaderProps> = ({
  stepNumber,
  label,
  subtitle,
  icon: Icon,
  badge,
  isActive,
  onToggle,
  variant = 'light',
  accent = 'red',
}) => {
  const styles = ACCENT_STYLES[accent];
  const isDark = variant === 'dark';

  const buttonClass = isActive
    ? isDark
      ? styles.darkActive
      : styles.lightActive
    : isDark
      ? 'bg-slate-900 border-slate-700/80 text-slate-200 hover:bg-slate-800/90'
      : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50';

  const badgeClass = isActive
    ? isDark
      ? styles.darkBadge
      : styles.lightBadge
    : isDark
      ? 'bg-slate-800 text-slate-300 border border-slate-700'
      : 'bg-slate-200 text-slate-700';

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={isActive}
      className={`w-full px-3.5 py-3 rounded-xl border flex items-center justify-between gap-2.5 text-left transition-all cursor-pointer ${buttonClass}`}
    >
      <span className="flex items-center gap-2.5 min-w-0 flex-1">
        <span
          className={`w-6 h-6 rounded-full text-[11px] font-black flex items-center justify-center shrink-0 ${badgeClass}`}
        >
          {stepNumber}
        </span>
        {Icon && <Icon className="w-4 h-4 shrink-0" />}
        <span className="min-w-0 flex-1">
          <span className="block text-xs sm:text-sm font-extrabold leading-snug break-words">
            {label}
          </span>
          {subtitle && (
            <span
              className={`block text-[11px] font-medium leading-tight mt-0.5 ${
                isActive
                  ? isDark
                    ? 'text-slate-300'
                    : 'opacity-80'
                  : isDark
                    ? 'text-slate-400'
                    : 'text-slate-500'
              }`}
            >
              {subtitle}
            </span>
          )}
        </span>
      </span>

      <span className="flex items-center gap-2 shrink-0">
        {badge !== undefined && badge !== null && badge !== '' && (
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
              isActive
                ? isDark
                  ? 'bg-white/15 text-white'
                  : 'bg-black/10 text-current'
                : isDark
                  ? 'bg-slate-800 text-slate-300'
                  : 'bg-slate-100 text-slate-700'
            }`}
          >
            {badge}
          </span>
        )}
        <span className="text-[11px] font-bold opacity-80">{isActive ? '▲' : '▼'}</span>
      </span>
    </button>
  );
};

export function VerticalStepTabs<T extends string = string>({
  items,
  activeId,
  onChange,
  variant = 'light',
  accent = 'red',
  allowCollapse = true,
  className = '',
}: VerticalStepTabsProps<T>) {
  const styles = ACCENT_STYLES[accent];
  const isDark = variant === 'dark';

  return (
    <div className={`space-y-2.5 ${className}`}>
      {items.map((item, idx) => {
        const isActive = activeId === item.id;
        const Icon = item.icon;
        const stepNumber = idx + 1;

        const buttonClass = isActive
          ? isDark
            ? styles.darkActive
            : styles.lightActive
          : isDark
            ? 'bg-slate-900 border-slate-700/80 text-slate-200 hover:bg-slate-800/90'
            : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50';

        const badgeClass = isActive
          ? isDark
            ? styles.darkBadge
            : styles.lightBadge
          : isDark
            ? 'bg-slate-800 text-slate-300 border border-slate-700'
            : 'bg-slate-200 text-slate-700';

        return (
          <div key={item.id} className="space-y-2">
            <button
              type="button"
              onClick={() => {
                if (isActive && allowCollapse) {
                  onChange(null);
                } else {
                  onChange(item.id);
                }
              }}
              aria-expanded={isActive}
              className={`w-full px-3.5 py-3 rounded-xl border flex items-center justify-between gap-2.5 text-left transition-all cursor-pointer ${buttonClass}`}
            >
              <span className="flex items-center gap-2.5 min-w-0 flex-1">
                <span
                  className={`w-6 h-6 rounded-full text-[11px] font-black flex items-center justify-center shrink-0 ${badgeClass}`}
                >
                  {stepNumber}
                </span>
                {Icon && <Icon className="w-4 h-4 shrink-0" />}
                <span className="min-w-0 flex-1">
                  <span className="block text-xs sm:text-sm font-extrabold leading-snug break-words">
                    {item.label}
                  </span>
                  {item.subtitle && (
                    <span
                      className={`block text-[11px] font-medium leading-tight mt-0.5 ${
                        isActive
                          ? isDark
                            ? 'text-slate-300'
                            : 'opacity-80'
                          : isDark
                            ? 'text-slate-400'
                            : 'text-slate-500'
                      }`}
                    >
                      {item.subtitle}
                    </span>
                  )}
                </span>
              </span>

              <span className="flex items-center gap-2 shrink-0">
                {item.badge !== undefined && item.badge !== null && item.badge !== '' && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                      isActive
                        ? isDark
                          ? 'bg-white/15 text-white'
                          : 'bg-black/10 text-current'
                        : isDark
                          ? 'bg-slate-800 text-slate-300'
                          : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
                <span className="text-[11px] font-bold opacity-80">{isActive ? '▲' : '▼'}</span>
              </span>
            </button>

            {isActive && (
              <div
                className={`rounded-xl border p-3 sm:p-4 animate-in fade-in duration-150 ${
                  isDark
                    ? 'bg-slate-900/70 border-slate-700/80 text-slate-100'
                    : 'bg-white border-slate-200 text-slate-900 shadow-2xs'
                }`}
              >
                {item.renderContent()}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
