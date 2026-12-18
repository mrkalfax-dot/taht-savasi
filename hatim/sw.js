/* Hatim Hesaplayıcı — internetsiz çalışma.
   Önce telefondaki kopya gösterilir, arkada sunucudan yenisi alınır; bir sonraki açılışta güncel olur.
   Her dosya kendi adresiyle saklanır; bir dosya başka bir dosyanın yerine asla konmaz. */
var SURUM = 'hatim-v10';
var DOSYALAR = ['./', './index.html', './hesap.js', './manifest.webmanifest', './icon.svg',
  './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png', './favicon-32.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(SURUM).then(function (c) {
    return c.addAll(DOSYALAR.map(function (u) { return new Request(u, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (adlar) {
    return Promise.all(adlar.filter(function (a) { return a.indexOf('hatim-') === 0 && a !== SURUM; })
      .map(function (a) { return caches.delete(a); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET') return;
  var adres = new URL(r.url);
  if (adres.origin !== self.location.origin) return;
  var anahtar = adres.origin + adres.pathname; // ?... kısmı yok sayılır
  e.respondWith(caches.open(SURUM).then(function (c) {
    return c.match(anahtar).then(function (eski) {
      var yeni = fetch(anahtar, { cache: 'no-cache', credentials: 'same-origin' }).then(function (cevap) {
        if (cevap && cevap.ok && !cevap.redirected) c.put(anahtar, cevap.clone());
        return cevap;
      });
      if (eski) {
        e.waitUntil(yeni.catch(function () {}));
        return eski;
      }
      return yeni.catch(function () {
        if (r.mode === 'navigate') return c.match(new URL('./', self.location).href);
        return Response.error();
      });
    });
  }));
});
