/* Hakem: nöbetçi öğretmen. Uzak kenarın dışında topla birlikte yürür, düdük çalar, yön ve kart gösterir.
   Oyuna dokunmaz: maç hesabı onu bilmez, yalnız olayları dinler. Çizimden bağımsızdır (Node'da da çalışır). */
(function (root) {
  'use strict';
  const PI = Math.PI, Z = -12.35, clamp = (v, a, b) => v < a ? a : v > b ? b : v, F = root.FIZIK.SAHA;
  // hareketin süresi (sn)
  const SURE = { duduk: .75, isaret: 1.35, kart: 1.9, avantaj: 1.25, nokta: 1.5 };
  class Hakem {
    constructor() { this.sifirla(); }
    sifirla(toren) { Object.assign(this, { x: 0, z: toren ? 1.5 : Z, h: PI / 2, vx: 0, f: 0, L: [], a: null, toren: !!toren }); }
    // ad: SURE'deki hareket; yon: +1 ise +x tarafı
    yap(ad, yon) { if (this.L.length < 4) this.L.push({ ad, yon: yon || 1, t: 0, dur: SURE[ad] }); }
    olay(e, m) {
      const yon = t => m.teams[t].dir;
      switch (e.type) {
        case 'whistle': this.L = this.L.filter(q => q.ad === 'kart'); if (this.a && this.a.ad !== 'kart') this.a = null; this.L.unshift({ ad: 'duduk', yon: 1, t: 0, dur: SURE.duduk }); break;
        case 'avantaj': this.yap('avantaj', yon(e.t)); break;
        case 'kart': this.yap('kart', 1); break;
        case 'goal': this.yap('isaret', -Math.sign(e.s || 1)); break;
        case 'restart': if (m.seri) break; if (e.kind === 'penalty') this.yap('nokta', yon(e.team)); else if (e.kind === 'corner' || e.kind === 'freekick' || e.kind === 'goalkick') this.yap('isaret', yon(e.team)); break;
      }
    }
    get kart() { const a = this.a; return !!a && a.ad === 'kart' && a.t > .28 && a.t < a.dur - .3; }
    /* top: {x}, dt: sn. Mac.snap() oyuncu kaydıyla aynı biçimde kayıt döndürür */
    adim(top, dt) {
      if (this.a && (this.a.t += dt) >= this.a.dur) this.a = null; if (!this.a && this.L.length && Math.abs(this.vx) < 1.2) this.a = this.L.shift();
      const a = this.a, bek = a || this.L.length, X = this.toren ? 0 : clamp(top.x * .8, -F.hx + 4, F.hx - 4), dx = X - this.x; this.git = Math.abs(dx) > (this.git ? .25 : 1.3);
      const v = bek || !this.git ? 0 : clamp(dx * 1.6, -5.2, 5.2); this.vx += clamp(v - this.vx, -9 * dt, 9 * dt); this.x += this.vx * dt;
      const H = Math.abs(this.vx) > 1.8 ? (this.vx > 0 ? .25 : PI - .25) : PI / 2 - (this.toren ? 0 : clamp((top.x - this.x) * .06, -.5, .5)), fark = root.Mac.angDiff(H, this.h); this.h += clamp(fark, -7 * dt, 7 * dt); this.f += Math.abs(this.vx) / 1.4 * dt * PI;
      const c = Math.cos(this.h), s = Math.sin(this.h);
      return [this.x, 0, this.z, this.h, this.vx * c, -this.vx * s, this.f, a ? root.Mac.ACT.jest : 0, a ? a.t : 0, a ? a.dur : 0, a ? a.yon : 0, 0, 0, 0, 0, 0, 0, 9, 0, 9, 0, 0, 0, 9, 9, 0, 0, 9, 0, 100, a ? root.Mac.JEST[a.ad] : 0];
    }
  }
  // görünüşü: siyah hakem forması, kır saçlı öğretmen (js/karakter.js alanları)
  Hakem.GIYIM = { ten: '#d9a27c', sac: '#6d6a68', stil: 'arka', yuz: 'd', forma: '#f0c419', forma2: '#1b1e24', sort: '#1b1e24', corap: '#1b1e24', uniforma: true, boy: 1.1, en: 1.06 };
  root.Hakem = Hakem;
})(typeof window !== 'undefined' ? window : globalThis);
