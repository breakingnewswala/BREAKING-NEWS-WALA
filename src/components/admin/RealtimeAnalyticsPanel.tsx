import React, { useEffect, useState, useCallback } from 'react';
import {
  Activity,
  Monitor,
  Smartphone,
  DownloadCloud,
  Cpu,
  RefreshCw,
  FileText,
  Layers,
  Tag,
  Radio,
} from 'lucide-react';
import { getStoredAccessToken } from '../../services/apiClient';

interface RealtimeSnapshot {
  activeUsers: number;
  activeByPlatform: Record<string, number>;
  totalPageViews: number;
  platformViews: Record<string, number>;
  topSegments: Array<{ segment: string; views: number }>;
  topCategories: Array<{ category: string; views: number }>;
  topArticles: Array<{ id: string; title: string; category: string; district?: string; views: number; lastViewedAt?: string }>;
  recentEvents: Array<{ id: string; timestamp: string; platform: string; segment: string; category?: string; articleTitle?: string; district?: string }>;
  generatedAt: string;
}

const PLATFORM_LABELS: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  WEB_DESKTOP: { label: 'वेब डेस्कटॉप', color: 'bg-blue-600', icon: <Monitor className="w-3.5 h-3.5" /> },
  MOBILE_WEB: { label: 'मोबाइल वेब ब्राउज़र', color: 'bg-emerald-600', icon: <Smartphone className="w-3.5 h-3.5" /> },
  PWA_APP: { label: 'इंस्टॉल्ड वेब ऐप (PWA)', color: 'bg-purple-600', icon: <DownloadCloud className="w-3.5 h-3.5" /> },
  ANDROID_APK: { label: 'Android ऐप / APK', color: 'bg-amber-500', icon: <Cpu className="w-3.5 h-3.5" /> },
};

const SEGMENT_LABELS: Record<string, string> = {
  home: 'होम फ़ीड',
  taza: 'ताज़ा खबरें',
  video: 'वीडियो रील्स',
  'video-feed': 'वीडियो रील्स',
  epaper: 'डिजिटल ई-पेपर',
  subscription: 'सहयोग करें',
  article: 'खबर विवरण',
  search: 'खोज',
  profile: 'प्रोफ़ाइल',
  admin: 'एडमिन डेस्क',
};

export const RealtimeAnalyticsPanel: React.FC = () => {
  const [data, setData] = useState<RealtimeSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchSnapshot = useCallback(async () => {
    try {
      const token = getStoredAccessToken();
      const res = await fetch('/api/v1/admin/analytics/realtime', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || 'रियल-टाइम एनालिटिक्स लोड नहीं हो सका।');
      }
      setData(json.data);
      setError(null);
    } catch (err: any) {
      setError(err?.message || 'कनेक्शन त्रुटि');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSnapshot();
    const timer = window.setInterval(fetchSnapshot, 15000);
    return () => window.clearInterval(timer);
  }, [fetchSnapshot]);

  const totalPlatformViews = Object.values(data?.platformViews || {}).reduce((s, v) => s + Number(v || 0), 0);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 sm:p-5 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-red-600 text-white flex items-center justify-center shrink-0">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-black text-slate-900 flex items-center gap-2">
              रियल-टाइम लाइव वेबसाइट एनालिटिक्स
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-black">
                <Radio className="w-3 h-3 animate-pulse" />
                LIVE
              </span>
            </h3>
            <p className="text-[11px] text-slate-500">
              वेब यूज़र, मोबाइल वेब, इंस्टॉल्ड PWA ऐप, Android APK, टॉप खबरें, सेगमेंट व कैटेगरी (हर 15 सेकंड में ऑटो-अपडेट)
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={fetchSnapshot}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>रिफ़्रेश करें</span>
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
          {error}
        </div>
      )}

      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="p-3.5 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white shadow-xs">
          <span className="text-[10px] font-bold text-emerald-100 block">अभी लाइव पाठक (5 मिनट)</span>
          <span className="text-2xl font-black block mt-0.5">{data?.activeUsers ?? 0}</span>
        </div>
        <div className="p-3.5 rounded-xl bg-slate-900 text-white shadow-xs">
          <span className="text-[10px] font-bold text-slate-300 block">कुल पेज व्यूज़</span>
          <span className="text-2xl font-black block mt-0.5">{(data?.totalPageViews ?? 0).toLocaleString('hi-IN')}</span>
        </div>
        {Object.entries(PLATFORM_LABELS).map(([key, meta]) => (
          <div key={key} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
              {meta.icon}
              <span className="truncate">{meta.label}</span>
            </span>
            <span className="text-xl font-black text-slate-900 block mt-0.5">
              {(data?.platformViews?.[key] ?? 0).toLocaleString('hi-IN')}
            </span>
            <span className="text-[10px] font-semibold text-emerald-700">
              लाइव: {data?.activeByPlatform?.[key] ?? 0}
            </span>
          </div>
        ))}
      </div>

      {/* Platform Distribution Bars */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
          <h4 className="text-xs font-black text-slate-800 flex items-center gap-1.5">
            <Monitor className="w-4 h-4 text-blue-600" />
            प्लेटफ़ॉर्म / डिवाइस विभाजन
          </h4>
          {Object.entries(PLATFORM_LABELS).map(([key, meta]) => {
            const count = data?.platformViews?.[key] ?? 0;
            const pct = totalPlatformViews > 0 ? Math.round((count / totalPlatformViews) * 100) : 0;
            return (
              <div key={key} className="space-y-1">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="text-slate-700">{meta.label}</span>
                  <span className="text-slate-900">{count} ({pct}%)</span>
                </div>
                <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                  <div className={`h-full rounded-full ${meta.color}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>

        {/* Top Segments */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
          <h4 className="text-xs font-black text-slate-800 flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-purple-600" />
            सबसे ज़्यादा देखे गए सेगमेंट
          </h4>
          {(data?.topSegments || []).length === 0 ? (
            <p className="text-[11px] text-slate-500">डेटा एकत्र किया जा रहा है...</p>
          ) : (
            (data?.topSegments || []).map((s) => (
              <div key={s.segment} className="flex items-center justify-between text-xs py-1 border-b border-slate-200/70 last:border-0">
                <span className="font-semibold text-slate-700">{SEGMENT_LABELS[s.segment] || s.segment}</span>
                <span className="font-black text-slate-900 bg-white px-2 py-0.5 rounded-full border border-slate-200">{s.views}</span>
              </div>
            ))
          )}
        </div>

        {/* Top Categories */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
          <h4 className="text-xs font-black text-slate-800 flex items-center gap-1.5">
            <Tag className="w-4 h-4 text-red-600" />
            सबसे लोकप्रिय श्रेणियाँ
          </h4>
          {(data?.topCategories || []).length === 0 ? (
            <p className="text-[11px] text-slate-500">श्रेणी व्यू अभी दर्ज हो रहे हैं...</p>
          ) : (
            (data?.topCategories || []).slice(0, 8).map((c) => (
              <div key={c.category} className="flex items-center justify-between text-xs py-1 border-b border-slate-200/70 last:border-0">
                <span className="font-semibold text-slate-700 truncate">{c.category}</span>
                <span className="font-black text-red-700 bg-red-50 px-2 py-0.5 rounded-full border border-red-200">{c.views}</span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Top Articles Table */}
      <div className="border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-2.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between">
          <h4 className="text-xs font-black text-slate-800 flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-amber-600" />
            सबसे ज़्यादा पढ़ी गई खबरें (Top Articles)
          </h4>
          <span className="text-[10px] font-bold text-slate-500">
            अपडेट: {data?.generatedAt ? new Date(data.generatedAt).toLocaleTimeString('hi-IN') : '—'}
          </span>
        </div>
        {(data?.topArticles || []).length === 0 ? (
          <p className="p-4 text-xs text-slate-500 text-center">जैसे ही पाठक खबरें खोलेंगे, यहाँ लाइव व्यू संख्या दिखाई देगी।</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {(data?.topArticles || []).slice(0, 12).map((art, i) => (
              <div key={art.id} className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs hover:bg-slate-50">
                <div className="min-w-0 flex items-center gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-slate-900 text-white text-[10px] font-black flex items-center justify-center shrink-0">
                    {i + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 truncate">{art.title}</p>
                    <p className="text-[10px] text-slate-500">{art.category}{art.district ? ` • ${art.district}` : ''}</p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-black shrink-0">
                  {art.views} व्यू
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
