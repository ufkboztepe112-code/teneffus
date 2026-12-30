/* Çizgi film tarzı, kemikli öğrenci modelleri ve hareket animasyonları.
   Modeller Blender'da üretilir (model/uret.py -> js/model.js); burada birleştirilir, boyanır ve oynatılır.
   Model +z yönüne bakar. Bacağı öne atmak = negatif x dönüşü, dizi bükmek = pozitif x dönüşü. */
(function (root) {
  'use strict';
  const T = root.THREE, PI = Math.PI, clamp = root.FIZIK.clamp, lerp = (a, b, t) => a + (b - a) * t, sm = t => t * t * (3 - 2 * t);
  // ad, ebeveyn, kollar aşağıdayken dünya konumu (model/uret.py ile aynı sıra)
  const B = [['hips', -1, 0, .93, 0], ['spine', 0, 0, 1.02, 0], ['chest', 1, 0, 1.2, 0], ['neck', 2, 0, 1.39, -.008], ['head', 3, 0, 1.46, -.004],
    ['armL', 2, .158, 1.335, 0], ['foreL', 5, .158, 1.09, 0], ['armR', 2, -.158, 1.335, 0], ['foreR', 7, -.158, 1.09, 0],
    ['legL', 0, .088, .9, 0], ['shinL', 9, .094, .49, .005], ['footL', 10, .094, .085, -.01], ['legR', 0, -.088, .9, 0], ['shinR', 12, -.094, .49, .005], ['footR', 13, -.094, .085, -.01],
    ['eyeL', 4, .047, 1.6, .083], ['eyeR', 4, -.047, 1.6, .083], ['lidL', 4, .047, 1.6, .083], ['lidR', 4, -.047, 1.6, .083], ['browL', 4, .047, 1.645, .11], ['browR', 4, -.047, 1.645, .11]];
  const I = {}; B.forEach((b, i) => I[b[0]] = i); const ACI = 40 * PI / 180;   // model kolları 40° açık modellendi

  // ---------------------------------------------------------------- model verisi
  const coz = (s, A) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i); return new A(u.buffer); };
  const parcalar = {}, birlesik = {};
  function parca(ad) { const m = root.MODEL[ad]; return parcalar[ad] || (parcalar[ad] = { p: coz(m.p, Int16Array), n: coz(m.n, Int8Array), c: coz(m.c, Uint8Array), i: coz(m.i, Uint8Array), w: coz(m.w, Uint8Array), x: coz(m.x, Uint16Array) }); }
  /* Yakın köşeleri birleştirip yalnız üçgen listesini kısaltır: köşe, renk ve kemik bilgisi aslıyla ortaktır. Göz, kaş ve ağız çevresi korunur. */
  function seyrelt(g, s) {
    const ad = 'az' + s; if (g.userData[ad]) return g.userData[ad]; const p = g.attributes.position.array, nr = g.attributes.normal.array, bo = g.attributes.aBoya.array, n = p.length / 3, ku = new Map(), no = new Uint32Array(n);
    for (let i = 0; i < n; i++) { const pr = bo[i * 3], yuz = p[i * 3 + 1] > 1.4, q = pr > 8 ? .008 * s : (yuz ? .021 : .028) * s, k = pr + '_' + Math.round(p[i * 3] / q) + '_' + Math.round(p[i * 3 + 1] / q) + '_' + Math.round(p[i * 3 + 2] / q) + '_' + (nr[i * 3] > 0 ? 1 : 0) + (nr[i * 3 + 2] > 0 ? 1 : 0); let j = ku.get(k); if (j === undefined) ku.set(k, j = i); no[i] = j; }
    const x = g.index.array, ix = [], var_ = new Set(); for (let i = 0; i < x.length; i += 3) { const a = no[x[i]], b = no[x[i + 1]], c = no[x[i + 2]]; if (a === b || b === c || a === c) continue; const m = Math.min(a, b, c), M = Math.max(a, b, c), k = m * n * 2 + M + (a + b + c - m - M) / n; if (var_.has(k)) continue; var_.add(k); ix.push(a, b, c); }
    const y = new T.BufferGeometry(); for (const a in g.attributes) y.setAttribute(a, g.attributes[a]); y.setIndex(new T.BufferAttribute(Uint32Array.from(ix), 1)); return g.userData[ad] = y;
  }
  function birlestir(adlar) {
    const key = adlar.join(); if (birlesik[key]) return birlesik[key];
    const L = adlar.map(parca), nv = L.reduce((a, m) => a + m.p.length / 3, 0), ni = L.reduce((a, m) => a + m.x.length, 0);
    const p = new Float32Array(nv * 3), n = new Float32Array(nv * 3), c = new Uint8Array(nv * 3), si = new Uint8Array(nv * 4), sw = new Uint8Array(nv * 4), ix = new Uint32Array(ni); let v = 0, k = 0;
    for (const m of L) { for (let i = 0; i < m.p.length; i++) { p[v * 3 + i] = m.p[i] / 15000; n[v * 3 + i] = m.n[i] / 127; } c.set(m.c, v * 3); si.set(m.i, v * 4); sw.set(m.w, v * 4); for (let i = 0; i < m.x.length; i++) ix[k++] = m.x[i] + v; v += m.p.length / 3; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(n, 3)); g.setAttribute('aBoya', new T.BufferAttribute(c, 3, true));
    g.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4, true)); g.setIndex(new T.BufferAttribute(ix, 1)); return birlesik[key] = g;
  }

  // ---------------------------------------------------------------- dokular
  const doku = (c, srgb) => { const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
  /* Forma: sol yarı ön, sağ yarı arka. Alan x -.42..+.42, y .80..1.45; önden/arkadan bakıldığı gibi çizilir. */
  function formaDoku(k) {
    const c = document.createElement('canvas'); c.width = 2048; c.height = 792; const g = c.getContext('2d'), M = 1024 / .84, Y = y => (1.45 - y) * M, a = k.forma, b = k.forma2 || a, yz = k.yazi || b;
    const koyu = '#' + new T.Color(a).multiplyScalar(.62).getHexString();
    for (let s = 0; s < 2; s++) {
      g.save(); g.beginPath(); g.rect(s * 1024, 0, 1024, 792); g.clip(); g.translate(s * 1024 + 512, 0); g.fillStyle = a; g.fillRect(-512, 0, 1024, 792);
      if (k.desen === 'serit') { g.fillStyle = koyu; for (let i = -5; i <= 5; i++) if (i % 2) g.fillRect((i - .5) * .046 * M, 0, .046 * M, 792); }
      if (k.desen === 'capraz') { g.save(); g.translate(0, Y(1.17)); g.rotate(s ? .62 : -.62); g.fillStyle = b; g.fillRect(-900, -.036 * M, 1800, .072 * M); g.fillStyle = koyu; g.fillRect(-900, .044 * M, 1800, .012 * M); g.restore(); }
      if (k.desen === 'halka') { g.fillStyle = b; for (let i = 0; i < 4; i++) g.fillRect(-512, Y(1.36 - i * .15), 1024, .07 * M); }                    // enine çizgiler
      if (k.desen === 'yarim') { g.fillStyle = b; g.fillRect(s ? -512 : 0, 0, 512, 792); }                                                     // iki renk yan yana
      if (k.desen === 'gogus') { g.fillStyle = b; g.fillRect(-512, Y(1.27), 1024, .15 * M); g.fillStyle = koyu; g.fillRect(-512, Y(1.29), 1024, .016 * M); g.fillRect(-512, Y(1.116), 1024, .016 * M); }   // göğüs bandı
      if (k.desen === 'zikzak') { g.strokeStyle = b; g.lineWidth = .045 * M; g.lineJoin = 'miter'; for (const y0 of [1.22, 1.1]) { g.beginPath(); for (let i = -7; i <= 7; i++) g.lineTo(i * .07 * M, Y(y0 + (i % 2 ? .035 : -.035))); g.stroke(); } }
      if (k.desen === 'yildiz') {                                                                                                                // omuzlar koyu, altta küçük yıldızlar
        const yil = (x, y, r) => { g.beginPath(); for (let i = 0; i < 10; i++) { const u = i % 2 ? r * .42 : r, q = i * PI / 5 - PI / 2; g.lineTo(x + Math.cos(q) * u, y + Math.sin(q) * u); } g.fill(); };
        g.fillStyle = b; g.beginPath(); g.moveTo(-512, 0); g.lineTo(512, 0); g.lineTo(512, Y(1.3)); g.lineTo(0, Y(1.36)); g.lineTo(-512, Y(1.3)); g.fill(); g.fillStyle = koyu; for (let j = 0; j < 4; j++) for (let i = -4; i <= 4; i++) yil((i + (j % 2) / 2) * .105 * M, Y(1.13 - j * .075), 24);
      }
      if (k.desen === 'simsek') { g.fillStyle = b; g.beginPath(); for (const [x, y] of [[.17, 1.45], [-.1, 1.17], [.02, 1.17], [-.2, .84], [.22, 1.24], [.07, 1.24], [.34, 1.45]]) g.lineTo((s ? -x : x) * M, Y(y)); g.fill(); }
      if (k.desen === 'alev') { for (const [r, h] of [[b, .3], ['#ff8a2a', .19]]) { g.fillStyle = r; g.beginPath(); g.moveTo(-512, 792); for (let i = -6; i <= 6; i++) { g.lineTo(i * .07 * M, Y(.84 + (i % 2 ? h : h * .42))); } g.lineTo(512, 792); g.fill(); } }
      if (k.desen === 'buz') {                                                                                                                   // omuzdan inen buz sarkıtları, altta kar taneleri
        g.fillStyle = b; g.beginPath(); g.moveTo(-512, 0); for (let i = -8; i <= 8; i++) g.lineTo(i * .056 * M, Y(i % 2 ? 1.33 : 1.2 - (i * i * 7 % 5) * .016)); g.lineTo(512, 0); g.fill(); g.strokeStyle = b; g.lineWidth = 6; g.lineCap = 'round';
        for (let j = 0; j < 3; j++) for (let i = -3; i <= 3; i++) for (let q = 0; q < 3; q++) { const x = (i + (j % 2) / 2) * .135 * M, y = Y(1.08 - j * .085), e = q * PI / 3; g.beginPath(); g.moveTo(x - Math.cos(e) * 24, y - Math.sin(e) * 24); g.lineTo(x + Math.cos(e) * 24, y + Math.sin(e) * 24); g.stroke(); }
      }
      if (k.desen === 'galaksi') {                                                                                                               // çapraz ışık kuşağı ve yıldızlar
        g.save(); g.translate(0, Y(1.12)); g.rotate(s ? .5 : -.5); const w = g.createLinearGradient(0, -.17 * M, 0, .17 * M); w.addColorStop(0, a); w.addColorStop(.35, '#5b3bd6'); w.addColorStop(.5, b); w.addColorStop(.65, '#5b3bd6'); w.addColorStop(1, a); g.fillStyle = w; g.fillRect(-900, -.17 * M, 1800, .34 * M); g.restore();
        g.fillStyle = '#ffffff'; for (let i = 0; i < 70; i++) { const x = (i * 197 % 1024) - 512, y = i * 331 % 792; g.beginPath(); g.arc(x, y, i % 9 ? 2.5 + i % 3 : 8, 0, 7); g.fill(); }
      }
      if (k.desen === 'kaleci') { g.fillStyle = koyu; for (let i = 0; i < 7; i++) { g.beginPath(); const y = Y(1.0 + i * .06); g.moveTo(-512, y); g.lineTo(0, y + 46); g.lineTo(512, y); g.lineTo(512, y + 26); g.lineTo(0, y + 72); g.lineTo(-512, y + 26); g.fill(); } }
      if (!k.uniforma) {
        g.fillStyle = b; g.fillRect(-512, Y(.853), 1024, 60);                                    // etek bandı
        for (const q of [1, -1]) { g.save(); g.translate(q * .158 * M, Y(1.335)); g.rotate(-q * ACI); g.fillRect(-.084 * M, (k.kaleci ? .455 : .148) * M, .168 * M, 60); g.restore(); }    // kol bandı
      } else { g.fillStyle = 'rgba(255,255,255,.8)'; if (!s) { g.beginPath(); g.moveTo(-.05 * M, Y(1.42)); g.lineTo(0, Y(1.3)); g.lineTo(.05 * M, Y(1.42)); g.fill(); g.fillStyle = '#7b1f2b'; g.fillRect(-7, Y(1.4), 14, .12 * M); } }
      g.textAlign = 'center'; g.lineJoin = 'round';
      if (k.no !== undefined) {
        const yaz = (t, x, y, f, w) => { g.font = f; g.lineWidth = w; g.strokeStyle = k.kontur || (k.desen === 'capraz' ? a : 'rgba(0,0,0,.35)'); g.strokeText(t, x, y); g.fillStyle = yz; g.fillText(t, x, y); };
        if (s) { yaz(k.ad.toLocaleUpperCase('tr'), 0, Y(1.272), '800 62px "Barlow Condensed","Arial Narrow",sans-serif', 12); yaz(k.no, 0, Y(1.0), '900 330px "Big Shoulders Display","Arial Narrow",sans-serif', 20); }
        else { yaz(k.no, -.072 * M, Y(1.215), '900 104px "Big Shoulders Display","Arial Narrow",sans-serif', 10); g.save(); g.translate(.078 * M, Y(1.245)); g.fillStyle = k.desen === 'capraz' ? '#ffffff' : yz; g.lineWidth = 12; g.strokeStyle = koyu; g.beginPath(); g.moveTo(-34, -40); g.lineTo(34, -40); g.lineTo(34, 12); g.quadraticCurveTo(28, 40, 0, 52); g.quadraticCurveTo(-28, 40, -34, 12); g.closePath(); g.stroke(); g.fill(); g.fillStyle = a; g.font = '900 32px "Big Shoulders Display","Arial Narrow",sans-serif'; g.fillText(k.sinif || '', 0, 10, 58); g.restore(); }
      }
      g.restore();
    }
    return doku(c, true);
  }
  /* Ağız: 6 ifade yan yana. R: iç koyuluk, G: diş, B: dil, A: örtme. Her hücre 9 x 6 cm. */
  const AGIZ = { normal: 0, gulus: 1, bagir: 2, zor: 3, uzgun: 4, saskin: 5 }; let agizTex = null;
  function agizDoku() {
    if (agizTex) return agizTex; const W = 384, H = 256, c = document.createElement('canvas'); c.width = W * 6; c.height = H; const g = c.getContext('2d');
    const INK = 'rgb(70,20,20)', ic = 'rgb(92,18,24)', dis = 'rgb(250,248,240)', dil = 'rgb(214,92,92)';
    const cz = (w, f, r = INK) => { g.beginPath(); f(); g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = r; g.stroke(); };
    const dudak = (x, y, w) => cz(9, () => { g.moveTo(x - w, y); g.quadraticCurveTo(x, y + 12, x + w, y); }, 'rgba(120,40,40,.32)');
    const acik = (f, d, t) => { g.save(); g.beginPath(); f(); g.fillStyle = ic; g.fill(); g.clip(); g.fillStyle = dil; g.beginPath(); g.ellipse(192, t, 62, 40, 0, 0, 7); g.fill(); g.fillStyle = dis; if (d) g.fillRect(0, 0, W, d); g.restore(); g.beginPath(); f(); g.lineWidth = 11; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke(); };
    const T2 = (i, f) => { g.save(); g.translate(i * W, 0); f(); g.restore(); };
    T2(0, () => { cz(12, () => { g.moveTo(92, 108); g.quadraticCurveTo(196, 154, 290, 100); }); cz(10, () => { g.moveTo(280, 86); g.quadraticCurveTo(300, 96, 299, 112); }); dudak(194, 172, 38); });
    T2(1, () => { acik(() => { g.moveTo(84, 84); g.quadraticCurveTo(192, 118, 300, 84); g.quadraticCurveTo(282, 204, 192, 206); g.quadraticCurveTo(102, 204, 84, 84); }, 130, 212); });
    T2(2, () => { acik(() => { g.moveTo(104, 74); g.quadraticCurveTo(192, 42, 280, 74); g.quadraticCurveTo(292, 222, 192, 230); g.quadraticCurveTo(92, 222, 104, 74); }, 88, 224); });
    T2(3, () => { const f = () => { g.moveTo(96, 98); g.quadraticCurveTo(192, 84, 288, 98); g.quadraticCurveTo(300, 132, 284, 164); g.quadraticCurveTo(192, 176, 100, 164); g.quadraticCurveTo(84, 132, 96, 98); }; g.beginPath(); f(); g.fillStyle = dis; g.fill(); cz(5, () => { g.moveTo(94, 131); g.lineTo(290, 131); for (let x = 128; x < 280; x += 32) { g.moveTo(x, 92); g.lineTo(x, 170); } }, 'rgba(110,70,70,.75)'); cz(11, () => { f(); g.closePath(); }); });
    T2(4, () => { cz(12, () => { g.moveTo(118, 156); g.quadraticCurveTo(192, 100, 268, 156); }); dudak(192, 178, 30); });
    T2(5, () => { acik(() => g.ellipse(192, 136, 44, 56, 0, 0, 7), 0, 190); });
    return agizTex = doku(c, true);
  }

  // ---------------------------------------------------------------- boya (tek malzeme, parça numarasına göre renk)
  const VBAS = '#include <common>\nattribute vec3 aBoya; varying vec3 vBoya; varying vec3 vIlk; varying vec3 vIlkN; uniform vec3 uSal;', FBAS = `#include <common>
varying vec3 vBoya; varying vec3 vIlk; varying vec3 vIlkN; uniform vec3 uRenk[17]; uniform sampler2D uForma; uniform sampler2D uAgiz; uniform float uIfade; uniform float uYakin; uniform float uLeke; uniform float uGece; uniform vec2 uSicra;
float hs(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float tel(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hs(i), hs(i + vec2(1., 0.)), f.x), mix(hs(i + vec2(0., 1.)), hs(i + vec2(1., 1.)), f.x), f.y); }`;
  // saç uçları ve formanın eteği koşuda geriden gelir (uSal: metre, oyuncunun kendi ekseni)
  const SALLAN = `
 { int pc = int(floor(aBoya.x * 255. + .5)); if (pc == 1) transformed += uSal * smoothstep(.15, .26, length(position - vec3(0., 1.6, 0.))); else if ((pc == 2 || pc == 3) && position.y < 1.14 && abs(position.x) < .24) { float e = smoothstep(1.14, .84, position.y); vec2 n = normalize(position.xz + vec2(1e-4)); transformed.xz += n * e * (max(dot(uSal.xz, n), 0.) * .8 + length(uSal) * .12); transformed.y += e * max(uSal.y, 0.) * .35; } }`; // etek yalnız dışa açılır: şortun içine girmez
  const FRENK = `#include <color_fragment>
  int parca = int(floor(vBoya.x * 255. + .5)); vec3 renk = uRenk[parca]; vec3 q = vIlk; float golge = vBoya.y; float puruz = .78; float parilti = .0;
  if (parca == 0) {                                         // ten: yanak ve burunda sıcaklık, ağız
    renk = mix(renk, vec3(1., .80, .68), .13) * 1.06; renk = mix(renk, renk * vec3(1.06, .66, .6), vBoya.z * .5); puruz = .6;
    vec2 a = (q.xy - vec2(-.045, 1.484)) / vec2(.09, .06); vec2 dx = dFdx(a), dy = dFdy(a);
    if (uYakin > .5 && q.z > .05 && a.x > 0. && a.x < 1. && a.y > 0. && a.y < 1.) { vec4 m = textureGrad(uAgiz, vec2((a.x + uIfade) / 6., a.y), dx / vec2(6., 1.), dy); renk = mix(renk, m.rgb / max(m.a, .001) * 1., m.a); }
  } else if (parca == 1) { puruz = .66; float t1 = tel(vec2(atan(q.x, q.z + .02) * 26., q.y * 9. + q.z * 6.)), t2 = tel(vec2(q.x * 150., q.z * 14. + q.y * 10.)); float t = mix(t1, t2, smoothstep(.45, .85, abs(vIlkN.y))); renk = (renk + .012) * (.66 + .6 * smoothstep(.4, 1., golge)) * (uYakin > .5 ? .72 + .6 * t : 1.); }
  else if (parca == 2) {
    vec2 a = vec2((q.x * (vIlkN.z < 0. ? -1. : 1.) + .42) / .84, (q.y - .80) / .65); vec2 dx = vec2(dFdx(q.x) / .84 * .5, dFdx(q.y) / .65), dy = vec2(dFdy(q.x) / .84 * .5, dFdy(q.y) / .65);
    if (uYakin > .5) renk = textureGrad(uForma, vec2(clamp(a.x, .002, .998) * .5 + (vIlkN.z < 0. ? .5 : 0.), a.y), dx, dy).rgb; puruz = .82;
  } else if (parca == 4) { if (uYakin > .5) { float c = abs(q.z - .002); if (abs(q.x) > .12 && c < .019) renk = uRenk[3]; else if (q.y < .582) renk = uRenk[3]; } puruz = .85; }
  else if (parca == 5) { if (uYakin > .5) { float y = q.y; if (y > .374 && (y > .399 || y < .386)) renk = uRenk[3]; renk *= 1. - .06 * smoothstep(.3, 1., sin(atan(q.z, abs(q.x) - .094) * 26.)); } puruz = .95; }
  else if (parca == 6) { if (uYakin > .5) { float t = q.z - .035 + (q.y - .05) * .9; if (abs(t) < .011 && q.y < .088 || abs(t - .034) < .0065 && q.y < .078) renk = uRenk[8]; if (q.z < -.062 && q.y > .05 && q.y < .1) renk = uRenk[8]; } puruz = .38; }
  else if (parca == 15) { if (uYakin > .5 && fract(q.z * 46.) < .12) renk *= .75; }
  else if (parca >= 9 && parca <= 13) { puruz = .12; }
  if (uLeke > 0. && q.y < .56) { float n = tel(vec2(q.x * 34. + q.z * 21., q.y * 30.)) * .65 + tel(vec2(q.z * 60., q.y * 55. + q.x * 40.)) * .35; renk = mix(renk, vec3(.13, .062, .026), uLeke * .9 * smoothstep(-.06, .1, n - .34 - q.y * .95)); }
  if (uSicra.x > 0. && (parca == 2 || parca == 4) && q.y < 1.1) {      // çamurda kayınca şorta ve formanın altına sıçrayan lekeler; y: oyuncuya göre değişir
    vec2 p = vec2(atan(q.x, q.z) * 1.75, q.y * 9.5) + uSicra.y, c = floor(p), f = fract(p) - .5; float h = hs(c), r = .24 + .26 * fract(h * 17.); vec2 o = (vec2(hs(c + 1.3), hs(c + 5.1)) - .5) * .4;
    renk = mix(renk, vec3(.2, .098, .042), uSicra.x * .92 * step(.7, h) * smoothstep(r, r * .72, length(f - o) + (tel(p * 5.) - .5) * .16)); }
  if (parca == 12) parilti = 1.;
  float g2 = parca == 12 ? 1. : mix(1., golge, .85); vec3 sicak = parca == 0 ? pow(vec3(g2), vec3(.7, 1.12, 1.2)) : vec3(g2);
  diffuseColor.rgb = renk * sicak;`;
  const FISIK = `#include <opaque_fragment>
  { float ters = 1. - clamp(dot(normalize(normal), normalize(vViewPosition)), 0., 1.); float ust = .45 + .55 * clamp(dot(normalize(normal), normalize((viewMatrix * vec4(-.35, .9, -.2, 0.)).xyz)), -.4, 1.);
    gl_FragColor.rgb += (parca >= 9 && parca <= 13 ? 0. : 1.) * pow(ters, 3.2) * ust * mix(mix(vec3(.62, .78, 1.), vec3(.85, .91, 1.), uGece), renk, .35) * mix(.55, .8, uGece) * mix(.4, 1., golge) * (parca == 1 ? .45 : 1.); gl_FragColor.rgb += parilti * .75; }`;
  const FTEN = `#include <lights_fragment_end>
  if (parca == 0) reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(.2, .07, .045);
  reflectedLight.indirectDiffuse += diffuseColor.rgb * uGece * (parca == 0 ? .2 : .1);`;
  const beyaz = () => { const c = document.createElement('canvas'); c.width = c.height = 2; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 2, 2); return doku(c, true); }; let bos = null;
  function malzeme(k, q) {
    const c = h => new T.Color(h), kas = c(k.sac).multiplyScalar(.72);
    const renk = [k.ten, k.sac, k.forma, k.forma2 || k.forma, k.sort, k.corap, k.ayakkabi || '#1b1c20', '#ece8dc', k.ayakkabi2 || k.forma2 || '#ffffff', '#f7f4ee', k.goz || '#5b3418', '#0d0a0a', '#ffffff', '#1c1110', kas, k.eldiven || '#f4f5f0', k.aks || k.forma2 || '#ffffff'].map(x => x.isColor ? x : c(x));
    const u = { uRenk: { value: renk }, uForma: { value: q ? formaDoku(k) : bos || (bos = beyaz()) }, uAgiz: { value: agizDoku() }, uIfade: { value: 0 }, uYakin: { value: q ? 1 : 0 }, uLeke: { value: 0 }, uGece: Karakter.GECE, uSal: { value: new T.Vector3() }, uSicra: { value: new T.Vector2(0, Math.floor((k.tohum === undefined ? Math.random() * 10 : k.tohum) * 7)) } };
    const m = new T.MeshStandardMaterial({ color: '#fff', roughness: .8, metalness: 0 });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', VBAS).replace('#include <begin_vertex>', '#include <begin_vertex>\n vBoya = aBoya; vIlk = position; vIlkN = normal;' + SALLAN);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', FBAS).replace('#include <color_fragment>', FRENK).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = puruz;').replace('#include <lights_fragment_end>', FTEN).replace('#include <opaque_fragment>', FISIK);
    };
    m.customProgramCacheKey = () => 'ogrenci'; m.userData.u = u; return m;
  }
  /* k: {ten, sac, stil, yuz, goz, forma, forma2, sort, corap, ayakkabi, kaleci, uniforma, desen, takilar[], aks, en, boy} */
  const SAC = { kisa: 'kabarik', dalgali: 'perde', uzun: 'kuzun' };
  function liste(k, q) {
    const s = SAC[k.stil] || k.stil || 'yana', y = k.yuz || 'a';
    if (!q) return ['ten', 'el', 'formau', 'pant', 'ayak', 'bas_' + y, 'sac_' + s].map(a => a + '_u');
    const L = ['ten', 'bas_' + y, 'sac_' + s, 'corap', 'ayak', 'bacak', 'sort']; if (k.kaleci) L.push('formau', 'eldiven'); else L.push('forma', 'kol', 'el'); return L.concat(k.takilar || []);
  }

  const KEYS = B.length * 3, X = {}; B.forEach((b, i) => X[b[0]] = i * 3);
  class Karakter {
    constructor(k, q = true) {
      this.root = new T.Group(); this.tilt = new T.Group(); this.root.add(this.tilt);
      const bones = B.map(() => new T.Bone());
      B.forEach((d, i) => { const p = d[1] < 0 ? [0, 0, 0, 0, 0] : B[d[1]]; bones[i].position.set(d[2] - p[2], d[3] - p[3], d[4] - p[4]); if (d[1] >= 0) bones[d[1]].add(bones[i]); });
      this.bones = bones; this.mat = malzeme(k, q); this.mesh = new T.SkinnedMesh(birlestir(liste(k, q)), this.mat);
      bones[I.armL].rotation.z = ACI; bones[I.armR].rotation.z = -ACI;                          // modelin duruşu
      this.tam = this.mesh.geometry; this.boylar = q ? [this.tam, seyrelt(this.tam, 1), seyrelt(this.tam, 1.6)] : null; this.kad = 0;
      this.mesh.add(bones[0]); this.mesh.updateMatrixWorld(true); this.mesh.bind(new T.Skeleton(bones)); this.mesh.frustumCulled = false; this.mesh.castShadow = q; this.mesh.receiveShadow = q;
      this.tilt.add(this.mesh); this.scale = k.boy || 1; const en = k.en || 1; this.root.scale.set(this.scale * en, this.scale, this.scale * en);
      this.cur = new Float32Array(KEYS + 1); this.tg = new Float32Array(KEYS + 1); this.seed = k.tohum === undefined ? Math.random() * 10 : k.tohum; this.har = new root.Hareket(this.seed, this.scale * en); this.first = true; this.yakin = q;
      this.kirp = 1 + Math.random() * 3; this.ifade = 'normal'; this.ifT = 0;
    }
    /* Ekrandaki boyuna göre (piksel) tam ya da seyrek üçgenlerle çizilir; uzakta fark görünmez, ekran kartı rahatlar */
    ayrinti(px) { if (!this.boylar) return; const e = this.kad, y = px > (e > 0 ? 330 : 290) ? 0 : px > (e > 1 ? 165 : 140) ? 1 : 2; if (y !== e) this.mesh.geometry = this.boylar[this.kad = y]; }
    ayrintiKur(i) { if (this.boylar) this.mesh.geometry = this.boylar[this.kad = i]; }
    /* Seçili oyuncunun ince dış çizgisi: önündeki oyuncuların üstünden de görünür. Önce gövdenin yeri kalıba (stencil) yazılır, sonra biraz şişirilmiş gövde yalnız kalıbın dışına boyanır.
       o: 0-1 görünürlük, kal: kalınlık (m) */
    cizgi(o, kal) {
      if (!this.ciz) {
        if (o <= 0) return; const u = this.mat.userData.u, K = { value: .02 }, yap = (sis, q) => { const t = new T.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false, side: T.DoubleSide, stencilWrite: true, stencilRef: 1, stencilZPass: T.ReplaceStencilOp, ...q });
          t.onBeforeCompile = s => { s.uniforms.uSal = u.uSal; s.uniforms.uKal = K; s.vertexShader = s.vertexShader.replace('#include <common>', VBAS + ' uniform float uKal;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vBoya = aBoya; vIlk = position; vIlkN = normal;' + SALLAN + (sis ? '\n transformed += normalize(normal) * uKal;' : '')); }; t.customProgramCacheKey = () => 'cizgi' + sis;
          const x = new T.SkinnedMesh(this.mesh.geometry, t); x.bind(this.mesh.skeleton, this.mesh.bindMatrix); x.frustumCulled = false; x.renderOrder = 6 + sis; this.tilt.add(x); return x; };
        this.ciz = [yap(0, { colorWrite: false }), yap(1, { color: '#fff6cf', stencilFunc: T.NotEqualStencilFunc })]; this.cizK = K;
      }
      this.ciz.forEach(x => { x.visible = o > 0; x.geometry = this.mesh.geometry; }); this.ciz[1].material.opacity = o; this.cizK.value = kal;
    }
    /* Yüz: ifade, göz kırpma, bakış, kaş. e: ifade adı, gx/gy: bakış açısı */
    surat(e, gx, gy, time) {
      if (!this.yakin) { for (const L of ['L', 'R']) this.set('lid' + L, 0, 0, 0); return; }
      if (e !== this.ifade && Math.abs(time - this.ifT) > .12) { this.ifade = e; this.ifT = time; this.mat.userData.u.uIfade.value = AGIZ[e]; }
      if (Math.abs(this.kirp - time) > 8) this.kirp = time + 1; if (time > this.kirp + .16) this.kirp = time + 1.6 + ((this.seed * 7.3 + time * 3.1) % 3.2);
      const bl = time > this.kirp ? 1 - Math.abs((time - this.kirp) / .08 - 1) : 0;
      const [kapak, ky, kz] = { normal: [.06, .003, -.07], gulus: [.3, .006, -.06], bagir: [-.05, .009, -.1], zor: [.42, -.009, .3], uzgun: [.34, .004, -.34], saskin: [-.1, .014, -.12] }[e];
      for (const [L, q] of [['L', 1], ['R', -1]]) { this.set('lid' + L, Math.max(kapak, bl * 1.42) + Math.max(0, gy) * .7, 0, 0); this.set('eye' + L, clamp(gy, -.3, .3), clamp(gx, -.42, .42), 0); this.set('brow' + L, 0, 0, q * kz); this.kasY = ky; }
    }
    set(b, x, y, z) { const i = X[b]; this.tg[i] = x; this.tg[i + 1] = y || 0; this.tg[i + 2] = z || 0; }

    // ekran kartındaki formayı bırakır (takım değişince); modeller ortak olduğundan kalır
    birak() { const u = this.mat.userData.u; if (this.yakin) u.uForma.value.dispose(); this.mat.dispose(); if (this.ciz) this.ciz.forEach(x => x.material.dispose()); this.mesh.skeleton.dispose(); if (this.root.parent) this.root.parent.remove(this.root); }

    /* s: Mac.snap() oyuncu kaydı, ball: {x,y,z}, time: sn, dt: çizim adımı. Duruşu js/hareket.js hesaplar. */
    pose(s, ball, time, dt) {
      const [px, py, pz, , vf, vs, , act] = s, A = root.Mac.ACT, H = this.har, sp = Math.hypot(vf, vs), bd = Math.hypot(ball.x - px, ball.z - pz);
      H.adim(s, ball, time, dt, this.first); this.tg.fill(0); this.tg.set(H.r); this.cur.set(H.r);
      if (act === A.header || act === A.kick && s[13] === 1) this.zorT = time + .12; else if (!(this.zorT - time < 1)) this.zorT = 0;
      const e = act === A.celebrate ? (Math.sin(time * 1.7 + this.seed) > .1 ? 'bagir' : 'gulus') : act === A.sad ? 'uzgun' : act === A.jest ? ['zor', 'bagir', 'uzgun', 'gulus', 'gulus', 'zor', 'normal', 'bagir', 'zor', 'zor'][s[30]] || 'normal' : act === A.fall ? 'zor' : act === A.kick || act === A.tackle || act === A.slide || act === A.dive || act === A.header ? 'zor' : act === A.stumble ? 'saskin' : sp > 6.2 || time < this.zorT ? 'zor' : bd < 1.2 && sp > 3 ? 'saskin' : 'normal';
      this.surat(e, H.bakis * .5, H.goz, time); this.yaz(20, dt);
      this.bones[0].position.set(H.kalca[0], H.kalca[1], H.kalca[2]); this.tilt.rotation.set(H.takla, 0, H.egik); this.tilt.position.set(H.kayX, H.kalk, H.kayZ);
      if (this.yakin) this.salla(H, sp, dt);
      this.root.position.set(px, py, pz); this.root.rotation.y = PI / 2 - H.h; this.first = false;
    }
    /* Saç ve forma yaylı salınır: hızlanınca geride kalır, durunca öne savrulur, adımla zıplar */
    salla(H, sp, dt) {
      const u = this.mat.userData.u.uSal.value, o = this.sal || (this.sal = [0, 0, 0, 0, 0, 0]); if (!root.Hareket.YENI.ince) { u.set(0, 0, 0); return; } if (this.first) o.fill(0);
      const k = Math.min(1, sp / 5.5), hd = [clamp(-H.al * .0026, -.03, .03), .013 * k * Math.cos(PI * 4 * H.faz) - clamp(H.pv[1] * .012, -.02, .02), clamp(-H.af * .0022, -.024, .024) - .014 * k], n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
      for (let i = 0; i < 3; i++) { for (let j = 0; j < n; j++) { o[i + 3] += (420 * (hd[i] - o[i]) - 13 * o[i + 3]) * h; o[i] += o[i + 3] * h; } o[i] = clamp(o[i], -.045, .045); } u.set(o[0], o[1], o[2]);
    }
    /* Avucun içindeki topun dünyadaki yeri: i 0 sol, 1 sağ; tek: top yalnız o elde */
    avuc(i, tek, out) { const q = i ? -1 : 1; return this.bones[i ? 8 : 6].localToWorld(out.set(tek ? -q * .1 : -q * .02, -.3, tek ? .07 : .03)); }
    // hedef açıları yumuşatıp kemiklere yazar
    yaz(rate, dt) {
      const c = this.cur, t = this.tg, e = this.first ? 1 : 1 - Math.exp(-rate * dt); for (let i = 0; i < c.length; i++) c[i] += (t[i] - c[i]) * e;
      const hz = I.lidL * 3, eh = this.first ? 1 : 1 - Math.exp(-45 * dt); for (let i = hz; i < hz + 6; i++) c[i] += (t[i] - c[i]) * eh;   // göz kapağı hızlı
      this.bones.forEach((b, i) => b.rotation.set(c[i * 3], c[i * 3 + 1], c[i * 3 + 2]));
      if (this.yakin) { const y = B[I.browL][3] - B[I.head][3] + (this.kasY || 0); this.bones[I.browL].position.y += (y - this.bones[I.browL].position.y) * eh; this.bones[I.browR].position.y = this.bones[I.browL].position.y; }
    }
    /* Seyirci: mod 0 ayakta, 1 oturuyor; coşku 0-1, hb: elleri başında */
    fan(mode, cheer, time, dt, x, y, z, h, ly, hb = 0) {
      const s = this.seed; this.tg.fill(0); const n = Math.sin(time * 1.3 + s * 3), up = clamp(cheer * 1.6 - (s % 1) * .5, 0, 1), sit = mode && up < .35;
      for (const [L, q] of [['L', 1], ['R', -1]]) {
        const w = Math.sin(time * 9 + s * 5 + q) * .3;
        this.set('arm' + L, lerp(sit ? -.45 : (s % 2 < 1 ? -.15 : .1), -2.55 + w, up), 0, q * lerp(.16, .35, up)); this.set('fore' + L, lerp(sit ? -.75 : s % 2 < 1 ? -1.4 : -.3, -.45, up), 0, s % 2 < 1 && !sit ? -q * .8 * (1 - up) : 0);
        if (hb) { const a = this.tg, i = X['arm' + L], j = X['fore' + L]; a[i] = lerp(a[i], -2, hb); a[i + 2] = lerp(a[i + 2], -q * .12, hb); a[j] = lerp(a[j], -1.9, hb); a[j + 2] *= 1 - hb; }      // hb: eller başta (gol kaçınca)
        this.set('leg' + L, sit ? -1.5 : 0, 0, q * (sit ? .14 : .06)); this.set('shin' + L, sit ? 1.45 : .04, 0, 0);
      }
      this.set('spine', sit ? .15 : 0, n * .06, n * .03); this.set('head', .1 - up * .2, clamp(ly, -1, 1) * .7, 0); this.tg[KEYS] = up * Math.abs(Math.sin(time * 6 + s * 4)) * .22 + (sit ? -.08 : 0);
      const zip = this.tg[KEYS]; this.zip = this.first || !(this.zip > -9) ? zip : this.zip + (zip - this.zip) * (1 - Math.exp(-9 * dt)); this.yaz(9, dt);
      const kb = sit ? .53 : .93; this.kb = this.first || !this.kb ? kb : this.kb + (kb - this.kb) * (1 - Math.exp(-9 * dt)); this.bones[0].position.y = this.kb; this.tilt.position.y = this.zip; this.root.position.set(x, y, z); this.root.rotation.y = PI / 2 - h; this.first = false;
    }
  }
  Karakter.GECE = { value: 0 };      // gece maçında yüz ve formalar biraz aydınlanır (bütün oyuncularda ortak)
  root.Karakter = Karakter;
})(window);
