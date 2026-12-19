// the game moved to https://mrkalfax-dot.github.io/dr-stro/ : this worker removes the old offline copy and steps aside
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.map(k => caches.delete(k)))).then(() => self.registration.unregister())); });
