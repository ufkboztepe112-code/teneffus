/* Sahalar: zemin, gökyüzü, okul, ağaçlar, tel örgü, kaleler, seyirciler, ışık.
   Çınar Lisesinin modelleri js/cevre.js içinde (model/cevre.py), ötekilerinki js/saha_<ad>.js içinde (model/saha.py) ve yalnız gerekince yüklenir.
   Yeni saha: js/veri.js SAHALAR'a kayıt, aşağıda GOR'a görünüm, YER'e yerleşim eklenir. */
(function (root) {
  'use strict';
  const T = root.THREE, F = root.FIZIK.SAHA, PI = Math.PI, clamp = root.FIZIK.clamp;
  let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * rnd();
  const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
  const tex = (c, o) => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 16; return Object.assign(t, o); };
  const mat = (color, o) => new T.MeshStandardMaterial(Object.assign({ color, roughness: .85, metalness: 0 }, o));
  const cyl = (r1, r2, h, m, x, y, z, n) => { const o = new T.Mesh(new T.CylinderGeometry(r1, r2, h, n || 10), m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o; };
  const D = "'Big Shoulders Display','Arial Narrow',sans-serif", TEK = { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping };

  /* ---- hazır modeller ---- */
  const coz = (s, C) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new C(u.buffer); };
  const hazir = {}, geo = ad => {
    if (hazir[ad]) return hazir[ad].clone();
    const d = root.CEVRE[ad], q = coz(d.p, Int16Array), p = new Float32Array(q.length); for (let i = 0; i < p.length; i++) p[i] = q[i] / d.o;
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(coz(d.n, Int8Array), 3, true)); g.setAttribute('aRenk', new T.BufferAttribute(coz(d.c, Uint8Array), 4, true)); g.setAttribute('aSal', new T.BufferAttribute(coz(d.s, Uint8Array), 1, true)); g.setIndex(new T.BufferAttribute(coz(d.x, d.g ? Uint32Array : Uint16Array), 1)); return hazir[ad] = g;
  };
  const zaman = { value: 0 }, KAR = { value: 0 }, ISL = { value: 0 }, GECE = { value: 0 }, SADE = { value: 0 };   // kar örtüsü, ıslaklık, karanlık (js/hava.js değiştirir)
  // gece: projektörlerin aydınlattığı sahadan uzaklaştıkça her şey kararır
  const KARART = 'diffuseColor.rgb *= mix(1., mix(1., .1, smoothstep(19., 46., length(vDun * vec2(.62, 1.)))), smoothstep(.5, 1., gece));';
  // maç kamerasında bariyerin arkası biraz soluklaşır; göz oyuncuda ve topta kalır
  const GERI = `{ float uz = step(vDun.y, ${(-(F.bz - .02)).toFixed(3)}) * sade; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.3, .59, .11))), .18 * uz) * (1. - .1 * uz); }`;
  /* Düz malzemeye kar ve ıslaklık ekler. k: ne kadar kar tutar */
  function havali(m, k) {
    m.onBeforeCompile = s => { s.uniforms.kar = KAR; s.uniforms.isl = ISL; s.uniforms.gece = GECE; s.uniforms.sade = SADE; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vDun;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDun = (modelMatrix * vec4(transformed, 1.)).xz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float kar, isl, gece, sade; varying vec2 vDun;').replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb * (1. - .34 * isl), vec3(.82, .87, .94), kar * ${k.toFixed(2)}); ${KARART} ${GERI}`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .34, isl);'); };
    m.customProgramCacheKey = () => 'havali' + k; return m;
  }
  /* Köşe renkli, gölgesi pişmiş malzeme; kenar ışığı oyuncularınkiyle aynı. tur: '', 'yaprak' (rüzgârda sallanır), 'cam', 'bulut', 'zemin' (dokulu) */
  function boya(tur, o) {
    const yap = tur === 'yaprak' || tur === 'bez', m = new T.MeshStandardMaterial(Object.assign({ color: '#fff', roughness: tur === 'cam' ? .25 : .82, metalness: 0, side: yap ? T.DoubleSide : T.FrontSide }, o));
    m.onBeforeCompile = s => {
      s.uniforms.zaman = zaman; s.uniforms.kar = KAR; s.uniforms.isl = ISL; s.uniforms.gece = GECE; s.uniforms.sade = SADE;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aRenk; attribute float aSal; uniform float zaman; varying vec4 vR; varying vec3 vYer; varying float vUst; varying vec2 vDun, vFaz;').replace('#include <begin_vertex>', `#include <begin_vertex>
        vR = aRenk; vYer = position;
        #ifdef USE_INSTANCING
          vec2 faz = vec2(instanceMatrix[3].x, instanceMatrix[3].z); vUst = normalize(mat3(instanceMatrix) * normal).y;
        #else
          vec2 faz = vec2(0.); vUst = normalize(mat3(modelMatrix) * normal).y;
        #endif
        ${yap ? 'float w = zaman * 1.7 + faz.x * .6 + faz.y * .4; transformed += aSal * vec3(sin(w + position.y * .7) * .07 + sin(w * 2.7 + position.x * 3.1 + position.y * 2.) * .025, sin(w * 2.3 + position.x * 4.) * .018, cos(w * .8 + position.x * .8) * .06 + sin(w * 3.1 + position.z * 3.) * .025);' : ''}
        vec4 dn = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          dn = instanceMatrix * dn;
        #endif
        vDun = (modelMatrix * dn).xz; vFaz = faz;`);
      let f = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vR; varying vec3 vYer; varying float vUst; varying vec2 vDun, vFaz; uniform float kar, isl, gece, sade;')
        .replace('#include <color_fragment>', `diffuseColor.rgb *= pow(vR.rgb, vec3(2.2)); ${tur === 'cam' ? 'float ser = fract((vYer.x + vYer.z) * .43 + vYer.y * .3); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.93, .98, 1.), .42 * (smoothstep(.1, .13, ser) - smoothstep(.3, .33, ser)) + .3 * (smoothstep(.38, .4, ser) - smoothstep(.44, .46, ser))); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.1, .13, .22), smoothstep(.5, 1., gece));' : tur === 'bulut' ? '' : `diffuseColor.rgb *= 1. - ${tur === 'zemin' ? '.36' : '.14'} * isl; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.84, .89, .96), kar * smoothstep(${yap ? '-.1, .6' : '.35, .75'}, vUst) * ${yap ? '.82' : '.95'}); ${KARART} ${GERI}`}`)
        .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= vR.a * mix(vec3(1.), vec3(1.12, 1., .94), 1. - vR.a); reflectedLight.directDiffuse *= mix(1., vR.a, .35); ${tur === 'yaprak' ? 'reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(.16, .15, .05) * vR.a * (1. - .85 * gece);' : ''}`);
      if (yap) f = f.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
      if (tur === 'zemin') f = f.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .32, isl);');
      if (tur !== 'zemin' && tur !== 'bez') f = f.replace('#include <opaque_fragment>', `#include <opaque_fragment>
        { float ters = 1. - clamp(dot(normalize(normal), normalize(vViewPosition)), 0., 1.); gl_FragColor.rgb += pow(ters, 3.) * vR.a * vR.a * mix(vec3(.62, .78, 1.), diffuseColor.rgb, .5) * ${tur === 'yaprak' ? '.12' : tur === 'bulut' ? '.5' : '.22'} * (1. - .8 * gece); }${tur === 'cam' ? '\n{ vec2 pn = floor(vec2((vYer.x + vYer.z) * .55, vYer.y / 3.) + 40.); float ys = fract(sin(dot(pn + floor(vFaz + .5), vec2(12.99, 78.23))) * 43758.5); gl_FragColor.rgb += mix(vec3(1., .4, .07), vec3(1., .62, .2), fract(ys * 7.)) * step(.55, ys) * (.35 + .5 * fract(ys * 31.)) * gece * .8; }' : tur === 'isik' ? '\ngl_FragColor.rgb = pow(vR.rgb, vec3(2.2)) * mix(.95, 2.6, gece);' : ''}`);
      s.fragmentShader = f;
    };
    m.customProgramCacheKey = () => 'cevre_' + tur; return m;
  }

  /* ---- sahaların görünümü ---- */
  // serit: iki ton şerit, dis: kenar rengi, pota: basketbol çizgileri, cim: çim dokusu, pano: [zemin, yazı, metin], tribun: [ilk x, son x, sıra], ust: seyirci formaları
  const GOR = {
    cinar: { serit: ['#35a873', '#2f9d6a'], dis: '#e2714c', cerceve: '#f0936c', kutu: 'rgba(20,112,96,.42)', pota: 1, oyun: 1, tel: 1, pankart: ['SINIFLAR ARASI TENEFFÜS TURNUVASI', '#2a7fc9', '#e0442e'], pano: [['#c93a2c', '#fff6dd', 'ÇINAR LİSESİ'], ['#f4c23c', '#3a2416', 'KANTİNDE TOST AYRAN'], ['#1d5f47', '#fff6dd', 'TENEFFÜS KUPASI'], ['#2a7fc9', '#fff9e8', 'KOŞ, PASLAŞ, EĞLEN'], ['#fff6dd', '#c93a2c', 'SATRANÇ KULÜBÜ']], tribun: [-18, 18, 3], ust: ['#7e2432', '#f2efe6', '#24385c', '#7e2432', '#f2efe6', '#5b7a94'], bayrak: [-13, -23], yaprak: 1, bulut: 1 },
    sahil: { serit: ['#3b9fd6', '#3394cb'], dis: '#f0b97c', cerceve: '#ffe2b4', kutu: 'rgba(16,84,150,.34)', tel: 1, pankart: ['SAHİL LİSESİNE HOŞ GELDİNİZ', '#ff8a3c', '#1b7fb5'], pano: [['#1b7fb5', '#fffaf0', 'SAHİL LİSESİ'], ['#ffc94a', '#3a2416', 'BUZ GİBİ LİMONATA'], ['#fffaf0', '#1b7fb5', 'YELKEN KULÜBÜ'], ['#ff7f50', '#fffaf0', 'DENİZ TEMİZ KALSIN'], ['#1fa6b8', '#fffaf0', 'BALIK EKMEK']], tribun: [-18, 18, 3], ust: ['#1fa6b8', '#ffffff', '#ff9a5c', '#ffffff', '#2b7fa8', '#ffd15c'], bayrak: [1.2, -21.9, 1], bulut: 1 },
    yayla: { serit: ['#6dbb45', '#5fae3c'], dis: '#8a9a4c', cerceve: '#a5b05a', kutu: 'rgba(40,110,40,.22)', cim: 1, tel: 1, pankart: ['YAYLA ŞENLİĞİ DOSTLUK MAÇI', '#3f7d4c', '#c9402f'], pano: [['#3f7d4c', '#fff3d8', 'YAYLA LİSESİ'], ['#fff3d8', '#8a4a2a', 'TAZE SÜT, TAZE PEYNİR'], ['#c9402f', '#fff3d8', 'DAĞCILIK KULÜBÜ'], ['#8a5a34', '#fff3d8', 'YAYLA BALI'], ['#ffc53d', '#3a2416', 'HALK OYUNLARI EKİBİ']], tribun: [-18, 18, 3], ust: ['#2e8b4a', '#fff3d8', '#c9402f', '#fff3d8', '#8a5a34', '#5b7a94'], bayrak: [-11, -20.8, 1], yaprak: 1, bulut: 1 },
    kule: { serit: ['#55a5a2', '#4e9c99'], dis: '#4a4f80', cerceve: '#ff8b3d', kutu: 'rgba(70,45,140,.34)', pota: 1, tel: 1, pankart: ['KULE KOLEJİ SPOR GÜNLERİ', '#6a4fb8', '#ff7a2a'], pano: [['#ff8b3d', '#1f1a45', 'KULE KOLEJİ'], ['#1f1a45', '#ff8b3d', 'ROBOT TAKIMI'], ['#f4f1ea', '#4b3aa0', 'MÜNAZARA KULÜBÜ'], ['#38c0c0', '#1f1a45', 'KODLA, OYNA'], ['#4b3aa0', '#ffffff', 'GEZİCİ TOSTÇU']], tribun: [-18, 18, 3], ust: ['#4b3aa0', '#f4f1ea', '#ff8b3d', '#f4f1ea', '#2c3350', '#8d93a8'], bayrak: [4.6, -22.6, 1], bulut: 1 },
    hali: { serit: ['#3f9c48', '#37913f'], dis: '#2c7a3c', cerceve: '#3a8a48', kutu: 'rgba(12,70,40,.30)', cim: 2, tel: 2, isik: 1, pankart: ['LİSELER ARASI HALI SAHA KUPASI', '#e9b949', '#15171d'], pano: [['#15171d', '#7dffb0', 'YILDIZ HALI SAHA'], ['#c9402f', '#fff6dd', 'MAÇTAN SONRA ÇAY'], ['#ffc53d', '#15171d', 'KRAMPON DÜNYASI'], ['#2f7fd6', '#ffffff', 'SAATLİK KİRALIK'], ['#2f8f5a', '#ffffff', 'LİSELER KUPASI']], tribun: [-23, -5, 2], ust: ['#e8453a', '#f4f1ea', '#2f7fd6', '#26303f', '#ffc53d', '#8b939c'] }
  };

  /* ---- saha zemini ---- */
  function court(G) {
    const PX = 80, W = F.fx * 2, H = F.fz * 2, YE = G.serit;
    const c = canvas(Math.round(W * PX), Math.round(H * PX), (g, w, h) => {
      const X = x => (x + F.fx) * PX, Z = z => (z + F.fz) * PX, B = '#fffdf3';
      g.fillStyle = G.dis; g.fillRect(0, 0, w, h);
      // dış şerit: köşeleri yuvarlak açık çerçeve
      if (!G.cim) { g.lineWidth = .16 * PX; g.strokeStyle = G.cerceve; g.beginPath(); g.roundRect(X(-F.fx + .75), Z(-F.fz + .75), (W - 1.5) * PX, (H - 1.5) * PX, 1.3 * PX); g.stroke(); }
      // iki tonlu geniş şeritler
      const en = G.cim === 1 ? 2 : 2.5, n = Math.round(F.L / en); for (let i = 0; i < n; i++) { g.fillStyle = YE[i % 2]; g.fillRect(X(-F.hx + i * en), Z(-F.hz), en * PX + 1, F.W * PX); }
      if (G.cim) {      // çim: biçilmiş kenar, kısa ot çizgileri; halı sahada ince siyah taneler
        const q = G.cim === 1 ? .5 : .9; g.fillStyle = YE[1]; g.fillRect(X(-F.hx - q), Z(-F.hz - q), (F.L + 2 * q) * PX, q * PX); g.fillRect(X(-F.hx - q), Z(F.hz), (F.L + 2 * q) * PX, q * PX); g.fillRect(X(-F.hx - q), Z(-F.hz), q * PX, F.W * PX); g.fillRect(X(F.hx), Z(-F.hz), q * PX, F.W * PX);
        g.lineCap = 'round'; g.lineWidth = 2.6; const kat = [['rgba(214,240,120,.22)', 11000], ['rgba(24,80,30,.20)', 11000]]; for (const [r, k] of kat) { g.strokeStyle = r; g.beginPath(); for (let i = 0; i < k; i++) { const x = rnd() * w, y = rnd() * h, l = rr(4, 11); g.moveTo(x, y); g.lineTo(x + rr(-3, 3), y - l); } g.stroke(); }
        if (G.cim === 2) { g.fillStyle = 'rgba(10,26,16,.38)'; for (let i = 0; i < 9000; i++) g.fillRect(rnd() * w, rnd() * h, 2.4, 2.4); }
        if (G.cim === 1) for (let i = 0; i < 60; i++) { const yan = rnd() < .5, x = yan ? X((rnd() < .5 ? -1 : 1) * rr(20.6, 24.3)) : rnd() * w, y = yan ? rnd() * h : Z((rnd() < .5 ? -1 : 1) * rr(11.9, 13.9)); g.fillStyle = ['#ffffff', '#ffe27a', '#ffc4dc'][i % 3]; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + Math.cos(k * 1.257) * 5, y + Math.sin(k * 1.257) * 5, 3.4, 0, 7); g.fill(); } g.fillStyle = '#ffb52b'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
      }
      for (const s of [-1, 1]) { g.fillStyle = G.kutu; g.fillRect(X(s * F.hx - (s > 0 ? F.boxD : 0)), Z(-F.boxZ), F.boxD * PX, F.boxZ * 2 * PX); }
      g.fillStyle = G.kutu; g.beginPath(); g.arc(X(0), Z(0), 3 * PX, 0, 7); g.fill();
      // boya fırçası izi gibi yumuşak, büyük lekeler
      for (let i = 0; i < 90; i++) { const x = rnd() * w, y = rnd() * h, r = rr(120, 420), gr = g.createRadialGradient(x, y, 0, x, y, r), l = rnd() < .55; gr.addColorStop(0, l ? 'rgba(255,246,190,.06)' : 'rgba(10,60,70,.05)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
      // boya katmanı: sert zeminde kısa, soluk fırça izleri (yerleşimin rastgele sırasını bozmaz)
      if (!G.cim) { const s0 = sd; g.lineCap = 'round'; for (let i = 0; i < 1500; i++) { const x = rnd() * w, y = rnd() * h, l = rr(.15, .4) * PX, a = rr(-.45, .45) + (rnd() < .2 ? 1.3 : 0); g.lineWidth = rr(4, 11); g.strokeStyle = i % 2 ? `rgba(255,250,222,${rr(.028, .055).toFixed(3)})` : `rgba(6,44,62,${rr(.035, .07).toFixed(3)})`; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * .5, y + Math.sin(a) * l * .5 + rr(-7, 7), x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } sd = s0; }
      // aşınma: en çok basılan yerlerde boya kalkmış, altındaki beton görünür; betonun tanesi ve ince çatlaklar (yerleşimin rastgele sırasını bozmaz)
      { const s0 = sd; if (!G.cim) {
        const BT = G.beton || '196,204,190', leke = (x, y, r, a) => { g.fillStyle = `rgba(${BT},${a.toFixed(3)})`; g.beginPath(); const n = 8 + rnd() * 5 | 0, f = rnd() * 6.3; for (let i = 0; i < n; i++) { const q = r * rr(.55, 1.15), u = f + i / n * 6.283; g.lineTo(x + Math.cos(u) * q * 1.35, y + Math.sin(u) * q); } g.closePath(); g.fill(); };
        for (const [x0, z0, rx, rz, n] of [[-18.2, 0, 1.5, 2.4, 54], [18.2, 0, 1.5, 2.4, 54], [0, 0, 1.7, 1.7, 34], [-13.5, 0, 1, .9, 20], [13.5, 0, 1, .9, 20], [-9, -7.5, 3, 2, 20], [9, 7, 3, 2, 20], [-8, 6.5, 3, 2.4, 18], [8.5, -6.8, 3, 2.2, 18], [0, -9.8, 9, .7, 22], [0, 9.8, 9, .7, 22]]) for (let i = 0; i < n; i++) { const u = rnd() * 6.283, q = Math.pow(rnd(), .8), x = X(x0 + Math.cos(u) * q * rx), y = Z(z0 + Math.sin(u) * q * rz), r = rr(.05, .24) * (1.2 - .7 * q) * PX; leke(x, y, r, rr(.1, .26)); for (let j = 0; j < 4; j++) leke(x + rr(-2, 2) * r, y + rr(-2, 2) * r, rr(1.5, 5), rr(.14, .32)); }
        g.lineCap = g.lineJoin = 'round'; for (let i = 0; i < 9; i++) { let x = X(rr(-19, 19)), y = Z(rr(-10, 10)); const a0 = rnd() * 6.3, N = [[x, y]]; for (let k = 0; k < 11; k++) { const a = a0 + (k % 2 ? 1 : -1) * rr(.1, .75), l = rr(6, 26); x += Math.cos(a) * l; y += Math.sin(a) * l; N.push([x, y]); } for (const [w1, r, o] of [[4.5, 'rgba(255,250,228,.16)', 2], [2.4, 'rgba(12,44,46,.34)', 0]]) { g.lineWidth = w1; g.strokeStyle = r; g.beginPath(); N.forEach(q => g.lineTo(q[0] + o, q[1] + o)); g.stroke(); } }
      } else for (let i = 0; i < 2600; i++) { const x = rnd() * w, y = rnd() * h, l = rr(8, 17), a = i % 2; g.lineWidth = 3.2; g.strokeStyle = a ? 'rgba(206,238,128,.34)' : 'rgba(18,70,28,.30)'; g.beginPath(); for (const q of [-.5, 0, .5]) { g.moveTo(x + q * 6, y); g.quadraticCurveTo(x + q * 8, y - l * .6, x + q * 16, y - l * (1 - Math.abs(q) * .4)); } g.stroke(); }
      const tn = canvas(256, 256, q => { for (let i = 0; i < 2600; i++) { q.fillStyle = i % 2 ? `rgba(255,252,232,${rr(.05, .2).toFixed(2)})` : `rgba(4,30,40,${rr(.06, .24).toFixed(2)})`; const r = rr(1.2, 3.2); q.fillRect(rnd() * 256, rnd() * 256, r, r); } }); g.globalAlpha = G.cim ? .35 : .75; g.fillStyle = g.createPattern(tn, 'repeat'); g.fillRect(0, 0, w, h); g.globalAlpha = 1; sd = s0; }
      // gece: dört projektörün zemindeki ışık havuzları, köşeler daha koyu
      if (G.isik) { const q = g.createRadialGradient(w / 2, h / 2, h * .42, w / 2, h / 2, w * .56); q.addColorStop(0, 'rgba(4,20,24,0)'); q.addColorStop(1, 'rgba(4,20,24,.34)'); g.fillStyle = q; g.fillRect(0, 0, w, h); for (const a of [-1, 1]) for (const b of [-1, 1]) { const x = X(a * 10.5), y = Z(b * 6), r = 8.2 * PX, k = g.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, 'rgba(229,239,255,.24)'); k.addColorStop(.45, 'rgba(229,239,255,.12)'); k.addColorStop(1, 'rgba(229,239,255,0)'); g.fillStyle = k; g.fillRect(x - r, y - r, 2 * r, 2 * r); } }
      // kullanım izleri: kale önü, orta nokta ve köşelerde ayakkabı sürtmeleri; çimde ezilmiş yerler
      if (!G.cim) { g.lineCap = 'round'; for (let i = 0; i < 46; i++) { const k = i % 4, x = k < 2 ? (k ? 1 : -1) * rr(13.5, 19) : k === 2 ? rr(-3, 3) : (rnd() < .5 ? -1 : 1) * rr(16, 19.5), z = k < 2 ? rr(-3, 3) : k === 2 ? rr(-2.6, 2.6) : (rnd() < .5 ? -1 : 1) * rr(7, 10.5), a = rnd() * 6.3, l = rr(.18, .6) * PX; g.lineWidth = rr(3, 8); g.strokeStyle = i % 5 ? `rgba(18,52,58,${rr(.1, .2).toFixed(2)})` : 'rgba(255,250,225,.2)'; g.beginPath(); g.moveTo(X(x), Z(z)); g.quadraticCurveTo(X(x) + Math.cos(a) * l * .5 + rr(-9, 9), Z(z) + Math.sin(a) * l * .5 + rr(-9, 9), X(x) + Math.cos(a) * l, Z(z) + Math.sin(a) * l); g.stroke(); } }
      if (G.cim === 1) for (const [x0, z0, n] of [[-18.4, 0, 26], [18.4, 0, 26], [0, 0, 12]]) for (let i = 0; i < n; i++) { const x = X(x0 + rr(-1.1, 1.1)), y = Z(z0 + rr(-2, 2)), r = rr(18, 62), k = g.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, 'rgba(150,122,62,.2)'); k.addColorStop(1, 'rgba(150,122,62,0)'); g.fillStyle = k; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
      // basketbol çizgileri
      g.lineCap = g.lineJoin = 'round'; if (G.pota) { g.lineWidth = 6; g.strokeStyle = 'rgba(255,206,84,.6)'; for (const s of [-1, 1]) { g.strokeRect(X(s * 14 - 2.45), Z(-2.45), 4.9 * PX, 4.9 * PX); g.beginPath(); g.arc(X(s * 17), Z(0), 6.4 * PX, s > 0 ? PI / 2 : -PI / 2, s > 0 ? PI * 1.5 : PI / 2); g.stroke(); } }
      // futbol çizgileri
      g.strokeStyle = g.fillStyle = B; g.lineWidth = 10.5;
      g.strokeRect(X(-F.hx), Z(-F.hz), F.L * PX, F.W * PX); g.beginPath(); g.moveTo(X(0), Z(-F.hz)); g.lineTo(X(0), Z(F.hz)); g.stroke(); g.beginPath(); g.arc(X(0), Z(0), 3 * PX, 0, 7); g.stroke(); g.beginPath(); g.arc(X(0), Z(0), 15, 0, 7); g.fill();
      for (const s of [-1, 1]) { g.strokeRect(X(s > 0 ? F.hx - F.boxD : -F.hx), Z(-F.boxZ), F.boxD * PX, F.boxZ * 2 * PX); g.beginPath(); g.arc(X(s * (F.hx - F.pen)), Z(0), 13, 0, 7); g.fill(); for (const q of [-1, 1]) { g.save(); g.beginPath(); g.rect(X(-F.hx), Z(-F.hz), F.L * PX, F.W * PX); g.clip(); g.beginPath(); g.arc(X(s * F.hx), Z(q * F.hz), .6 * PX, 0, 7); g.stroke(); g.restore(); } }
      // çizgilerde hafif boya aşınması
      for (let i = 0; i < 900; i++) { const k = i % 5, u = rnd(); const [x, z] = k === 0 ? [(u - .5) * F.L, F.hz * (rnd() < .5 ? -1 : 1)] : k === 1 ? [F.hx * (rnd() < .5 ? -1 : 1), (u - .5) * F.W] : k === 2 ? [0, (u - .5) * F.W] : k === 3 ? [3 * Math.cos(u * 6.283), 3 * Math.sin(u * 6.283)] : [(F.hx - F.boxD) * (rnd() < .5 ? -1 : 1), (u - .5) * F.boxZ * 2]; g.fillStyle = YE[i % 2]; g.globalAlpha = rr(.2, .55); g.beginPath(); g.ellipse(X(x) + rr(-6, 6), Z(z) + rr(-6, 6), rr(1.5, 5), rr(1, 3), rnd() * 3, 0, 7); g.fill(); } g.globalAlpha = 1;
      if (!G.oyun) return;
      // köşelerde teneffüs boyamaları: seksek ve yıldızlar
      const yil = (x, z, r, c1) => { g.fillStyle = c1; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, q = (i % 2 ? .5 : 1) * r * PX; g.lineTo(X(x) + Math.cos(a) * q, Z(z) + Math.sin(a) * q); } g.lineWidth = 9; g.strokeStyle = c1; g.closePath(); g.fill(); g.stroke(); };
      for (const s of [-1, 1]) { yil(s * 22.4, 8.4, .42, '#ffd15c'); yil(s * 22.9, 6.9, .26, '#fff3d2'); yil(s * 22.4, -8.4, .42, '#ffd15c'); yil(s * 22.9, -6.9, .26, '#fff3d2'); }
      g.lineWidth = 6; g.strokeStyle = '#fff3d2'; g.font = '800 44px ' + D; g.textAlign = 'center'; g.textBaseline = 'middle'; const RK = ['#ffd15c', '#5cc4e8', '#8fd86b', '#ff9b7a'];
      [[0, 0], [1, 0], [2, -.5], [2, .5], [3, 0], [4, -.5], [4, .5], [5, 0]].forEach(([u, v], i) => { const x = X(-19 + u * .84), y = Z(12.6 + v * .84); g.fillStyle = RK[i % 4]; g.beginPath(); g.roundRect(x - 31, y - 31, 62, 62, 9); g.fill(); g.stroke(); g.fillStyle = '#7a3322'; g.fillText(i + 1, x, y + 3); });
    });
    const m = new T.Mesh(new T.PlaneGeometry(W, H), havali(new T.MeshStandardMaterial({ map: tex(c), roughness: .88 }), 0)); m.rotation.x = -PI / 2; m.receiveShadow = true; return m;
  }
  const parke = (dip = '#cdb594', R = ['#e6d3b1', '#ead9ba', '#e0caa5', '#eadab8', '#dcc6a2']) => tex(canvas(512, 512, (g, w) => {   // köşeleri yumuşak bahçe taşları (4 m)
    g.fillStyle = dip; g.fillRect(0, 0, w, w);
    for (let j = 0; j < 8; j++) for (let i = -1; i < 4; i++) { const x = i * 128 + (j % 2) * 64, k = (i + 4) % 4; for (const X of [x, x + 512]) { g.fillStyle = R[(k * 3 + j * 2 + (k * j) % 3) % 5]; g.beginPath(); g.roundRect(X + 3, j * 64 + 3, 122, 58, 10); g.fill(); g.fillStyle = 'rgba(255,250,232,.28)'; g.beginPath(); g.roundRect(X + 9, j * 64 + 7, 108, 7, 4); g.fill(); } }
  }), TEK);
  // kum ve asfalt: yumuşak lekeler ve ince taneler
  const taneli = (dip, ac, ko, n) => tex(canvas(512, 512, (g, w) => {
    g.fillStyle = dip; g.fillRect(0, 0, w, w); for (let i = 0; i < 22; i++) { const x = rnd() * w, y = rnd() * w, r = rr(50, 150); for (const a of [-w, 0, w]) for (const b of [-w, 0, w]) { const q = g.createRadialGradient(x + a, y + b, 0, x + a, y + b, r); q.addColorStop(0, i % 2 ? ac : ko); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); } }
    for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? ac : ko; const r = rr(1, 2.8); g.beginPath(); g.arc(rnd() * w, rnd() * w, r, 0, 7); g.fill(); }
  }), TEK);
  const cimen = () => tex(canvas(512, 512, (g, w) => {
    g.fillStyle = '#69b549'; g.fillRect(0, 0, w, w); for (let i = 0; i < 26; i++) { const x = rnd() * w, y = rnd() * w, r = rr(50, 130); for (const a of [-w, 0, w]) for (const b of [-w, 0, w]) { const q = g.createRadialGradient(x + a, y + b, 0, x + a, y + b, r); q.addColorStop(0, i % 2 ? 'rgba(150,212,84,.35)' : 'rgba(58,140,62,.3)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); } }
    g.lineCap = 'round'; g.lineWidth = 3.4; for (let i = 0; i < 620; i++) { const x = rr(6, w - 6), y = rr(14, w - 4), l = rr(6, 13); g.strokeStyle = rnd() < .55 ? 'rgba(168,224,98,.6)' : 'rgba(54,132,58,.5)'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x, y - l * .6, x + rr(-4, 4), y - l); g.stroke(); }
  }), TEK);

  const netCanvas = (n, lw, col) => canvas(128, 128, (g) => { g.strokeStyle = col; g.lineWidth = lw; const s = 128 / n; for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, 128); g.moveTo(0, i * s); g.lineTo(128, i * s); g.stroke(); } });
  const chain = () => canvas(128, 128, g => { g.strokeStyle = '#dff5ea'; g.lineWidth = 5; for (let i = -128; i <= 256; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 128, 128); g.moveTo(i + 128, 0); g.lineTo(i, 128); g.stroke(); } });

  class Kale {
    constructor(s) {
      this.s = s; const g = this.g = new T.Group(); const w = F.goalW / 2, H = F.goalH, r = .06;
      const stripe = tex(canvas(16, 256, (c) => { c.fillStyle = '#fffdf6'; c.fillRect(0, 0, 16, 256); c.fillStyle = '#ee4a35'; for (let i = 0; i < 4; i++) c.fillRect(0, i * 64 + 32, 16, 32); }));
      const pm = new T.MeshStandardMaterial({ map: stripe, roughness: .4 }), gm = mat('#f2f4f0', { roughness: .5 });
      for (const q of [-1, 1]) g.add(cyl(r, r, H, pm, 0, H / 2, q * w, 14)); const bar = cyl(r, r, F.goalW + r * 2, pm, 0, H, 0, 14); bar.rotation.x = PI / 2; g.add(bar);
      const rod = (a, b) => { const d = new T.Vector3().subVectors(b, a), m = cyl(.022, .022, d.length(), gm, 0, 0, 0, 6); m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); g.add(m); }, V = (x, y, z) => new T.Vector3(x, y, z), dt = F.goalD - .55, db = F.goalD;
      for (const q of [-w, w]) { rod(V(0, H, q), V(dt, H, q)); rod(V(dt, H, q), V(db, 0, q)); rod(V(0, .02, q), V(db, .02, q)); } rod(V(db, .02, -w), V(db, .02, w)); rod(V(dt, H, -w), V(dt, H, w));
      const nt = (u, v) => { const t = tex(netCanvas(4, 5, 'rgba(250,250,245,.95)')); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(u, v); return new T.MeshStandardMaterial({ map: t, alphaTest: .32, transparent: true, side: T.DoubleSide, roughness: 1, depthWrite: false, vertexColors: true }); };
      const panel = (nu, nv, fn, u, v, nrm) => { const p = [], uv = [], ix = [], rk = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, ic = Math.min(1, 5 * Math.min(u, 1 - u, v + .06)), g = q => q + (1 - q) * ic; rk.push(g(.34), g(.43), g(.41)); p.push(...fn(u, v)); uv.push(i / nu, j / nv); if (i < nu && j < nv) { const a = j * (nu + 1) + i; ix.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); } } const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.Float32BufferAttribute(p, 3)); ge.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); ge.setAttribute('color', new T.Float32BufferAttribute(rk, 3)); ge.setIndex(ix); ge.computeVertexNormals(); const m = new T.Mesh(ge, nt(u, v)); m.userData = { base: Float32Array.from(p), nrm }; m.renderOrder = 2; g.add(m); return m; };
      this.nets = [panel(18, 11, (u, v) => [db - .55 * v + .08 * Math.sin(u * PI) * Math.sin(v * PI), v * H, -w + u * 2 * w], 7, 4.4, [1, 0, 0]), panel(8, 10, (u, v) => [u * (db - .55 * v), v * H, -w], 2.4, 4.4, [0, 0, -1]), panel(8, 10, (u, v) => [u * (db - .55 * v), v * H, w], 2.4, 4.4, [0, 0, 1]), panel(18, 5, (u, v) => [v * dt, H, -w + u * 2 * w], 7, 1.5, [0, 1, 0])];
      g.position.x = s * F.hx; if (s < 0) g.scale.x = -1; this.hits = [];
    }
    hit(e) { this.hits.push({ x: Math.abs(e.x) - F.hx, y: e.y, z: e.z, a: Math.min(.55, e.v * .026), t: 0 }); if (this.hits.length > 3) this.hits.shift(); this.live = true; }
    /* top: çizilen top. İçerideki top fileye gömülürse o yer topla birlikte dışa esner; ardından dalga söner. */
    update(dt, top) {
      const w = F.goalW / 2, H = F.goalH, r = .15, X = top.x * this.s - F.hx, dp = F.goalD - .55 * Math.min(1, Math.max(0, top.y / H)), g = [X - dp + r, -top.z - w + r, top.z - w + r, top.y - H + r];
      if (X < 0 || X > dp + .8 || Math.abs(top.z) > w + .8 || top.y > H + .8) this.ic = false; else if (Math.max(...g) <= .02) this.ic = true;
      const G = g.map(v => this.ic && v > .005 ? Math.min(v, .8) : 0), gom = Math.max(...G) > 0; if (gom || this.gom) this.live = true; this.gom = gom;
      if (!this.live) return; for (const h of this.hits) h.t += dt; this.hits = this.hits.filter(h => h.t < 1.6);
      for (let e = 0; e < 4; e++) { const m = this.nets[e], pay = G[e], p = m.geometry.attributes.position, U = m.geometry.attributes.uv, b = m.userData.base, n = m.userData.nrm; for (let i = 0; i < p.count; i++) { let o = 0; const x = b[i * 3], y = b[i * 3 + 1], z = b[i * 3 + 2]; for (const h of this.hits) { const d = (x - h.x) ** 2 + (y - h.y) ** 2 + (z - h.z) ** 2; o += h.a * Math.exp(-d * 1.5) * Math.exp(-h.t * 3.2) * Math.sin(Math.max(0, h.t * 11 - Math.sqrt(d) * 1.6)); } { const u = U.getX(i), v = U.getY(i); o *= Math.min(1, .18 + 5 * Math.min(u, 1 - u, v)); } if (pay) { const q = Math.min(1, 1.15 * Math.exp(-2.6 * ((x - X) ** 2 * (n[0] ? 0 : 1) + (n[1] ? 0 : (y - top.y) ** 2) + (n[2] ? 0 : (z - top.z) ** 2)))); o = o * (1 - q) + pay * q; } p.setXYZ(i, x + n[0] * o, y + n[1] * o, z + n[2] * o); } p.needsUpdate = true; }
      if (!this.hits.length && !gom) this.live = false;
    }
  }
  function flagTex() {
    return tex(canvas(480, 320, (g, w, h) => { g.fillStyle = '#e30a17'; g.fillRect(0, 0, w, h); const G = h; g.fillStyle = '#fff'; g.beginPath(); g.arc(G * .5, h / 2, G * .25, 0, 7); g.fill(); g.fillStyle = '#e30a17'; g.beginPath(); g.arc(G * .5625, h / 2, G * .2, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); const cx = G * (.5625 - .2 + 1 / 3 + .125), r = G * .125; for (let i = 0; i < 10; i++) { const a = PI + i * PI / 5, q = i % 2 ? r * .382 : r; g.lineTo(cx + Math.cos(a) * q, h / 2 + Math.sin(a) * q); } g.fill(); }));
  }

  /* Gerekli modeller yüklendi mi? Yüklenmediyse dosyayı sayfaya ekler (file:// ile de çalışır). */
  const DOSYA = { sahil: ['sahil'], yayla: ['yayla'], kule: ['kule', 'sehir'], hali: ['hali', 'sehir'] }, yuk = {};
  root.sahaYukle = id => Promise.all((DOSYA[id] || []).map(d => yuk[d] = yuk[d] || new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'js/saha_' + d + '.js'; s.onload = ok; s.onerror = () => { delete yuk[d]; s.remove(); no(Error('saha yüklenemedi: ' + d)); }; document.head.append(s); })));

  /* Sahaların kendine özgü yerleşimi. A: ortak araçlar */
  const YER = {
    cinar(A) {
      const { koy, BO, CA, YA, BZ, cayir, dik, yazi, okul } = A; A.zemin('zemin', parke());
      A.CAYIR.push([-17.7, -22.6, 15.6, 6.4, 1.6], [17.7, -21.4, 15.6, 4, 1.5], [-45, -6, 36, 56, 3], [34.5, 8, 15, 28, 3], [0, 30, 130, 24, 3]); A.CAYIR.forEach(c => cayir(...c)); A.ova('#7cc058');
      koy('okul_ana', BO); koy('okul_cam', CA); koy('okul_yaprakic', BO); koy('okul_yaprak', YA); koy('bahce_ana', BO, 1); koy('bahce_cam', CA); koy('bahce_yaprakic', BO); koy('bahce_yaprak', YA); koy('bahce_bez', BZ);
      yazi(9.8, 1.5, 150, (g, W, H) => { const s = okul.toLocaleUpperCase('tr').split('').join('\u200a'); g.font = '800 172px ' + D; const k = Math.min(1, W * .94 / g.measureText(s).width); g.translate(W / 2, H / 2 + 10); g.scale(k, 1); g.fillStyle = 'rgba(70,14,10,.55)'; g.fillText(s, 0, 9); g.fillStyle = '#fff3cf'; g.fillText(s, 0, 0); }, 0, 5.62, -28.695);
      yazi(4, .85, 150, (g, W, H) => { g.font = '800 104px ' + D; g.fillStyle = 'rgba(90,10,10,.5)'; g.fillText('KANTİN', W / 2, H / 2 + 11); g.fillStyle = '#fff6dd'; g.fillText('KANTİN', W / 2, H / 2 + 5); }, 18.2, 3.75, -25.21);
      [['cinar', -23.4, -20.6, 1.1], ['akca', -10.6, -22.6, .92], ['akca', 11.4, -21.4, .95], ['cinar', 25.6, -20.6, 1.12], ['cinar', -30, -9, 1.3], ['akca', -31, 4, 1.15], ['akca', 31, -17, 1.1], ['cinar', 31.5, 5, 1.2], ['akca', -29.4, -26, 1.3], ['cinar', 30, -27.5, 1.3]].forEach(a => dik(1, ...a));
      for (const [x, z, s] of [[-27.6, -17.4, 1], [-28.6, -14.2, 1.25], [-27.8, -3, 1.1], [-28.2, 8.5, 1.2], [27.6, -17.2, 1.1], [28.6, -11, 1.2], [28, -2.4, 1], [28.4, 9.6, 1.25], [-24.8, -24.8, .8], [24.8, -23, .8]]) dik(1, 'cali', x, z, s);
      for (let i = 0; i < 7; i++) { dik(0, 'kavak', -34.5 + rr(-.4, .4), -24 + i * 6.4, rr(1, 1.25)); dik(0, 'kavak', 53.5 + rr(-.4, .4), -26 + i * 7, rr(1, 1.3)); } for (let i = 0; i < 9; i++) dik(0, ['kavak', 'cinar', 'akca'][i % 3], -44 + i * 11 + rr(-2, 2), 36 + rr(-2, 5), rr(1, 1.35)); for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1; dik(0, ['cinar', 'kavak', 'akca'][i % 3], s * rr(30, 58), -44 - rr(0, 12), rr(1.2, 1.7)); }
      A.ot(520, i => { const c = A.CAYIR[i % 2]; return [c[0] + rr(-.48, .48) * c[2], c[1] + rr(-.46, .46) * c[3]]; }); A.ot(420, i => [(i % 2 ? 1 : -1) * rr(27.4, 38), rr(-22, 14)]);
      A.mahalle(); A.tepeler();
    },
    sahil(A) {
      const kum = taneli('#f2d9a4', 'rgba(255,241,204,.55)', 'rgba(212,170,108,.32)', 900); A.model('sahil', kum);
      for (const [x, z, w, d] of [[0, -36, 200, 26]]) { const m = new T.Mesh(new T.PlaneGeometry(w, d), havali(mat('#ffffff', { map: kum, roughness: .95 }), 0)), u = m.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (u.getX(i) - .5) * w / 4, u.getY(i) * d / 4); m.rotation.x = -PI / 2; m.position.set(x, -.05, z); m.receiveShadow = true; A.scene.add(m); }
      A.deniz(); A.tabela('SAHİL LİSESİ', 8.7, 1.2, -17, 9.1, -23.27, '#ffffff', 'rgba(10,50,80,.5)');
      [[2.2, -20.8, 1.05], [7.0, -22.4, 1.2], [16.4, -21.6, 1.1], [24.6, -22.6, 1.25], [-29.4, -18.6, 1.2], [28.6, -15.4, 1.15], [-28.4, -9, 1.2], [-30, 1, 1.3], [29.6, -4, 1.25], [28.6, 6, 1.15], [-28.6, 9, 1.1], [33, -20, 1.3], [-34, -14, 1.35]].forEach(([x, z, s]) => A.dik(1, 'palmiye', x, z, s));
      for (let i = 0; i < 9; i++) A.dik(0, 'palmiye', -46 + i * 11.5 + rr(-2, 2), 30 + rr(-2, 6), rr(1.1, 1.4)); for (let i = 0; i < 8; i++) A.dik(0, 'palmiye', (i % 2 ? 1 : -1) * rr(38, 62), rr(-18, 20), rr(1.1, 1.5));
      A.ot(160, i => [(i % 2 ? 1 : -1) * rr(26.4, 38), rr(-19, 13)]); A.mahalle(1);
      for (const [c, x, z, r, h] of [['#7fb0a0', -120, -190, 70, 20], ['#8fbcae', 60, -215, 90, 16], ['#74a896', 150, -170, 46, 22]]) A.tepe(c, x, z, r, h);
    },
    yayla(A) {
      const ct = A.ct0, m = A.model('yayla', ct); m.material.color.set('#f2f6dc'); A.ova('#83c25a'); A.tabela('YAYLA LİSESİ', 7.4, 1.05, 3, 5.75, -22.53, '#fff3d8', 'rgba(20,50,26,.55)');
      A.koy('dag_ana', A.DG); for (const [c, x, z, r, h] of [['#6db35c', -78, -92, 52, 20], ['#7cc067', 8, -108, 66, 23], ['#69ad58', 86, -96, 54, 21], ['#7fc56a', 120, -30, 40, 16], ['#74ba60', -118, -20, 42, 17], ['#74bf6c', 60, 150, 70, 22]]) A.tepe(c, x, z, r, h);
      [[-13.2, -20.8, .8], [-24.4, -19.0, 1.15], [18.0, -24.6, 1.1], [24.6, -19.2, 1.2], [-17.6, -28.4, 1.35], [27.8, -25, 1.35], [-29, -13, 1.3], [-31, -2, 1.45], [30.4, -10, 1.35], [31, 3, 1.5], [-29.6, 9, 1.2], [24, -30, 1.5], [-26, -31, 1.6]].forEach(([x, z, s]) => A.dik(1, 'cam', x, z, s)); A.dik(1, 'akca', 29, -17.6, .9); A.dik(1, 'akca', -20.6, -24.8, .85);
      for (const [x, z] of [[-27, -17.6], [27.2, -14.2], [-27.6, 4], [27.8, 9], [13.6, -20.4]]) A.dik(1, 'cali', x, z, rr(.9, 1.2));
      for (let i = 0; i < 54; i++) { const a = PI + (i + .5) / 54 * PI, R = rr(48, 92); A.dik(0, 'cam', Math.cos(a) * R * 1.15, Math.sin(a) * R * .8 - 6, rr(1.2, 2.1), R > 70 ? 2.5 : 0); } for (let i = 0; i < 9; i++) A.dik(0, 'cam', -44 + i * 11 + rr(-2, 2), 34 + rr(-2, 5), rr(1.3, 1.8));
      A.ot(900, i => i % 3 ? [(i % 2 ? 1 : -1) * rr(25.8, 40), rr(-30, 14)] : [rr(-24, 24), rr(-22.4, -19.2)]);
    },
    kule(A) {
      A.model('kule', parke('#8f93ab', ['#b9bdd0', '#c3c7d8', '#aeb3c9', '#bfc2d6', '#a9adc4'])); A.ova('#6d7596'); A.tabela('KULE KOLEJİ', 10.6, 1.6, 0, 9.4, -26.02, '#ff9a4d', 'rgba(10,8,30,.6)', 1); A.tabela('GEZİCİ TOSTÇU', 3.1, .66, 20, 3.4, -21.0, '#ffd15c', 'rgba(0,0,0,.4)', 1);
      [['akca', -25.4, -20.4, 1], ['akca', 27.8, -19.2, 1.05], ['cinar', -30, -8, 1.2], ['cinar', 31, -6, 1.25], ['akca', 30, 6, 1.1], ['akca', -29.6, 7, 1.1]].forEach(a => A.dik(1, ...a)); for (let i = 0; i < 8; i++) A.dik(0, ['cinar', 'akca'][i % 2], -44 + i * 12.5 + rr(-2, 2), 33 + rr(-2, 4), rr(1, 1.3)); A.sehir(1);
    },
    hali(A) {
      A.model('hali', taneli('#565d68', 'rgba(150,160,172,.28)', 'rgba(24,28,36,.3)', 2600)); A.ova('#3c4450'); A.tabela('YILDIZ HALI SAHA', 12.6, 1.35, 0, 5.15, -21.7, '#8dffb8', 'rgba(20,220,120,.35)', 1); A.tabela('SOYUNMA ODASI', 6, .6, -11.6, 3.05, -20.83, '#fff6dd', 'rgba(0,0,0,.4)', 1);
      for (const x of [-24.9, -8.3, 8.3, 24.9]) A.isilti(x, 11, -14.7, 7.5, '#eaf3ff', .8); for (const [x, z] of [[-28, -17.9], [28, -17.9]]) A.isilti(x, 5.6, z, 3.4, '#ffd089', .7);
      A.dik(1, 'cinar', -30, -16, 1.1); A.dik(1, 'cinar', 31, -13, 1.2); A.dik(1, 'akca', 30, 4, 1.1); A.dik(1, 'akca', -30, 5, 1.1); for (let i = 0; i < 6; i++) A.dik(0, 'kavak', -40 + i * 16 + rr(-2, 2), 33 + rr(-2, 4), rr(1, 1.3)); A.sehir(0); A.mahalle(2);
    }
  };

  /* Sahayı kurar. Dönen nesne: { goals, sun, cheer, update(dt, time, ball), sil() } */
  root.sahneKur = function (sahne, id, hi) {
    const G = GOR[id], KY = root.VERI.SAHALAR[id], kok = new T.Group(); sahne.add(kok); sd = 7;
    const scene = { add: (...a) => kok.add(...a), remove: o => kok.remove(o), fog: null };
    const UFUK = '#cdeafa', gokU = { gri: { value: 0 }, yildiz: { value: 0 }, ufuk: { value: new T.Color(UFUK) }, tepe: { value: new T.Color(UFUK) } };
    const sky = new T.Mesh(new T.SphereGeometry(240, 32, 20), new T.ShaderMaterial({ uniforms: gokU, side: T.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 p; uniform float gri, yildiz; uniform vec3 ufuk, tepe; float h3(vec3 q){return fract(sin(dot(q,vec3(12.99,78.23,37.72)))*43758.5);}
      void main(){float y=max(p.y,0.);vec3 c=mix(vec3(.8,.95,1.),vec3(.26,.69,1.),smoothstep(0.,.26,y));c=mix(c,vec3(.03,.3,.86),smoothstep(.12,.85,y));vec3 s=normalize(vec3(-.62,.5,.44));float d=max(dot(p,s),0.);c+=vec3(1.,.85,.55)*(pow(d,6.)*.16+smoothstep(.9955,.9968,d)*1.1)*(1.-gri);c=mix(c,mix(ufuk,tepe,smoothstep(0.,.7,y))+vec3(1.,.95,.85)*pow(d,8.)*.1,gri);
      if(yildiz>0.){vec3 q=p*70.,k=floor(q);float r=h3(k);c+=vec3(.9,.95,1.)*step(.965,r)*smoothstep(.32,.05,length(fract(q)-.5))*yildiz*smoothstep(.02,.3,y);vec3 m=normalize(vec3(.42,.36,-.83));float a=dot(p,m);c+=vec3(1.,.96,.82)*(smoothstep(.9985,.9988,a)*(1.-.9*smoothstep(.9984,.9988,dot(p,normalize(m+vec3(.028,.016,0.)))))+pow(max(a,0.),60.)*.12)*yildiz;}
      gl_FragColor=vec4(c*1.12,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` })); scene.add(sky);
    scene.fog = sahne.fog = new T.Fog(UFUK, 60, 230);
    const hemi = new T.HemisphereLight('#cfe2f2', '#8c6f58', 1.35); scene.add(hemi);
    const sun = new T.DirectionalLight('#ffe0ae', 3.3); sun.position.set(-31, 25, 22); sun.castShadow = true; const ss = hi ? 3072 : 2048; sun.shadow.mapSize.set(ss, ss); const sc = sun.shadow.camera; sc.left = -27; sc.right = 27; sc.top = 20; sc.bottom = -20; sc.near = 5; sc.far = 90; sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; sun.shadow.radius = 3; scene.add(sun, sun.target);
    const fill = new T.DirectionalLight('#a9c8ec', .55); fill.position.set(20, 14, 26); scene.add(fill);

    const M = new T.Matrix4(), E = new T.Euler(), Q = new T.Quaternion(), P = new T.Vector3(), O = new T.Vector3(1, 1, 1);
    const BO = boya(''), YA = boya('yaprak'), CA = boya('cam'), BZ = boya('bez'), IS = boya('isik');
    const koy = (ad, m, golge) => { const o = new T.Mesh(geo(ad), m); o.castShadow = !!golge; o.receiveShadow = true; scene.add(o); return o; };
    const cok = (ad, m, yer, golge) => { const o = new T.InstancedMesh(geo(ad), m, yer.length); yer.forEach(([x, y, z, s, r, sy], i) => o.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, r, 0)), new T.Vector3(s, sy || s, s)))); o.castShadow = !!golge; o.receiveShadow = !!golge; scene.add(o); return o; };
    const ikiye = (y, f) => { for (const s of [-1, 1]) { const q = y.filter(p => (p[2] < 0 ? -1 : 1) === s); if (q.length) f(q); } };   // ön ve arka ayrı çizilir: görünmeyen taraf atlanır
    const ct0 = cimen(), YAKIN = {}, UZAK = {}, CM = [], EVY = [[], [], [], [], []], KUY = [[], [], [], []];
    const A = {
      scene, koy, BO, YA, CA, BZ, IS, ct0, okul: KY.ad, CAYIR: [], DG: havali(mat('#ffffff', { roughness: 1 }), .5),
      // zemin: temas gölgeleri pişmiş
      zemin(ad, dk) { const zg = geo(ad), zp = zg.attributes.position, uv = new Float32Array(zp.count * 2); for (let i = 0; i < zp.count; i++) { uv[i * 2] = zp.getX(i) / 4; uv[i * 2 + 1] = -zp.getZ(i) / 4; } zg.setAttribute('uv', new T.BufferAttribute(uv, 2)); const m = new T.Mesh(zg, boya('zemin', { map: dk, roughness: .92 })); m.receiveShadow = true; scene.add(m); return m; },
      model(ad, dk) { for (const [g, m, s] of [['ana', BO, 1], ['cam', CA], ['yaprakic', BO], ['yaprak', YA], ['bez', BZ], ['isik', IS]]) if (root.CEVRE[ad + '_' + g]) koy(ad + '_' + g, m, s); return A.zemin(ad + '_zemin', dk); },
      cm: null, cayir(x, z, w, d, r, y = -.012) { A.cm = A.cm || havali(mat('#ffffff', { map: ct0, roughness: .95 }), .9); const s = new T.Shape(), a = w / 2, b = d / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b); const g = new T.ShapeGeometry(s, 5), u = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, (p.getX(i) + x) / 3.2, (p.getY(i) - z) / 3.2); const m = new T.Mesh(g, A.cm); m.rotation.x = -PI / 2; m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); },
      ova(c) { const m = new T.Mesh(new T.RingGeometry(id === 'cinar' ? 46 : 58, 236, 48), havali(mat(c, { roughness: 1 }), .92)); m.rotation.x = -PI / 2; m.position.y = -.06; scene.add(m); },
      dik(yakin, t, x, z, s, y = 0) { const L = yakin ? YAKIN : UZAK; (L[t] = L[t] || []).push([x, y, z, s * rr(.95, 1.05), rnd() * 7, s * rr(.94, 1.08)]); },
      ot(n, f) { if (!hi) n = Math.round(n * .38); for (let i = 0; i < n; i++) { const [x, z] = f(i); CM.push([x, 0, z, rr(.7, 1.3), rnd() * 7]); } },
      yazi(w, h, px, f, x, y, z, parlak) { const o = { map: tex(canvas(w * px, h * px, (g, W, H) => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; f(g, W, H); })), transparent: true, depthWrite: false }, m = new T.Mesh(new T.PlaneGeometry(w, h), parlak ? new T.MeshBasicMaterial(o) : new T.MeshStandardMaterial({ ...o, roughness: .8 })); m.position.set(x, y, z); m.renderOrder = 1; scene.add(m); return m; },
      tabela(s, w, h, x, y, z, c, golge, parlak) { A.yazi(w, h, 130, (g, W, H) => { g.font = `800 ${Math.round(H * .84)}px ` + D; const t = s.split('').join('\u200a'), k = Math.min(1, W * .95 / g.measureText(t).width); g.translate(W / 2, H * .54); g.scale(k, 1); g.fillStyle = golge; g.fillText(t, 0, H * .05); g.fillStyle = c; g.fillText(t, 0, 0); }, x, y, z, parlak); },
      isilti(x, y, z, r, c, o) { const m = new T.Sprite(new T.SpriteMaterial({ map: A.hale = A.hale || tex(canvas(128, 128, g => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.12, 'rgba(255,255,255,.5)'); q.addColorStop(.4, 'rgba(255,255,255,.12)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); })), color: c, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: o, fog: false })); m.position.set(x, y, z); m.scale.setScalar(r); m.renderOrder = 5; scene.add(m); },
      // mahalle: okulun arkasında yay, önünde seyrek
      mahalle(t) { if (!t) for (let i = 0; i < 24; i++) { const a = PI + (i + .5) / 24 * PI, R = i % 2 ? rr(66, 74) : rr(84, 98), x = Math.cos(a) * R * 1.05, z = Math.sin(a) * R + 4; EVY[i % 5].push([x, -.1, z, rr(.95, 1.25), Math.atan2(-Math.cos(a), -Math.sin(a))]); } if (t === 1) for (let i = 0; i < 9; i++) EVY[i % 5].push([-52 - (i % 3) * 13, -.1, -34 + i * 7, rr(.95, 1.2), PI / 2]); if (t === 2) for (let i = 0; i < 10; i++) EVY[i % 5].push([-63 + i * 14, -.1, -43 + rr(-2, 2), rr(.8, .95), 0]); for (let i = 0; i < 9; i++) EVY[(i * 2) % 5].push([-64 + i * 16, -.1, 58 + rr(-4, 8), rr(1, 1.2), PI]); },
      sehir(t) { for (let i = 0; i < 34; i++) { const a = PI + (i + .5) / 34 * PI, R = i % 2 ? rr(56, 64) : rr(74, 96); KUY[i % 4].push([Math.cos(a) * R * 1.25, -.1, Math.sin(a) * R - (t ? 2 : 10), rr(.95, 1.3), Math.atan2(-Math.cos(a), -Math.sin(a)), rr(.8, 1.7)]); } for (let i = 0; i < 8; i++) KUY[(i * 3) % 4].push([-64 + i * 18, -.1, 62 + rr(-4, 8), rr(1, 1.2), PI, rr(.8, 1.2)]); },
      tepe(c, x, z, r, h) { const o = new T.Mesh(A.tg = A.tg || new T.SphereGeometry(1, 28, 14), havali(mat(c, { roughness: 1 }), .8)); o.position.set(x, -2, z); o.scale.set(r, h, r * .7); scene.add(o); },
      tepeler() { for (const q of [['#6fbb66', -95, -128, 62, 24], ['#83c873', -20, -150, 80, 30], ['#66b264', 70, -138, 66, 26], ['#8ccd7c', 140, -80, 52, 20], ['#7cc470', -150, -50, 54, 22], ['#74bf6c', 60, 150, 70, 22], ['#84c878', -60, 150, 70, 20]]) A.tepe(...q); },
      // deniz: kıyıda köpük, açığa doğru koyulaşan renk, güneş pırıltısı
      deniz() {
        const m = new T.MeshStandardMaterial({ color: '#ffffff', roughness: .32, transparent: true }); m.onBeforeCompile = s => {
          s.uniforms.zaman = zaman; s.uniforms.isl = ISL; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vDun;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDun = (modelMatrix * vec4(transformed, 1.)).xz;');
          s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
            varying vec2 vDun; uniform float zaman, isl; float hs(vec2 p){ return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); } float gr(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hs(i), hs(i + vec2(1., 0.)), f.x), mix(hs(i + vec2(0., 1.)), hs(i + 1.), f.x), f.y); }`)
            .replace('#include <color_fragment>', `
            float kiyi = mix(-26.4, -46., smoothstep(2., -6., vDun.x)) + sin(vDun.x * .35) * .5 + sin(zaman * .7 + vDun.x * .22) * .45 + gr(vDun * .9) * .5, ac = kiyi - vDun.y; if (ac < 0.) discard;
            vec2 q = vDun * vec2(.55, 1.5); float d1 = gr(q + vec2(zaman * .5, zaman * .35)), d2 = gr(q * 2.1 - vec2(zaman * .4, -zaman * .3)), dl = d1 * .6 + d2 * .4;
            vec3 su = mix(vec3(.16, .66, .68), vec3(.03, .33, .58), smoothstep(0., 22., ac)); su = mix(su, vec3(.02, .22, .46), smoothstep(20., 90., ac)); su += vec3(.10, .16, .15) * smoothstep(.6, .72, dl) * (1. - smoothstep(60., 140., ac)); su = mix(su, vec3(.22, .34, .4), isl * .55);
            float kop = smoothstep(.55, .0, ac) + smoothstep(.22, .0, abs(ac - 1.5 - sin(zaman * .7 + vDun.x * .3) * .5)) * step(.42, gr(vDun * 2.2 + zaman * .1)); su = mix(su, vec3(1.), clamp(kop, 0., 1.) * .92);
            su += vec3(1., .95, .8) * step(.93, gr(vDun * vec2(2.4, 5.) + zaman * 1.3)) * .5 * (1. - isl) * smoothstep(3., 14., ac); diffuseColor = vec4(su, mix(.82, 1., smoothstep(0., 5., ac)));`);
        }; const o = new T.Mesh(new T.PlaneGeometry(460, 210), m); o.rotation.x = -PI / 2; o.position.set(0, -.02, -128); o.receiveShadow = true; scene.add(o);
      }
    };
    YER[id](A); scene.add(court(G));
    // ağaçlar: '_ic' ve '_govde' düz, '_yaprak' rüzgârda sallanır
    const kum = (yerler, golge) => { for (const t in yerler) ikiye(yerler[t], y => { if (root.CEVRE[t + '_ic']) cok(t + '_ic', YA, y, golge); const l = cok(t + '_yaprak', YA, y, golge && (hi || t === 'palmiye') && t !== 'cali'); l.receiveShadow = !!golge; if ((!golge || !hi) && t !== 'palmiye') l.geometry.setDrawRange(0, Math.floor(l.geometry.index.count / 6) * 3); cok(t + '_govde', BO, y, golge); }); }; if (!hi) for (const t in UZAK) UZAK[t] = UZAK[t].filter((_, i) => i % 2 === 0);   // telefonda uzak ağaçların yarısı
    kum(YAKIN, 1); kum(UZAK, 0); if (CM.length) cok('cim_yaprak', YA, CM).receiveShadow = true;
    EVY.forEach((e, i) => ikiye(e, y => { cok('ev' + i + '_ana', BO, y); cok('ev' + i + '_cam', CA, y); })); KUY.forEach((e, i) => ikiye(e, y => { cok('kule' + i + '_ana', BO, y); cok('kule' + i + '_cam', CA, y); if (root.CEVRE['kule' + i + '_isik']) cok('kule' + i + '_isik', IS, y); }));
    const BLT = boya('bulut', { fog: false, emissive: '#e6f0fb', emissiveIntensity: .75 }), bul = []; if (G.bulut) for (let v = 0; v < 3; v++) { const n = hi ? 6 : 4, o = new T.InstancedMesh(geo('bulut' + v + '_ana'), BLT, n); o.frustumCulled = false; for (let i = 0; i < n; i++) bul.push({ o, i, a: (i * 3 + v) / 18 * PI * 2 + rr(-.12, .12), y: rr(44, 88) * (i % 3 === 1 ? .5 : 1), R: rr(150, 185), s: rr(4.6, 8) }); scene.add(o); }

    // tel örgü: uzak kenar ve kale arkaları (direkler modelde)
    const telM = [], ct = tex(chain(), TEK), fence = (len, h, x, z, ry) => { const t = ct.clone(); t.repeat.set(len * 1.5, h * 1.5); t.needsUpdate = true; const m = new T.Mesh(new T.PlaneGeometry(len, h), new T.MeshStandardMaterial({ map: t, transparent: true, side: T.DoubleSide, depthWrite: false, opacity: G.tel === 2 ? .36 : .5, roughness: .7 })); telM.push(m.material); m.position.set(x, h / 2, z); m.rotation.y = ry; m.renderOrder = 3; scene.add(m); };
    const fh = G.tel === 2 ? 6.2 : 3.4, X = F.fx + .15, Zf = -F.fz - .15; fence(X * 2, fh, 0, Zf, 0); fence(F.fz * 2, G.tel === 2 ? fh : fh + 1, X, 0, PI / 2); fence(F.fz * 2, G.tel === 2 ? fh : fh + 1, -X, 0, PI / 2);
    // kenar bariyeri: taç yok, top buradan sahaya döner. Uzak kenar yüksek panolu, yakın kenar alçak (görüşü kapatmasın)
    const PANO = G.pano, BX = F.fx - .35;
    let panoM; const PA = new T.Color('#ffffff'), PK = new T.Color('#87918f');      // uzak kenarda oynanırken panolar koyulaşır; isimler ve formalar karışmasın
    const bar = (z, h, on) => { const pt = tex(canvas(2048, 64, (g, w, H) => { PANO.concat(PANO).slice(0, 8).forEach(([a, b, s], i) => { g.fillStyle = a; g.fillRect(i * 256, 0, 256, H); g.fillStyle = b; g.font = '800 40px ' + D; g.textAlign = 'center'; g.textBaseline = 'middle'; const k = Math.min(1, 226 / g.measureText(s).width); g.save(); g.translate(i * 256 + 128, H / 2 + 3); g.scale(k, 1); if (on) g.fillText(s, 0, 0); g.restore(); }); })), kenar = havali(mat('#f2efe6', { roughness: .7 }), 0), yuz = havali(new T.MeshStandardMaterial({ map: pt, roughness: .75 }), 0), o = new T.Mesh(new T.BoxGeometry(BX * 2, h, .09), [kenar, kenar, kenar, kenar, yuz, kenar]); o.position.set(0, h / 2, z); o.castShadow = o.receiveShadow = true; scene.add(o); if (on) panoM = yuz; };
    bar(-F.bz - .05, .8, true); bar(F.bz + .05, .2, false);
    { const t = ct.clone(); t.repeat.set(BX * 3, 3.2); t.needsUpdate = true; const f = new T.Mesh(new T.PlaneGeometry(BX * 2, 2.1), new T.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, opacity: .3, side: T.DoubleSide })); f.position.set(0, 1.85, -F.bz - .05); f.renderOrder = 3; scene.add(f); const di = mat('#e8ece8', { roughness: .5 }); for (let i = 0; i <= 8; i++) scene.add(cyl(.028, .028, 2.9, di, -BX + i * BX / 4, 1.45, -F.bz - .06, 8)); }
    // yakın kenarın filesi: sahayı örtmesin diye görünmez; top çarpınca yalnız çarptığı yerde belirip söner
    const yc = document.createElement('canvas'); yc.width = yc.height = 64; { const g = yc.getContext('2d'), r = g.createRadialGradient(32, 32, 4, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }
    const yf = new T.MeshBasicMaterial({ map: ct.clone(), alphaMap: new T.CanvasTexture(yc), color: '#f4f7f2', transparent: true, depthWrite: false, opacity: 0, side: T.DoubleSide }), yfM = new T.Mesh(new T.PlaneGeometry(4.4, 2.7), yf); let yfT = 0; yf.map.repeat.set(6.6, 4); yf.map.needsUpdate = true; yfM.position.set(0, 1.55, F.bz + .05); yfM.renderOrder = 4; yfM.visible = false; scene.add(yfM);
    // pankart
    const ban = new T.Mesh(new T.PlaneGeometry(9.4, .72, 40, 1), new T.MeshStandardMaterial({ map: tex(canvas(1800, 138, (g, w, h) => { const [s, a, b] = G.pankart; g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = '#fff9e8'; g.beginPath(); g.roundRect(12, 12, w - 24, h - 24, 26); g.fill(); g.font = '800 88px ' + D; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = b; g.fillText(s, w / 2, h / 2 + 6); for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { g.fillStyle = k ? a : '#ffbf38'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, q = i % 2 ? 15 : 30; g.lineTo(w / 2 + s * (w / 2 - 70 - k * 66) + Math.cos(a) * q, h / 2 + Math.sin(a) * q); } g.fill(); } })), roughness: .9, side: T.DoubleSide })); { const p = ban.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 1.25) * .05); ban.geometry.computeVertexNormals(); } ban.position.set(0, .47, Zf + .12);      // korkuluğun altında: tribünün ortasını kapatmaz
    ban.castShadow = true; scene.add(ban);
    // bayrak
    let fg = null, fb; if (G.bayrak) { const [fx, fz, direk] = G.bayrak; if (direk) { scene.add(cyl(.075, .1, 10.6, mat('#f3f1ea', { roughness: .5 }), fx, 5.3, fz, 12), cyl(.55, .7, .36, mat('#e6dcc6'), fx, .18, fz, 20)); const t = new T.Mesh(new T.SphereGeometry(.15, 12, 8), mat('#f2b632')); t.position.set(fx, 10.7, fz); scene.add(t); } fg = new T.PlaneGeometry(3.9, 2.6, 22, 10); fg.translate(1.95, 0, 0); const flag = new T.Mesh(fg, new T.MeshStandardMaterial({ map: flagTex(), side: T.DoubleSide, roughness: .8 })); flag.position.set(fx + .08, 9.2, fz); scene.add(flag); fb = Float32Array.from(fg.attributes.position.array); }

    const goals = [new Kale(1), new Kale(-1)]; scene.add(goals[0].g, goals[1].g);

    // köşe bayrakları
    { const D = new T.MeshStandardMaterial({ color: '#f4f1e6', roughness: .6 }), B = new T.MeshStandardMaterial({ color: '#ffd23f', roughness: .8, side: T.DoubleSide }), dg = new T.CylinderGeometry(.018, .022, 1.15, 8), bg = new T.BufferGeometry(); bg.setAttribute('position', new T.BufferAttribute(new Float32Array([0, 0, 0, 0, -.24, 0, .34, -.12, .03]), 3)); bg.computeVertexNormals();
      for (const x of [-1, 1]) for (const z of [-1, 1]) { const d = new T.Mesh(dg, D), b = new T.Mesh(bg, B); d.position.set(x * (F.hx + .02), .575, z * (F.hz + .02)); b.position.set(d.position.x, 1.13, d.position.z); b.rotation.y = x > 0 ? Math.PI : 0; d.castShadow = b.castShadow = true; scene.add(d, b); } }

    // seyirci öğrenciler
    const fans = [], skins = ['#e8b993', '#d9a27c', '#c98f66', '#f0c8a8', '#b97f57'], hairs = ['#1b1310', '#3a2416', '#6b4423', '#24170f', '#8a5a2c'], tops = G.ust, [tx0, tx1, kat] = G.tribun, N = hi ? 16 : 8;
    for (let i = 0; i < N; i++) {
      const girl = rnd() < .45, k = new root.Karakter({ ten: skins[i % 5], sac: hairs[(i * 3) % 5], stil: girl ? ['kuzun', 'kkuyruk', 'ktopuz', 'kkut'][i % 4] : ['kabarik', 'yana', 'kivircik', 'perde', 'diken', 'uzunca', 'arka', 'ibik'][i % 8], yuz: girl ? 'k' : 'abcdef'[i % 6], forma: tops[Math.floor(rnd() * 6)], sort: '#2a3040', corap: '#222', uniforma: true, boy: rr(.92, 1.03) }, false);
      const row = i % (kat + 1), stand = row === kat; const x = stand ? (rnd() < .5 ? -1 : 1) * rr(5.2, 21) : rr(tx0, tx1), y = stand ? 0 : .42 * (row + 1), z = stand ? -14.85 : (kat === 2 ? -16.2 : -16) - row * .95;
      if (fans.some(f => Math.abs(f.x - x) < .62 && f.row === row)) { k.birak(); i--; if (rnd() < .02) i++; continue; }
      scene.add(k.root); fans.push({ k, x, y, z, row, mode: stand ? 0 : 1, side: (rnd(), x < 0 ? 0 : 1) });
    }
    // tribünün kalanı: sade modelli kalabalık (js/seyirci.js)
    const kala = [], TIP = hi ? ['yana/a', 'kuzun/k', 'kivircik/c', 'kkuyruk/k'] : ['yana/a', 'kuzun/k'];
    // arkadaş grupları: iki ila dört kişi yan yana, hafifçe birbirine dönük; aralarında boş yer
    for (let row = 0; row < kat; row++) for (let x = tx0 + rr(0, .6), n = 0, kac = 0; x < tx1; n = (n + 1) % kac) { if (!n) { kac = hi ? 2 + Math.floor(rnd() * 3) : 2; if (x > tx0 + 1) x += hi ? rr(.55, 1.1) : rr(1.2, 1.9); } const X0 = x + rr(-.04, .04), don = (n / (kac - 1) - .5) * -.75; x += .6; if (X0 > tx1) break; if (fans.some(f => f.row === row && Math.abs(f.x - X0) < .66)) continue; kala.push({ x: X0, y: .42 * (row + 1), z: (kat === 2 ? -16.2 : -16) - row * .95, yan: (rnd(), X0 < 0 ? 0 : 1), tip: TIP[Math.floor(rnd() * TIP.length)], ten: skins[Math.floor(rnd() * 5)], sac: hairs[Math.floor(rnd() * 5)], ust: tops[Math.floor(rnd() * 6)], s: rr(.92, 1.03), h: don + rr(-.1, .1) }); }
    const kalabalik = root.seyirciKur(scene, kala, zaman, SADE, hi ? 1 : 1.5);
    // savrulan yapraklar
    const LN = G.yaprak ? 60 : 0, leaf = new T.InstancedMesh(new T.ShapeGeometry((() => { const q = new T.Shape(); q.moveTo(-.1, 0); q.quadraticCurveTo(-.02, .075, .1, 0); q.quadraticCurveTo(-.02, -.075, -.1, 0); return q; })(), 4), new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .9 }), Math.max(1, LN)), Ls = []; for (let i = 0; i < LN; i++) { Ls.push({ x: rr(-25, 25), y: i < 40 ? .02 : rr(0, 6), z: rr(-14, 13), r: rnd() * 7, g: i < 40 }); leaf.setColorAt(i, new T.Color().setHSL(rr(.05, .15), .92, rr(.5, .6))); } if (LN) scene.add(leaf);
    const hava = root.havaKur(scene, { gok: gokU, gunes: sun, hemi, dolgu: fill, KAR, ISL, GECE, bulut: BLT, yaprak: leaf, isik: KY.isik, cim: G.cim, isil: t => t === 'yagmur' }, hi);
    // kuş sürüsü: okulun üstünde dolanır, bazen kanat çırpar bazen süzülür (yağışta ve gece yok)
    const KN = hi ? 9 : 6, kg = new T.BufferGeometry(), KB = []; kg.setAttribute('position', new T.BufferAttribute(new Float32Array([0, 0, .2, 0, 0, -.26, .3, .02, -.02, .3, .02, -.02, 0, 0, -.26, .3, .02, -.16, .3, .02, .0, .3, .02, -.16, .78, 0, -.22, 0, 0, .2, -.3, .02, -.02, 0, 0, -.26, -.3, .02, -.02, -.3, .02, -.16, 0, 0, -.26, -.3, .02, .0, -.78, 0, -.22, -.3, .02, -.16]), 3));
    const kmt = new T.MeshBasicMaterial({ color: id === 'sahil' ? '#6d8299' : '#39405a', side: T.DoubleSide }); kmt.onBeforeCompile = s => { s.uniforms.zaman = zaman; s.vertexShader = 'uniform float zaman;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n { float f = float(gl_InstanceID) * 1.7, g = smoothstep(-.35, .3, sin(zaman * .9 + f)), k = abs(position.x); transformed.y += (sin(zaman * 11. + f) * g * .85 + .22) * k - .25 * k * k; }'); };
    const kus = new T.InstancedMesh(kg, kmt, KN); kus.frustumCulled = false; for (let i = 0; i < KN; i++) KB.push([(i + 1 >> 1) * 1.5 + Math.sin(i * 7.1) * .4, (i % 2 ? 1 : -1) * (i + 1 >> 1) * 1.15, Math.sin(i * 3.7) * .7]); scene.add(kus);
    let fr = 0; const cheer = [0, 0];
    const uz = [0, 0], ay = [0, 0], ayH = [0, 0];      // iki takımın taraftarı ayrı yanda oturur: solda ev sahibi, sağda rakip
    return {
      id, goals, sun, cheer, hava, takim: kalabalik.takim,
      uzul(t) { uz[t] = 1.4; },      // kıl payı kaçan şutta eller başa gider
      hucum(t, g) { ayH[t] = g; },      // takımı kaleye yaklaşan taraf ayağa kalkar (0-1)
      dalga(s) { kalabalik.dalga.set(s * 18, 0); },      // gol sevinci golün atıldığı uçtan başlayıp tribünü dolaşır
      ag(x) { yfT = .6; yfM.position.x = x; },      // top yakın kenarın filesine çarptı
      // görüntü kalitesi kademesi (js/kalite.js)
      kalite(q, enGolge) { const n = Math.min(q.golge, enGolge), s = sun.shadow; if (s.mapSize.x !== n) { s.mapSize.set(n, n); if (s.map) { s.map.dispose(); s.map = null; } } kalabalik.pay(q.kalabalik); fans.forEach((f, i) => { f.k.root.visible = i < Math.ceil(fans.length * q.kalabalik); }); },
      pano(u) { panoM.color.copy(PA).lerp(PK, u); },
      // maç kamerası: arka plan ve tel örgü geri çekilir
      sade(v, dt) { SADE.value += ((v ? 1 : 0) - SADE.value) * (1 - Math.exp(-4 * dt)); for (const q of telM) q.opacity = (G.tel === 2 ? .36 : .5) - (G.tel === 2 ? .1 : .2) * SADE.value; },
      // sahayı bellekten atar (başka sahaya geçerken)
      sil() { for (const f of fans) f.k.birak(); sahne.remove(kok); kok.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.dispose && o.isInstancedMesh) o.dispose(); for (const m of [].concat(o.material || [])) { if (m.map) m.map.dispose(); if (m.alphaMap) m.alphaMap.dispose(); m.dispose(); } }); sun.shadow.map && sun.shadow.map.dispose(); },
      update(dt, time, ball) {
        fr++; zaman.value = time; if (fr % 8 === 1) { for (const b of bul) { const a = b.a + time * .0022; b.o.setMatrixAt(b.i, M.compose(P.set(Math.cos(a) * b.R, b.y, Math.sin(a) * b.R), Q.setFromEuler(E.set(0, -a - PI / 2, 0)), new T.Vector3(b.s, b.s, b.s))); b.o.instanceMatrix.needsUpdate = true; } }
        kus.visible = id !== 'kule' && (hava.tur === 'gunes' || hava.tur === 'camur') && GECE.value < .7; if (kus.visible) { const a = time * .17 + 2.6, x = Math.cos(a) * 38, z = (id === 'sahil' ? -31 : -17) + Math.sin(a) * 4.5, y = (id === 'sahil' ? 11.4 : 8.7) + Math.sin(a * 1.7) * .5, h = Math.atan2(-Math.sin(a) * 38, Math.cos(a) * 4.5), s = Math.sin(h), c = Math.cos(h); Q.setFromEuler(E.set(0, h, 0)); for (let i = 0; i < KN; i++) { const [g, v, u] = KB[i]; kus.setMatrixAt(i, M.compose(P.set(x - s * g + c * v, y + u + Math.sin(time * .8 + i) * .25, z - c * g - s * v), Q, O)); } kus.instanceMatrix.needsUpdate = true; }
        if (yfT > 0) yfT -= dt; yfM.visible = yfT > 0; yf.opacity = .75 * Math.max(0, yfT) / .6;
        for (const g of goals) g.update(dt, ball); for (let t = 0; t < 2; t++) uz[t] = Math.max(0, uz[t] - dt); { const e = u => clamp(Math.min((1.4 - u) * 5, u * 3), 0, 1); kalabalik.uzgun.set(uz[0] ? e(uz[0]) : 0, uz[1] ? e(uz[1]) : 0); for (let t = 0; t < 2; t++) ay[t] += (ayH[t] - ay[t]) * (1 - Math.exp(-(ayH[t] > ay[t] ? 2.6 : .9) * dt)); kalabalik.ayak.set(ay[0], ay[1]); } cheer[0] = Math.max(0, cheer[0] - dt * .22); cheer[1] = Math.max(0, cheer[1] - dt * .22);
        const dl = kalabalik.dalga; dl.y += dt; kalabalik.kosku.set(cheer[0], cheer[1]); for (let i = fr % 3; i < fans.length; i += 3) { const f = fans[i], dx = ball.x - f.x, dz = ball.z - f.z; f.k.fan(ay[f.side] > .3 + .4 * (i % 5) / 5 ? 0 : f.mode, cheer[f.side] * (dl.y > Math.abs(f.x - dl.x) / 45 ? 1 : .1), time, dt * 3, f.x, f.y, f.z, PI / 2, Math.atan2(dx, dz), i % 3 ? kalabalik.uzgun[f.side ? 'y' : 'x'] : 0); }
        if (fg) { const p = fg.attributes.position; for (let i = 0; i < p.count; i++) { const x = fb[i * 3]; p.setZ(i, Math.sin(x * 2.1 - time * 5) * .13 * x * .55 + Math.sin(x * 4 - time * 7 + fb[i * 3 + 1]) * .03 * x); p.setY(i, fb[i * 3 + 1] - x * x * .018); } p.needsUpdate = true; if (fr % 4 === 0) fg.computeVertexNormals(); }
        if (!LN) return; for (let i = 0; i < LN; i++) { const l = Ls[i]; if (!l.g) { l.x += (1.1 + Math.sin(time + i)) * dt; l.y -= .5 * dt; l.z += Math.sin(time * 1.3 + i) * dt * .5; l.r += dt * 2.5; if (l.y < .02) { l.y = rr(4, 7); l.x = rr(-26, 20); } } else if (fr > 1) continue; E.set(l.g ? -PI / 2 : l.r, l.g ? 0 : l.r * .7, l.r); leaf.setMatrixAt(i, M.compose(P.set(l.x, l.y, l.z), Q.setFromEuler(E), O)); } leaf.instanceMatrix.needsUpdate = true;
      }
    };
  };
  root.topDokusu = tur => {      // tur: '' klasik, altin, ates, karpuz, buz, retro, galaksi (kupa ödülleri)
    const R = { altin: [[255, 208, 74], [168, 104, 14], [120, 72, 8]], ates: [[255, 138, 28], [196, 26, 12], [96, 10, 4]], buz: [[232, 247, 255], [112, 188, 234], [48, 112, 168]], retro: [[190, 126, 70], [156, 96, 48], [78, 44, 20]], galaksi: [[58, 38, 132], [236, 88, 196], [14, 9, 38]] }[tur];
    const W = 512, H = 256, ph = (1 + Math.sqrt(5)) / 2, v = []; for (const a of [-1, 1]) for (const b of [-ph, ph]) v.push([0, a, b], [a, b, 0], [b, 0, a]); v.forEach(p => { const l = Math.hypot(...p); p[0] /= l; p[1] /= l; p[2] /= l; });
    const fc = []; for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) { const d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; if (d(v[i], v[j]) > .4 && d(v[j], v[k]) > .4 && d(v[i], v[k]) > .4) { const s = [0, 1, 2].map(q => v[i][q] + v[j][q] + v[k][q]), l = Math.hypot(...s); fc.push(s.map(q => q / l)); } }
    return tex(canvas(W, H, g => { const im = g.createImageData(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const t = (y + .5) / H * PI, a = (x + .5) / W * PI * 2, p = [-Math.cos(a) * Math.sin(t), Math.cos(t), Math.sin(a) * Math.sin(t)]; let b = -1, b2 = -1, blk = false; for (const q of v) { const d = (p[0] * q[0] + p[1] * q[1] + p[2] * q[2]) + .0165; if (d > b) { b2 = b; b = d; blk = true; } else if (d > b2) b2 = d; } for (const q of fc) { const d = p[0] * q[0] + p[1] * q[1] + p[2] * q[2]; if (d > b) { b2 = b; b = d; blk = false; } else if (d > b2) b2 = d; } const seam = b - b2 < .012, i = (y * W + x) * 4, c = seam ? 95 : blk ? 26 : 240; let q = R ? R[seam ? 2 : blk ? 1 : 0] : [c, c, c + (blk ? 5 : -5)]; if (tur === 'karpuz') { const w = Math.sin(a * 9 + Math.sin(t * 13 + Math.sin(a * 9)) * .7); q = w > .25 ? [24, 92, 44] : w > .05 ? [60, 140, 62] : [134, 200, 92]; } if (tur === 'galaksi' && !seam && (x * 7919 + y * 104729) % 97 === 0) q = [255, 255, 255]; im.data[i] = q[0]; im.data[i + 1] = q[1]; im.data[i + 2] = q[2]; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); }));
  };
})(window);
