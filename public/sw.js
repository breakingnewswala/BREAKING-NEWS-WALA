/**
 * BREAKING NEWS WALA (ब्रेकिंग न्यूज़ वाला)
 * Service Worker for Real-Time Push Alerts, Notification Sound & Fast Static Caching
 */

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let payload = {
    title: 'ब्रेकिंग न्यूज़ वाला (BNW)',
    body: 'ताज़ा खबर देखें।',
    district: '',
    url: '/',
    priority: 'breaking',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = {
        title: parsed.title || payload.title,
        body: parsed.body || parsed.message || payload.body,
        district: parsed.district || payload.district,
        url: parsed.url || '/',
        priority: parsed.priority || 'breaking',
      };
    } catch {
      payload.body = event.data.text() || payload.body;
    }
  }

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(payload.title, {
        body: `${payload.district ? `[${payload.district}] ` : ''}${payload.body}`,
        icon: '/brand/icon-192.png?v=6',
        badge: '/brand/icon-192.png?v=6',
        tag: `bnw-breaking-alert-${Date.now()}`,
        renotify: true,
        silent: false,
        vibrate: [200, 100, 200, 100, 260],
        requireInteraction: payload.priority === 'critical' || payload.priority === 'breaking',
        data: { url: payload.url },
      }),
      // Notify open PWA windows to play the live Breaking News chime immediately
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
        for (const client of clients) {
          client.postMessage({ type: 'BNW_PLAY_ALERT_SOUND', payload });
        }
      }),
    ])
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
