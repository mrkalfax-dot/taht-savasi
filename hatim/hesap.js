/* Hatim Hesaplayıcı — hesap kuralları.
   Toplamı okuyan kişi sayısına böl; artanı seçilen sayıda kişi okur (seçilmezse artan kadar kişi 1 fazla okur).
   Toplam hiçbir zaman aşılmaz: kişi toplamdan fazlaysa toplam kadar kişi 1'er okur, gerisi okumaz. */
(function (kok) {
  'use strict';

  // Okunacaklar ve toplamları (kullanıcının verdiği sayılar; başka bir şey eklenmez).
  var HATIM = {
    sagir: [
      { ad: 'Salavat-ı Şerif', kisa: 'Salavat', toplam: 100 },
      { ad: "Yâ Bâkî Ente'l-Bâkî", kisa: 'Yâ Bâkî', toplam: 500 }
    ],
    kebir: [
      { ad: 'İhlas-ı Şerif', kisa: 'İhlas', toplam: 1001 },
      { ad: 'Salavat-ı Şerif', kisa: 'Salavat', toplam: 100 },
      { ad: 'İnşirah', kisa: 'İnşirah', toplam: 79, insirah: true }
    ]
  };

  var EN_FAZLA = 9999;

  // Artanı okuyacak kişi sayısı: 1 ile artan arasında. Seçilmemişse artan kadar kişi (her biri 1 fazla).
  function paylasanSayisi(artan, secim) {
    if (!(artan > 0)) return 0;
    var k = Math.floor(Number(secim));
    if (!(k >= 1)) return artan;
    return Math.min(k, artan);
  }

  // toplam'ı kisi kişiye böler. Herkes eşit kısmı okur; artanı paylasan kişi okur.
  // Dönen gruplar: çok okuyan grup önce. Toplam hiç aşılmaz, eksik de kalmaz.
  function bol(toplam, kisi, paylasan) {
    if (!(kisi > 0)) return { gruplar: [], okumayan: 0, artan: 0, paylasan: 0 };
    if (kisi > toplam) return { gruplar: [{ kisi: toplam, adet: 1 }], okumayan: kisi - toplam, artan: 0, paylasan: 0 };
    var taban = Math.floor(toplam / kisi), artan = toplam % kisi, g = [];
    var k = paylasanSayisi(artan, paylasan);
    if (k > 0) {
      var pay = Math.floor(artan / k), bir = artan % k;
      if (bir > 0) g.push({ kisi: bir, adet: taban + pay + 1 });
      g.push({ kisi: k - bir, adet: taban + pay });
    }
    if (kisi - k > 0) g.push({ kisi: kisi - k, adet: taban });
    return { gruplar: g, okumayan: 0, artan: artan, paylasan: k };
  }

  // Sayının dağıtma eki: 1'er, 2'şer, 6'şar, 9'ar, 10'ar, 100'er, 1000'er ...
  function ek(n) {
    var b = n % 10, o = Math.floor(n / 10) % 10;
    if (b) return ['', 'er', 'şer', 'er', 'er', 'er', 'şar', 'şer', 'er', 'ar'][b];
    if (o) return ['', 'ar', 'şer', 'ar', 'ar', 'şer', 'ar', 'er', 'er', 'ar'][o];
    return 'er'; // yüzer, biner
  }

  function adetYazi(kisi, adet) {
    return kisi === 1 ? adet + ' tane' : adet + "'" + ek(adet) + ' tane';
  }

  // Yazılan değeri temizler: yalnız rakam, baştaki sıfırlar atılır, en fazla 9999.
  function temizle(deger) {
    var d = String(deger == null ? '' : deger).replace(/[^0-9]/g, '').replace(/^0+(?=\d)/, '');
    if (d === '') return '';
    var n = Number(d.slice(0, 5));
    return String(Math.min(EN_FAZLA, n));
  }

  // Ekrana yazılacak sonucu üretir.
  // Dönen: { bos: true } ya da { kartlar: [{ ad, kisa, not, satirlar:[{kisi, metin}], uyari, artan, paylasan }] }
  // paylas: her zikir için ayrı, artanı kaç kişinin okuyacağı ({ Salavat: 3 } gibi). Verilmezse artan kadar kişi 1 fazla okur.
  function hesapla(tur, kisi, bilmeyen, paylas) {
    var liste = HATIM[tur];
    if (!liste) throw new Error('Bilinmeyen hatim türü');
    kisi = Number(kisi) || 0;
    bilmeyen = Number(bilmeyen) || 0;
    if (kisi < 1) return { bos: true, kartlar: [] };
    var kartlar = liste.map(function (z) {
      var kart = { ad: z.ad, kisa: z.kisa, not: '', satirlar: [], uyari: '', artan: 0, paylasan: 0 };
      var okuyan = kisi;
      if (z.insirah) {
        if (bilmeyen > kisi) {
          kart.uyari = "İnşirah'ı bilmeyen sayısı kişi sayısından fazla olamaz.";
          return kart;
        }
        okuyan = kisi - bilmeyen;
        if (bilmeyen > 0) kart.not = 'bilmeyen ' + bilmeyen + ' kişi okumaz';
        if (okuyan === 0) {
          kart.uyari = "İnşirah'ı bilen kimse yok. İnşirah kimseye verilemedi.";
          return kart;
        }
      }
      var s = bol(z.toplam, okuyan, paylas && paylas[z.kisa]);
      kart.artan = s.artan; kart.paylasan = s.paylasan;
      if (s.gruplar.length === 1 && s.okumayan === 0 && s.gruplar[0].kisi > 1) {
        var a = s.gruplar[0].adet;
        kart.satirlar.push({ herkes: true, adet: a, metin: 'Herkes ' + adetYazi(2, a) });
      } else {
        s.gruplar.forEach(function (g) {
          kart.satirlar.push({ kisi: g.kisi, adet: g.adet, metin: adetYazi(g.kisi, g.adet) });
        });
      }
      if (s.okumayan) kart.satirlar.push({ kisi: s.okumayan, okumaz: true, metin: z.kisa + ' okumaz' });
      return kart;
    });
    return { bos: false, kartlar: kartlar };
  }

  var api = { HATIM: HATIM, EN_FAZLA: EN_FAZLA, bol: bol, paylasanSayisi: paylasanSayisi, ek: ek, adetYazi: adetYazi, temizle: temizle, hesapla: hesapla };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else kok.Hesap = api;
})(this);
