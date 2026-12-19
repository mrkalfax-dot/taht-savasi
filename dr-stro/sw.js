// Dr. Stro service worker: the game opens offline after the first visit.
// Own files: network first so updates arrive, the cache when offline. Libraries and the hand model: cache first, they never change for a pinned version.
const V = 'drstro-v22';
const SHELL = ['./', './index.html', './style.css', './app.js', './logo.svg', './icon-180.png', './manifest.webmanifest', './lib/three.module.min.js'];
const LIBS = /^https:\/\/(cdn\.jsdelivr\.net|unpkg\.com|storage\.googleapis\.com)\//;
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('drstro-') && k !== V && k !== 'drstro-libs').map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = r.url;
  if (LIBS.test(u)) {
    e.respondWith(caches.open('drstro-libs').then(async c => {
      const hit = await c.match(r); if (hit) return hit;
      const res = await fetch(r); if (res && (res.ok || res.type === 'opaque')) c.put(r, res.clone()); return res;
    }));
    return;
  }
  if (new URL(u).origin !== location.origin) return;
  e.respondWith(fetch(r).then(res => { if (res && res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); } return res; })
    .catch(() => caches.open(V).then(c => c.match(r, { ignoreSearch: true })).then(h => h || caches.match('./index.html'))));
});
