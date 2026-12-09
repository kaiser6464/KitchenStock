// Loaded into the app's service worker (workbox importScripts). Shows cooking-timer notifications.
self.addEventListener('push', (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) { d = { body: event.data && event.data.text() }; }
  const tag = d.tag || 'timer';
  event.waitUntil((async () => {
    // If the app is open on screen it is already ringing: show the notification silently and clear it.
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const onScreen = wins.some((w) => w.visibilityState === 'visible');
    await self.registration.showNotification(d.title || 'Kitchen Stock', {
      body: d.body || 'Timer is up',
      tag,
      renotify: true,
      requireInteraction: true,
      silent: onScreen,
      vibrate: [400, 150, 400, 150, 400],
      icon: 'icon-192.png',
      badge: 'badge-96.png',
      data: { url: d.url || '/KitchenStock/#/plan' },
    });
    if (onScreen) (await self.registration.getNotifications({ tag })).forEach((n) => n.close());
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
