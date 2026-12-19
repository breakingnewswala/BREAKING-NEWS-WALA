import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown, MapPin, Search, X } from 'lucide-react';
import {
  getDistrictEnglishKey,
  matchesDistrictQuery,
  sortDistrictsForDisplay,
} from '../../utils/locationUtils';

interface DistrictSelectProps {
  value: string;
  onChange: (districtName: string) => void;
  districts: string[];
  includeStateOnlyOption?: boolean;
  stateOnlyLabel?: string;
  stateOnlyValue?: string;
  placeholder?: string;
  className?: string;
}

/**
 * Keyboard & Mobile-Friendly Searchable District Picker:
 * - Pins भोपाल, इंदौर, ग्वालियर, जबलपुर strictly at top (1–4)
 * - Remaining districts strictly sorted A–Z
 * - Pressing any English letter (e.g. "J" -> जबलपुर, "A" -> अशोकनगर, "P" -> पन्ना)
 *   OR typing Hindi characters filters instantly on both desktop & mobile.
 */
export const DistrictSelect: React.FC<DistrictSelectProps> = ({
  value,
  onChange,
  districts,
  includeStateOnlyOption = true,
  stateOnlyLabel = 'कोई नहीं — केवल राज्य स्तर',
  stateOnlyValue = 'NONE',
  placeholder = 'ज़िला चुनें या अक्षर दबाएं...',
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightIndex, setHighlightIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const sortedDistricts = useMemo(() => {
    const unique = Array.from(new Set(districts.filter(Boolean)));
    return sortDistrictsForDisplay(unique);
  }, [districts]);

  const filteredDistricts = useMemo(() => {
    if (!query.trim()) return sortedDistricts;
    return sortedDistricts.filter((d) => matchesDistrictQuery(d, query));
  }, [sortedDistricts, query]);

  const optionsList = useMemo(() => {
    const base: Array<{ value: string; label: string; sub?: string }> = [];
    if (includeStateOnlyOption && !query.trim()) {
      base.push({ value: stateOnlyValue, label: stateOnlyLabel });
    }
    filteredDistricts.forEach((d) => {
      base.push({ value: d, label: d, sub: getDistrictEnglishKey(d) });
    });
    return base;
  }, [filteredDistricts, includeStateOnlyOption, query, stateOnlyLabel, stateOnlyValue]);

  useEffect(() => {
    setHighlightIndex(0);
  }, [query, isOpen]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const displayLabel =
    !value || value === stateOnlyValue ? stateOnlyLabel : value;

  const handleSelect = (val: string) => {
    onChange(val);
    setQuery('');
    setIsOpen(false);
  };

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      setQuery(e.key);
      setIsOpen(true);
      setTimeout(() => inputRef.current?.focus(), 0);
    } else if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setIsOpen(true);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIndex((i) => Math.min(optionsList.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIndex((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (optionsList[highlightIndex]) {
        handleSelect(optionsList[highlightIndex].value);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
      setQuery('');
    }
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => {
          setIsOpen((prev) => !prev);
          if (!isOpen) setTimeout(() => inputRef.current?.focus(), 0);
        }}
        onKeyDown={handleTriggerKeyDown}
        className="w-full text-xs p-2 border border-slate-300 rounded-lg bg-white flex items-center justify-between gap-2 text-left hover:border-blue-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500 cursor-pointer"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <span className="flex items-center gap-1.5 truncate text-slate-800 font-medium">
          <MapPin className="w-3.5 h-3.5 text-red-500 shrink-0" />
          <span className="truncate">{displayLabel}</span>
        </span>
        <ChevronDown className={`w-3.5 h-3.5 text-slate-500 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute z-50 left-0 right-0 mt-1 bg-white border border-slate-300 rounded-xl shadow-xl overflow-hidden">
          <div className="p-2 border-b border-slate-100 bg-slate-50 flex items-center gap-1.5">
            <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder={placeholder}
              className="w-full text-xs bg-transparent outline-hidden text-slate-900 placeholder:text-slate-400"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="खोज साफ़ करें"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <ul role="listbox" className="max-h-60 overflow-y-auto py-1">
            {optionsList.length === 0 ? (
              <li className="px-3 py-2 text-xs text-slate-500 text-center">
                कोई ज़िला नहीं मिला
              </li>
            ) : (
              optionsList.map((opt, idx) => {
                const isSelected = value === opt.value || (!value && opt.value === stateOnlyValue);
                const isHighlighted = idx === highlightIndex;
                return (
                  <li
                    key={opt.value}
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setHighlightIndex(idx)}
                    onClick={() => handleSelect(opt.value)}
                    className={`px-3 py-1.5 text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-blue-600 text-white font-bold'
                        : isHighlighted
                        ? 'bg-blue-50 text-blue-900 font-semibold'
                        : 'text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {opt.sub && (
                      <span
                        className={`text-[10px] font-medium shrink-0 ${
                          isSelected ? 'text-blue-100' : 'text-slate-400'
                        }`}
                      >
                        {opt.sub}
                      </span>
                    )}
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
};
