import React, { useMemo, useState } from 'react';
import { Bell, CheckCircle2, Filter, X, Clock } from 'lucide-react';
import { ArticleDetail } from '../../types';

const GENERIC_SOURCE_NAMES = new Set([
  'बीएनडब्ल्यू न्यूज़ डेस्क',
  'न्यूज़ रूम डैशबोर्ड',
  'मूल समाचार वेबसाइट',
  'RSS / बाह्य समाचार स्रोत',
]);

function isRssStory(art: Partial<ArticleDetail>): boolean {
  return Boolean(
    art.sourceUrl ||
      art.sourceFeedUrl ||
      (art.sourceName && art.sourceName.trim().length > 0) ||
      (art.sourceAttribution && art.sourceAttribution.includes('वायर')) ||
      (art.authorRole && art.authorRole.includes('वायर'))
  );
}

function getStoryChannelLabel(art: Partial<ArticleDetail>): string {
  if (!isRssStory(art)) {
    const raw = (art.authorName || '').trim();
    if (!raw || raw === 'राजेश पटेल' || raw === 'अज्ञात') return 'न्यूज़ रूम डैशबोर्ड';
    return raw;
  }
  const explicit = (art.sourceName || '').trim();
  if (explicit && !GENERIC_SOURCE_NAMES.has(explicit)) return explicit;
  const rawUrl = art.sourceUrl || art.sourceFeedUrl || '';
  if (rawUrl) {
    try {
      const host = new URL(rawUrl).hostname.replace(/^www\./i, '');
      if (host.includes('naidunia')) return 'नई दुनिया';
      if (host.includes('bhaskar')) return 'दैनिक भास्कर';
      if (host.includes('patrika')) return 'पत्रिका';
      if (host.includes('amarujala')) return 'अमर उजाला';
      if (host.includes('jagran')) return 'दैनिक जागरण';
      if (host.includes('livehindustan')) return 'हिन्दुस्तान';
      return host;
    } catch {
      // ignore
    }
  }
  return 'वेब समाचार स्रोत';
}

const MAX_REVIEW_AGE_MS = 48 * 60 * 60 * 1000;

interface EditorialAlertModalProps {
  isOpen: boolean;
  isAdminForQueue: boolean;
  pendingStories: ArticleDetail[];
  inAppNotifications: any[];
  onClose: () => void;
  onOpenArticle: (articleId: string) => void;
  onOpenReviewItem: (articleId: string) => void;
}

function getStoryTimestamp(story: Partial<ArticleDetail>): number {
  const raw = story.createdAt || story.updatedAt || story.publishedAt || '';
  const ts = raw ? Date.parse(String(raw)) : NaN;
  return Number.isFinite(ts) ? ts : Date.now();
}

export const EditorialAlertModal: React.FC<EditorialAlertModalProps> = ({
  isOpen,
  isAdminForQueue,
  pendingStories,
  inAppNotifications,
  onClose,
  onOpenArticle,
  onOpenReviewItem,
}) => {
  const [stateFilter, setStateFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [channelFilter, setChannelFilter] = useState('ALL');

  // Strict 48-hour auto-expiry + newest-first sorting (नई खबर ऊपर, पुरानी नीचे)
  const freshSortedPending = useMemo(() => {
    const now = Date.now();
    return [...(pendingStories || [])]
      .filter((story) => {
        const ts = getStoryTimestamp(story);
        return now - ts <= MAX_REVIEW_AGE_MS;
      })
      .sort((a, b) => getStoryTimestamp(b) - getStoryTimestamp(a));
  }, [pendingStories]);

  const expiredCount = Math.max(0, (pendingStories?.length || 0) - freshSortedPending.length);

  const filterOptions = useMemo(() => {
    const stateCounts = new Map<string, number>();
    const catCounts = new Map<string, number>();
    const chCounts = new Map<string, number>();

    freshSortedPending.forEach((s) => {
      const st = (s.stateName || 'मध्य प्रदेश').trim();
      const cat = (s.categoryName || 'टॉप न्यूज़').trim();
      const ch = getStoryChannelLabel(s);
      stateCounts.set(st, (stateCounts.get(st) || 0) + 1);
      catCounts.set(cat, (catCounts.get(cat) || 0) + 1);
      chCounts.set(ch, (chCounts.get(ch) || 0) + 1);
    });

    return {
      states: Array.from(stateCounts.entries()).sort((a, b) => b[1] - a[1]),
      categories: Array.from(catCounts.entries()).sort((a, b) => b[1] - a[1]),
      channels: Array.from(chCounts.entries()).sort((a, b) => b[1] - a[1]),
    };
  }, [freshSortedPending]);

  const visiblePending = useMemo(() => {
    return freshSortedPending.filter((s) => {
      const st = (s.stateName || 'मध्य प्रदेश').trim();
      const cat = (s.categoryName || 'टॉप न्यूज़').trim();
      const ch = getStoryChannelLabel(s);
      if (stateFilter !== 'ALL' && st !== stateFilter) return false;
      if (categoryFilter !== 'ALL' && cat !== categoryFilter) return false;
      if (channelFilter !== 'ALL' && ch !== channelFilter) return false;
      return true;
    });
  }, [freshSortedPending, stateFilter, categoryFilter, channelFilter]);

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-slate-200 flex flex-col max-h-[88vh]"
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-red-600 to-red-800 text-white p-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-white/20 rounded-lg">
              <Bell className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-base">
                {isAdminForQueue ? 'संपादकीय अलर्ट व लाइव सूचनाएं' : 'ताज़ा समाचार सूचनाएं व अलर्ट'}
              </h3>
              <p className="text-xs text-red-100">
                {isAdminForQueue
                  ? `${freshSortedPending.length} समीक्षा प्रतीक्षारत (पिछले 48 घंटे) • ${inAppNotifications.length} लाइव सूचनाएं`
                  : `${inAppNotifications.length} ताज़ा अपडेट्स उपलब्ध`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-white/80 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="बंद करें"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Top Filter Bar (Admin Only: State / Category / Channel + 48h Notice) */}
        {isAdminForQueue && freshSortedPending.length > 0 && (
          <div className="bg-slate-50 border-b border-slate-200 p-3 space-y-2 shrink-0 text-xs">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1 font-bold text-slate-700 text-[11px]">
                <Filter className="w-3.5 h-3.5 text-red-600" />
                फ़िल्टर करें (नई खबर सबसे ऊपर):
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">
                <Clock className="w-3 h-3" />
                48 घंटे में पुरानी खबरें स्वतः हट जाती हैं{expiredCount > 0 ? ` (${expiredCount} हटीं)` : ''}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select
                value={stateFilter}
                onChange={(e) => setStateFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 font-bold text-[11px] outline-none focus:border-red-500 cursor-pointer"
              >
                <option value="ALL">सभी राज्य ({freshSortedPending.length})</option>
                {filterOptions.states.map(([name, cnt]) => (
                  <option key={name} value={name}>
                    {name} ({cnt})
                  </option>
                ))}
              </select>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 font-bold text-[11px] outline-none focus:border-red-500 cursor-pointer"
              >
                <option value="ALL">सभी श्रेणियां ({freshSortedPending.length})</option>
                {filterOptions.categories.map(([name, cnt]) => (
                  <option key={name} value={name}>
                    {name} ({cnt})
                  </option>
                ))}
              </select>

              <select
                value={channelFilter}
                onChange={(e) => setChannelFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 font-bold text-[11px] outline-none focus:border-red-500 cursor-pointer"
              >
                <option value="ALL">सभी चैनल / स्रोत ({freshSortedPending.length})</option>
                {filterOptions.channels.map(([name, cnt]) => (
                  <option key={name} value={name}>
                    {name} ({cnt})
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Body */}
        <div className="p-4 flex-1 min-h-0 overflow-y-auto space-y-3">
          {inAppNotifications.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-black text-slate-500 uppercase tracking-wider">
                लाइव समाचार व फॉलो-अप सूचनाएं
              </p>
              {inAppNotifications.slice(0, 12).map((notif) => (
                <div
                  key={notif.id}
                  onClick={() => {
                    if (notif.articleId) onOpenArticle(notif.articleId);
                    onClose();
                  }}
                  className="p-3 rounded-xl border border-amber-200 bg-amber-50/60 hover:bg-amber-100/60 cursor-pointer space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="font-black text-[#ED1727]">
                      {notif.type === 'FOLLOW_UP_TARGET' ? '📌 फॉलो-अप टारगेट' : '🔔 ब्रेकिंग अलर्ट'}
                      {notif.districtName ? ` • ${notif.districtName}` : ''}
                    </span>
                    <span className="text-slate-500">
                      {notif.createdAt
                        ? new Date(notif.createdAt).toLocaleTimeString('hi-IN', { hour: '2-digit', minute: '2-digit' })
                        : ''}
                    </span>
                  </div>
                  <h4 className="text-xs font-extrabold text-slate-900">{notif.title}</h4>
                  {notif.message && notif.message !== notif.title && (
                    <p className="text-[11px] text-slate-600 line-clamp-2">{notif.message}</p>
                  )}
                </div>
              ))}
            </div>
          )}

          {isAdminForQueue && visiblePending.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <p className="text-[11px] font-black text-slate-500">
                समीक्षा कतार ({visiblePending.length})
              </p>
              {visiblePending.map((story) => {
                const chLabel = getStoryChannelLabel(story);
                return (
                  <div
                    key={story.id}
                    onClick={() => onOpenReviewItem(story.id)}
                    className="p-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-indigo-50/50 hover:border-indigo-300 transition-all flex items-start justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-100 text-red-700">
                          {(() => {
  const cleanDist = story.districtName && !/^(auto|none|null)$/i.test(String(story.districtName).trim()) ? story.districtName : '';
  return cleanDist || story.stateName || 'मध्य प्रदेश';
})()}
                        </span>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700">
                          {story.categoryName || 'टॉप न्यूज़'}
                        </span>
                        <span className="text-[10px] text-slate-500 font-semibold">
                          स्रोत: {chLabel}
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-slate-900 line-clamp-2 leading-tight">
                        {story.title}
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenReviewItem(story.id);
                      }}
                      className="shrink-0 text-[11px] font-bold px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition-colors cursor-pointer whitespace-nowrap"
                    >
                      समीक्षा कतार
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {inAppNotifications.length === 0 && (!isAdminForQueue || visiblePending.length === 0) && (
            <div className="py-8 text-center text-slate-500">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
              <p className="font-medium text-sm">चयनित फ़िल्टर में कोई नई सूचना लंबित नहीं है</p>
              <p className="text-xs text-slate-400">ताज़ा खबरें व अलर्ट यहाँ तुरंत दिखाई देंगे।</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-50 p-3.5 border-t border-slate-200 flex items-center justify-between gap-2 shrink-0">
          <span className="text-xs font-semibold text-slate-600">
            {isAdminForQueue ? (
              <>
                दिख रहीं: <span className="text-red-600 font-bold">{visiblePending.length}</span> / {freshSortedPending.length}
              </>
            ) : (
              <>
                कुल सूचनाएं: <span className="text-red-600 font-bold">{inAppNotifications.length}</span>
              </>
            )}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold hover:bg-red-700 transition-colors shadow-xs cursor-pointer"
          >
            बंद करें
          </button>
        </div>
      </div>
    </div>
  );
};
