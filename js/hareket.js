/* Hareket motoru: oyuncunun maçtaki durumundan gövde, kol ve bacak duruşunu üretir. Çizimden bağımsızdır (test/hareket.test.js).
   - Ayaklar bastıkları noktaya kilitlenir, gövde üstlerinden geçer; bacak açıları ayağın yerinden hesaplanır (ters kinematik).
   - Gövde ve kollar yaylıdır: kalça önce, omuz ve eller biraz sonra gelir.
   - Hızlanma, fren ve viraj ağırlığı kaydırır.
   Yerel eksen: +z oyuncunun baktığı yön, +x solu, y yukarı. Bacak/kol öne = negatif x, diz bükme = pozitif x, öne eğilme = pozitif x. */
(function (root) {
  'use strict';
  const PI = Math.PI, TAU = PI * 2, { sin, cos, abs, min, max, hypot, exp, sqrt, atan2, asin, acos, sign } = Math;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, sm = t => (t = clamp(t, 0, 1), t * t * (3 - 2 * t));
  const [HIPS, SPINE, CHEST, NECK, HEAD, ARML, FOREL, ARMR, FORER, LEGL, SHINL, FOOTL, LEGR, SHINR, FOOTR] = [...Array(15).keys()], N = 45;
  const UYLUK = .41, BALDIR = .405, BILEK = .085, BOY = UYLUK + BALDIR - .006, KX = .088, KY = -.03;       // bacak ölçüleri (model/uret.py ile aynı)
  const OMUZ = [.158, .135], PAZU = .245, AVUC = [.02, -.3, .03], TOPR = .135;                              // kol ölçüleri, avucun ön koldaki yeri, topun yarıçapı
  const ARM = [ARML, ARMR], FORE = [FOREL, FORER], LEG = [LEGL, LEGR], SHIN = [SHINL, SHINR], FOOT = [FOOTL, FOOTR];

  /* Anahtarlar arasından durmadan geçen yumuşak eğri (tekdüze kübik). a: [[t, değer], ...] */
  function eg(t, a) {
    const n = a.length; if (t <= a[0][0]) return a[0][1]; if (t >= a[n - 1][0]) return a[n - 1][1];
    let i = 1; while (t > a[i][0]) i++; const [t0, v0] = a[i - 1], [t1, v1] = a[i], h = t1 - t0 || 1e-6;
    const eğim = (j) => { if (j <= 0 || j >= n - 1) return 0; const h0 = a[j][0] - a[j - 1][0] || 1e-6, h1 = a[j + 1][0] - a[j][0] || 1e-6, d0 = (a[j][1] - a[j - 1][1]) / h0, d1 = (a[j + 1][1] - a[j][1]) / h1; return d0 * d1 <= 0 ? 0 : 3 * (h0 + h1) / ((2 * h1 + h0) / d0 + (h1 + 2 * h0) / d1); };
    const m0 = eğim(i - 1), m1 = eğim(i), u = (t - t0) / h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * v0 + (u3 - 2 * u2 + u) * h * m0 + (-2 * u3 + 3 * u2) * v1 + (u3 - u2) * h * m1;
  }
  const yam = (t, a, b, c, d) => sm((t - a) / (b - a || 1e-6)) * (1 - sm((t - c) / (d - c || 1e-6)));
  const tablo = (v, T, k) => { let i = 1; while (i < T.length - 1 && v > T[i][0]) i++; const a = T[i - 1], b = T[i]; return lerp(a[k], b[k], clamp((v - a[0]) / (b[0] - a[0]), 0, 1)); };
  // hız, saniyedeki adım, ayağın yerde kalma oranı
  const TEMPO = [[0, 1.5, .66], [.5, 1.6, .64], [1, 2, .6], [2, 2.55, .5], [3, 3, .4], [4.5, 3.4, .3], [6, 3.85, .255], [7.5, 4.2, .225], [9, 4.5, .205]];
  // havadaki ayağın yolu: [an, ileri, yükseklik, burun açısı]; yürüyüş, koşu, depar
  const YOL = [
    [[0, 0, .15, .75], [.18, -.22, .2, .7], [.36, -.05, .175, .4], [.55, .12, .135, .08], [.75, .27, .13, -.15], [.9, .33, .12, -.24], [1, 0, .09, -.2]],
    [[0, 0, .17, 1], [.15, -.5, .33, 1.2], [.32, -.28, .46, 1.05], [.52, .07, .39, .5], [.72, .35, .27, .05], [.88, .41, .15, -.12], [1, 0, .088, -.06]],
    [[0, 0, .17, 1.05], [.14, -.54, .39, 1.35], [.3, -.31, .6, 1.25], [.5, .09, .56, .65], [.7, .42, .4, .15], [.87, .45, .19, 0], [1, 0, .088, .04]]
  ].map(S => [1, 2, 3].map(k => S.map(r => [r[0], r[k]])));

  // 3x3 dönüş matrisleri (satır düzeni); Euler sırası XYZ: R = Rx Ry Rz
  const eul = (x, y, z) => { const a = cos(x), b = sin(x), c = cos(y), d = sin(y), e = cos(z), f = sin(z); return [c * e, -c * f, d, a * f + b * e * d, a * e - b * f * d, -b * c, b * f - a * e * d, b * e + a * f * d, a * c]; };
  const car = (A, B) => { const r = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r.push(A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j]); return r; };
  const dev = A => [A[0], A[3], A[6], A[1], A[4], A[7], A[2], A[5], A[8]];
  const uyg = (A, x, y, z) => [A[0] * x + A[1] * y + A[2] * z, A[3] * x + A[4] * y + A[5] * z, A[6] * x + A[7] * y + A[8] * z];
  const cozE = A => { const y = asin(clamp(A[2], -1, 1)); return abs(A[2]) < .9999 ? [atan2(-A[5], A[8]), y, atan2(-A[1], A[0])] : [atan2(A[7], A[4]), y, 0]; };
  // ayak burnu (p>0) ya da topuk (p<0) yerde kalırken bileğin yüksekliği ve ileri kayması
  const doner = p => p >= 0 ? [BILEK * cos(p) + .12 * sin(p), BILEK * sin(p) - .12 * cos(p) + .12] : [BILEK * cos(p) - .05 * sin(p), BILEK * sin(p) + .05 * cos(p) - .05];

  const dxs = (o, s) => clamp(-o.vs1 * s / o.k, -.22, .22), dzs = (o, s) => clamp(o.vf1 * s / o.k, -.05, .3);      // s saniyede gidilecek yol (yerel)

  class Hareket {
    /* tohum: kişiye özgü küçük farklar; olc: yatay ölçek */
    constructor(tohum, olc) {
      this.sd = tohum; this.k = olc || 1; this.r = new Float32Array(N); this.v = new Float32Array(N); this.t = new Float32Array(N); this.fr = new Float32Array(15).fill(6);
      this.takla = this.kayX = this.kayZ = this.yer = this.yt = this.donme = 0; this.p = [0, .9, 0]; this.pv = [0, 0, 0]; this.pt = [0, .9, 0]; this.egik = 0; this.kalk = 0; this.faz = tohum % 1; this.dus = 0; this.inis = 0;
      this.ayak = [0, 1].map(() => ({ x: 0, y: BILEK, z: 0, p: 0, w: 0, ox: 0, oy: 0, oz: 0, op: 0, ow: 0, yer: false, wx: 0, wz: 0, wh: 0, ad: null }));
      this.kip = ''; this.oy = null; this.iv = [0, 0, 0, 0]; this.bakis = 0; this.ustun = tohum * 7.3 % 1 < .8 ? 1 : 0;       // güçlü ayak: 1 sağ, 0 sol
      this.bf = new Float32Array(18); this.br = null; this.kal = 0; this.ov = [0, 1].map(() => ({ w: 0, x: 0, y: 0, z: 0, p: 0, yw: 0, d: 0 })); this.fk = [0, 1].map(() => ({ w: 0, a: 0, b: 0, k: 0, f: 0 }));
      this.kd = new Float32Array(12); this.elh = [null, null]; this.dok = { w: 0, i: 0, x: 0, y: 0, z: 0 }; this.ritim = 1; this.tutT = 0; this.goz = 0; this.kr = { w: 0, on: 0, i: 0, x: 0, y: 0, z: 0 }; this.el = { w: 0, on: 0, i: 0, T: [0, 0, 0] };
    }
    set(b, x, y, z) { const i = b * 3, t = this.t; t[i] = x; t[i + 1] = y || 0; t[i + 2] = z || 0; }
    ek(b, x, y, z) { const i = b * 3, t = this.t; t[i] += x; t[i + 1] += y || 0; t[i + 2] += z || 0; }
    mix(b, x, y, z, w) { const i = b * 3, t = this.t; t[i] = lerp(t[i], x, w); t[i + 1] = lerp(t[i + 1], y || 0, w); t[i + 2] = lerp(t[i + 2], z || 0, w); }
    dun(x, z) { x *= this.k; z *= this.k; return [this.px + x * this.sh + z * this.ch, this.pz - x * this.ch + z * this.sh]; }          // yerel -> dünya
    yerel(X, Z) { const a = X - this.px, b = Z - this.pz; return [(a * this.sh - b * this.ch) / this.k, (a * this.ch + b * this.sh) / this.k]; }
    kilitle(f, x, z) { [f.wx, f.wz] = this.dun(x, z); f.wh = this.h - f.w; f.yer = true; f.ad = null; }

    /* s: Mac.snap() oyuncu kaydı, top: {x,y,z}, zaman: sn, dt: adım, ilk: durumu sıfırla */
    adim(s, top, zaman, dt, ilk) {
      const [px, py, pz, h0, vf0, vs0, , act, at, ah, ap, tut, gk, tur = 0, sarj = 0, sahip = 0, basi = 0, dT = 0, dL = 0, kt = 9, kx = 0, ky = 0, kz = 0, alT = 9, omT = 9, om = 0, basY = 0, isT = 9, isY = 0, stam = 100, cesit = 0, ikl = 0, skl = 0, sicT = 9] = s, A = root.Mac.ACT, YH = Hareket.YENI;
      if (hypot(px - this.px, pz - this.pz) > .45 + hypot(vf0, vs0) * dt * 2) ilk = true;                                                  // başka yere konuldu
      if (!ilk && this.donme) this.h -= this.donme; const o0 = this.oy, dn = YH.calim && act === A.skill && cesit === 3 ? sign(ap) * TAU * sm((at - .02) / .38) : YH.darbe && act === A.fall && ap ? (abs(ap) < .75 ? ap : abs(ap) < 2.3 ? ap - sign(ap) * 1.5 : ap - sign(ap) * PI) * yam(at, .03, .26, .95, 1.3) : 0; this.donme = dn;
      const fark = ilk ? 0 : root.Mac.angDiff(h0, this.h), dm = (o0 && o0.act === A.fall ? 5 : 17) * dt, h = (ilk ? h0 : abs(fark) < dm ? h0 : this.h + sign(fark) * dm) + dn, kay = root.Mac.angDiff(h0, h);
      const vf = vf0 * cos(kay) - vs0 * sin(kay), vs = vf0 * sin(kay) + vs0 * cos(kay); this.h0 = h0; this.vf1 = vf; this.vs1 = vs;
      Object.assign(this, { px, pz, h, ch: cos(h), sh: sin(h) }); const t = this.t; t.fill(0); this.fr.fill(6); for (const o of this.ov) o.w = 0; for (const o of this.fk) o.w = 0; this.yum = this.egik = this.kalk = this.takla = this.kayX = this.kayZ = this.yer = this.yt = 0;
      const v = hypot(vf, vs) / this.k, dz = v > .05 ? vf / this.k / v : 1, dx = v > .05 ? -vs / this.k / v : 0, il = max(0, dz);              // yerel gidiş yönü
      const kos = clamp((v - 1.7) / 5.3, 0, 1), git = sm((v - .2) / .8), jog = clamp((v - 1.4) / 2.2, 0, 1), sd = this.sd, br = sin(zaman * 1.9 + sd);
      const iv = this.iv, vx = vf * this.ch - vs * this.sh, vz = vf * this.sh + vs * this.ch;
      if (ilk) { iv[0] = vx; iv[1] = vz; iv[2] = iv[3] = 0; this.oy = null; this.inis = this.dus = 0; for (const f of this.ayak) { f.yer = false; f.ad = null; } }      // başka yere konulan oyuncunun ayağı eski yerine kilitli kalmaz
     
      else { const e = 1 - exp(-9 * dt), g = max(dt, 1e-3); iv[2] += (clamp((vx - iv[0]) / g, -28, 28) - iv[2]) * e; iv[3] += (clamp((vz - iv[1]) / g, -28, 28) - iv[3]) * e; iv[0] = vx; iv[1] = vz; }
      const af = this.af = iv[2] * this.ch + iv[3] * this.sh, al = this.al = iv[2] * this.sh - iv[3] * this.ch;                                                   // öne ve sola ivme
      const [tx, tz] = this.yerel(top.x, top.z), tu = hypot(tx, tz) * this.k; this.tx = tx; this.tz = tz; this.ty = top.y / this.k; this.p0 = py / this.k;

      // eylem saati: sim bitirse de vuruşun devamı ve toparlanma kendi süresince oynar
      const SON = { [A.kick]: ah + .56, [A.tackle]: .62, [A.slide]: 1.38, [A.dive]: 1.45, [A.fall]: 1.6, [A.header]: .74, [A.throw]: .74, [A.stumble]: .62, [A.skill]: .5, [A.chest]: .5, [A.punch]: .8 }; if (cesit === 2 && (act === A.header || act === A.kick)) SON[act] = 1.75; if (act === A.dive && cesit === 1) SON[act] = .95;
      let o = this.oy; const surer = (act === A.celebrate || act === A.sad) && o && (o.act === A.kick || o.act === A.header || o.act === A.fall || o.act === A.slide || o.act === A.dive) && o.t < o.son;      // önce vuruşunu, inişini ya da kalkışını bitirir, sonra sevinir ya da üzülür
      if (!surer && act && (!o || o.act !== act || at < o.t - .06 && at < .12)) { o = this.oy = { act, t: at, H: ah, p: ap, tur, ce: cesit, son: SON[act] || 1e9, bas: zaman }; this.sec(o, A, tx); }
      else if (o) { if (act && !surer) { o.t = max(o.t, at); o.H = ah; o.p = ap; } else { o.t += dt; if (o.t > o.son || o.son > 1e8) o = this.oy = null; } }
      this.gecis = !ilk && this.eo && this.eo !== o; this.eo = o; const ea = o ? o.act : 0; if (py > .02 && ea !== A.dive) this.hava = 1; else { if (this.hava && !ilk) this.inis = 1; this.hava = 0; } this.inis *= exp(-dt / .13);

      const KY_ = YH.kosu ? 1 : 0, yor = YH.ince && !gk && !ea ? clamp((45 - stam) / 35, 0, 1) * git : 0, ko = KY_ * sm((v - 1) / 2) * (ea && ea !== A.tackle ? .35 : 1) * (sahip ? .8 : 1), vir = clamp(al * .034, -.34, .34) * ko, hzl = KY_ * clamp((af - 2.5) / 9, 0, 1) * clamp(1 - v / 7, 0, 1) * (ea ? 0 : 1), frn = KY_ * clamp((-af - 3) / 8, 0, 1) * git * (ea ? .3 : 1);      // viraj yatışı (+ sola), ilk adım patlaması, fren
      { const k = YH.topla && skl && sahip && !ea ? 1 : 0; if (k) { const u = skl - (this.ska || 0); this.ska = this.sk > .05 && !ilk ? (this.ska || 0) + clamp(u, -9 * dt, 9 * dt) : skl; } this.sk = ilk ? k : (this.sk || 0) + clamp(k - (this.sk || 0), -dt * 5, dt * 6); }
      const ayakta = !(ea === A.fall || ea === A.slide || ea === A.dive), sv = YH.omuzla && ayakta && omT < .6 && abs(om) > 1.4 ? sm(omT / .07) * (1 - sm((omT - .28) / .3)) : 0, svy = om > 0 ? 1 : -1, ikw = YH.omuzla && ayakta && !tut ? sm(abs(ikl)) * (ea ? .4 : 1) * (1 - sv) : 0, iky = ikl > 0 ? 1 : -1, aci = sv * -svy * .2 + ikw * -iky * .1;      // savrulma ve yaslanma; ayaklar itildiği yana açılır
      // ---- alt gövde: adım döngüsü
      let tem = tablo(v, TEMPO, 1) * (sahip ? 1.07 : 1) * (1 + .5 * abs(dx)) * (dz < -.2 ? 1.15 : 1) * (1 + .22 * frn + .12 * hzl) * (1 - .09 * yor), be = tablo(v, TEMPO, 2), kala = sahip && !act && !tut && dL && !ilk ? dL - dT : -1, HD = be + (1 - be) * .78;      // kala: sonraki dokunuşa kalan süre
      { let y = 1; if (kala > 0 && v > 1.2) { const u = this.faz + tem * .5 * kala, e = ((HD - u) % .5 + .75) % .5 - .25; y = clamp(1 + e / (tem * .5 * max(kala, .05)), .86, 1.16); } this.ritim += (y - this.ritim) * (ilk ? 1 : 1 - exp(-dt / .045)); tem *= this.ritim; }      // top sürerken adımlar dokunuş anına denk gelecek kadar hızlanır ya da yavaşlar
      if (git > 0) this.faz = (this.faz + tem * .5 * dt) % 1; const D = v / tem * 2 * be, one = D * .42, arka = D * .58;
      const kip = v > .45 || this.kip === 'git' && v > .25 ? 'git' : 'dur', F = this.ayak, hazir = gk && !tut ? 1 : 0, gen = lerp(.075, .042, kos) + .09 * abs(dx) + (hazir ? .07 * (1 - jog) : 0) + .06 * sm(this.sk) * (1 - kos);
      if (kip !== this.kip) {
        if (kip === 'git' && !ilk) { const p = F.map(f => f.x * dx + f.z * dz), i = p[0] < p[1] ? 0 : 1; this.faz = (be + (i ? .5 : 0)) % 1; }      // geride kalan ayak önce kalkar
        if (kip === 'dur') for (const f of F) if (!f.yer) f.ad = null; this.kip = kip;
      }
      const w1 = clamp((v - 1.4) / 2.4, 0, 1), w2 = clamp((v - 4) / 3, 0, 1), yurut = 1 - jog;
      for (let i = 0; i < 2; i++) {
        const f = F[i], sg = i ? -1 : 1, u = (this.faz + (i ? .5 : 0)) % 1; let T;
        if (kip === 'git') {
          if (u < be) {
            if (!f.yer) this.kilitle(f, ilk ? dx * (one - D * u / be) + sg * gen : f.x, ilk ? dz * (one - D * u / be) : f.z);
            const q = u / be, p = lerp(eg(q, [[0, -.2], [.16, 0], [.55, 0], [1, .8]]), eg(q, [[0, -.05], [.12, 0], [.42, 0], [1, 1.02]]), jog) * lerp(.35, 1, il); T = this.basan(f, p);
          } else {
            const q = (u - be) / (1 - be), yol = k => lerp(lerp(eg(q, YOL[0][k]), eg(q, YOL[1][k]), w1), eg(q, YOL[2][k]), w2); let a = yol(0);
            a += -arka * (1 - sm(q / .15)) + one * sm((q - .88) / .12) - 0; const alc = lerp(.42, 1, il), kis = lerp(clamp(D / .8, .35, 1), 1, jog) * lerp(.6, 1, max(il, abs(dx) * .3));
            T = [dx * a * kis + sg * gen + (aci - vir * .42) * sm((q - .2) / .6), BILEK + (yol(1) - BILEK) * (1 - .2 * yor) * alc * lerp(clamp(v, .5, 1), 1, jog), dz * a * kis + (.16 * frn - .1 * hzl) * sm((q - .4) / .5), yol(2) * lerp(.25, 1, il), sg * lerp(.13, .04, kos)];
            if (f.yer) { f.yer = false; this.tasi(f, T); }
          }
        } else T = this.dururken(f, F[1 - i], i, sg, hazir, dt, ilk, v, dx, dz, ea);
        if (ilk) f.ox = f.oy = f.oz = f.op = f.ow = 0; else { const e = exp(-dt / .065); f.ox *= e; f.oy *= e; f.oz *= e; f.op *= e; f.ow *= e; }
        f.x = T[0] + f.ox; f.y = T[1] + f.oy; f.z = T[2] + f.oz; f.p = T[3] + f.op; f.w = T[4] + f.ow;
      }

      if (KY_) this.kesis(ea, af, al, v, vir, sahip && (this.dok.on || kala < .27) ? kala < .13 ? 2 : 1 : 0, dt, ilk);
      this.dokun(kala, dT, sahip && !act && !tut && dL, v, HD, tem, dt, ilk);
      // ---- gövde: koşu salınımı
      const uL = this.faz, c1 = cos(TAU * (uL + .06)), c2 = cos(TAU * (uL - be / 2)), g = git, KO = sahip ? .92 : 1;
      const hY = lerp(.07, .17, kos) * g * il, oY = lerp(.1, .3, kos) * g * il * KO, egim = (lerp(.03, .2, kos) + .13 * w2) * dz * g, id = 1 - git;
      const don = KY_ ? lerp(clamp(al * .0125, -.3, .3), vir, ko) : clamp(al * .0125, -.3, .3), itis = clamp(af * .014, -.2, .2) + .24 * hzl - .12 * frn, fren = clamp(-af * .012, 0, .2) * g + .08 * frn;
      const agr = sin(zaman * .83 + sd * 5) * .6 + sin(zaman * .37 + sd * 11) * .5, uyanik = clamp(1.5 - tu / 9, 0, 1) * id;                  // ayakta dururken ağırlık değiştirme
      const cok = hazir ? .1 * (1 - jog * .6) : .035 * uyanik;
      this.set(HIPS, egim * .4 + itis * .45 + cok * .9, -hY * c1, lerp(.035, .06, kos) * c2 * g - don * .5 + agr * .075 * id * (1 - hazir));
      this.set(SPINE, egim * .35 + itis * .4 + cok * 1.3 + br * .008 + fren * -.3, (hY + oY) * .5 * c1, -lerp(.03, .05, kos) * c2 * g - don * .35 - agr * .085 * id * (1 - hazir));
      this.set(CHEST, egim * .35 + br * .012 + cok * .6 + .035 * kos * cos(2 * TAU * (uL - .1)), (hY + oY) * .5 * c1, -don * .15);
      const tekA = kip === 'dur' && !F[0].yer !== !F[1].yer ? (F[0].yer ? 1 : -1) : 0; this.tek = ilk ? 0 : (this.tek || 0) + (tekA - (this.tek || 0)) * (1 - exp(-dt / .05));      // tek ayak üstünde ağırlık o ayağa kayar
      const bob = (lerp(.012, -.03, jog) * cos(2 * TAU * (uL - be / 2))) * g;
      this.pt[0] = lerp(.022, .01, kos) * c2 * g + don * .34 + agr * .05 * id * (1 - hazir) + this.tek * .034; this.pt[1] = lerp(.905, .872, max(jog, kos)) - cok - fren * .32 - abs(don) * .1; this.pt[2] = itis * .32 + egim * .1 - cok * .3;
      if (KY_ && this.ks.cok) { const c = this.ks.cok; this.pt[1] -= .095 * c; this.ek(HIPS, .1 * c, 0, 0); this.ek(SPINE, .1 * c, 0, 0); }
      for (let i = 0; i < 2; i++) {
        const sg = i ? -1 : 1, c = cos(TAU * (uL + (i ? .5 : 0) + .05)), S = lerp(.3, 1.02, kos) * g * lerp(.35, 1, il) * KO, on = max(0, -c), es = lerp(lerp(.28, 1.4, jog), 1.62, w2);
        const rel = .06 + sin(zaman * .7 + sd * 3 + i * 2) * .03;
        this.set(ARM[i], S * c * (c > 0 ? 1.1 : .82) + lerp(rel, .16, g * jog), -sg * (lerp(.12, .34, jog) + on * .25 * kos), sg * (lerp(.15, .2, kos) + abs(dx) * .15 + br * .008 + max(0, don * -sg) * .9 + fren * 1.1));
        this.set(FORE[i], -lerp(lerp(.26, .85, uyanik * .6), es - .42 * c * lerp(.4, 1, jog), g), 0, 0);
        if (hazir && !ea) { const q = 1 - .65 * jog; this.mix(ARM[i], -.38 + .05 * sin(zaman * 3 + i), -sg * .1, sg * .46, q); this.mix(FORE[i], -1.0, 0, 0, q); }
        this.fr[ARM[i]] = 5.2; this.fr[FORE[i]] = 4.6;
      }
      if (hazir && id > .5 && tu < 15) this.pt[1] += -.012 + .014 * sin(zaman * 9.5 + sd);
      this.pt[1] -= this.inis * .13; this.t[SPINE * 3] += this.inis * .22;
      // gerçek kayıttan duruşlar: kaleci hazır bekler, topu sürene yaklaşan savunmacı alçalıp kollarını açar
      const gor = (b, k) => { this[b] = ilk ? k : (this[b] || 0) + clamp(k - (this[b] || 0), -dt * 4, dt * 4); return sm(this[b]); };
      const one0 = t[0] + t[SPINE * 3] + t[CHEST * 3]; if (root.YAKALA && root.YAKALA.kal) {
        const kw = gor('kb', hazir && !ea ? clamp(1.5 - tu / 12, 0, 1) * (1 - jog) : 0), sw = gor('sb', basi === 1 && !ea && !sahip ? 1 - clamp((v - 2.6) / 2, 0, 1) : 0), yn = this.ustun ? 1 : -1;
        if (kw > 0) this.kayit('kal', 59 - 59 * cos(zaman * 1.5 + sd * 2), .85 * kw, sd % 2 < 1 ? 1 : -1, .8);
        if (sw > 0) this.kayit('sav', 58 - 58 * cos(zaman * 1.55 + sd * 2), .8 * sw, yn, .7);
      }
      if (YH.kaleci && gk) this.kapat(tut, basi, tu, ea, ky, dt, ilk, jog);
      const egk = t[0] + t[SPINE * 3] + t[CHEST * 3] - one0;                                                                                  // eğilince baş yine topa bakar
      // uzun süre beklerken bazıları ellerini beline koyar
      this.bekle = ilk || id < .9 || uyanik > .15 || hazir || basi || tut || ea || sarj ? max(0, min(2, this.bekle || 0) - dt * 4) : (this.bekle || 0) + dt;
      if (sd % 1 < .45 && this.bekle > 1.2) { const w = sm((this.bekle - 1.2) / .7); for (let i = 0; i < 2; i++) { const g = i ? -1 : 1, b = sd % .2 < .1 || i ? w : 0; this.mix(ARM[i], .28, 0, g * .56, b); this.mix(FORE[i], -1.3, 0, -g, b); } }
      // vuruş hazırlığı: tuş basılı tutulurken omuzlar açılır
      if (sarj && !ea) { const q = this.ustun ? 1 : -1, w = sm(abs(sarj) * 2.5) * (sarj > 0 ? 1 : .5); this.ek(CHEST, .02, -.24 * q * w, 0); this.ek(SPINE, .05 * w, -.12 * q * w, 0); const y = this.ustun ? 0 : 1; this.mix(ARM[y], .25, 0, (y ? -1 : 1) * .85, .75 * w); this.pt[1] -= .02 * w; }

      // ---- bakış
      let by = atan2(tx, tz); const ark = abs(by) > 2.3; let hy = clamp(by, -1.25, 1.25); if (ark) hy *= .3; const asagi = clamp(atan2(1.5 - this.ty, max(.35, tu / this.k)) * .56 - .03, -.62, .46);
      this.bakis = hy; { const r = this.r; this.goz = ilk ? 0 : clamp(atan2((this.kalca ? this.kalca[1] : .9) + .67 - this.ty, max(.25, tu / this.k)) - r[0] - r[SPINE * 3] - r[CHEST * 3] - r[NECK * 3] - r[HEAD * 3], -.3, .3); } const gov = egim * .85 + itis * .6 + cok * 1.5 + egk;
      this.dt = dt; this.set(HEAD, asagi * .75 - gov * .6, hy * .52 - oY * .5 * c1, hy * -.05 + don * .35); this.set(NECK, asagi * .25 - gov * .35, hy * .27 - oY * .4 * c1, don * .2); this.t[CHEST * 3 + 1] += hy * .13 * (1 - kos);
      this.tutT = tut ? min(9, this.tutT + dt) : 0; this.elh[0] = this.elh[1] = null;
      if (tut && ea !== A.dive && ea !== A.throw) for (let i = 0; i < 2; i++) { const q = i ? -1 : 1; this.mix(ARM[i], -.55, 0, q * .1, 1); this.mix(FORE[i], -1.2, 0, -q * .3, 1); this.fr[ARM[i]] = this.fr[FORE[i]] = this.tutT < .3 ? 12 : 9; this.elh[i] = { w: sm(this.tutT / .1), x: q * .125, y: 1.03 + (this.pt[1] - .88) * .8, z: .33 }; }
      if (this.cokT > 0 && this.cokT < .95 && !ea) {                    // tek dizinin üstüne çöker, topu yerden kucağına alır, doğrulur
        const T = this.cokT, w = yam(T, 0, .08, .4, .9), i = this.ustun, g = i ? -1 : 1; this.pt[1] = lerp(this.pt[1], .47, w); this.pt[2] -= .02 * w; this.mix(HIPS, .5, 0, 0, w); this.mix(SPINE, .62, 0, 0, w); this.mix(CHEST, .32, 0, 0, w); this.mix(HEAD, .15, 0, 0, w); this.ayakla(1 - i, w, -g * .15, BILEK, .24, 0, -g * .2); this.ayakla(i, w, g * .15, BILEK + .06, -.3, .8, g * .1);
        const c = sm((T - .12) / .4); for (let j = 0; j < 2; j++) { const m = j ? -1 : 1, e = this.elh[j]; e.y = lerp(e.y, lerp(.2, .6, c), w); e.z = lerp(e.z, lerp(.46, .34, c), w); e.x = m * .125; } for (let b = 0; b < 9; b++) this.fr[b] = max(this.fr[b], 10);
      }
      if (o) this.eylem(o, A, zaman, dt, v, tut, py);
      { const e = ea === A.celebrate ? basY : 0; this.asB = ilk ? e : (this.asB || 0) + clamp(e - (this.asB || 0), -5 * dt, 5 * dt); if (this.asB && ea === A.celebrate) { const w = sm((o.t - .7) / .35) * min(1, abs(this.asB) * 5); this.mix(HEAD, .05, this.asB * .65, 0, w); this.mix(NECK, 0, this.asB * .35, 0, w); } }      // golcü asisti yapana döner; arkadaşı arkasından dolaşınca baş yavaşça öbür yana geçer
      if (gk) this.eldiven(ea === A.dive && !o.ce, tut || ea && (ea !== A.dive || o.ce) && ea !== A.punch, kt, kx, ky, kz, alT, py, dt, ilk);
      if (YH.karsila && !gk) this.karsila(ea, A, kt, kx, ky, kz, alT, dt, ilk);
      if (YH.omuz && omT < .22 && !sv && !(ea === A.fall || ea === A.slide || ea === A.dive || ea === A.stumble)) {      // ikili mücadele: temas tarafındaki omuz yaslanır, o kol gövdeye toplanır
        const w = (omT < .06 ? sm(omT / .06) : 1 - sm((omT - .06) / .16)) * min(1.3, abs(om)), i = om > 0 ? 0 : 1, g = i ? -1 : 1; this.ek(SPINE, .05 * w, 0, -g * .09 * w); this.ek(CHEST, 0, -g * .1 * w, -g * .08 * w); this.pt[0] += g * .03 * w; this.pt[1] -= .025 * w;
        this.mix(ARM[i], .1, 0, g * .04, min(1, w) * .8); this.mix(FORE[i], -1.25, 0, 0, min(1, w) * .8); for (let b = 0; b < 9; b++) this.fr[b] = max(this.fr[b], b > 4 ? 6 : 9);
      }
      this.yoW = ilk ? yor : (this.yoW || 0) + clamp(yor - (this.yoW || 0), -dt, dt); if (this.yoW > 0) {      // yorgun koşu: gövde öne düşer, omuzlar çöker, kollar sarkar, her basışta biraz çöker
        const w = this.yoW, n = cos(2 * TAU * (uL - be / 2 + .06)), s2 = cos(TAU * (uL - be / 2)); this.ek(HIPS, .05 * w, 0, .02 * s2 * w); this.ek(SPINE, .12 * w, 0, -.05 * s2 * w); this.ek(CHEST, .1 * w + .025 * n * w, 0, 0); this.ek(HEAD, -.05 * w + .05 * n * w, 0, .05 * s2 * w); this.pt[1] -= (.022 + .016 * n) * w;
        for (let i = 0; i < 2; i++) { const j = ARM[i] * 3, f = FORE[i] * 3; t[j] = lerp(t[j], t[j] * .72 + .06, w); t[f] = lerp(t[f], t[f] * .72, w); t[j + 2] += (i ? -1 : 1) * .06 * w; }
      }
      if (YH.topla && sahip && !ea && !tut) {      // gövde topun olduğu yana ağırlık verir
        const e = clamp(tx, -.35, .35) * (1 - .5 * kos) - (this.tpx || 0); this.tpx = ilk ? 0 : (this.tpx || 0) + e * (1 - exp(-dt * 9)); this.pt[0] += this.tpx * .16; this.ek(SPINE, .03, this.tpx * .5, -this.tpx * .22); this.ek(CHEST, .02, this.tpx * .4, 0);
      } else this.tpx = 0;
      if (this.sk > 0) {      // topu saklar: alçalır, sırtını ve kalçasını rakibe verir, yakın kolla onu yoklar, arada omzunun üstünden bakar
        const w = sm(this.sk) * (1 - .45 * kos), a = -this.ska, x = sin(a), z = cos(a), i = x > 0 ? 0 : 1, g = i ? -1 : 1, bk = sm((sin(zaman * 2.6 + sd * 4) - .35) / .4);
        this.pt[0] += x * .06 * w; this.pt[2] += z * .06 * w; this.pt[1] -= .085 * w; this.ek(HIPS, .1 * w - z * .04 * w, 0, -x * .05 * w); this.ek(SPINE, .13 * w, 0, -x * .05 * w); this.ek(CHEST, .05 * w, 0, 0);
        this.mix(ARM[i], z < 0 ? .75 : -.35, 0, g * 1.0, .85 * w); this.mix(FORE[i], -.55, 0, 0, .85 * w); this.mix(ARM[1 - i], .1, 0, -g * .8, .6 * w); this.mix(FORE[1 - i], -.75, 0, 0, .6 * w);
        const y = clamp(a, -1.35, 1.35) * bk * w; this.t[HEAD * 3 + 1] = lerp(this.t[HEAD * 3 + 1], y * .6, bk * w); this.t[NECK * 3 + 1] = lerp(this.t[NECK * 3 + 1], y * .4, bk * w); this.t[HEAD * 3] -= .12 * bk * w;
      }
      if (ikw > 0) {      // omuz omuza: rakibe yaslanır, o taraftaki dirsek açılır, öbür kol dengeler
        const w = ikw, g = iky, i = g > 0 ? 0 : 1, n = .025 * sin(zaman * 10 + sd * 3); this.ek(HIPS, .04 * w, 0, -g * .07 * w); this.ek(SPINE, .06 * w, g * .08 * w, -g * (.11 + n) * w); this.ek(CHEST, 0, g * .1 * w, -g * .08 * w); this.ek(HEAD, 0, 0, g * .1 * w); this.pt[0] += g * .03 * w; this.pt[1] -= .035 * w;
        this.mix(ARM[i], .12 + n * 3, 0, g * .78, .85 * w); this.mix(FORE[i], -1.6, 0, -g * .25, .85 * w); this.ek(ARM[1 - i], -.1 * w, 0, -g * .5 * w); for (let b = 0; b < 9; b++) this.fr[b] = max(this.fr[b], b > 4 ? 5.5 : 7);
      }
      if (sv > 0 && ea !== A.kick) {      // savrulma: gövde itildiği yana kayar, kollar açılır, geniş adımlarla toparlanır
        const g = svy, e = eg(omT, [[0, 0], [.12, 1], [.3, .2], [.42, -.45], [.6, 0]]); this.ek(HIPS, .08 * sv, 0, g * .15 * e); this.ek(SPINE, .16 * sv, -g * .16 * e, g * .24 * e); this.ek(CHEST, .06 * sv, -g * .12 * e, g * .12 * e); this.ek(HEAD, -.08 * sv, 0, -g * .2 * e); this.pt[0] -= g * .07 * e; this.pt[1] -= .06 * sv;
        for (let i = 0; i < 2; i++) { const m = i ? -1 : 1, d = m === -g; this.mix(ARM[i], d ? -.5 + .3 * e : .25 - .4 * e, 0, m * (d ? 1.25 : .95), .8 * sv); this.mix(FORE[i], -.55, 0, 0, .8 * sv); } for (let b = 0; b < 9; b++) this.fr[b] = max(this.fr[b], b > 4 ? 6 : 8);
      }
      if (YH.darbe && sicT < .5 && !ea) {      // yerdekinin üstünden atlar: öndeki diz çekilir, arkadaki ayak kıvrılır, kollar açılır
        if (sicT < dt * 2.5 || this.sc === undefined) this.sc = this.ayak[0].z > this.ayak[1].z ? 0 : 1; const i = this.sc, w = yam(sicT, 0, .1, .32, .48); this.bacak(i, w, eg(sicT, [[0, -.6], [.14, -1.55], [.3, -1.05], [.46, -.5]]), (i ? -1 : 1) * .1, eg(sicT, [[0, .9], [.14, 1.35], [.32, .55], [.46, .25]]), .2); this.bacak(1 - i, w, eg(sicT, [[0, .3], [.14, .1], [.3, -.35], [.46, -.2]]), (i ? 1 : -1) * .16, eg(sicT, [[0, .6], [.16, 1.75], [.34, 1.5], [.46, .8]]), .7);
        this.ek(SPINE, .14 * w, 0, 0); this.ek(HIPS, .06 * w, 0, 0); this.mix(HEAD, .3, 0, 0, .6 * w); for (let j = 0; j < 2; j++) { const g = j ? -1 : 1; this.mix(ARM[j], j === i ? .35 : -.75, 0, g * 1.05, .85 * w); this.mix(FORE[j], -.6, 0, 0, .85 * w); this.fr[ARM[j]] = this.fr[FORE[j]] = 7; }
      }
      if (YH.iste && isT < .45 && !ea) { const w = sm(isT / .15) * (1 - sm((isT - .3) / .15)), i = isY >= 0 ? 0 : 1, g = i ? -1 : 1; this.mix(ARM[i], -1.5, 0, g * clamp(abs(isY), .12, 1.2), w); this.mix(FORE[i], -.12, 0, 0, w); this.fr[ARM[i]] = this.fr[FORE[i]] = 5.5; }      // pas ister
      { const w0 = YH.soluk && stam < 25 && v < .6 && !ea && !sahip && !gk ? 1 : 0; this.nef = ilk ? w0 : (this.nef || 0) + clamp(w0 - (this.nef || 0), -dt * 3, dt * 1.6); if (this.nef > 0) { const w = sm(this.nef), n = sin(zaman * 5.2 + sd); this.mix(HIPS, .34, 0, 0, w); this.mix(SPINE, .3 + .03 * n, 0, 0, w); this.mix(CHEST, .12 - .07 * n, 0, 0, w); this.mix(HEAD, -.3, hy * .5, 0, w); this.pt[1] -= .055 * w; this.pt[2] -= .07 * w; for (let i = 0; i < 2; i++) { const g = i ? -1 : 1; this.mix(ARM[i], -.95 + .03 * n, 0, g * .16, w); this.mix(FORE[i], -.28, 0, 0, w); if (this.kalca && w > .02) { this.bilek(i); const D = this.diz; this.elh[i] = { w, x: D[0] + g * .02, y: D[1] + .1, z: D[2] + .07 }; } } } }      // yorulan oyuncu durunca elleri dizinde soluklanır

      this.cozum(dt, ilk, bob, py); return this;
    }
    /* Sert dönüş ve ani fren: gidişin dışındaki ayak öne ve dışa basar, gövde çöküp içe yatar, o ayakla iterek çıkar */
    kesis(ea, af, al, v, vir, sahip, dt, ilk) {
      const o = this.ks || (this.ks = { w: 0, t: 9, i: 0, X: 0, Z: 0, bek: 0 }); if (ilk) { o.w = 0; o.t = 9; o.bek = 0; } o.bek -= dt; const a = hypot(af, al);
      if (o.t > 1 && o.bek <= 0 && !ea && !sahip && a > 7.2 && v > 1.6 && v < 5.4 && (af < -4.5 || abs(al) > 7.2)) {      // itilecek yön ivmenin tersidir; o taraftaki ayak havadaysa ya da yetişiyorsa basar
        const ix = -al / a, iz = -af / a, i = abs(ix) > .3 ? (ix > 0 ? 0 : 1) : this.ayak[0].yer ? 1 : 0; o.i = i; o.t = 0; o.bek = .5; o.hx = clamp(ix * .36 + dxs(this, .07), i ? -.42 : -.02, i ? .02 : .42) || (i ? -.1 : .1); o.hz = clamp(iz * .34 + dzs(this, .07), -.3, .46); o.w0 = clamp(vir * -.9, -.35, .35); o.yer = 0; o.g = clamp((a - 6) / 5, .4, 1);
      }
      o.cok = 0; if (o.t > 1) return; o.t += dt; const t = o.t, bas = .075, f = this.ayak[o.i]; let w;
      if (t < bas) { const u = t / bas; w = sm(u); if (ea) { o.t = 9; return; } this.ayakla(o.i, w, o.hx, BILEK + .05 * sin(PI * u), o.hz, -.1 * (1 - u), o.w0); }
      else {
        if (!o.yer) { o.yer = 1; [o.X, o.Z] = this.dun(o.hx, o.hz); o.H = this.h - o.w0; } const [x, z] = this.yerel(o.X, o.Z), uz = hypot(x - (o.i ? -.1 : .1), z), kal = .9 * sm((uz - .3) / .22) * (z < 0 ? 1 : .4), [y, k] = doner(kal), yw = clamp(root.Mac.angDiff(this.h, o.H), -.7, .7);
        if (!o.bit && (t > .27 || uz > .56 || ea || sahip === 2)) { o.bit = t; } const s = o.bit ? 1 - sm((t - o.bit) / .11) : 1; w = s; this.ayakla(o.i, w, x + sin(yw) * k, y, z + cos(yw) * k, kal, yw); if (w <= 0) { o.t = 9; o.bit = 0; return; }
      }
      o.cok = o.g * sm(t / .1) * (1 - sm((t - .16) / .2)); if (o.w < 0) o.w = 0;
    }
    // yere basan ayak: dünyadaki yeri sabit, topuk ya da burun üstünde döner
    basan(f, p) { const [x, z] = this.yerel(f.wx, f.wz), w = clamp(root.Mac.angDiff(this.h, f.wh), -1, 1), [y, k] = doner(p); return [x + sin(w) * k, y, z + cos(w) * k, p, w]; }
    tasi(f, T) { f.ox = f.x - T[0]; f.oy = f.y - T[1]; f.oz = f.z - T[2]; f.op = f.p - T[3]; f.ow = f.w - T[4]; }
    /* Top sürerken dokunuş: 0,1 sn önce havadaki ayak topun arkasına yönelir, temastan sonra 0,09 sn'de koşuya döner. */
    dokun(kala, dT, var_, v, HD, tem, dt, ilk) {
      const o = this.dok; let w = 0; if (ilk) o.w = 0;
      if (var_ && kala > 0 && kala < .1 && v > .8 && this.ty < .4 && this.tz > .15 && this.tz < .95) {
        if (!o.on && (o.w < .08 || kala < dt * 1.5)) { let en = 9; o.on = 1; o.w = min(o.w, .08); for (let i = 0; i < 2; i++) { const u = this.faz + (i ? .5 : 0) + tem * .5 * kala, e = abs(((HD - u) % 1 + 1.5) % 1 - .5) + max(0, (i ? 1 : -1) * this.tx - .06) * 1.2; if (e < en) { en = e; o.i = i; } } }
        const sg = o.i ? -1 : 1, x = clamp(this.tx, o.i ? -.3 : -.07, o.i ? .07 : .3), p = .16, bur = .14 * cos(p) - .045 * sin(p), by = BILEK + .03, uy = by - .045 * cos(p) - .14 * sin(p), yat = sqrt(max(.01, (TOPR + .053) ** 2 - (this.ty + .015 - uy) ** 2 - (this.tx - x) ** 2));
        if (o.on) { Object.assign(o, { x, y: by, z: clamp(this.tz - yat - bur, -.1, .46), p, sg }); w = min(sm(1 - kala / .1), o.w + dt / .045); }
      } else if (var_ && !(o.on && !o.don) && v > 1.5 && this.ty < .4 && dT > .05 && abs(this.tx) > .24 && hypot(this.tx, this.tz) < .95 && this.tz > -.1 && (o.don || o.w < .08 && !this.ayak[this.tx > 0 ? 0 : 1].yer)) {      // dönüşte yandaki top: o taraftaki ayak uzanır
        const u = hypot(this.tx, this.tz), m = clamp(u - .25, .2, .5) / u; if (!o.don) { o.don = o.on = 1; o.i = this.tx > 0 ? 0 : 1; } const sg = o.i ? -1 : 1; Object.assign(o, { x: this.tx * m, y: BILEK + .03, z: this.tz * m, p: .1, sg: clamp(atan2(this.tx, this.tz), -.6, .6) / .06 }); w = min(1, o.w + dt / .05);
      } else { o.don = 0; if (o.on && var_ && dT < .09) w = 1 - sm(dT / .09); if (kala <= 0 || kala > .1) o.on = w > 0 ? o.on : 0; if (w > 0) o.z = min(.5, o.z + v * .12 * dt); }
      o.w = max(w, o.w - dt / .08); if (o.w > 0 && !(Hareket.YENI.kosu && this.ks && this.ks.t < 1 && this.ks.i === o.i)) this.ayakla(o.i, o.w, o.x, o.y + .05 * sin(PI * clamp(1 - o.w, 0, 1)), o.z, o.p, o.sg * .06);
    }
    /* Kalecinin eldiveni topa gider: temastan 0,14 sn önce uzanır, çelince bilek 0,08 sn geri esner. Uçarken yakın el, ayaktayken iki el. */
    eldiven(dalis, yok, kt, kx, ky, kz, alT, py, dt, ilk) {
      const e = this.el; if (ilk) e.w = e.on = 0; let w = 0; const c = cos(this.egik), s = sin(this.egik);
      if (yok) e.on = 0; else if (kt < .14) {
        const y = ky / this.k - py / this.k - this.kalk, x = kx / this.k; e.T = [x * c + y * s, y * c - x * s, kz / this.k - .12]; if (!e.on) { e.on = 1; e.iki = !dalis; e.i = e.T[0] > 0 ? 0 : 1; } w = sm(1 - kt / .14);
      } else if (e.on) { if (alT < .26) { w = 1 - sm((alT - .08) / .18); e.b = .08 * sm(alT / .08); } else e.on = 0; }
      if (kt < .14) e.b = 0; e.w = max(w, e.w - dt / .15); if (e.w <= 0) return; const T = e.T;
      for (let i = 0; i < 2; i++) if (e.iki || i === e.i) { const u = dalis || !Hareket.YENI.kaleci ? 0 : max(this.yum || 0, e.on && kt < .14 && T[1] > 1.42 ? e.w * .4 : 0); this.elh[i] = { w: e.w, ilk: u > 0 ? [-2.2, (i ? 1 : -1) * .1, -.5] : undefined, x: T[0] + (e.iki ? (i ? -.1 : .1) * (1 - .4 * u) : 0), y: T[1] + .2 * u, z: T[2] + .26 * u - (e.b || 0) * (1 - u), hiz: 20 }; }
    }
    /* Pası karşılama: 0,18 sn önce uygun ayağın içi topa açılır, dizler kırılır; temasta ayak 12 cm geri çekilip topu yumuşatır. Göğüs yüksekliğinde gövde ve kollar hazırlanır. */
    karsila(ea, A, kt, kx, ky, kz, alT, dt, ilk) {
      const q = this.kr; if (ilk) q.w = q.on = 0; let w = 0; const x = kx / this.k, y = ky / this.k, z = kz / this.k;
      if (kt < .18 && !ea) {
        w = sm(1 - kt / .18); if (!q.on) { q.on = y > .8 ? 2 : 1; q.i = abs(x) > .07 ? (x > 0 ? 0 : 1) : this.ayak[0].yer === this.ayak[1].yer ? this.ustun : this.ayak[0].yer ? 1 : 0; }
        const L = hypot(x, z) || 1, g = q.i ? -1 : 1, W = g * .95; q.yw = W; q.bx = clamp(atan2(x, z), -.9, .9); q.x = clamp(x - x / L * .19 - sin(W) * .05, q.i ? -.42 : -.1, q.i ? .1 : .42); q.y = clamp(y, BILEK + .035, .5); q.z = clamp(z - z / L * .19 - cos(W) * .05, -.12, .46); q.g = 0; q.uz = Hareket.YENI.topla ? clamp((L - .46) / .3, 0, 1) : 0; if (q.uz) { const e = 1 + .5 * q.uz; q.x = clamp(q.x * e, -.56, .56); q.z = clamp(q.z * e, -.3, .66); }      // uzak top: açılıp uzanır
      } else if (q.on && alT < .3) { w = 1 - sm((alT - .1) / .15); q.g = .12 * sm(alT / .1); } else q.on = 0;
      q.w = max(w, q.w - dt / .12); if (q.w <= 0) return; w = q.w; if (q.on) q.tur = q.on;
      if (q.tur === 1) { this.ayakla(q.i, w, q.x, q.y + .03 * sin(PI * (1 - w)) , q.z - q.g, -.12, q.yw); this.pt[1] -= .05 * w; this.ek(SPINE, .05 * w, q.bx * .14 * w, 0); this.ek(CHEST, .03 * w, q.bx * .15 * w, 0); for (let i = 0; i < 2; i++) this.ek(ARM[i], 0, 0, (i ? -1 : 1) * .22 * w);
        if (q.uz) { const u = q.uz * w; this.pt[1] -= .13 * u; this.pt[0] += q.x * .24 * u; this.pt[2] += q.z * .24 * u; this.ek(SPINE, .12 * u, 0, q.x * .25 * u); for (let i = 0; i < 2; i++) { const g = i ? -1 : 1; this.mix(ARM[i], i === q.i ? .45 : -.5, 0, g * 1.05, .7 * u); this.mix(FORE[i], -.45, 0, 0, .7 * u); } } }
      else if (ea !== A.chest) { this.ek(SPINE, -.14 * w, 0, 0); this.ek(CHEST, -.1 * w, 0, 0); this.pt[1] -= .04 * w; for (let i = 0; i < 2; i++) { const g = i ? -1 : 1; this.mix(ARM[i], .25, 0, g * .8, w * .8); this.mix(FORE[i], -.75, 0, 0, w * .8); } }
    }
    // dururken: ayaklar yerinde kalır; gövde fazla uzaklaşır ya da dönerse küçük bir adım atılır
    dururken(f, g, i, sg, hazir, dt, ilk, v, dx, dz, ea) {
      const ex = sg * (hazir ? .2 : .105), ez = (hazir ? .02 : (i === this.ustun ? -.045 : .04)) , ew = sg * (hazir ? .3 : .2);
      if (ilk) { f.w = ew; this.kilitle(f, ex, ez); return this.basan(f, 0); }
      const havada = !f.yer && !f.ad, [x, z] = f.yer ? this.yerel(f.wx, f.wz) : [f.x, f.z], w = f.yer ? root.Mac.angDiff(this.h, f.wh) : f.w, uz = hypot(x - ex - dx * v * .1, z - ez - dz * v * .1);
      if (!f.ad && (havada || (uz > .15 || abs(w - ew) > .42) && (g.yer || uz > .55) && (uz > hypot(g.x + ex, g.z - ez) - .12 || uz > .3))) { const [wx, wz] = this.dun(f.x, f.z); f.ad = { t: 0, wx, wz, y: f.y, p: f.p, w: this.h - f.w, sur: clamp(.17 + uz * .22, .17, .28) }; if (havada && !g.yer && !(g.ad && g.ad.yakin) && (f.y < g.y || f.y === g.y && !i)) Object.assign(f.ad, { yakin: 1, sur: clamp((f.y - BILEK) * .5, .05, .09), hx: lerp(f.x, ex, .3), hz: clamp(f.z, -.3, .34) }); f.yer = false; f.ox = f.oy = f.oz = f.op = f.ow = 0; }
      if (f.ad) {
        const a = f.ad; a.t += dt; const q = clamp(a.t / a.sur, 0, 1), e = sm(q), [x0, z0] = this.yerel(a.wx, a.wz), w0 = root.Mac.angDiff(this.h, a.w), hx = a.yakin ? a.hx : ex + dx * v * .12, hz = a.yakin ? a.hz : ez + dz * v * .12;
        const T = [lerp(x0, hx, e), lerp(a.y, BILEK, e) + (a.yakin ? 0 : sin(PI * q) * (.045 + .05 * min(1, hypot(hx - x0, hz - z0)))), lerp(z0, hz, e), lerp(a.p, 0, e) + sin(PI * q) * .3 * (1 - q), lerp(w0, ew, e)];
        if (q >= 1) { f.w = T[4]; this.kilitle(f, T[0], T[2]); } return T;
      }
      return this.basan(f, 0);
    }

    // hangi ayak: top bir yanda ise o ayak; değilse güçlü ayak, koşarken de geride kalan ayak
    sec(o, A, tx) {
      const F = this.ayak, geri = F[0].z < F[1].z ? 0 : 1; let k = this.ustun;
      if (o.act === A.kick) { if (abs(tx) > .13) k = tx > 0 ? 0 : 1; else if (abs(F[0].z - F[1].z) > .3 && o.tur !== 1) k = geri; }
      else if (o.act === A.tackle || o.act === A.slide) k = abs(tx) > .06 ? (tx > 0 ? 0 : 1) : geri;
      else if (o.act === A.stumble) k = geri; o.k = k; o.dk = null; o.te = [this.tx, this.ty, this.tz];
    }
    // basılan yer erişim dışına çıktıysa ağırlığı söner
    eris(i, x, z) { return 1 - sm((hypot(x - (i ? -.1 : .1), z) - .46) / .2); }
    ayakla(i, w, x, y, z, p, yw, d) { const q = this.ov[i]; q.d = d || 0; q.w = w; q.x = x; q.y = y; q.z = z; q.p = p || 0; q.yw = yw || 0; }
    bacak(i, w, a, b, k, f, d) { const q = this.fk[i]; q.w = w; q.a = a; q.b = b; q.k = k; q.f = f || 0; q.d = d || 0; }

    /* Diz yerde: uyluk, kalçanın o anki yüksekliğinden hesaplanır; yon 1 diz geride (yüzükoyun), -1 diz önde (oturur gibi). Baldır yere yatar. */
    dizde(yon) { const h = (this.kalca ? this.kalca[1] : this.p[1]) - .035, f = acos(clamp((h - .065) / UYLUK, .02, 1)); return { f, a: yon * f - this.r[0], k: clamp(1.56 - yon * f, .1, 2.25) }; }

    eylem(o, A, zaman, dt, v, tut, py) {
      const t = o.t, H = max(o.H, .05), K = o.k, D = 1 - K, q = K ? 1 : -1, sk = -q, sd = this.sd;     // K vuran ayak, D dayanak; q sağ ayak için +1
      const ka = ARM[K], kf = FORE[K], da = ARM[D], df = FORE[D], hiz = f => { for (let i = 0; i < 9; i++) this.fr[i] = i > 4 ? f * .8 : f; };
      if (o.act === A.jest) return this.jest(o, t, hiz, v);
      if (o.act === A.celebrate && o.ce) return this.sarilma(o, zaman, hiz);
      if ((o.ce || o.act === A.punch) && this.yeni(o, A, t, H, K, D, q, ka, kf, da, df, hiz, v, tut)) return;
      if ((o.act === A.fall || o.act === A.stumble) && Hareket.YENI.dusme && this.dus2(o, A, t, H, K, D, q, hiz)) return;
      if (o.act === A.kick && root.YAKALA && o.tur && o.tur < 3) this.yakala(o, q, K, D, hiz);
      else if (o.act === A.kick) {
        const sut = o.tur === 1, pas = o.tur === 2, p = sut ? .5 + .5 * o.p : pas ? .3 + .25 * o.p : .62, w = yam(t, 0, .05, H + .22, H + .54), s = H, G = H + .5, gr = clamp((H - .05) / .13, .25, 1); hiz(11);
        if (t < H) o.te = [clamp(this.tx, -.3, .3), clamp(this.ty, .1, .5), clamp(this.tz, .22, .62)]; const [bx, bY, bz] = o.te;
        // dayanak ayağı topun yanına basar ve vuruş boyunca yerinde kalır
        const td = H * .5, dx = bx + q * .19, dz = bz - .1;
        if (t < td || !o.dk) { const e = sm(t / td); this.ayakla(D, yam(t, 0, td * .8, 9, 10), dx, BILEK + .06 * sin(PI * clamp(t / td, 0, 1)), dz, -.1 * (1 - e), q * .06); if (t >= td) o.dk = this.dun(dx, dz); }
        if (o.dk) { const [x, z] = this.yerel(...o.dk), kal = sut ? eg(t, [[H, 0], [H + .1, .55 * p], [H + .24, .9]]) : eg(t, [[H, 0], [H + .16, .4]]), [y, kk] = doner(kal); this.ayakla(D, (1 - sm((t - H - .1) / .2)) * this.eris(D, x, z), x, y, z + kk, kal, q * .06); }
        // vuran ayak: geri açılır, diz önde gelir, topa vurur, yukarı devam eder
        const cy = clamp(bY + (sut ? .035 : .0), .1, .55), cz = bz - (pas ? .13 : .17), yuk = sut ? .34 + .6 * o.p : pas ? .22 : .62, ile = sut ? .58 + .18 * o.p : pas ? .46 : .56;
        const X = eg(t, [[0, sk * .1], [s * .5, sk * .17], [s, bx + sk * .015], [s + .1, bx - sk * .03 * p], [s + .24, -sk * .06 * p], [G, sk * .08]]);
        const Y = eg(t, [[0, .16], [s * .3, .2 + .24 * p * gr], [s * .5, .2 + .38 * p * gr], [s * .8, .13 + .1 * p * gr], [s, cy], [s + .06, lerp(cy, yuk, .5)], [s + .13, yuk], [s + .24, yuk * .72], [G, .16]]);
        const Z = eg(t, [[0, -.22], [s * .3, -.2 - .3 * p * gr], [s * .5, -.18 - .36 * p * gr], [s, cz], [s + .06, cz + .22], [s + .13, ile], [s + .25, ile * .72], [G, .1]]);
        const P = pas ? eg(t, [[0, .5], [s * .5, .5], [s, -.08], [s + .15, -.1], [G, 0]]) : eg(t, [[0, .7], [s * .5, 1.25], [s, sut ? .8 : .42], [s + .13, sut ? .35 : .1], [G, .1]]);
        this.ayakla(K, yam(t, 0, H * .35, H + .24, H + .52), X, Y, Z, P, pas ? sk * eg(t, [[0, .2], [s * .6, .85], [s + .14, .8], [G, .1]]) : sk * .1);
        this.mix(HIPS, eg(t, [[0, .06], [s * .5, .1], [s, -.04 * p], [s + .12, -.2 * p], [G, 0]]), q * eg(t, [[0, -.1], [s * .5, (pas ? -.42 : -.5) * lerp(p, 1, .4)], [s, pas ? -.18 : .02], [s + .12, .46 * p], [s + .26, .32 * p], [G, 0]]), -q * eg(t, [[0, 0], [s * .6, .1], [s, .2 * p], [s + .14, .14 * p], [G, 0]]), w);
        this.mix(SPINE, eg(t, [[0, .05], [s * .5, -.17 * p], [s, .08], [s + .13, .34 * p], [s + .28, .24 * p], [G, .06]]), q * eg(t, [[0, 0], [s * .5, -.12 * p], [s + .1, -.12 * p], [G, 0]]), -q * eg(t, [[0, 0], [s, .1 * p], [G, 0]]), w);
        this.mix(CHEST, eg(t, [[0, .05], [s * .5, -.13 * p], [s, .1], [s + .13, .24 * p], [G, .05]]), q * eg(t, [[0, 0], [s * .5, .34 * p], [s, .02], [s + .13, -.38 * p], [G, 0]]), 0, w);
        this.mix(da, eg(t, [[0, .1], [s * .5, .62 * p], [s, -.25], [s + .13, -1.0 * p], [s + .3, -.55 * p], [G, 0]]), 0, q * eg(t, [[0, .3], [s * .5, 1.25 * p], [s, 1.0 * p], [s + .14, .45], [G, .2]]), w); this.mix(df, -eg(t, [[0, .5], [s * .5, .35], [s + .12, .85], [G, .4]]), 0, 0, w);
        this.mix(ka, eg(t, [[0, 0], [s * .5, -.5 * p], [s, .15], [s + .13, .92 * p], [s + .3, .55 * p], [G, 0]]), 0, sk * eg(t, [[0, .3], [s * .5, .45], [s + .12, .78 * p], [G, .2]]), w); this.mix(kf, -eg(t, [[0, .6], [s * .5, .9], [s + .12, .35], [G, .4]]), 0, 0, w);
        const bak = eg(t, [[0, .3], [s, .42], [s + .1, .3], [s + .3, -.05], [G, 0]]); this.mix(HEAD, bak, this.t[HEAD * 3 + 1] * (t < H + .1 ? 0 : 1), 0, w); this.mix(NECK, bak * .3, 0, 0, w);
        const P0 = this.pt; P0[0] = lerp(P0[0], q * (.05 + .05 * p), w); P0[1] += eg(t, [[0, 0], [s * .55, -.055], [s, -.035], [s + .13, .02 * p], [s + .3, -.03], [G, 0]]); P0[2] += eg(t, [[0, 0], [s * .5, .03], [s, sut ? .02 : .08], [s + .14, .1 * p], [G, 0]]);
      } else if (o.act === A.tackle) {
        // ayakta müdahale: öne uzun adım, ayak tabanı topa uzanır, diğer diz kırılır
        const w = yam(t, 0, .09, .3, .6); hiz(10); if (t < .22) { const u = hypot(this.tx, this.tz) || 1, m = clamp(u - .1, .45, .74); o.te = [clamp(this.tx / u * m, -.3, .3), 0, max(.35, this.tz / u * m)]; }
        if (!o.dk) o.dk = this.dun(this.ayak[D].x, this.ayak[D].z); let [x, z] = this.yerel(...o.dk); const ux = hypot(x, z); if (ux > .5) { x *= .5 / ux; z *= .5 / ux; o.dk = this.dun(x, z); } const kal = .95 * yam(t, .02, .14, .3, .5), [y, kk] = doner(kal);
        this.ayakla(D, yam(t, 0, .05, .26, .5), x, y, z + kk, kal, q * .1);
        this.ayakla(K, yam(t, 0, .07, .3, .56), o.te[0], eg(t, [[0, .16], [.05, .22], [.13, .12], [.3, .1], [.5, .14]]), eg(t, [[0, -.05], [.13, o.te[2]], [.3, o.te[2] + .04], [.5, .1]]), eg(t, [[0, .2], [.1, -.32], [.3, -.15], [.5, 0]]), sk * .55);
        this.mix(HIPS, .12, -q * eg(t, [[0, 0], [.13, -.34], [.3, -.3], [.6, 0]]), q * .1, w); this.mix(SPINE, .26, -q * .1, -q * .08, w); this.mix(CHEST, .16, -q * .22, 0, w);
        this.mix(da, -.75, 0, q * .85, w); this.mix(df, -.75, 0, 0, w); this.mix(ka, .7, 0, sk * .8, w); this.mix(kf, -.5, 0, 0, w); this.mix(HEAD, .32, 0, 0, w);
        if (root.YAKALA && root.YAKALA.mud) this.kayit('mud', clamp(26 + (t - .13) * 75, 4, 55), .85 * w, q, 0);
        this.pt[1] = lerp(this.pt[1], .7, w); this.pt[2] += .2 * w; this.pt[0] += sk * .03 * w;
      } else if (o.act === A.slide) {
        // kayarak: kalçaya iniş, uzanan bacak, altta katlanan bacak, yere dayanan el; sonra diz üstünden doğrulma
        const w = yam(t, 0, .13, .98, 1.36), yat = yam(t, .02, .17, .6, .92); hiz(8); if (t < .3 && !o.kalk) o.kalk = 0;
        this.pt[1] = lerp(this.pt[1], eg(t, [[0, .84], [.08, .6], [.18, .2], [.3, .175], [.6, .18], [.72, .235], [.86, .38], [1.0, .56], [1.16, .77], [1.36, .88]]), w); this.pt[2] = lerp(this.pt[2], eg(t, [[0, 0], [.17, -.12], [.62, -.12], [.85, .02], [1.1, .04]]), w); this.pt[0] = lerp(this.pt[0], -sk * .04 * yat, w);
        this.mix(HIPS, eg(t, [[0, 0], [.1, -.4], [.2, -.98], [.6, -.95], [.78, -.2], [.95, .38], [1.12, .3], [1.36, .06]]), -q * eg(t, [[0, 0], [.18, -.42], [.62, -.36], [.95, 0]]), q * -.3 * yat, w);
        this.mix(SPINE, eg(t, [[0, .1], [.2, .34], [.6, .42], [.8, .4], [1.0, .3], [1.36, .05]]), -q * .18 * yat, q * .12 * yat, w); this.mix(CHEST, eg(t, [[0, .1], [.2, .22], [.6, .28], [.95, .2], [1.36, .05]]), q * .2 * yat, 0, w);
        const diz = this.dizde(-1), dw = sm((t - .56) / .12);      // kalkarken önce altta kalan diz ve öndeki ayak yerleşir, kalça onların üstünde yükselir
        this.bacak(K, yam(t, 0, .12, .5, .7), eg(t, [[0, -.6], [.16, -.6], [.5, -.56], [.7, -.8]]), sk * .06, eg(t, [[0, .6], [.14, .1], [.5, .05], [.72, 1.1]]), -.3);
        this.bacak(D, yam(t, 0, .12, .94, 1.08), lerp(eg(t, [[0, -.2], [.18, -.56], [.6, -.6]]), diz.a, dw), q * .4 * yat, lerp(eg(t, [[0, .8], [.18, 1.85], [.62, 1.9]]), diz.k, dw), .7, q * 1.4 * lerp(yat, sm((diz.f - .5) / .5), dw));
        if (t > .48) { if (t > .8 && !o.dk) o.dk = this.dun(sk * .1, .32); let x = sk * .1, z = eg(t, [[.48, .7], [.8, .32]]); if (o.dk) [x, z] = this.yerel(...o.dk); this.ayakla(K, yam(t, .48, .5, 1.04, 1.22), x, BILEK, z, o.dk ? 0 : -.25 * (1 - sm((t - .6) / .2)), 0); this.ayakla(D, yam(t, .9, .96, 1.14, 1.34), q * .11, BILEK + .055, -.2, .75, 0); }
        const g = eg(t, [[0, 0], [.18, 1], [.62, 1], [.86, .55], [1.05, 0]]); this.mix(da, lerp(-.3, .98, g), 0, q * lerp(.3, .55, g), w); this.mix(df, -lerp(.8, .18, g), 0, 0, w);
        this.mix(ka, eg(t, [[0, -.2], [.18, -.75], [.6, -.6], [.8, -1.0], [1.05, -.2]]), 0, sk * eg(t, [[0, .4], [.18, 1.05], [.6, .85], [.9, .3]]), w); this.mix(kf, -.55, 0, 0, w); this.mix(HEAD, .28 * yat, this.t[HEAD * 3 + 1] * .5, 0, w);
      } else if (o.act === A.dive) {
        // kaleci: önce çöküp iter, uzanır, yere iner, diz üstünden kalkar. Eğim simülasyondaki erişimle aynıdır.
        const y0 = sign(o.p) || 1, yan = y0 * (sign(cos(this.h0)) || 1), w = yam(t, 0, .07, 1.05, 1.42), ust = yan > 0 ? 0 : 1, alt = 1 - ust, gg = ust ? -1 : 1, kalk = sm((t - .82) / .36); hiz(13);
        const th = lerp(abs(o.p), max(abs(o.p), 1.5), sm((t - .44) / .2)) * clamp(t / H, 0, 1) * eg(t, [[0, 1], [.82, 1], [1.0, .62], [1.18, .12], [1.3, 0]]); this.egik = yan * th; this.kalk = .15 * sin(th) * (1 - kalk);
        const it = yam(t, 0, .05, .09, .22), ucus = yam(t, .08, .2, .5, .72), otur = yam(t, .76, .98, 1.02, 1.32);
        this.bacak(ust, yam(t, 0, .06, 1.1, 1.4), -.75 * it - .95 * ucus - .5 * (1 - ucus) * (1 - it) - otur * .9, gg * .1, .95 * it + 1.35 * ucus + .6 * (1 - ucus) * (1 - it) + otur * 1.3, .4);
        this.bacak(alt, yam(t, 0, .06, 1.1, 1.4), -.6 * it + .18 * ucus - otur * 1.2, -gg * .08, 1.0 * it + .12 * ucus + .35 * (1 - ucus) * (1 - it) + otur * 1.8, .75 * ucus);
        this.pt[1] = lerp(this.pt[1], .9 - .16 * it - .34 * otur, w); this.pt[0] *= 1 - w; this.pt[2] *= 1 - w; this.mix(HIPS, .1 * it - .05 * ucus + .5 * otur, yan * .12 * ucus, 0, w); this.mix(SPINE, .25 * it - .16 * ucus + .4 * otur, 0, yan * .1 * ucus, w); this.mix(CHEST, -.1 * ucus + .2 * otur, 0, yan * .08 * ucus, w);
        const uz = eg(t, [[0, .2], [.12, .85], [H, 1], [.55, 1], [.72, .72], [1.0, .3]]);
        for (let i = 0; i < 2; i++) { const g = i ? -1 : 1, on = i === ust ? 1 : .94; this.mix(ARM[i], tut ? lerp(-2.4, -1.0, sm((t - .5) / .25)) : -3.0 * uz * on, 0, g * (tut ? -.04 : .06 + .5 * (1 - uz)), w); this.mix(FORE[i], tut ? lerp(-.65, -1.45, sm((t - .5) / .25)) : -.1 - 1.0 * (1 - uz), 0, 0, w); }
        this.mix(HEAD, -.3 * ucus, 0, yan * .12, w); this.mix(NECK, -.15 * ucus, 0, 0, w);
      } else if (o.act === A.fall) {
        // takılıp düşme: öne sendeler, elleriyle karşılar, iter, dizinden kalkar
        const w = yam(t, 0, .1, 1.3, 1.58); hiz(8);
        this.pt[1] = lerp(this.pt[1], eg(t, [[0, .86], [.12, .74], [.24, .42], [.36, .17], [.46, .19], [.56, .155], [.8, .16], [.92, .28], [1.04, .46], [1.12, .54], [1.2, .59], [1.36, .77], [1.58, .88]]), w); this.pt[2] = lerp(this.pt[2], eg(t, [[0, 0], [.2, .24], [.36, .34], [.85, .34], [1.1, .16], [1.4, 0]]), w);
        this.mix(HIPS, eg(t, [[0, .1], [.12, .45], [.24, 1.0], [.36, 1.46], [.82, 1.45], [.95, 1.25], [1.08, .85], [1.2, .5], [1.4, .2], [1.58, .05]]), .15 * sk, .12 * sk * (1 - sm((t - .9) / .3)), w);
        this.mix(SPINE, eg(t, [[0, .1], [.15, .3], [.36, -.12], [.84, -.14], [1.0, .1], [1.2, .35], [1.58, .05]]), 0, 0, w); this.mix(CHEST, eg(t, [[0, .1], [.36, -.1], [.84, -.1], [1.1, .2], [1.58, 0]]), 0, 0, w);
        const diz = this.dizde(1), dw = sm((t - .74) / .14);      // dizler yerde öne toplanır, sonra bir ayak öne basar
        this.bacak(K, yam(t, 0, .1, 1.14, 1.28), lerp(eg(t, [[0, .2], [.16, .55], [.36, .1], [.84, .05]]), diz.a, dw), sk * .12, lerp(eg(t, [[0, .9], [.16, 1.3], [.36, .85], [.5, .3], [.84, .25]]), diz.k, dw), .7);
        this.bacak(D, yam(t, 0, .1, 1.04, 1.16), lerp(eg(t, [[0, -.5], [.14, -.35], [.36, -.05], [.84, 0]]), diz.a, dw), q * .16, lerp(eg(t, [[0, .7], [.2, 1.0], [.36, .4], [.5, .7], [.84, .3]]), diz.k, dw), .7);
        if (t > 1) { if (t > 1.24 && !o.dk) o.dk = this.dun(q * .11, .27); let x = q * .11, y = eg(t, [[1, BILEK + .04], [1.12, BILEK + .08], [1.24, BILEK]]), z = eg(t, [[1, -.22], [1.1, -.1], [1.24, .27]]); if (o.dk) { [x, z] = this.yerel(...o.dk); y = BILEK; } this.ayakla(D, yam(t, 1.02, 1.06, 1.38, 1.56), x, y, z, 0, 0); this.ayakla(K, yam(t, 1.12, 1.2, 1.36, 1.54), sk * .1, BILEK + .055, -.2, .75, 0); }
        for (let i = 0; i < 2; i++) { const g = i ? -1 : 1, e = i * .03; this.mix(ARM[i], eg(t - e, [[0, -.3], [.14, -1.5], [.28, -1.75], [.4, -1.5], [.84, -1.35], [1.0, -1.45], [1.2, -.7], [1.5, 0]]), 0, g * eg(t, [[0, .5], [.14, .75], [.36, .5], [.84, .55], [1.1, .25]]), w); this.mix(FORE[i], -eg(t - e, [[0, .5], [.2, .35], [.38, 1.35], [.84, 1.45], [1.0, .3], [1.2, .9], [1.5, .4]]), 0, 0, w); }
        this.mix(HEAD, eg(t, [[0, 0], [.3, -.5], [.45, -.15], [.8, .05], [1.0, -.4], [1.3, 0]]), .3 * sk, 0, w);
        if (o.ce === 3) {      // göğüs üstünde kayar: kollar gidiş yönüne uzanır, baş ve ayaklar kalkık
          const k = yam(t, .1, .3, .68, .92); for (let i = 0; i < 2; i++) { const g = i ? -1 : 1; this.mix(ARM[i], -2.75 + .12 * i, 0, g * .3, k); this.mix(FORE[i], -.3, 0, 0, k); const F = this.fk[i]; F.k = lerp(F.k, i === K ? .95 : .55, k * sm((t - .3) / .15)); }
          this.mix(CHEST, -.2, 0, 0, k); this.mix(NECK, -.25, 0, 0, k); this.mix(HEAD, -.5, .1 * sin(t * 9), 0, k);
        }
      } else if (o.act === A.header) {
        // kafa: kollar yukarı çeker, gövde yay gibi gerilir, boyunla vurur, dizler kırılarak iner
        const w = yam(t, 0, .06, .46, .72), h1 = yam(t, .02, .16, .3, .48); hiz(12); const kr = eg(t, [[0, 0], [H * .65, -.34], [H + .05, .42], [H + .18, .36], [.7, .05]]);
        this.mix(HIPS, -kr * .3, 0, 0, w); this.mix(SPINE, kr, 0, 0, w); this.mix(CHEST, kr * .65, 0, 0, w); this.mix(NECK, kr * .5, this.t[NECK * 3 + 1], 0, w); this.mix(HEAD, kr * .5, this.t[HEAD * 3 + 1], 0, w);
        this.bacak(0, h1, eg(t, [[0, 0], [H, .38], [H + .1, -.12], [.5, -.25]]), .09, eg(t, [[0, .3], [H, 1.15], [H + .12, .6], [.5, .3]]), .55); this.bacak(1, h1, eg(t, [[0, -.1], [H, .2], [H + .1, -.3], [.5, -.2]]), -.09, eg(t, [[0, .3], [H, .85], [H + .12, .5], [.5, .3]]), .55);
        for (let i = 0; i < 2; i++) { const g = i ? -1 : 1; this.mix(ARM[i], eg(t, [[0, .2], [H * .7, -1.25], [H + .07, .1], [H + .2, .45], [.7, 0]]), 0, g * eg(t, [[0, .4], [H * .7, .95], [H + .1, .85], [.7, .25]]), w); this.mix(FORE[i], -eg(t, [[0, .8], [H, 1.15], [H + .12, .8], [.7, .4]]), 0, 0, w); }
      } else if (o.act === A.celebrate) this.sevin(o, zaman, v, hiz);
      else if (o.act === A.throw) {
        const w = yam(t, 0, .08, .4, .72), ust = o.tur !== 2; hiz(10); const c = ARM[1], cf = FORE[1];                       // sağ elle atış; sol ayak öne basar
        this.ayakla(0, yam(t, 0, .12, .36, .6), .1, eg(t, [[0, .1], [.08, .17], [.18, BILEK]]), eg(t, [[0, .05], [.18, .36], [.6, .3]]), 0, 0); this.ayakla(1, yam(t, 0, .12, .36, .6), -.12, doner(.6)[0], -.2, .6 * sm(t / .2), -.3);
        if (ust) { this.mix(c, eg(t, [[0, -.6], [H * .55, -2.75], [H, -2.3], [H + .12, -.7], [.6, -.1]]), 0, -eg(t, [[0, .2], [H * .55, .7], [H, .35], [.6, .2]]), w); this.mix(cf, -eg(t, [[0, 1.1], [H * .55, 1.7], [H, .45], [H + .12, .25], [.6, .5]]), 0, 0, w); }
        else { this.mix(c, eg(t, [[0, -.5], [H * .42, .85], [H * .75, .3], [H, -.85], [H + .12, -1.35], [.6, -.2]]), 0, -.2, w); this.mix(cf, -.2, 0, 0, w); this.pt[1] -= eg(t, [[0, .1], [H * .5, .2], [H, .3], [H + .15, .26], [.6, .1]]) * w; }
        this.mix(ARM[0], eg(t, [[0, -.6], [H * .6, -1.2], [H + .1, .3], [.6, 0]]), 0, .5, w); this.mix(FORE[0], -.6, 0, 0, w);
        this.mix(HIPS, .08, eg(t, [[0, 0], [H * .55, -.3], [H + .1, .25], [.7, 0]]), 0, w); this.mix(SPINE, eg(t, [[0, .05], [H * .55, ust ? -.12 : .45], [H + .1, ust ? .3 : .68], [.7, .05]]), 0, 0, w); this.mix(CHEST, .08, eg(t, [[0, 0], [H * .55, -.4], [H + .1, .4], [.7, 0]]), 0, w); this.pt[2] += .09 * w;
        if (tut) this.elh[1] = { w: sm((t - H + .11) / .095), x: 0, y: (ust ? 1.5 : .45) / this.k, z: .55 / this.k, top: 1, ilk: ust ? [-1.88, .42, -.4] : [-.9, .35, -.37] };
      } else if (o.act === A.stumble) {
        const w = yam(t, 0, .08, .24, .6), e = sin(t * 17) * exp(-t * 4); hiz(7); this.mix(HIPS, .3, -q * .18, q * .14 * w, w); this.mix(SPINE, .34, q * .2, sk * .16, w); this.mix(CHEST, .15, q * .15, 0, w); this.pt[1] -= .1 * w; this.pt[0] += sk * .05 * w; this.pt[2] += .08 * w;
        this.mix(da, -.9 + e, 0, q * 1.2, w); this.mix(ka, .5 - e, 0, sk * 1.35, w); this.mix(df, -.45, 0, 0, w); this.mix(kf, -.6, 0, 0, w); this.mix(HEAD, -.15, this.t[HEAD * 3 + 1] * .5, 0, w);
      } else if (o.act === A.skill) {
        // çalım: önce ters yana omuz atar, sonra patlayarak çıkar
        const s = sign(o.p) || 1, w = yam(t, 0, .05, .3, .5), e = eg(t, [[0, 0], [.08, 1], [.17, -.3], [.27, -1], [.5, 0]]), a = s > 0 ? 0 : 1, g = a ? -1 : 1; hiz(11);
        this.ek(HIPS, .06 * w, 0, -s * .1 * e); this.ek(SPINE, .12 * w, s * .18 * e, -s * .26 * e); this.ek(CHEST, .06 * w, s * .24 * e, -s * .12 * e); this.pt[0] += s * .1 * e; this.pt[1] -= .085 * yam(t, 0, .08, .2, .42);
        if (o.br === undefined) { const e = sm(t / .05), [X, Z] = o.dk ? this.yerel(...o.dk) : [g * .3 + dxs(this, .1), .1 + dzs(this, .07)]; if (!o.dk) { o.dk = this.dun(X, Z); }
          const uz = hypot(X - g * .1, Z), kal = .95 * sm((uz - .34) / .2) * sm((t - .06) / .03), [y, kk] = doner(kal); this.ayakla(a, e, X, y + .07 * sin(PI * sqrt(e)), Z + kk, kal, g * .25); if (t > .06 && uz > .5 || t > .2) Object.assign(o, { br: t, bx: X, by: y, bz: Z + kk, bp: kal }); }
        if (o.br !== undefined) { const u = (t - o.br) / .075; if (u < 1) this.ayakla(a, 1 - sm(u), o.bx * (1 - .5 * u), o.by + .1 * sin(PI * min(1, u * .7 + .12)), o.bz * (1 - .5 * u), lerp(o.bp, .5, u), g * .25); }
        this.mix(ARML, -.35 + .5 * e * s, 0, .8, w); this.mix(ARMR, -.35 - .5 * e * s, 0, -.8, w); this.mix(FOREL, -.8, 0, 0, w); this.mix(FORER, -.8, 0, 0, w); this.ek(HEAD, 0, s * .3 * e, 0);
      } else if (o.act === A.chest) {
        const w = yam(t, 0, .07, .26, .5), k = eg(t, [[0, 0], [.09, -.3], [.2, .02], [.32, .16], [.5, 0]]); hiz(10); this.mix(HIPS, .14, 0, 0, w); this.mix(SPINE, k, 0, 0, w); this.mix(CHEST, k * .8, 0, 0, w); this.mix(ARML, .35, 0, .95, w); this.mix(ARMR, .35, 0, -.95, w); this.mix(FOREL, -.75, 0, 0, w); this.mix(FORER, -.75, 0, 0, w); this.mix(HEAD, .42, 0, 0, w); this.pt[1] -= .085 * w; this.pt[2] += .05 * w;
      } else if (o.act === A.sad) {
        const w = sm(t / .7), m = sd % 3, sal = sin(zaman * 1.1 + sd); hiz(3.4); this.pt[1] -= .015 * w;
        if (m < 1.2) { for (let i = 0; i < 2; i++) { const g = i ? -1 : 1; this.mix(ARM[i], -2.5, 0, g * .78, w); this.mix(FORE[i], -2.0, 0, g * .25, w); } this.mix(SPINE, -.06 + .03 * sal, 0, .03 * sal, w); this.mix(HEAD, .22, .12 * sal, 0, w); }
        else if (m < 2.1) { for (let i = 0; i < 2; i++) { const g = i ? -1 : 1; this.mix(ARM[i], .25, 0, g * .55, w); this.mix(FORE[i], -1.3, 0, -g, w); } this.mix(HEAD, .5, .18 * sal, 0, w); this.mix(SPINE, .2, 0, .04 * sal, w); this.mix(CHEST, .12, 0, 0, w); }
        else { this.mix(ARML, .02 + .05 * sal, 0, .1, w); this.mix(ARMR, .02 - .05 * sal, 0, -.1, w); this.mix(FOREL, -.12, 0, 0, w); this.mix(FORER, -.12, 0, 0, w); this.mix(SPINE, .26, 0, 0, w); this.mix(CHEST, .2, 0, 0, w); this.mix(HEAD, .42, .3 * sal * eg((zaman + sd) % 3, [[0, 0], [.6, 1], [1.6, 1], [2.2, 0]]), 0, w); }
      }
    }
    /* Kaydın bir karesini duruşa karıştırır. kare: 60 kare/sn; q: 1 kayıttaki gibi, -1 aynası; boy: kalça yüksekliğinin payı. Bacak açıları kayıtta varsa onlar da gelir. */
    kayit(ad, kare, w, q, boy) {
      const c = root.YAKALA[ad].k, ak = clamp(kare, 0, c.length - 1.001), n = ak | 0, u = ak - n, al = j => lerp(c[n][j], c[n + 1][j], u) / 1000;
      for (let b = 0; b < 9; b++) { const s = b > 4 && q < 0 ? (b < 7 ? b + 2 : b - 2) : b; this.mix(b, al(s * 3), q * al(s * 3 + 1), q * al(s * 3 + 2), w); }
      this.pt[1] = lerp(this.pt[1], al(27), w * boy);
      if (c[0].length > 40) for (let i = 0; i < 2; i++) { const j = (q > 0) === (i === 1) ? 40 : 45; this.bacak(i, w, al(j), q * al(j + 1), al(j + 3), al(j + 4), q * al(j + 2)); }
    }
    /* Gerçek futbolcudan alınmış vuruş (js/yakala.js): gövde ve kollar kayıttan gelir; vuran ayak topa, dayanak ayağı yere oturtulur.
       Kayıt sağ ayakladır, sol ayak için aynası alınır. Zaman, kayıttaki temas anı simülasyonun vuruş anına denk gelecek biçimde ayarlanır. */
    yakala(o, q, K, D, hiz) {
      const t = o.t, H = max(o.H, .05), sut = o.tur === 1, c = root.YAKALA[sut ? (o.cs = o.cs || (root.YAKALA.sut2 && (this.sd * 5.3 + o.bas * .7) % 1 < .4 ? 'sut2' : 'sut')) : 'pas'], g = sut ? .72 + .28 * o.p : .8 + .2 * o.p, bas = min(c.temas, H * 60 * 2.1);
      const ak = clamp(t < H ? c.temas - bas * (1 - t / H) : c.temas + (t - H) * 60 * 1.05, 0, c.k.length - 1.001), n = ak | 0, u = ak - n, al = (j, i = n, e = u) => lerp(c.k[i][j], c.k[i + 1][j], e) / 1000, cn = c.temas | 0, ce = c.temas - cn;
      const bit = sut ? H + .3 : H + .24, w = yam(t, 0, .06, bit, bit + .26), wa = yam(t, 0, H * .4, bit - .02, bit + .24); hiz(14); for (let i = 5; i < 9; i++) this.fr[i] = lerp(5, 11, sm(t / H));
      if (t < H || !o.te) o.te = [clamp(this.tx, -.3, .3), clamp(this.ty, .1, .5), clamp(this.tz, .22, .62)];
      const [bx, bY, bz] = o.te, hx = bx - q * .015, hy = clamp(bY + (sut ? .035 : 0), .1, .55), hz = bz - (sut ? .17 : .13), kx = q * al(28, cn, ce), ky = al(29, cn, ce), kz = al(30, cn, ce);
      for (let b = 0; b < 9; b++) { const s = b > 4 && q < 0 ? (b < 7 ? b + 2 : b - 2) : b, e = b < 1 || b > 4 ? 1 : lerp(.85, 1, g); this.mix(b, al(s * 3) * e, q * al(s * 3 + 1) * e, q * al(s * 3 + 2) * e, w); }
      const bak = .2 * yam(t, 0, H * .6, H + .04, H + .22); this.t[HEAD * 3] += bak; this.t[NECK * 3] += bak * .5;
      const ku = sm(t / H) * (1 - sm((t - H - .1) / .3)), ox = clamp(hx - kx, -.14, .14) * ku, oz = clamp(hz - kz, -.16, .2) * ku; this.pt[0] = lerp(this.pt[0], ox, w); this.pt[2] = lerp(this.pt[2], oz, w); this.pt[1] = lerp(this.pt[1], al(27), w);
      // vuran ayak: temas anında tam topta, öncesinde ve sonrasında kayıttaki yolunda
      const e = t < H ? sm(t / H) ** 2 : 1 - sm((t - H) / .15), yuk = t > H ? lerp(1, g, sm((t - H) / .1)) : 1;
      this.ayakla(K, wa, q * al(28) + ox + (hx - kx - clamp(hx - kx, -.14, .14)) * e, max(BILEK, BILEK + (al(29) - BILEK) * yuk + (hy - ky) * e), al(30) * yuk + oz + (hz - kz - clamp(hz - kz, -.16, .2)) * e, al(31), q * al(32), q * al(33));
      // dayanak ayağı: basınca dünyadaki yerinde kalır, kayıtta yerden kesilince onu izler
      const dx = q * al(34) + ox, dy = al(35), dz = al(36) + oz, td = H * .5, p = al(37);
      if (t >= td && !o.dk) { const f = this.ayak[D], a = this.ov[D]; o.dk = this.dun(q * al(34, cn, ce) + clamp(hx - kx, -.14, .14), al(36, cn, ce) + clamp(hz - kz, -.16, .2)); }
      if (!o.dk) { const z = sm(t / td), X = q * al(34, cn, ce) + clamp(hx - kx, -.14, .14), Z = al(36, cn, ce) + clamp(hz - kz, -.16, .2); this.ayakla(D, yam(t, 0, td * .8, 9, 10), X, BILEK + .06 * sin(PI * z), Z, -.1 * (1 - z), q * al(38), q * al(39)); }
      else { const [x, z] = this.yerel(...o.dk), b = 1 - sm((dy - .115) / .07), kal = max(0, p), [y, kk] = doner(kal), er = this.eris(D, x, z) * b; this.ayakla(D, wa, lerp(dx, x, er), lerp(max(BILEK, dy), y, er), lerp(dz, z + kk, er), lerp(p, kal, er), q * al(38), q * al(39)); }
    }
    sevin(o, zaman, v, hiz) {
      const sd = this.sd, m = sd % 1, ister = v > (o.kos ? 1.3 : 2.4); hiz(5.5);
      if (o.kos === undefined) { o.kos = ister; o.w = 0; } if (ister === o.kos) o.w = min(1, o.w + this.dt * 4); else { o.w -= this.dt * 6; if (o.w <= 0) { o.w = 0; o.kos = ister; } } let w = sm(o.w);
      if (o.kos) {
        const s = sin(zaman * 3.3 + sd);
        if (m < .4) { this.mix(ARML, 0, 0, 1.5 + .22 * s, w); this.mix(ARMR, 0, 0, -1.5 + .22 * s, w); this.mix(FOREL, -.12, 0, 0, w); this.mix(FORER, -.12, 0, 0, w); this.ek(SPINE, .06, 0, -.2 * s * w); this.pt[0] += .06 * s * w; }                       // uçak
        else if (m < .75) { const e = abs(sin(zaman * 5 + sd)); this.mix(ARMR, -2.5 - .35 * e, 0, -.3, w); this.mix(FORER, -.9 + .6 * e, 0, 0, w); this.ek(CHEST, -.08, .12, .08); }                                   // yumruk havada
        else { this.mix(ARML, -2.5 + .25 * s, 0, .55, w); this.mix(ARMR, -2.5 - .25 * s, 0, -.55, w); this.mix(FOREL, -.35, 0, 0, w); this.mix(FORER, -.35, 0, 0, w); this.ek(HEAD, -.2, 0, 0); }
        return;
      }
      if (o.sv === undefined) o.sv = this.svSec >= 0 ? this.svSec : root.YAKALA && root.YAKALA.diz ? ((sd * 3.7 + o.bas * .37) % 1 * 5) | 0 : 9; if (o.svT === undefined) o.svT = zaman; const st = (zaman - o.svT) * 60;
      if (o.sv === 0) { this.kayit('diz', st < 60 ? st : 113 - 53 * cos((st - 60) / 53), w, 1, 1); hiz(10); return; }                      // dizlerinin üstüne çöker, kollar havada
      if (o.sv === 1) { this.kayit('gok', st < 60 ? st : 115 - 55 * cos((st - 60) / 55), w, 1, 1); hiz(9); return; }                       // yüzünü ve kollarını göğe açar
      if (o.sv === 2 && st < 108) { const z = w * (1 - sm((st - 88) / 20)); this.kayit('zip', st, z, sd % 2 < 1 ? 1 : -1, 1); hiz(12); if (st < 88) return; w *= sm((st - 88) / 20); }   // döner, zıplar, yere basar
      if (m < .72) {                                      // zıplayarak: çök, fırla, yumrukla, yumuşak in
        const T = .86, q = ((zaman + sd) % T) / T, cok = eg(q, [[0, .06], [.16, .19], [.3, 0], [.72, 0], [.84, .13], [1, .06]]), hv = clamp((q - .29) / .45, 0, 1), y = 4 * hv * (1 - hv) * .34; hiz(8);
        this.kalk = y * w; this.pt[1] -= cok * w; this.ek(HIPS, cok * .9 * w, 0, 0); this.ek(SPINE, (cok * 1.4 - y * .4) * w, 0, 0); const kol = eg(q, [[0, -.6], [.16, .55], [.36, -2.75], [.62, -2.6], [.86, -.9], [1, -.6]]);
        for (let i = 0; i < 2; i++) { const g = i ? -1 : 1, tek = m < .36 && i === 0; this.mix(ARM[i], tek ? kol * .3 : kol, 0, g * (tek ? .5 : .3), w); this.mix(FORE[i], -eg(q, [[0, 1.3], [.16, .7], [.36, .3], [.62, .8], [1, 1.3]]), 0, 0, w); if (y > 0) this.bacak(i, w * sm(y / .24), i ? .1 : -.35, g * .06, i ? .9 : .75, .5); } this.ek(HEAD, -.2 * w, 0, 0);
      } else { const s = sin(zaman * 7 + sd), u = .5 + .5 * sin(zaman * 2.2 + sd); this.pt[1] -= (.05 + .035 * s) * w; this.pt[0] += .05 * sin(zaman * 3.5) * w; for (let i = 0; i < 2; i++) { const g = i ? -1 : 1; this.mix(ARM[i], -1.5 - .9 * u + g * .2 * s, 0, g * .45, w); this.mix(FORE[i], -1.5 + .3 * g * s, 0, 0, w); } this.ek(CHEST, 0, .2 * sin(zaman * 3.5) * w, .05 * s); }
    }

    /* Gövdeyi bütün olarak kalça çevresinde devirir: one + öne, yan + sağa. yer: gövdenin zemine oturma payı (0 havada, 1 yerde) */
    devir(one, yan, yer) { this.takla = one; this.egik = yan; this.yer = yer; this.yt = 1; }
    // yerden kalkış: bacaklar altına toplanır, çömelir, doğrulur. Gövde eğiminin kalan payını döndürür
    kalkis(t, a, b, y0) {
      const p = clamp((t - a) / (b - a), 0, 1); if (!p) return 1; this.pt[1] = eg(p, [[0, y0], [.4, .36], [.6, .46], [1, .88]]); this.pt[2] = -.06 * yam(p, .2, .45, .6, .95);
      const w = sm(p / .4), s = 1 - sm((p - .5) / .3); for (let i = 0; i < 2; i++) { const g = i ? -1 : 1, F = this.fk[i]; this.bacak(i, s, lerp(F.a, -2.0 + i * .12, w), lerp(F.b, g * .14, w), lerp(F.k, 2.2 - i * .1, w), lerp(F.f, .35, w)); this.mix(ARM[i], -.95, 0, g * .4, w * (1 - sm((p - .75) / .25))); this.mix(FORE[i], -.35, 0, 0, w * (1 - sm((p - .75) / .25))); }
      this.mix(HIPS, .5, 0, 0, w * (1 - sm((p - .55) / .4))); this.mix(SPINE, .55, 0, 0, w * (1 - sm((p - .55) / .4))); this.mix(CHEST, .2, 0, 0, w * (1 - sm((p - .55) / .4))); this.mix(HEAD, -.35, 0, 0, w * (1 - sm((p - .6) / .4))); return 1 - sm(p / .5);
    }
    /* Düşme, darbenin yönüne göre: yana omuz üstüne, geriye kalça üstüne, hızlıysa öne takla. Öne düz düşme eskisi gibi. */
    dus2(o, A, t, H, K, D, q, hiz) {
      const y = o.p || 0, a = abs(y), g = sign(y) || 1;
      if (o.act === A.stumble) {                                        // sendeleme: gövde itildiği yana kayar, kollar dengeyi arar, ayak o yana basar
        if (a < .6) return false; const w = yam(t, 0, .1, .26, .6), e = sin(t * 16) * exp(-t * 3.5), sx = -sin(y), sz = cos(y), i = sx > 0 ? 0 : 1, m = i ? -1 : 1; hiz(8);
        this.pt[0] += .12 * sx * w; this.pt[2] += .1 * sz * w; this.pt[1] -= .09 * w; this.mix(HIPS, .22 * sz, 0, -.16 * sx, w); this.mix(SPINE, .2 * sz + .08, 0, .24 * sx * e - .1 * sx, w); this.mix(CHEST, .1, 0, .16 * sx, w); this.mix(HEAD, -.1, 0, .12 * sx, w);
        this.mix(ARML, -.3 + .7 * e, 0, 1.45, w); this.mix(ARMR, -.3 - .7 * e, 0, -1.45, w); this.mix(FOREL, -.4, 0, 0, w); this.mix(FORER, -.4, 0, 0, w);
        const u = clamp(t / .2, 0, 1); this.ayakla(i, yam(t, 0, .06, .24, .46), lerp(m * .1, m * .1 + .26 * sx, sm(u)), BILEK + .08 * sin(PI * u), .24 * sz * sm(u), 0, m * .25); return true;
      }
      const hz = o.ce === 1; if (a < .75 && !hz) return false; const T = t * (H < 1.2 ? 1.2 : 1); hiz(10);
      if (a < .75) {                                                    // öne takla: elleriyle karşılar, omuz üstünden yuvarlanır, ayağa fırlar
        const u = clamp((T - .14) / .6, 0, 1), c = yam(T, .1, .28, .6, .84); this.pt[1] = eg(T, [[0, .86], [.14, .62], [.3, .4], [.44, .26], [.6, .27], [.76, .4], [1.0, .74], [1.25, .88]]);
        this.devir(TAU * (u * u * (3 - 2 * u)) * .5 + TAU * .5 * u, 0, yam(T, .16, .3, .66, .8)); if (u >= 1) this.takla = 0;
        this.mix(HIPS, .35, 0, 0, c); this.mix(SPINE, .75, 0, .1 * q, c); this.mix(CHEST, .5, 0, 0, c); this.mix(NECK, .4, 0, 0, c); this.mix(HEAD, .55, 0, 0, c);
        for (let i = 0; i < 2; i++) { const m = i ? -1 : 1; this.bacak(i, yam(T, .02, .16, .72, .92), eg(T, [[0, i === K ? .4 : -.3], [.16, .3], [.34, -1.1], [.5, -1.85], [.74, -1.9]]), m * .08, eg(T, [[0, .7], [.18, .5], [.4, 1.5], [.55, 2.15], [.74, 2.1]]), .4); this.mix(ARM[i], eg(T, [[0, -.6], [.16, -2.2], [.34, -1.9], [.5, -.9], [.76, -.9], [1.1, .1]]), 0, m * eg(T, [[0, .5], [.16, .35], [.5, .5], [1.1, .25]]), yam(T, 0, .1, .9, 1.25)); this.mix(FORE[i], -eg(T, [[0, .5], [.18, .3], [.36, 1.4], [.5, 1.6], [.8, .6], [1.1, .7]]), 0, 0, yam(T, 0, .1, .9, 1.25)); }
        return true;
      }
      if (o.ce === 2 && a < 2.3) {                                      // hızlı yana düşme: eliyle karşılar, omzunun üstünden yuvarlanır, çömelip kalkar
        const alt = g > 0 ? 1 : 0, c = yam(T, .06, .28, .72, 1.0), al = yam(T, 0, .08, .8, 1.1); this.pt[1] = eg(T, [[0, .87], [.12, .7], [.28, .38], [.44, .27], [.66, .28], [.84, .4], [1.02, .6], [1.35, .88]]); this.mix(HIPS, .3, 0, 0, c); this.mix(SPINE, .7, 0, 0, c); this.mix(CHEST, .45, 0, 0, c); this.mix(NECK, .3, 0, 0, c); this.mix(HEAD, .4, 0, g * .25 * c, c);
        for (let i = 0; i < 2; i++) { const m = i ? -1 : 1, d = i === alt; this.bacak(i, yam(T, .02, .16, .78, 1.0), eg(T, [[0, d ? .1 : -.3], [.18, -.6], [.36, -1.55], [.7, -1.85], [.9, -1.5]]), m * eg(T, [[0, .06], [.2, d ? .05 : .4], [.45, .14], [.9, .1]]), eg(T, [[0, .4], [.18, .9], [.38, 1.9], [.72, 2.1], [.9, 1.7]]), .4); this.mix(ARM[i], eg(T, [[0, -.3], [.16, -.5], [.36, -.9], [.8, -1.0], [1.05, -.4]]), 0, m * eg(T, [[0, .5], [.14, d ? 1.7 : 1.1], [.28, d ? 1.5 : .7], [.44, .3], [.8, .3], [1.05, .9]]), al); this.mix(FORE[i], -eg(T, [[0, .5], [.14, d ? .12 : .4], [.3, d ? .5 : 1.0], [.46, 1.7], [.8, 1.3], [1.05, .4]]), 0, 0, al); }
        const u = clamp((T - .08) / .76, 0, 1); this.devir(0, u >= 1 ? 0 : g * TAU * lerp(u * u * (3 - 2 * u), u, .45), yam(T, .14, .28, .74, .86)); return true;
      }
      if (a < 2.3) {                                                    // yana: açığa düşen ayak kesilir, kalça ve omuz üstüne iner, eliyle iter
        const alt = g > 0 ? 1 : 0, ust = 1 - alt, m = alt ? -1 : 1, w = yam(T, 0, .1, .9, 1.2); this.pt[1] = eg(T, [[0, .87], [.13, .74], [.3, .3], [.4, .17], [.84, .18]]); this.pt[0] = -g * .1 * yam(T, .05, .3, .9, 1.2);
        this.bacak(ust, yam(T, 0, .1, 9, 10), eg(T, [[0, -.1], [.2, -.5], [.4, -.75], [.6, -.45], [.84, -.6]]), -m * eg(T, [[0, .05], [.3, .5], [.45, .55], [.7, .12]]), eg(T, [[0, .3], [.25, .7], [.45, .5], [.84, 1.1]]), .5);
        this.bacak(alt, yam(T, 0, .1, 9, 10), eg(T, [[0, .1], [.2, -.15], [.42, -.3], [.84, -.9]]), m * .05, eg(T, [[0, .4], [.2, .85], [.42, .6], [.84, 1.5]]), .6);
        this.mix(HIPS, .12, -g * .18, 0, w); this.mix(SPINE, .2, 0, -g * eg(T, [[0, 0], [.2, .3], [.42, -.1], [.6, .16], [.84, .1]]), w); this.mix(CHEST, .12, 0, -g * eg(T, [[0, 0], [.2, .2], [.42, -.12], [.84, .05]]), w); this.mix(HEAD, .05, 0, -g * eg(T, [[0, 0], [.25, .35], [.42, -.1], [.6, .3], [.84, .2]]), w);
        this.mix(ARM[alt], eg(T, [[0, -.2], [.2, -.5], [.4, -.9], [.84, -.8]]), 0, m * eg(T, [[0, .4], [.2, 1.15], [.36, 1.5], [.5, .9], [.84, .6]]), w); this.mix(FORE[alt], -eg(T, [[0, .5], [.25, .3], [.42, 1.2], [.84, 1.3]]), 0, 0, w); this.mix(ARM[ust], eg(T, [[0, -.2], [.2, -.6], [.42, -1.0], [.84, -1.1]]), 0, -m * eg(T, [[0, .4], [.2, 1.3], [.42, .6], [.84, .25]]), w); this.mix(FORE[ust], -.6, 0, 0, w);
        const k = this.kalkis(T, .84, 1.6, .18); this.devir(0, g * 1.5 * eg(T, [[0, 0], [.13, .22], [.3, .8], [.4, 1.02], [.5, .96], [.84, .96]]) * k, yam(T, .24, .38, 1.4, 1.62)); return true;
      }
      // geriye: dizler kırılır, kalça üstüne oturur, sırtına yuvarlanıp ayakları kalkar, geri oturup doğrulur
      const w = yam(T, 0, .1, .95, 1.25); this.pt[1] = eg(T, [[0, .86], [.14, .66], [.3, .22], [.44, .15], [.84, .16]]); this.pt[2] = eg(T, [[0, 0], [.3, -.3], [.84, -.26], [1.3, -.05]]);
      this.mix(HIPS, .1, 0, 0, w); this.mix(SPINE, eg(T, [[0, 0], [.14, .4], [.3, .62], [.5, .45], [.84, .55]]), 0, 0, w); this.mix(CHEST, .28, 0, 0, w); this.mix(NECK, .3, 0, 0, w); this.mix(HEAD, eg(T, [[0, .1], [.3, .5], [.5, .45], [.84, .2]]), 0, 0, w);
      for (let i = 0; i < 2; i++) { const m = i ? -1 : 1, e = i === K ? .25 : 0; this.bacak(i, yam(T, 0, .12, 9, 10), eg(T, [[0, -.1], [.14, -.9], [.3, -1.25 - e], [.46, -1.35 - e], [.66, -1.5], [.84, -1.75]]), m * .16, eg(T, [[0, .3], [.14, 1.2], [.3, .9], [.46, .6 + e], [.66, 1.4], [.84, 1.95]]), .1); this.mix(ARM[i], eg(T, [[0, -.7], [.14, -1.1], [.3, .75], [.46, .3], [.84, -.7]]), 0, m * eg(T, [[0, .5], [.14, .95], [.3, .6], [.46, 1.1], [.84, .4]]), w); this.mix(FORE[i], -.35, 0, 0, w); }
      const k = this.kalkis(T, .84, 1.6, .16); this.devir(-eg(T, [[0, 0], [.14, .15], [.3, .62], [.46, 1.2], [.62, .95], [.84, .42]]) * k, 0, yam(T, .24, .36, 1.4, 1.62)); return true;
    }
    /* Onay bekleyen hareketler. o.ce çeşittir: kafa 1 koşarak, 2 uçarak; şut 1 vole, 2 röveşata; dalış 1 ayakla; çalım 1 üstünden, 2 topukla dönüş, 3 tam tur */
    /* Maç sahnelerinin hareketleri (Mac.JEST). Kollar gövdeden biraz sonra gelir, bitince duruşa yumuşak döner */
    jest(o, t, hiz, v) {
      const J = root.Mac.JEST, k = this.k, sd = this.sd, L = max(o.H, .5), w = yam(t, 0, .22, L - .25, L), iki = f => { for (let i = 0; i < 2; i++) f(i, i ? -1 : 1); }; hiz(8);
      if (o.ce === J.itiraz) {                       // kollar iki yana açılır, omuzlar kalkar, baş iki yana sallanır
        const s = sin(t * 8.5), e = eg(t, [[0, 0], [.22, 1], [.5, .8], [.7, 1.08], [1, .9]]); this.mix(SPINE, .16 * e, .06 * s, 0, w); this.mix(CHEST, .08, .05 * s, 0, w); this.mix(HEAD, -.06, .24 * sin(t * 10), 0, w);
        iki((i, g) => { this.mix(ARM[i], -.52 * e + .06 * s, 0, g * (.62 * e + .05 * s * g), w); this.mix(FORE[i], -1.12 + .12 * s, 0, g * .55, w); }); this.pt[1] -= .02 * w;
      } else if (o.ce === J.ozur) {                  // bir eli havada, öbürü göğsünde; başıyla selam verir
        const e = eg(t, [[0, 0], [.3, 1], [.75, .8], [1.1, .2]]); this.mix(SPINE, .16 * e, 0, 0, w); this.mix(CHEST, .1 * e, 0, 0, w); this.mix(HEAD, .28 * eg(t, [[0, 0], [.35, 1], [.6, .1], [.8, .8], [1.1, 0]]), 0, 0, w);
        this.mix(ARMR, -1.35, 0, -.42, w); this.mix(FORER, -1.55, 0, .08 * sin(t * 9), w); this.mix(ARML, -.42, 0, -.12, w * .8); this.elh[0] = { w: w * .85, x: -.03, y: 1.12, z: .17, hiz: 12 };
      } else if (o.ce === J.uzat) {                  // öne eğilir, dizini kırar, elini yerdekine uzatıp çeker
        const cek = sm((t - .55) / .35), e = w * (1 - .45 * cek); hiz(9); this.mix(HIPS, .42 * (1 - .5 * cek), 0, 0, w); this.mix(SPINE, .42 * (1 - .6 * cek), 0, 0, w); this.mix(CHEST, .15, -.1, 0, w); this.mix(HEAD, .1, 0, 0, w); this.pt[1] -= .13 * e; this.pt[2] -= .06 * w;
        this.elh[1] = { w, x: -.03, y: lerp(.52, .88, cek) / k, z: lerp(.62, .42, cek) / k, hiz: 14 }; this.mix(ARML, .28, 0, .32, w); this.mix(FOREL, -.7, 0, 0, w);
      } else if (o.ce === J.toka) {                  // el sıkışma: sağ eller ortada buluşur, iki kez sallanır
        const s = sin(clamp((t - .4) / .8, 0, 1) * TAU * 2) * .035; hiz(9); this.mix(SPINE, .09, .1, 0, w); this.mix(CHEST, .03, .12, 0, w); this.mix(HEAD, .1 * eg(t, [[0, 0], [.5, 1], [.8, 0]]), 0, 0, w);
        this.elh[1] = { w, x: -.01, y: (1.0 + s) / k, z: .4 / k, hiz: 14 }; this.mix(ARML, .05, 0, .12, w); this.mix(FOREL, -.3, 0, 0, w);
      } else if (o.ce === J.koy) {                   // çömelir, topu iki eliyle yere bırakır, doğrulur
        const e = eg(t, [[0, 0], [.26, 1], [.5, 1], [.85, 0]]), W = sm(t / .16) * (1 - sm((t - .52) / .3)); hiz(11); this.pt[1] -= .34 * e; this.pt[2] -= .1 * e; this.mix(HIPS, .85 * e, 0, 0, w); this.mix(SPINE, .62 * e, 0, 0, w); this.mix(CHEST, .25 * e, 0, 0, w); this.mix(HEAD, -.35 * e, 0, 0, w);
        const x = clamp(this.tx, -.16, .16), z = clamp(this.tz, .28, .5); iki((i, g) => { this.mix(ARM[i], -.9 * e, 0, g * .1, w); this.elh[i] = { w: W, x: x + g * .13, y: max(.1, min(this.ty + .03, .3)), z, hiz: 18 }; });
      } else if (o.ce === J.baraj || o.ce === J.zipla) {      // baraj: eller önde kavuşur, omuzlar yan yana; vuruşta sıçrar
        const zip = o.ce === J.zipla, W = zip ? 1 : sm(t / .25), s = sin((this.px * 3 + this.pz * 5) + t * 2.1); hiz(zip ? 13 : 8); if (!zip) { this.mix(HIPS, .06, 0, .02 * s, W); this.mix(SPINE, .12, 0, 0, W); this.pt[0] += .012 * s * W; this.pt[1] -= .025 * W; }
        const u = zip ? clamp((t - .06) / .44, 0, 1) : 0, y = zip ? sin(PI * u) : 0; if (zip) { const c = eg(t, [[0, .16], [.06, .12], [.12, 0], [.44, 0], [.5, .12], [.55, .08]]); this.pt[1] -= c; this.mix(SPINE, .1 + c, 0, 0, 1); this.mix(HEAD, -.12, .25, 0, y); iki((i, g) => { if (y > .02) this.bacak(i, sm(y * 1.6), .12 + .06 * g, g * .05, .5 + .12 * g, .6); }); }
        else this.mix(HEAD, .02, .1 * s, 0, W);
        iki((i, g) => { this.mix(ARM[i], -.38, 0, -g * .12, W); this.mix(FORE[i], -.75, 0, -g * .45, W); this.elh[i] = { w: W, x: g * .035, y: .79 + (this.pt[1] - .88) * .9, z: .2 + (i ? .02 : 0), hiz: 14 }; });
      } else if (o.ce === J.goster) {                // kaleci barajı eliyle yana kaydırır
        const s = sin(t * 11) * .16, yon = o.p < 0 ? 1 : 0, g = yon ? -1 : 1; hiz(10); this.mix(ARM[yon], -.35, 0, g * (1.3 + s), w); this.mix(FORE[yon], -.35 - s, 0, g * .2, w); this.mix(ARM[1 - yon], -1.0, 0, -g * .5, w); this.mix(FORE[1 - yon], -1.7, 0, 0, w); this.mix(SPINE, .1, g * .1, g * .06, w); this.pt[1] -= .03 * w;
      } else if (o.ce === J.duduk) {                 // hakem: düdük ağzında, gövde hafif öne
        const W = yam(t, 0, .13, L - .2, L); hiz(13); this.mix(SPINE, .1, 0, 0, W); this.mix(HEAD, -.06, 0, 0, W); this.elh[1] = { w: W, x: -.03, y: 1.46, z: .2, hiz: 18, ilk: [-1.5, 0, -.3] }; this.mix(ARML, .1, 0, .25, W); this.mix(FOREL, -.5, 0, 0, W);
      } else if (o.ce === J.isaret) {                // kolunu dümdüz yana uzatıp yönü gösterir
        const i = o.p > 0 ? 0 : 1, g = i ? -1 : 1, W = yam(t, 0, .2, L - .3, L), e = eg(t, [[0, 1.0], [.2, 1.72], [.32, 1.56], [1, 1.58]]); hiz(12); this.mix(ARM[i], -.12, 0, g * e, W); this.mix(FORE[i], -.06, 0, 0, W); this.mix(CHEST, 0, g * .16, 0, W); this.mix(HEAD, 0, g * .65, 0, W); this.mix(ARM[1 - i], .05, 0, -g * .1, W);
      } else if (o.ce === J.kart) {                  // cebinden çıkarır, başının üstüne kaldırır
        const W = yam(t, 0, .12, L - .35, L), e = sm((t - .2) / .22); hiz(13); this.mix(ARMR, lerp(-.55, -2.95, e), 0, lerp(.15, -.12, e), W); this.mix(FORER, lerp(-1.95, -.12, e), 0, 0, W); this.mix(SPINE, -.04 * e, 0, 0, W); this.mix(HEAD, -.05, 0, 0, W); this.mix(ARML, .1, 0, .2, W); this.mix(FOREL, -.4, 0, 0, W);
      } else if (o.ce === J.avantaj) {               // "devam": iki kolu aşağıdan öne süpürür
        const W = yam(t, 0, .12, L - .3, L), e = eg(t, [[0, .35], [.3, -1.35], [.5, -.75], [.8, -1.4], [1.25, -.9]]); hiz(12); this.mix(SPINE, .12, 0, 0, W); iki((i, g) => { this.mix(ARM[i], e, 0, g * .3, W); this.mix(FORE[i], -.22, 0, 0, W); });
      } else if (o.ce === J.nokta) {                 // penaltı noktasını gösterir
        const i = o.p > 0 ? 0 : 1, g = i ? -1 : 1, W = yam(t, 0, .18, L - .3, L); hiz(12); this.mix(ARM[i], -.85, 0, g * .75, W); this.mix(FORE[i], -.05, 0, 0, W); this.mix(SPINE, .16, g * .2, 0, W); this.mix(HEAD, .1, g * .5, 0, W);
      }
    }
    /* Gol sevincinde sarılma. ce 1: golcünün yanına gelip kolunu omzuna atar; 2: ortadaki golcü; 3: arkadan sırtına atlar */
    sarilma(o, zaman, hiz) {
      const w = sm(o.t / .28), s = sin(zaman * 6.2), y = abs(sin(zaman * 3.1)), k = this.k; hiz(9);
      if (o.ce === 2) {                              // golcü: yumrukları havada, arkadaşlarıyla birlikte sallanır
        this.pt[1] -= (.03 + .03 * y) * w; this.pt[0] += .03 * s * w; this.mix(SPINE, .06, 0, .05 * s, w); this.mix(CHEST, -.08, 0, 0, w); this.mix(HEAD, -.16, 0, .06 * s, w);
        for (let i = 0; i < 2; i++) { const g = i ? -1 : 1; this.mix(ARM[i], -2.55 - .15 * s * g, 0, g * .42, w); this.mix(FORE[i], -.55 - .3 * y, 0, 0, w); }
      } else if (o.ce === 1) {                       // iki koluyla sarılır, birlikte zıplar gibi yaylanır
        this.pt[1] -= (.04 + .05 * y) * w; this.pt[2] += .05 * w; this.mix(HIPS, .1, 0, 0, w); this.mix(SPINE, .14, 0, .04 * s, w); this.mix(CHEST, .08, 0, 0, w); this.mix(HEAD, .02, .45 * (this.sd % 2 < 1 ? 1 : -1), .12, w);
        for (let i = 0; i < 2; i++) { const g = i ? -1 : 1; this.mix(ARM[i], -1.42 + .08 * s, 0, g * .34, w); this.mix(FORE[i], -.62, 0, -g * .55, w); this.elh[i] = { w: w * .9, x: g * .19, y: (i ? 1.34 : 1.16) / k, z: .52, hiz: 11 }; }
      } else {                                       // sırtta: kollar omuzların üstünden öne, dizler beline sarılı
        this.mix(HIPS, .26, 0, 0, w); this.mix(SPINE, .16, 0, .05 * s, w); this.mix(CHEST, .1, 0, 0, w); this.mix(HEAD, -.22, 0, .1 * s, w);
        for (let i = 0; i < 2; i++) { const g = i ? -1 : 1; this.mix(ARM[i], -1.5, 0, g * .2, w); this.mix(FORE[i], -.75, 0, -g * .4, w); this.bacak(i, w, -1.05, g * .42, 1.35, .3); }
      }
    }
    yeni(o, A, t, H, K, D, q, ka, kf, da, df, hiz, v, tut) {
      const Y = Hareket.YENI, sk = -q;
      if (o.act === A.header && Y.hava) {
        if (o.ce === 1) {                                               // koşarak: tek ayakla sıçrar, öbür diz yukarı, gövde yay gibi gerilip alnıyla vurur
          const w = yam(t, 0, .06, .46, .72), b = yam(t, 0, .08, .32, .52), kr = eg(t, [[0, 0], [H * .6, -.3], [H + .04, .46], [H + .18, .36], [.7, .05]]), tw = eg(t, [[0, 0], [H * .6, .3], [H + .06, -.28], [.6, 0]]) * q; hiz(12.5);
          this.mix(HIPS, -kr * .3, tw * .5, 0, w); this.mix(SPINE, kr, tw * .4, 0, w); this.mix(CHEST, kr * .65, tw * .5, 0, w); this.mix(NECK, kr * .5, this.t[NECK * 3 + 1] - tw * .5, 0, w); this.mix(HEAD, kr * .5, this.t[HEAD * 3 + 1] - tw * .5, 0, w);
          this.bacak(K, b, eg(t, [[0, -.4], [H * .7, -1.35], [H + .08, -.8], [.5, -.2]]), sk * .06, eg(t, [[0, 1.2], [H * .7, 1.6], [H + .1, .8], [.5, .3]]), .3); this.bacak(D, b, eg(t, [[0, .15], [H, .5], [H + .12, -.05], [.5, -.3]]), q * .06, eg(t, [[0, .1], [H * .8, .25], [H + .12, .8], [.5, .35]]), .8);
          this.mix(ka, eg(t, [[0, .5], [H * .7, .75], [H + .08, -.6], [.7, 0]]), 0, sk * .5, w); this.mix(kf, -1.2, 0, 0, w); this.mix(da, eg(t, [[0, -.5], [H * .7, -1.6], [H + .08, .2], [.7, 0]]), 0, q * .75, w); this.mix(df, -.9, 0, 0, w); return true;
        }
        // uçarak: öne atılır, gövde yere paralel, alnıyla vurur; göğsünün üstüne inip kayar, ellerinden kuvvet alıp kalkar
        const w = yam(t, 0, .07, 1.0, 1.25); hiz(12); this.pt[1] = eg(t, [[0, .84], [.1, .8], [H, .82], [.34, .6], [.46, .2], [.95, .17]]);
        this.mix(HIPS, eg(t, [[0, .1], [H, -.1], [.46, -.05], [.95, .1]]), 0, 0, w); this.mix(SPINE, eg(t, [[0, .1], [H * .6, -.3], [H + .04, .05], [.46, -.22], [.7, -.1]]), 0, 0, w); this.mix(CHEST, eg(t, [[0, .1], [H * .6, -.2], [H + .04, .15], [.46, -.18], [.7, -.05]]), 0, 0, w); this.mix(NECK, eg(t, [[0, -.1], [H * .6, -.6], [H + .04, -.15], [.46, -.5], [.7, -.2]]), 0, 0, w); this.mix(HEAD, eg(t, [[0, -.1], [H * .6, -.6], [H + .04, -.1], [.46, -.45], [.7, -.1]]), 0, 0, w);
        for (let i = 0; i < 2; i++) { const m = i ? -1 : 1, e = i === K ? 1 : 0; this.bacak(i, yam(t, 0, .1, 9, 10), eg(t, [[0, e ? -.4 : .2], [H, .16 + .1 * e], [.46, .02], [.95, .05]]), m * .09, eg(t, [[0, .6], [H, .35 + .3 * e], [.4, .55 + .3 * e], [.6, .25], [.95, .3]]), .85); this.mix(ARM[i], eg(t, [[0, .2], [H * .6, -.9], [H + .06, -.5], [.38, -2.1], [.5, -1.8], [.95, -1.5]]), 0, m * eg(t, [[0, .4], [H, 1.1], [.4, .5], [.95, .6]]), w); this.mix(FORE[i], -eg(t, [[0, .6], [H, .7], [.36, .3], [.5, 1.3], [.95, 1.5]]), 0, 0, w); }
        const k = this.kalkis(t, .95, 1.7, .17); this.devir(eg(t, [[0, .1], [H * .5, .62], [H, 1.2], [.34, 1.38], [.46, 1.5], [.95, 1.5]]) * k, 0, yam(t, .36, .48, 1.5, 1.72)); return true;
      }
      if (o.act === A.kick && Y.hava) {
        if (o.ce === 1) {                                               // vole: dayanak dizi kırılır, gövde yana ve geri yatar, bacak bel hizasında topa savrulur
          const G = H + .5, w = yam(t, 0, .06, H + .2, G); hiz(12); if (t < H || !o.te) o.te = [clamp(this.tx, -.35, .35), clamp(this.ty, .3, 1.1), clamp(this.tz, .3, .62)]; const [bx, bY, bz] = o.te, yk = sm((bY - .35) / .6);
          if (!o.dk && t > H * .4) o.dk = this.dun(q * .1, -.02); { const [x, z] = o.dk ? this.yerel(...o.dk) : [q * .1, -.02], p = eg(t, [[0, 0], [H, .2], [H + .14, .7], [G, .1]]), [y, kk] = doner(p); this.ayakla(D, yam(t, 0, H * .5, H + .2, G), x, y, z + kk, p, q * .5); }
          const X = eg(t, [[0, sk * .12], [H * .55, sk * (.3 + .12 * yk)], [H, bx + sk * .02], [H + .12, bx + q * .22], [G, sk * .1]]), Yy = eg(t, [[0, .16], [H * .55, .34 + .3 * yk], [H, bY], [H + .1, bY + .12], [H + .26, .4], [G, .12]]), Z = eg(t, [[0, -.12], [H * .55, -.3], [H, bz - .13], [H + .1, bz + .06], [H + .26, .3], [G, .05]]);
          this.ayakla(K, yam(t, 0, H * .35, H + .26, G), X, Yy, Z, eg(t, [[0, .5], [H * .5, 1.1], [H, .75], [H + .2, .4], [G, 0]]), sk * eg(t, [[0, 0], [H, -.35], [G, 0]]), 0);
          this.mix(HIPS, -.12 - .16 * yk, q * eg(t, [[0, 0], [H * .55, -.55], [H, .05], [H + .14, .5], [G, 0]]), q * (.12 + .22 * yk), w); this.mix(SPINE, -.05 - .1 * yk, q * eg(t, [[0, 0], [H * .5, .1], [H + .1, -.2], [G, 0]]), q * (.1 + .24 * yk), w); this.mix(CHEST, .1, q * eg(t, [[0, 0], [H * .5, .45], [H + .12, -.4], [G, 0]]), q * .08, w);
          this.mix(da, eg(t, [[0, 0], [H * .5, .3], [H, -.5], [H + .14, -.9], [G, 0]]), 0, q * .95, w); this.mix(df, -.45, 0, 0, w); this.mix(ka, eg(t, [[0, 0], [H * .5, -.7], [H + .12, .8], [G, 0]]), 0, sk * .95, w); this.mix(kf, -.5, 0, 0, w); this.mix(HEAD, .28, 0, -q * (.1 + .2 * yk), w); this.pt[0] += q * .1 * w; this.pt[1] -= .06 * w; return true;
        }
        // röveşata: sırtı kaleye dönük sıçrar, gövde geriye yatarken bacaklar makas yapar; sırtüstü iner, kollarıyla karşılar
        const w = yam(t, 0, .06, 1.0, 1.3); hiz(14); if (t < H || !o.te) o.te = [this.tz, this.ty - this.p0]; this.pt[1] = eg(t, [[0, .78], [.1, .88], [H, .7], [.42, .5], [.56, .17], [.95, .16]]);
        const dz = o.te[0] + .1, dy = o.te[1] + .02 - .7, rr = clamp(hypot(dz, dy), .5, .8), kd = 2 * Math.acos(rr / .815), ah = clamp(atan2(-dz, -dy) - (dz < 0 ? TAU : 0) * (atan2(-dz, -dy) > 0 ? 1 : 0) + 1.5 - .15 - kd / 2, -2.5, -1.2); this.pt[2] = eg(t, [[0, 0], [H, -.1], [.56, -.2], [1.4, 0]]);
        this.bacak(D, yam(t, 0, .06, 9, 10), eg(t, [[0, -.2], [H * .55, -1.5], [H, -.7], [H + .12, -.35], [.56, -.7], [.95, -1.6]]), q * .1, eg(t, [[0, .6], [H * .5, 1.1], [H, .7], [.56, 1.0], [.95, 1.9]]), .3); this.bacak(K, yam(t, 0, .06, 9, 10), eg(t, [[0, .35], [H * .5, .1], [H, ah], [H + .1, ah - .3], [.44, -1.1], [.56, -.9], [.95, -1.7]]), sk * .06, eg(t, [[0, .9], [H * .55, 1.3], [H, kd], [H + .1, .2], [.56, .7], [.95, 1.9]]), .55);
        this.mix(HIPS, eg(t, [[0, 0], [H, .15], [.6, .1]]), 0, 0, w); this.mix(SPINE, eg(t, [[0, -.1], [H * .5, -.2], [H, .3], [.56, .5], [.95, .5]]), 0, 0, w); this.mix(CHEST, eg(t, [[0, 0], [H, .2], [.56, .3], [.95, .25]]), 0, 0, w); this.mix(NECK, .3, 0, 0, w); this.mix(HEAD, eg(t, [[0, -.2], [H * .5, -.1], [H, .5], [.95, .3]]), 0, 0, w);
        for (let i = 0; i < 2; i++) { const m = i ? -1 : 1; this.mix(ARM[i], eg(t, [[0, .3], [H * .5, -1.2], [H, .2], [.5, .95], [.6, .5], [.95, -.6]]), 0, m * eg(t, [[0, .5], [H, 1.25], [.5, .8], [.95, .4]]), w); this.mix(FORE[i], -.3, 0, 0, w); }
        const k = this.kalkis(t, .95, 1.7, .16); this.devir(-eg(t, [[0, 0], [H * .5, .75], [H, 1.5], [.4, 1.55], [.56, 1.35], [.72, .95], [.95, .45]]) * k, 0, yam(t, .46, .56, 1.5, 1.72)); return true;
      }
      if (o.act === A.dive && Y.kaleci && o.ce === 1) {                 // ayakla çıkarma: bir bacak yana uzanır, öbür diz kırılır, kollar iki yanı kapatır
        const s = (sign(o.p) || 1) * (sign(cos(this.h0)) || 1), a = s > 0 ? 1 : 0, b = 1 - a, m = a ? -1 : 1, w = yam(t, 0, .06, .4, .85); hiz(13); const u = eg(t, [[0, 0], [.11, 1], [.36, 1], [.8, 0]]);
        this.ayakla(a, yam(t, 0, .05, .42, .8), m * lerp(.12, .86, u), BILEK + .05 * sin(PI * clamp(t / .11, 0, 1)), .12 * u, -.25 * u, m * .9 * u); if (!o.dk) o.dk = this.dun(this.ayak[b].x, this.ayak[b].z); const [x, z] = this.yerel(...o.dk); this.ayakla(b, yam(t, 0, .04, .4, .75), -m * clamp(-m * x, -.1, .34 - .16 * u), doner(.4 * u)[0], z, .4 * u, -m * .35);      // gövde uzaklaşınca dayanak ayağı peşinden sürünür
        this.pt[1] = lerp(this.pt[1], .52, u); this.pt[0] = lerp(this.pt[0], m * .2, u); this.mix(HIPS, .2, 0, m * .12, w); this.mix(SPINE, .32, 0, m * .16, w); this.mix(CHEST, .12, 0, 0, w); this.mix(HEAD, .15, 0, -m * .1, w); this.mix(ARM[a], -.45, 0, m * 1.0, w); this.mix(FORE[a], -.35, 0, 0, w); this.mix(ARM[b], -.5, 0, -m * 1.25, w); this.mix(FORE[b], -.4, 0, 0, w); return true;
      }
      if (o.act === A.punch && Y.kaleci) {                              // yumruk: iki yumruk birleşik topa gider, dirsekler açılır, tek diz yukarıda iner
        const w = yam(t, 0, .03, .3, .7); hiz(15); for (let i = 0; i < 2; i++) { const m = i ? -1 : 1; this.mix(ARM[i], eg(t, [[0, -2.2], [.07, -2.5], [.2, -2.05], [.6, -.6]]), 0, m * eg(t, [[0, .02], [.1, -.06], [.3, .3], [.6, .3]]), w); this.mix(FORE[i], -eg(t, [[0, .8], [.07, .05], [.25, .3], [.6, .8]]), 0, 0, w); }
        this.yum = 1 - sm((t - .12) / .3); this.mix(SPINE, eg(t, [[0, -.12], [.08, .16], [.3, .12], [.7, 0]]), 0, 0, w); this.mix(HEAD, -.3, 0, 0, w); this.bacak(K, yam(t, 0, .06, .2, .42), -1.0, sk * .06, 1.35, .4); this.bacak(D, yam(t, 0, .06, .18, .36), .12, q * .05, .3, .7); return true;
      }
      if (o.act === A.skill && Y.calim) {
        const s = sign(o.p) || 1, w = yam(t, 0, .05, .3, .5); hiz(12);
        if (o.ce === 1) {                                               // üstünden geçirme: ayak ucu topun altına girer, bilek ve diz topu kaldırır, sonra kendisi atlar
          if (t < .06 || !o.te) o.te = [clamp(this.tx, -.25, .25), clamp(this.tz, .3, .6)]; const [X, Z] = o.te; this.ayakla(K, yam(t, 0, .04, .2, .4), X, eg(t, [[0, .1], [.05, .085], [.12, .34], [.2, .42], [.4, .15]]), Z + eg(t, [[0, -.2], [.05, -.13], [.14, .02], [.4, .1]]), eg(t, [[0, -.1], [.05, .1], [.12, -.45], [.4, 0]]), 0);
          this.pt[1] -= .08 * yam(t, 0, .06, .1, .24); this.kalk = .16 * sin(PI * clamp((t - .16) / .26, 0, 1)); this.mix(SPINE, -.1, 0, 0, w); this.mix(CHEST, .1, 0, 0, w); this.mix(ARML, -.3, 0, 1.15, w); this.mix(ARMR, -.3, 0, -1.15, w); this.mix(FOREL, -.5, 0, 0, w); this.mix(FORER, -.5, 0, 0, w); this.mix(HEAD, .2, 0, 0, w); return true;
        }
        if (o.ce === 2) {                                               // topukla geri dönüş: tabanıyla topu geri çeker, gövde alçalıp ters yöne döner
          const z = eg(t, [[0, .42], [.07, .46], [.2, .05], [.32, -.12]]); this.ayakla(K, yam(t, 0, .05, .16, .32), clamp(this.tx, -.25, .25), eg(t, [[0, .2], [.06, .3], [.2, .3], [.32, .14]]), z, .18, 0); this.pt[1] -= .11 * yam(t, 0, .08, .22, .46); this.pt[2] -= .06 * w; this.mix(HIPS, .16, s * -.3 * w, 0, w); this.mix(SPINE, .28, -s * .35, 0, w); this.mix(CHEST, .1, -s * .3, 0, w);
          this.mix(ARML, -.2 - .5 * s, 0, 1.05, w); this.mix(ARMR, -.2 + .5 * s, 0, -1.05, w); this.mix(FOREL, -.6, 0, 0, w); this.mix(FORER, -.6, 0, 0, w); this.mix(HEAD, .3, 0, 0, w); return true;
        }
        // tam tur: bir ayak topun üstünde, gövde topun çevresinde döner, öbür ayak topu alıp çıkar
        const i = t < .2 ? K : D, m = i ? -1 : 1, u = clamp((t < .2 ? t : t - .2) / .2, 0, 1); this.ayakla(i, sin(PI * u) ** .6, clamp(this.tx, -.4, .4), .27, clamp(this.tz, -.35, .45), .12, 0); this.pt[1] -= .07 * w; this.mix(HIPS, .08, 0, 0, w); this.mix(SPINE, .16, 0, -s * .12, w); for (let j = 0; j < 2; j++) { const g = j ? -1 : 1; this.mix(ARM[j], -.15, 0, g * 1.0, w); this.mix(FORE[j], -.75, 0, 0, w); } this.mix(HEAD, .3, 0, 0, w); return true;
      }
      return false;
    }
    /* Kaleci: üstüne gelen rakibe karşı alçalıp kollarını açar (açı kapatma); yerden gelen topu çöküp göğsüne toplar */
    kapat(tut, basi, tu, ea, ky, dt, ilk, jog) {
      const k = !ea && !tut && basi === 2 ? clamp((5.2 - tu) / 2.2, 0, 1) : 0; this.kap = ilk ? k : (this.kap || 0) + clamp(k - (this.kap || 0), -dt * 4, dt * 5); const w = sm(this.kap) * (1 - .4 * jog);
      if (w > 0) { this.pt[1] -= .17 * w; this.pt[2] -= .05 * w; this.mix(HIPS, .42, 0, 0, w); this.mix(SPINE, .22, 0, 0, w); for (let i = 0; i < 2; i++) { const g = i ? -1 : 1; this.mix(ARM[i], -.3, 0, g * .98, w); this.mix(FORE[i], -.3, 0, 0, w); if (this.kip === 'dur' && this.ayak[i].yer) this.ayakla(i, w, this.ayak[i].x + g * .1, this.ayak[i].y, this.ayak[i].z, 0, g * .4); } }
      if (!tut) { this.alcak = this.ty; this.cokme = 0; } else if (!ilk && this.tutT < dt * 1.5 && this.alcak < .6 && !ea) this.cokme = 1;
      this.cokT = this.cokme && tut ? (this.cokT || 0) + dt : 0;
    }

    // yaylar, ağırlık merkezi ve ters kinematik
    cozum(dt, ilk, bob, py) {
      const t = this.t, r = this.r, V = this.v, n = max(1, Math.ceil(dt * 120)), h = dt / n, kd = this.kd; if (ilk) kd.fill(0); for (let i = 0; i < 12; i++) r[15 + i] -= kd[i];
      if (ilk) { r.set(t); V.fill(0); this.p = this.pt.slice(); this.pv = [0, 0, 0]; }
      else for (let b = 0; b < 9; b++) { const w = TAU * this.fr[b], c = 2 * w * (b === 5 || b === 7 ? .66 : b === 6 || b === 8 ? .6 : .85); for (let i = b * 3; i < b * 3 + 3; i++) for (let k = 0; k < n; k++) { V[i] += (w * w * (t[i] - r[i]) - c * V[i]) * h; r[i] += V[i] * h; } }
      if (!ilk) { const w = TAU * max(6, this.fr[0] * .95); for (let i = 0; i < 3; i++) for (let k = 0; k < n; k++) { this.pv[i] += (w * w * (this.pt[i] - this.p[i]) - 1.8 * w * this.pv[i]) * h; this.p[i] += this.pv[i] * h; } }
      for (let i = 0; i < 2; i++) { const j = FORE[i] * 3; if (r[j] > -.02) { r[j] = -.02; V[j] = min(0, V[j]); } }                    // dirsek ters bükülmez
      const Rp = eul(r[0], r[1], r[2]), Rt = dev(Rp), H = [this.p[0], this.p[1] + bob, this.p[2]], son = [];
      // son ayak yerleri: döngü ile eylemin karışımı
      let izin = 9; for (let i = 0; i < 2; i++) {
        const f = this.ayak[i], q = this.ov[i], w = q.w, a = [lerp(f.x, q.x, w), max(BILEK * .9, lerp(f.y, q.y, w)), lerp(f.z, q.z, w), lerp(f.p, q.p, w), lerp(f.w, q.yw, w)]; son.push(a);
        const j = uyg(Rp, i ? -KX : KX, KY, 0), d = hypot(a[0] - H[0] - j[0], a[2] - H[2] - j[2]); if ((f.yer || w > .5) && this.fk[i].w < .5 && a[1] < .24) izin = min(izin, a[1] + sqrt(max(.04, BOY * BOY - d * d)) - j[1]);
      }
      const gerek = min(this.oy ? .3 : .15, max(0, H[1] - izin)); this.dus = ilk ? gerek : this.dus + (gerek - this.dus) * (1 - exp(-dt * (gerek > this.dus ? 38 : 11))); H[1] -= this.dus; this.kalca = H; this.son = son;
      const coz0 = () => { for (let i = 0; i < 2; i++) {
        const a = son[i], j = uyg(Rp, i ? -KX : KX, KY, 0); let [x, y, z] = uyg(Rt, a[0] - H[0] - j[0], a[1] - H[1] - j[1], a[2] - H[2] - j[2]); const dy = this.ov[i].d * this.ov[i].w; if (dy) { const c = cos(dy), s = sin(dy), X = x; x = X * c - z * s; z = X * s + z * c; } let L = hypot(x, y, z); const m = clamp(L, .24, BOY); x *= m / L; y *= m / L; z *= m / L; L = m;
        let k = PI - acos(clamp((UYLUK * UYLUK + BALDIR * BALDIR - L * L) / (2 * UYLUK * BALDIR), -1, 1)); const wy = UYLUK + BALDIR * cos(k), wz = -BALDIR * sin(k); let b = asin(clamp(x / (abs(wy) < .05 ? .05 : wy), -.8, .8)), A = atan2(z, y) - atan2(wz, -wy * cos(b));
        while (A > 1.7) A -= TAU; while (A < -3.6) A += TAU;
        const Y = dy ? eul(0, dy, 0) : null, ust = Y ? car(Y, eul(A, 0, b)) : eul(A, 0, b); let E = cozE(car(dev(car(Rp, car(ust, eul(k, 0, 0)))), car(eul(0, a[4], 0), eul(a[3], 0, 0)))); E = [clamp(E[0], -.75, 1.05), clamp(E[1], -.7, .7), clamp(E[2], -.45, .45)];
        const q = this.fk[i], w = q.w; if (w > 0) { A = lerp(A, q.a, w); b = lerp(b, q.b, w); k = lerp(k, q.k, w); E = [lerp(E[0], q.f, w), E[1] * (1 - w), E[2] * (1 - w)]; }
        const l = LEG[i] * 3, U = w * q.d ? cozE(car(eul(A, 0, b), eul(0, w * q.d, 0))) : Y ? cozE(car(Y, eul(A, 0, b))) : [A, 0, b]; r[l] = U[0]; r[l + 1] = U[1]; r[l + 2] = U[2]; r[l + 3] = k; r[l + 4] = r[l + 5] = 0; r[l + 6] = E[0]; r[l + 7] = E[1]; r[l + 8] = E[2];
      } };
      const coz = () => { coz0(); if (!this.yt && !this.egik) for (let i = 0; i < 2; i++) if (this.fk[i].w > .02 || this.oy && (this.oy.act === root.Mac.ACT.fall || this.oy.act === root.Mac.ACT.slide)) this.kacin(i); };
      coz();
      const yerde = this.fk[0].w + this.fk[1].w > .3 && !this.egik && !this.yt, alcak = () => { let e = 9; for (let i = 0; i < 2; i++) if (this.fk[i].w > .3) e = min(e, this.bilek(i)[1] - .07, this.diz[1] - .06); return e; };
      if (yerde) { const g = max(0, -alcak() - .003); this.kal = g > this.kal ? g : max(g, this.kal - dt * 1.2); } else this.kal = max(0, this.kal - dt * 1.2);
      if (this.kal > 0) { H[1] += this.kal; coz(); for (let n = 0, e; yerde && n < 3 && (e = alcak()) < -.01; n++) { H[1] -= e; this.kal -= e; coz(); } }   // yükselince bacak yeniden çözülür, ayak yine yere girmesin
      this.eller(dt);
      { const k = this.kol, m = 36 * dt; if (k && !ilk) for (let i = 0; i < 12; i++) { const d = r[15 + i] - k[i], c = clamp(d, -m, m) - d; if (c) { r[15 + i] += c; kd[i] += c; } } this.kol = r.slice(15, 27); }      // kol bir karede savrulmaz: birden başlayan yumrukta ve top tutuşta en çok 36 rad/sn
      const bf = this.bf, br = this.br; if (this.gecis && br) for (let i = 0; i < 18; i++) bf[i] = br[i] - r[27 + i]; else if (ilk) bf.fill(0); const e = exp(-dt / .055); for (let i = 0; i < 18; i++) { r[27 + i] += bf[i]; bf[i] *= e; } this.br = r.slice(27, 45);
      if (this.oy && this.oy.act === root.Mac.ACT.kick && this.oy.ce === 1 && !this.yt) for (let i = 0; i < 2; i++) if (this.bilek(i)[1] + py / this.k < .055) this.kacin(i);      // voleden sonra yere basan ayak zemine girmez
      if (this.yt) {                                                    // devrilen gövde kalça çevresinde döner; yerdeyken en alçak noktası zemine oturur
        const a = cos(this.takla), b = sin(this.takla), c = cos(this.egik), s = sin(this.egik), G = this.kalca, dn = (x, y, z) => [x * c - y * s, (x * s + y * c) * a - z * b, (x * s + y * c) * b + z * a], h = dn(...G); this.kayX = G[0] - h[0]; this.kalk = G[1] - h[1]; this.kayZ = G[2] - h[2];
        let e = h[1] - .11; const bak = (P, r) => { e = min(e, dn(...P)[1] - r); }; for (let i = 0; i < 2; i++) { { const Bk = this.bilek(i), l = LEG[i] * 3, R = this.r, ay = car(car(eul(R[0], R[1], R[2]), eul(R[l], R[l + 1], R[l + 2])), eul(R[l + 3] + R[l + 6], 0, 0)), uc = uyg(ay, 0, -.045, .13); bak(Bk, .07); bak([Bk[0] + uc[0], Bk[1] + uc[1], Bk[2] + uc[2]], .015); } bak(this.diz, .06); bak(this.avuc(i), .035); bak(this.dirsek, .04); const o = this.omuz, u = uyg(this.Rc, 0, .2, 0); bak(o, .08); bak([o[0] * 0 + u[0], o[1] + u[1], o[2] + u[2]], .13); }
        const g = -e - this.kalk - py / this.k; this.kalk += this.yer * g + (1 - this.yer) * max(0, g);
      }
      // uçuştan sonra yatarken ve kalkarken en alçak nokta zemine oturur
      if (this.oy && this.oy.act === root.Mac.ACT.dive && !this.oy.ce) {
        const s = sin(this.egik), c = cos(this.egik), H = this.kalca; let e = min(H[1] * c + H[0] * s - .15, (H[1] + .42) * c - abs(.17 * s) + H[0] * s - .07);
        for (let i = 0; i < 2; i++) { const b = this.bilek(i), d = this.diz; e = min(e, b[0] * s + b[1] * c - .075, d[0] * s + d[1] * c - .06); }
        this.kalk = max(lerp(this.kalk, -e, yam(this.oy.t, .46, .62, 1.3, 1.44)), -e - py / this.k); this.elYerde(py);
      }
    }
    /* Yere girecek diz ya da bilek için gövde değil bacak kalkar: uyluk ve diz açısı küçük adımlarla düzeltilir */
    kacin(i) {
      const r = this.r, l = LEG[i] * 3, bak = () => { const b = this.bilek(i); return [this.diz[1] - .06, b[1] - .07, this.diz[2] - this.kalca[2]]; };
      for (let n = 0; n < 16; n++) {
        const a = bak(); if (a[0] > -.002 && a[1] > -.002) return;
        if (a[0] < 0) { const s = a[2] >= 0 ? -1 : 1; r[l] += s * .02; const g = (bak()[0] - a[0]) / .02; r[l] += s * (min(.3, -a[0] / max(.08, g)) - .02); }
        else { const k = r[l + 3]; r[l + 3] = k + .02; const g = (bak()[1] - a[1]) / .02; r[l + 3] = clamp(k + clamp(-a[1] / (abs(g) < .06 ? .06 * (sign(g) || 1) : g), -.35, .35), .02, 2.35); if (r[l + 3] === k) r[l] += a[2] >= 0 ? -.08 : .08; }
      }
    }
    /* Uçan kalecinin yere giren eli: omuz ve dirsek, avuç zemine oturana kadar açılır */
    elYerde(py) {
      const r = this.r; for (let i = 0; i < 2; i++) {
        const a = ARM[i] * 3, V = [a, a + 2, a + 3], y = () => this.avucY(i, py)[1];
        for (let n = 0; n < 8; n++) {
          const Y = y(); if (Y > .034) break; const g = V.map(j => { r[j] += .01; const q = (y() - Y) * 100; r[j] -= .01; return q; }), G = g[0] * g[0] + g[1] * g[1] + g[2] * g[2] + .002;
          V.forEach((j, m) => { const c = clamp(r[j] + clamp((.036 - Y) * g[m] / G, -.4, .4), -9, m === 2 ? -.02 : 9) - r[j]; r[j] += c; this.kd[j - 15] += c; this.kol[j - 15] += c; });
        }
      }
    }
    /* Avucun (top: eldeki topun) gövde çerçevesindeki yeri */
    avuc(i, top) {
      const r = this.r, q = i ? -1 : 1, E = b => eul(r[b * 3], r[b * 3 + 1], r[b * 3 + 2]), H = this.kalca, top3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
      const Rh = E(HIPS), Rs = car(Rh, E(SPINE)), Rc = car(Rs, E(CHEST)), Ra = car(Rc, E(ARM[i])); this.Rc = Rc;
      let P = top3(top3(top3(H, uyg(Rh, 0, .09, 0)), uyg(Rs, 0, .18, 0)), uyg(Rc, q * OMUZ[0], OMUZ[1], 0)); this.omuz = P; P = top3(P, uyg(Ra, 0, -PAZU, 0)); this.dirsek = P;
      return top3(P, uyg(car(Ra, E(FORE[i])), top ? -q * .1 : -q * AVUC[0], AVUC[1], top ? .07 : AVUC[2]));
    }
    /* Avucun oyuncu çerçevesindeki gerçek yeri: uçan kalecinin eğimi ve yükselmesi içinde (denetim için) */
    avucY(i, py) { const [x, y, z] = this.avuc(i), c = cos(this.egik), s = sin(this.egik); return [x * c - y * s, x * s + y * c + this.kalk + (py || 0) / this.k, z]; }
    /* Eller: this.elh hedefi varsa kol o noktaya uzatılır (topu tutan kaleci, elle atış, yere dayanan el) */
    eller(dt) {
      const r = this.r, kd = this.kd, e = exp(-dt / .035);
      for (let i = 0; i < 2; i++) {
        let h = this.elh[i]; if (!h && this.oy && !this.egik && !this.yt && (this.oy.act === root.Mac.ACT.slide || this.oy.act === root.Mac.ACT.fall)) { const P = this.avuc(i); h = P[1] < .04 ? { w: 1, x: P[0], y: .04, z: P[2], hiz: 40 } : null; }      // yere dayanan avuç zemine girmez
        const hz = (h && h.ilk ? 36 : h && h.hiz || 18) * dt, a = ARM[i] * 3, f = FORE[i] * 3, k = i * 6, V = [a, a + 2, f]; if (!h || h.w <= 0) { for (let j = 0; j < 6; j++) { kd[k + j] = abs(kd[k + j]) < 1e-4 ? 0 : kd[k + j] - clamp(kd[k + j] * (1 - e), -20 * dt, 20 * dt); r[a + j] += kd[k + j]; } continue; }
        const r0 = [0, 1, 2, 3, 4, 5].map(j => r[a + j]); if (h.ilk) V.forEach((j, n) => r[j] = h.ilk[n]);      // çözüm doğru kol duruşundan başlar, kol oraya savrularak gelir
        this.avuc(i, h.top); { const o = this.omuz, L = hypot(h.x - o[0], h.y - o[1], h.z - o[2]), u = min(1, .54 / L); h.x = o[0] + (h.x - o[0]) * u; h.y = o[1] + (h.y - o[1]) * u; h.z = o[2] + (h.z - o[2]) * u; }      // kolun yetişmediği yere değil, o yöne uzanır
        for (let n = 0; n < 7; n++) {
          const P = this.avuc(i, h.top), D = [h.x - P[0], h.y - P[1], h.z - P[2]]; if (hypot(...D) < .004) break;
          const J = V.map(j => { r[j] += .01; const Q = this.avuc(i, h.top); r[j] -= .01; return [(Q[0] - P[0]) * 100, (Q[1] - P[1]) * 100, (Q[2] - P[2]) * 100]; });      // açı başına el hareketi; sönümlü en küçük kareler
          const M = [0, 1, 2].flatMap(x => [0, 1, 2].map(y => J[0][x] * J[0][y] + J[1][x] * J[1][y] + J[2][x] * J[2][y] + (x === y ? .002 : 0))), c = [M[4] * M[8] - M[5] * M[7], M[5] * M[6] - M[3] * M[8], M[3] * M[7] - M[4] * M[6]], det = M[0] * c[0] + M[1] * c[1] + M[2] * c[2]; if (abs(det) < 1e-9) break;
          const I = [c[0], M[2] * M[7] - M[1] * M[8], M[1] * M[5] - M[2] * M[4], c[1], M[0] * M[8] - M[2] * M[6], M[2] * M[3] - M[0] * M[5], c[2], M[1] * M[6] - M[0] * M[7], M[0] * M[4] - M[1] * M[3]].map(x => x / det), Y = uyg(I, ...D);
          V.forEach((j, n) => { r[j] += clamp(J[n][0] * Y[0] + J[n][1] * Y[1] + J[n][2] * Y[2], -.5, .5); }); r[f] = clamp(r[f], -2.5, -.02);
        }
        for (let j = 0; j < 6; j++) { kd[k + j] += clamp(clamp(r[a + j] - r0[j], -2.6, 2.6) * h.w - kd[k + j], -hz, hz); r[a + j] = r0[j] + kd[k + j]; }
      }
    }
    /* Bileğin gövde çerçevesindeki gerçek yeri (denetim için) */
    bilek(i) { const r = this.r, l = LEG[i] * 3, Rp = eul(r[0], r[1], r[2]), a = car(Rp, eul(r[l], r[l + 1], r[l + 2])), j = uyg(Rp, i ? -KX : KX, KY, 0), u = uyg(a, 0, -UYLUK, 0), s = uyg(car(a, eul(r[l + 3], 0, 0)), 0, -BALDIR, 0), H = this.kalca; this.diz = [H[0] + j[0] + u[0], H[1] + j[1] + u[1], H[2] + j[2] + u[2]]; return [H[0] + j[0] + u[0] + s[0], H[1] + j[1] + u[1] + s[1], H[2] + j[2] + u[2] + s[2]]; }
  }
  Hareket.eg = eg; Hareket.YENI = Object.assign(root.Mac && root.Mac.YENI || {}, { karsila: 1, omuz: 1, iste: 1, soluk: 1 });      // sonradan eklenen hareketler: 1 açık, 0 kapalı; yenisi onay gelene kadar 0 durur
  root.Hareket = Hareket;
})(typeof window !== 'undefined' ? window : globalThis);
