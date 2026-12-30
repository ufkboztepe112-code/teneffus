/* Kare hızı sınırı ve görüntü kalitesi kademeleri. Grafikten bağımsızdır; uygulayan js/ana.js (kaliteKur). */
(function (root) {
  'use strict';
  // kac: tarayıcının çizdiği piksel oranı (masaüstü, telefon). golge: gölge haritası. her: gölge kaç karede bir yenilenir. kalabalik: çizilen seyirci payı. uc: oyuncu ayrıntısı
  const KADEME = [
    { tavan: 2, k: 1, tel: 1.5, golge: 3072, her: 1, kalabalik: 1, uc: 1 },
    { tavan: 1.5, k: 1, tel: 1.3, golge: 2048, her: 1, kalabalik: 1, uc: .85 },
    { tavan: 1.25, k: .85, tel: 1.1, golge: 2048, her: 1, kalabalik: .7, uc: .7 },
    { tavan: 1, k: .8, tel: .95, golge: 1024, her: 1, kalabalik: .5, uc: .55 },
    { tavan: 1, k: .65, tel: .8, golge: 1024, her: 2, kalabalik: .35, uc: .45 }];
  const AYAR = { yuksek: 0, orta: 2, dusuk: 4 };
  const oran = (n, dpr, tel) => tel ? Math.min(dpr, KADEME[n].tel) : Math.min(dpr, KADEME[n].tavan) * KADEME[n].k;
  /* Ekran yenilemesinin tam böleni seçilir: 144 Hz'de 60 istenirse 72 çizilir; düzensiz aralık titreme yapardı. 0: sınırsız */
  const bolen = (hz, hedef) => hedef ? Math.max(1, Math.floor(hz / hedef + .35)) : 1;
  /* Kare kapısı: gec(ts, hedef) bu çağrıda çizilsin mi? ms: iki çizim arasında beklenen süre */
  function kapi() {
    const L = []; let son = 0, cizim = -1e9, say = 0;
    const K = { hz: 60, ms: 1000 / 60, gec(ts, hedef) {
      const d = ts - son; son = ts; if (d > 1 && d < 100) { L.push(d); if (L.length > 60) L.shift(); if (++say % 15 === 0) { const q = L.slice().sort((a, b) => a - b); K.hz = 1000 / q[Math.floor(q.length * .3)]; } }
      const n = bolen(K.hz, hedef), p = 1000 / K.hz; K.ms = n * p; if (ts - cizim < (n - .5) * p) return false; cizim = ts; return true;
    } };
    return K;
  }
  /* Otomatik kalite: kareler beklenenden uzun sürünce bir kademe iner; 15 saniye rahat giderse geri çıkar. Çıkınca yine yavaşlarsa o kademeye bir daha çıkmaz.
     adim(dt, hedef, mac): saniye; mac: maç oynanıyor mu (menünün rahatlığı kaliteyi yükseltmez). Değiştiyse true */
  function oto(bas) {
    const O = { n: bas || 0, en: 0, adim(dt, hedef, mac) {
      if (dt > .25) return false; if (dt > hedef * 1.35) { yavas += dt; iyi = Math.max(0, iyi - dt * 3); } else { yavas = Math.max(0, yavas - dt * .5); if (mac) iyi += dt; }
      if (yavas > 1.5 && O.n < KADEME.length - 1) { O.n++; if (cikti) O.en = O.n; cikti = false; yavas = iyi = 0; return true; }
      if (iyi > 15) { iyi = 0; cikti = false; if (O.n > O.en) { O.n--; cikti = true; yavas = 0; return true; } } return false;
    } };
    let yavas = 0, iyi = 0, cikti = false; return O;
  }
  root.KALITE = { KADEME, AYAR, oran, bolen, kapi, oto };
})(typeof window !== 'undefined' ? window : globalThis);
