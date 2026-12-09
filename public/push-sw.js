// Loaded into the app's service worker (workbox importScripts). Shows cooking-timer notifications.
self.addEventListener('push', (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) { d = { body: event.data && event.data.text() }; }
  event.waitUntil((async () => {
    // If the app is open on screen it is already ringing: show the notification silently and clear it.
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const onScreen = wins.some((w) => w.visibilityState === 'visible');
    await self.registration.showNotification(d.title || 'Kitchen Stock', {
    body: d.body || 'Timer is up',
    tag: d.tag || 'timer',
    renotify: true,
    requireInteraction: true,
    vibrate: [400, 150, 400, 150, 400],
    icon: 'icon-192.png',
    badge: 'badge-96.png',
    data: { url: d.url || '/KitchenStock/#/plan' },
      silent: onScreen,
    });
    if (onScreen) {
      const shown = await self.registration.getNotifications({ tag: d.tag || 'timer' });
      shown.forEach((n) => n.close());
    }
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || '/KitchenStock/', self.location.origin).href;
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const open = wins.find((w) => w.url.startsWith(self.location.origin + '/KitchenStock'));
    if (open) return open.focus();
    return self.clients.openWindow(url);
  })());
});
