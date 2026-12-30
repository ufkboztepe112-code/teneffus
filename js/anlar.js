/* Maçın önemli anları: en güzel gol, en iyi kurtarış ve bütün goller maç sırasında kaydedilir, bitince ana.js oynatır.
   Grafikten bağımsızdır. Kayıt, çizim anlarının (mac.snap) ve olayların maçtan kesilmiş bir parçasıdır. */
(function (root) {
  'use strict';
  const EN = 14; let gol = null, kur = null, bek = [], hep = [];      // EN: bellekte tutulan en çok gol
  const sonra = d => d < 4 ? 'yakından' : Math.round(d) + ' metreden', clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  function kes(q, h, l) {      // bekleyen anı kayda çevirir; daha iyisi varsa atar
    if (h.length < 2) return; const H = h.filter(s => s.t >= q.bas && s.t <= q.son); if (H.length < 30) return;
    const L = l.filter(e => e.t >= q.bas && e.t <= q.son);
    const sut = L.filter(o => o.e.type === 'shot' && o.t <= q.an && (q.tur !== 'gol' || q.sut && o.e.p === q.p)).pop(), s = sut && q.an - sut.t < 2.5 ? sut.e : null, d = s ? s.d : 6, uz = s ? sonra(d) : '', k = { h: H, l: L, t: H[0].t, end: H[H.length - 1].t, side: q.side, near: q.near, tur: q.tur, dk: q.dk, takim: q.p ? q.p.t : 0 };
    if (q.tur === 'gol') {
      const duvar = L.some(o => o.e.type === 'pass' && o.e.tur === 'duvar' && o.e.p.t === q.t);
      k.puan = d * .35 + (s ? s.power * 2 : 0) + (s && s.kafa ? 3 : 0) + (s && s.first ? 2.5 : 0) + (s && s.ce === 2 ? 4 : 0) + (q.as ? 1 : 0) + (duvar ? 3 : 0) + (q.t === 0 ? 2.5 : 0) - (q.own ? 9 : 0); k.baslik = 'Maçın golü';
      k.yazi = q.p ? `${q.p.c.ad}, ${q.own ? 'kendi kalesine' : (s && s.ce === 2 ? s.kafa ? 'uçarak kafayla' : 'röveşatayla' : s && s.kafa ? 'kafayla' : s ? uz + (s.first ? ', gelişine' : '') : 'ağları buldu') + (duvar ? ', bariyer pasıyla' : '')}${q.as && !q.own ? '. Asist: ' + q.as.c.ad : ''}` : ''; k.skor = q.skor; k.no = q.no; hep.push(k); if (hep.length > EN) hep.shift(); if (!gol || k.puan > gol.puan) gol = k;
    } else { k.puan = q.v * .6 + (q.dalis ? 3 : 0) + (q.parry ? 2 : 0) + clamp(10 - d, 0, 6) * .4 + (q.p.t === 0 ? 2 : 0); k.baslik = 'Maçın kurtarışı'; k.yazi = s ? `${q.p.c.ad}, ${uz} gelen şutu çıkardı` : `${q.p.c.ad} kalesini korudu`; if (!kur || k.puan > kur.puan) kur = k; }
  }
  root.ANLAR = {
    sifirla() { gol = kur = null; bek = []; hep = []; },
    // maçta olan her olay için; t: maçın o anki zamanı
    olay(e, t, m) {
      const b = m.ball, yer = { an: t, near: Math.sign(b.z) || 1, dk: m.dakika() };
      if (e.type === 'goal') { for (const q of bek) if (q.tur !== 'gol') q.son = Math.min(q.son, Math.max(q.an + .4, t - .05)); bek.push({ tur: 'gol', bas: t - 3.2, son: t + .95, side: e.s, t: e.t, p: e.p, as: e.as, own: e.own, skor: `${m.teams[0].goals}-${m.teams[1].goals}`, no: m.scorers.length - 1, sut: !!(m.shotBy && m.shotBy.p === e.p), ...yer }); }      // sut: gol o şuttan geldi; kaleciden ya da savunmadan dönüp yeniden alınan top eski şutun mesafesini almaz
      else if (e.type === 'save' && e.v > 10) bek.push({ tur: 'kurtaris', bas: t - 2.6, son: t + 1, side: Math.sign(b.x) || 1, p: e.p, v: e.v, parry: !!e.parry, dalis: !!(e.p.act && e.p.act.type === 'dive'), ...yer });
    },
    adim(h, l, t, bitti) { for (let i = 0; i < bek.length; i++) if (bitti || t >= bek[i].son) kes(bek.splice(i--, 1)[0], h, l); },      // her an kendi devamı tamamlanınca ayrı puanlanır
    liste: () => [gol, kur].filter(Boolean),
    // bütün goller, atılış sırasıyla; no: m.scorers içindeki sırası
    goller: () => hep.map(q => ({ ...q, baslik: q.skor }))
  };
})(typeof window !== 'undefined' ? window : globalThis);
