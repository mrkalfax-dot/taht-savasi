/* Hatim Hesaplayıcı — internetsiz çalışma.
   Önce telefondaki kopya gösterilir, arkada yenisi alınır; bir sonraki açılışta güncel olur. */
var SURUM = 'hatim-v4';
var DOSYALAR = ['./', './index.html', './hesap.js', './manifest.webmanifest', './icon.svg',
  './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png', './favicon-32.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(SURUM).then(function (c) { return c.addAll(DOSYALAR.map(function (u) { return new Request(u, { cache: 'reload' }); })); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (adlar) {
    return Promise.all(adlar.filter(function (a) { return a.indexOf('hatim-') === 0 && a !== SURUM; })
      .map(function (a) { return caches.delete(a); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== self.location.origin) return;
  var anahtar = r.mode === 'navigate' ? './index.html' : r;
  e.respondWith(caches.open(SURUM).then(function (c) {
    return c.match(anahtar, { ignoreSearch: r.mode === 'navigate' }).then(function (eski) {
      var yeni = fetch(r, { cache: 'no-cache' }).then(function (cevap) {
        if (cevap && cevap.ok && cevap.type === 'basic' && !cevap.redirected) c.put(anahtar, cevap.clone());
        return cevap;
      }).catch(function () { return eski; });
      if (eski) { e.waitUntil(yeni.catch(function () {})); return eski; }
      return yeni;
    });
  }));
});
