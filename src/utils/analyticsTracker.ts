/**
 * Lightweight client-side Real-Time Analytics Tracker
 * Automatically detects: WEB_DESKTOP, MOBILE_WEB, PWA_APP, ANDROID_APK
 */

export type BnwPlatform = 'WEB_DESKTOP' | 'MOBILE_WEB' | 'PWA_APP' | 'ANDROID_APK';

const SESSION_KEY = 'bnw_analytics_session_id';

export function getOrCreateSessionId(): string {
  try {
    let id = sessionStorage.getItem(SESSION_KEY);
    if (!id) {
      id = `s_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      sessionStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return `s_${Date.now()}`;
  }
}

export function detectClientPlatform(): BnwPlatform {
  if (typeof window === 'undefined') return 'WEB_DESKTOP';
  const ua = (navigator.userAgent || '').toLowerCase();
  const params = new URLSearchParams(window.location.search);

  // Native Android APK / WebView detection
  if (
    params.get('platform') === 'apk' ||
    ua.includes('bnwandroid') ||
    ua.includes('breakingnewswalaapp') ||
    (ua.includes('android') && ua.includes('; wv)'))
  ) {
    return 'ANDROID_APK';
  }

  // Installed PWA / Web App detection
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (window.navigator as any)?.standalone === true;
  if (isStandalone) {
    return 'PWA_APP';
  }

  // Mobile browser vs Desktop browser
  if (/android|iphone|ipad|ipod|mobile|opera mini|iemobile/i.test(ua)) {
    return 'MOBILE_WEB';
  }
  return 'WEB_DESKTOP';
}

export function trackAnalyticsEvent(payload: {
  eventType?: 'page_view' | 'article_view' | 'heartbeat';
  segment?: string;
  category?: string;
  articleId?: string;
  articleTitle?: string;
  district?: string;
}): void {
  if (typeof window === 'undefined') return;
  try {
    const body = JSON.stringify({
      sessionId: getOrCreateSessionId(),
      platform: detectClientPlatform(),
      eventType: payload.eventType || 'page_view',
      segment: payload.segment || 'home',
      category: payload.category || '',
      articleId: payload.articleId || '',
      articleTitle: payload.articleTitle || '',
      district: payload.district || '',
    });

    if (typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([body], { type: 'application/json' });
      navigator.sendBeacon('/api/v1/analytics/track', blob);
      return;
    }

    fetch('/api/v1/analytics/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // non-fatal
  }
}
