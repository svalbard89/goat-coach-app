/* Service worker: keeps the app opening with no signal. It stores the page shell, fonts and logos only, never anyone's signed-in data
   (that comes from the server; the page keeps its own last copy on the phone and clears it on Sign out). */
const CACHE_NAME = 'goat-life-member-v3 ' + self.registration.scope;   // the address is part of the name: other apps on this site keep their own copies
const ASSETS = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './icon-512-maskable.png', './apple-touch-icon.png',
  './assets/fonts/figtree.woff2', './assets/fonts/newsreader.woff2'];

self.addEventListener('install', (event) => {
  // one missing file must not stop the rest being saved, so each is added on its own
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => Promise.all(ASSETS.map((a) => cache.add(a).catch(() => {})))));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME && k.endsWith(' ' + self.registration.scope)).map((k) => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;   // sign-in and data calls go straight to the network
  event.respondWith((async () => {
    try {
      const res = await fetch(req);   // online: always the newest page, and keep a copy for next time offline
      if (res && res.ok) { const c = await caches.open(CACHE_NAME); c.put(req, res.clone()).catch(() => {}); }
      return res;
    } catch (e) {
      const hit = await caches.match(req, { ignoreSearch: true });
      if (hit) return hit;
      if (req.mode === 'navigate') return (await caches.match('./index.html')) || (await caches.match('./')) || Response.error();
      return Response.error();
    }
  })());
});

/* Evening reminder. The push carries no message at all, so nothing about anyone's training passes through Apple's or Google's servers;
   the one fixed line below is all a phone ever shows. It offers nothing and names no run, so it is right even on a day off sick. */
self.addEventListener('push', (event) => {
  event.waitUntil(self.registration.showNotification('Casan', { body: 'Anything to log today?', tag: 'larch-log', icon: './icon-192.png' }));
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((all) => {
    const open = all.find((c) => c.url.startsWith(self.registration.scope));
    return open ? open.focus() : self.clients.openWindow(self.registration.scope);
  }));
});
