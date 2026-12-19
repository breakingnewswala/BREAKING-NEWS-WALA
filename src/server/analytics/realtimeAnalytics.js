/**
 * BREAKING NEWS WALA (ब्रेकिंग न्यूज़ वाला)
 * Real-Time Audience, Device/Platform, Segment, Category & Article Analytics Engine
 * Automatically snapshots to Firestore so counts survive deploys/restarts.
 */

const ACTIVE_WINDOW_MS = 5 * 60 * 1000; // 5 minutes live presence window
const PERSIST_DEBOUNCE_MS = 30 * 1000; // flush to Firestore at most every 30s

class RealtimeAnalyticsEngine {
  constructor() {
    this.activeSessions = new Map(); // sessionId -> { platform, segment, lastSeen }
    this.totalPageViews = 0;
    this.platformViews = {
      WEB_DESKTOP: 0,
      MOBILE_WEB: 0,
      PWA_APP: 0,
      ANDROID_APK: 0,
    };
    this.segmentViews = new Map(); // segment -> count
    this.categoryViews = new Map(); // category -> count
    this.articleViews = new Map(); // articleId -> { id, title, category, district, views, lastViewedAt }
    this.recentEvents = []; // newest first, max 40
    this._hydrated = false;
    this._persistTimer = null;
  }

  _normalizePlatform(raw = '') {
    const p = String(raw || '').toUpperCase().trim();
    if (p === 'ANDROID_APK' || p === 'APK' || p === 'ANDROID') return 'ANDROID_APK';
    if (p === 'PWA_APP' || p === 'PWA') return 'PWA_APP';
    if (p === 'MOBILE_WEB' || p === 'MOBILE') return 'MOBILE_WEB';
    return 'WEB_DESKTOP';
  }

  async hydrate(adapter) {
    if (this._hydrated) return;
    this._hydrated = true;
    try {
      const firestore = adapter?.firestore;
      if (!firestore || typeof firestore.collection !== 'function') return;
      const snap = await firestore.collection('appSettings').doc('realtime_analytics_summary').get();
      const data = snap?.exists ? snap.data() : null;
      if (!data) return;
      this.totalPageViews = Number(data.totalPageViews || 0);
      if (data.platformViews && typeof data.platformViews === 'object') {
        for (const k of Object.keys(this.platformViews)) {
          this.platformViews[k] = Number(data.platformViews[k] || 0);
        }
      }
      if (data.segmentViews && typeof data.segmentViews === 'object') {
        for (const [k, v] of Object.entries(data.segmentViews)) {
          this.segmentViews.set(k, Number(v || 0));
        }
      }
      if (data.categoryViews && typeof data.categoryViews === 'object') {
        for (const [k, v] of Object.entries(data.categoryViews)) {
          this.categoryViews.set(k, Number(v || 0));
        }
      }
      if (Array.isArray(data.topArticles)) {
        for (const art of data.topArticles) {
          if (art?.id) this.articleViews.set(art.id, art);
        }
      }
    } catch {
      // non-fatal
    }
  }

  _schedulePersist(adapter) {
    if (this._persistTimer) return;
    this._persistTimer = setTimeout(async () => {
      this._persistTimer = null;
      try {
        const firestore = adapter?.firestore;
        if (!firestore || typeof firestore.collection !== 'function') return;
        const summary = this.getSnapshot();
        await firestore.collection('appSettings').doc('realtime_analytics_summary').set({
          totalPageViews: summary.totalPageViews,
          platformViews: summary.platformViews,
          segmentViews: Object.fromEntries(this.segmentViews.entries()),
          categoryViews: Object.fromEntries(this.categoryViews.entries()),
          topArticles: summary.topArticles.slice(0, 50),
          updatedAt: new Date().toISOString(),
        }, { merge: true });
      } catch {
        // non-fatal
      }
    }, PERSIST_DEBOUNCE_MS);
    if (typeof this._persistTimer.unref === 'function') {
      this._persistTimer.unref();
    }
  }

  track(payload = {}, adapter = null) {
    const now = Date.now();
    const sessionId = String(payload.sessionId || `anon-${now}`).slice(0, 64);
    const platform = this._normalizePlatform(payload.platform);
    const segment = String(payload.segment || 'home').slice(0, 40).toLowerCase();
    const category = String(payload.category || '').trim().slice(0, 60);
    const articleId = String(payload.articleId || '').trim().slice(0, 120);
    const articleTitle = String(payload.articleTitle || '').trim().slice(0, 140);
    const district = String(payload.district || '').trim().slice(0, 60);
    const eventType = String(payload.eventType || 'page_view').toLowerCase();

    // Update live session presence
    this.activeSessions.set(sessionId, { platform, segment, lastSeen: now });

    // Only increment view counters on non-heartbeat events
    if (eventType !== 'heartbeat') {
      this.totalPageViews += 1;
      this.platformViews[platform] = (this.platformViews[platform] || 0) + 1;
      this.segmentViews.set(segment, (this.segmentViews.get(segment) || 0) + 1);

      if (category) {
        this.categoryViews.set(category, (this.categoryViews.get(category) || 0) + 1);
      }

      if (articleId) {
        const existing = this.articleViews.get(articleId) || {
          id: articleId,
          title: articleTitle || articleId,
          category: category || 'सामान्य',
          district: district || '',
          views: 0,
          lastViewedAt: new Date(now).toISOString(),
        };
        existing.views += 1;
        if (articleTitle) existing.title = articleTitle;
        if (category) existing.category = category;
        if (district) existing.district = district;
        existing.lastViewedAt = new Date(now).toISOString();
        this.articleViews.set(articleId, existing);
      }

      this.recentEvents.unshift({
        id: `evt-${now}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date(now).toISOString(),
        platform,
        segment,
        category,
        articleTitle: articleTitle || '',
        district,
      });
      if (this.recentEvents.length > 40) this.recentEvents.length = 40;

      if (adapter) this._schedulePersist(adapter);
    }

    return { ok: true, activeUsers: this.getActiveUsersBreakdown().total };
  }

  getActiveUsersBreakdown() {
    const cutoff = Date.now() - ACTIVE_WINDOW_MS;
    const byPlatform = {
      WEB_DESKTOP: 0,
      MOBILE_WEB: 0,
      PWA_APP: 0,
      ANDROID_APK: 0,
    };
    let total = 0;
    for (const [sid, info] of this.activeSessions.entries()) {
      if (info.lastSeen < cutoff) {
        this.activeSessions.delete(sid);
        continue;
      }
      total += 1;
      byPlatform[info.platform] = (byPlatform[info.platform] || 0) + 1;
    }
    return { total, byPlatform };
  }

  getSnapshot() {
    const active = this.getActiveUsersBreakdown();
    const topSegments = Array.from(this.segmentViews.entries())
      .map(([segment, views]) => ({ segment, views }))
      .sort((a, b) => b.views - a.views)
      .slice(0, 12);

    const topCategories = Array.from(this.categoryViews.entries())
      .map(([category, views]) => ({ category, views }))
      .sort((a, b) => b.views - a.views)
      .slice(0, 15);

    const topArticles = Array.from(this.articleViews.values())
      .sort((a, b) => b.views - a.views)
      .slice(0, 20);

    return {
      activeUsers: active.total,
      activeByPlatform: active.byPlatform,
      totalPageViews: this.totalPageViews,
      platformViews: { ...this.platformViews },
      topSegments,
      topCategories,
      topArticles,
      recentEvents: this.recentEvents.slice(0, 25),
      generatedAt: new Date().toISOString(),
    };
  }
}

export const realtimeAnalytics = new RealtimeAnalyticsEngine();
