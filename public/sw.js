/*
 * Daylo service worker: makes the app open offline and delivers reminder notifications.
 * - Pages and app data requests: network first, falling back to the last copy seen.
 * - Hashed build assets (/_next/static), narration clips (/voice, named by a hash of their text) and sounds: cache first.
 * - /api is never cached.
 */
const VERSION = 'daylo-v2-4';
const SHELL = [
  '/',
  '/upcoming',
  '/calendar',
  '/inbox',
  '/focus',
  '/meditate',
  '/breathe',
  '/habits',
  '/review',
  '/settings',
  // Short UI sounds (chime, tick, reminder, bowl, breathing cues): small, so they work offline from the start.
  '/sounds/ui/chime.mp3',
  '/sounds/ui/tick.mp3',
  '/sounds/ui/notify.mp3',
  '/sounds/ui/bowl.mp3',
  '/sounds/ui/breath-in.mp3',
  '/sounds/ui/breath-out.mp3',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => Promise.allSettled(SHELL.map((url) => cache.add(url))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== VERSION).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

async function networkFirst(request, fallbackUrl) {
  const cache = await caches.open(VERSION);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch (error) {
    const cached = (await cache.match(request)) || (fallbackUrl && (await cache.match(fallbackUrl)));
    if (cached) return cached;
    throw error;
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(VERSION);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  if (
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.startsWith('/voice/') ||
    url.pathname.startsWith('/sounds/') ||
    url.pathname.startsWith('/icon') ||
    url.pathname === '/apple-icon'
  ) {
    event.respondWith(cacheFirst(request));
  } else if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request, '/'));
  } else {
    event.respondWith(networkFirst(request));
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      const open = clients.find((client) => 'focus' in client);
      return open ? open.focus() : self.clients.openWindow('/');
    }),
  );
});
