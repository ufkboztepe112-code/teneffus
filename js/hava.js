/* Hava durumu görselleri: gökyüzü ve ışık, yağmur, kar, ıslak zemin, su birikintisi, çamur, kar örtüsü ve ayak izleri.
   Fiziği js/veri.js içindeki HAVA tablosu ile js/mac.js belirler; burası yalnızca çizer. */
(function (root) {
  'use strict';
  const T = root.THREE, F = root.FIZIK.SAHA, PI = Math.PI, C = h => new T.Color(h);
  // gri: gökyüzü kapalılığı, isl: ıslaklık, kar: kar örtüsü, tane: yağan taneler
  const GOR = {
    gunes: { gri: 0, ufuk: '#cdeafa', tepe: '#5a9fe0', gunes: 3.3, gRenk: '#ffe0ae', gok: 1.35, gokR: '#cfe2f2', yer: '#8c6f58', dolgu: .55, sis: '#cdeafa', sisA: 60, sisB: 230, isl: 0, kar: 0, tane: '', bulut: '#ffffff', bulutI: .75 },
    yagmur: { gri: 1, ufuk: '#9fb2c0', tepe: '#5d7486', gunes: 1.05, gRenk: '#dbe6f0', gok: 1.9, gokR: '#c3d3e2', yer: '#6f6a66', dolgu: .5, sis: '#a4b6c3', sisA: 34, sisB: 165, isl: 1, kar: 0, tane: 'yagmur', bulut: '#8595a3', bulutI: .3 },
    camur: { gri: .62, ufuk: '#c9d3d3', tepe: '#7f98a8', gunes: 2.2, gRenk: '#ffe9c4', gok: 1.55, gokR: '#cdd9e0', yer: '#7d6750', dolgu: .5, sis: '#c6d2d4', sisA: 50, sisB: 210, isl: .55, kar: 0, tane: '', bulut: '#c3ccd2', bulutI: .5 },
    kar: { gri: .9, ufuk: '#dde7ef', tepe: '#9db2c6', gunes: 1.75, gRenk: '#fff0da', gok: 1.45, gokR: '#cfdff0', yer: '#a9b4c2', dolgu: .45, sis: '#d9e4ec', sisA: 40, sisB: 180, isl: 0, kar: 1, tane: 'kar', bulut: '#d5dee6', bulutI: .55 }
  };
  // akşamüstü ve gece: aynı havanın ışığı değişir. gece: karanlık (0-1), konum: ışığın yeri
  const ISIK = {
    aksam: {
      gunes: { gri: 1, ufuk: '#ffb080', tepe: '#7168bc', gunes: 2.9, gRenk: '#ffb273', gok: 1.3, gokR: '#cdbfe8', yer: '#8a6472', dolgu: .75, sis: '#f6b08c', sisA: 35, sisB: 155, bulut: '#ffc3a0', bulutI: .5, gece: .42, konum: [-34, 17, 21] },
      yagmur: { gri: 1, ufuk: '#8f8fa8', tepe: '#4a5578', gunes: 1.1, gRenk: '#e2d2e2', gok: 1.55, gokR: '#b4bcd8', yer: '#64607a', sis: '#8d8fa8', sisA: 40, sisB: 180, bulut: '#77788f', gece: .5 },
      kar: { gri: 1, ufuk: '#e2cfdc', tepe: '#7f8dbb', gunes: 1.8, gRenk: '#ffd9c2', gok: 1.4, gokR: '#c9cdec', yer: '#9b9cb8', sis: '#d8c9da', sisA: 45, sisB: 190, bulut: '#d3c6d8', gece: .42 }
    },
    gece: {
      gunes: { gri: 1, yildiz: 1, ufuk: '#27407a', tepe: '#0a1330', gunes: 2.75, gRenk: '#f2f6ff', gok: .85, gokR: '#8ea6d8', yer: '#3c4a44', dolgu: .8, sis: '#1a2a52', sisA: 60, sisB: 260, bulut: '#26314f', bulutI: .1, gece: 1, konum: [-15, 31, 14] },
      yagmur: { gri: 1, yildiz: 0, ufuk: '#25324c', tepe: '#0f1626', gunes: 2.2, gRenk: '#e6eeff', gok: .9, gokR: '#8b9cc0', yer: '#39424a', dolgu: .7, sis: '#1d283e', sisA: 40, sisB: 190, bulut: '#1d2436', bulutI: .08, gece: 1, konum: [-15, 31, 14] },
      kar: { gri: 1, yildiz: .3, ufuk: '#3a4a70', tepe: '#141d36', gunes: 2.1, gRenk: '#eef3ff', gok: .95, gokR: '#a4b6de', yer: '#6b7690', dolgu: .65, sis: '#2d3b5c', sisA: 45, sisB: 200, bulut: '#2c3750', bulutI: .1, gece: 1, konum: [-15, 31, 14] }
    }
  };
  const BAS = `float ras(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    float gur(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(ras(i), ras(i + vec2(1., 0.)), f.x), mix(ras(i + vec2(0., 1.)), ras(i + 1.), f.x), f.y); }`;

  /* Yağan taneler: her tane kameraya dönük küçük bir dörtgen; konumu tamamen ekran kartında hesaplanır. */
  function taneler(n, kar) {
    const g = new T.InstancedBufferGeometry(), s = new Float32Array(n * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random();
    g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('s', new T.InstancedBufferAttribute(s, 4)); g.instanceCount = n;
    const u = { zaman: { value: 0 }, mer: { value: new T.Vector3() } };
    const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: `uniform float zaman; uniform vec3 mer; attribute vec4 s; varying vec2 k; varying float o;
      void main(){ k = position.xy; vec3 p = vec3((s.x - .5) * 56., 0., (s.z - .5) * 46.);
        ${kar ? `float v = 1.1 + s.w * .9; p.y = 15. - mod(s.y * 15. + zaman * v, 15.); p.x += sin(zaman * (.5 + s.w) + s.y * 40.) * .7 + p.y * .12; p.z += cos(zaman * (.4 + s.x) + s.w * 40.) * .6;
        vec4 mv = viewMatrix * vec4(p + mer, 1.); mv.xy += position.xy * (.022 + .03 * s.w); o = .9;`
      : `float v = 17. + s.w * 5.; p.y = 15. - mod(s.y * 15. + zaman * v, 15.); vec3 yon = normalize(vec3(-.13, 1., .04)); p.x -= p.y * .13;
        vec4 mv = viewMatrix * vec4(p + mer, 1.); vec3 d = mat3(viewMatrix) * yon, y = normalize(cross(d, mv.xyz)); mv.xyz += d * position.y * (.3 + .2 * s.w) + y * position.x * max(.008, -mv.z * .00095); o = .7;`}
        o *= smoothstep(1.5, 4., -mv.z); gl_Position = projectionMatrix * mv; }`, fragmentShader: `varying vec2 k; varying float o; void main(){ ${kar ? 'float a = smoothstep(1., .35, length(k)); gl_FragColor = vec4(1., 1., 1., a * o);' : 'gl_FragColor = vec4(.86, .93, 1., o * (1. - abs(k.x)) * smoothstep(1., .1, abs(k.y)));'} }` }));
    m.frustumCulled = false; m.renderOrder = 6; m.visible = false; m.userData.u = u; return m;
  }
  /* Yağmur damlasının yerde açtığı halkalar */
  function sicrama(n) {
    const g = new T.InstancedBufferGeometry(), s = new Float32Array(n * 2); for (let i = 0; i < s.length; i++) s[i] = Math.random();
    g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 1, 1, 0, 1, 1, 0, -1, -1, 0, -1], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('s', new T.InstancedBufferAttribute(s, 2)); g.instanceCount = n; const u = { zaman: { value: 0 } };
    const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, vertexShader: BAS + `uniform float zaman; attribute vec2 s; varying vec2 k; varying float a;
      void main(){ float t = zaman * (1.7 + s.y) + s.x * 9., c = floor(t), f = fract(t); k = position.xz; a = (1. - f) * .5; vec3 p = vec3((ras(vec2(s.x, c)) - .5) * 49., .022, (ras(vec2(c, s.y)) - .5) * 28.) + position * (.03 + f * .13); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      fragmentShader: 'varying vec2 k; varying float a; void main(){ float r = length(k); gl_FragColor = vec4(.9, .96, 1., a * smoothstep(.55, .85, r) * smoothstep(1., .9, r)); }' }));
    m.frustumCulled = false; m.renderOrder = 2; m.visible = false; m.userData.u = u; return m;
  }
  /* Su birikintileri ve çamur: tek malzeme, gölge alır, gökyüzünü yansıtır, basınca halkalanır. */
  function birikintiMalzemesi() {
    const u = { zaman: { value: 0 }, gok: { value: C('#9fb2c0') }, gece: { value: 0 }, yag: { value: 0 }, sic: { value: Array.from({ length: 6 }, () => new T.Vector4(0, 0, -99, 0)) } };
    const m = new T.MeshStandardMaterial({ color: '#fff', roughness: .3, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aS; varying vec4 vS; varying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS = aS; vP = position.xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vS; varying vec2 vP; uniform float zaman, yag, gece; uniform vec3 gok; uniform vec4 sic[6]; float sekil, islak; vec2 dalga;\n' + BAS)
        .replace('#include <color_fragment>', `
          float th = atan(vS.y, vS.x), r = length(vS.xy) * (1. + .09 * sin(th * 3. + vS.z) + .06 * sin(th * 5. + vS.z * 2.7) + .035 * sin(th * 9. + vS.z * 5.)); sekil = r; islak = 0.; dalga = vec2(0.);
          if (vS.w < .5) {
            for (int i = 0; i < 3; i++) { vec2 g = vP * (1.9 + float(i) * .7) + float(i) * 3.7, c = floor(g), f = fract(g) - .5; float h = ras(c), q = fract(zaman * (.7 + h * .5) + h * 7.); vec2 o = f - (vec2(h, fract(h * 17.)) - .5) * .4; float d = length(o); dalga += yag * o / (d + .001) * smoothstep(.07, 0., abs(d - q * .42)) * (1. - q) * .7; }
            for (int i = 0; i < 6; i++) { float t = zaman - sic[i].z; if (t > 0. && t < 1.4) { vec2 o = vP - sic[i].xy; float d = length(o); dalga += o / (d + .001) * sin((d - t * 1.9) * 16.) * exp(-abs(d - t * 1.5) * 3.) * (1. - t / 1.4) * sic[i].w; } }
            dalga += .02 * vec2(sin(vP.x * 5. + zaman * 1.3), cos(vP.y * 6. + zaman));
            diffuseColor = vec4(vec3(.03, .07, .075), smoothstep(1., .93, r) * .74);
          } else {
            float n = gur(vP * 3.) * .6 + gur(vP * 9.) * .4, iz = gur(vP * vec2(5., 14.)); dalga = vec2(gur(vP * 7. + 3.) - .5, gur(vP * 7. + 9.) - .5) * .9;
            diffuseColor = vec4(mix(vec3(.13, .062, .026), vec3(.26, .135, .06), n) * (.8 + .35 * iz), smoothstep(1.02, .86, r + (n - .5) * .34));
            islak = smoothstep(.5, .66, gur(vP * 1.8 + 5.) * .6 + gur(vP * 5.5 + 2.) * .4) * smoothstep(.98, .6, r); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.30, .12, .044), islak * .62);
          }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vS.w < .5 ? .08 : mix(.42, .26, islak);')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + (viewMatrix * vec4(dalga.x, 0., dalga.y, 0.)).xyz * .55);')
        .replace('#include <opaque_fragment>', `{ vec3 v = normalize(vViewPosition); float fr = pow(1. - clamp(dot(normal, v), 0., 1.), 3.); if (vS.w < .5) { vec3 gk = gok * mix(vec3(.6, .5, .4), vec3(1.), yag) * (1. - .45 * gece); outgoingLight += gk * (.16 + .8 * fr); outgoingLight += gk * smoothstep(.1, .0, abs(sekil - .95)) * .12;
            // gece: projektörlerin ve ışıklı pencerelerin sudaki yansıması
            if (gece > .6) { vec3 yer = vec3(vP.x, 0., vP.y), n = normalize(vec3(dalga.x * .16, 1., dalga.y * .16)), y2 = reflect(normalize(yer - cameraPosition), n); float par = 0., hal = 0.; for (int i = 0; i < 4; i++) { vec3 l = normalize(vec3(-24.9 + 16.6 * float(i), 11., -14.7) - yer); l.y *= .55; float d = max(0., dot(normalize(vec3(y2.x, y2.y * .55, y2.z)), normalize(l))); par += pow(d, 900.); hal += pow(d, 110.); }
              outgoingLight += gece * smoothstep(1., .9, sekil) * (vec3(.86, .93, 1.) * (par * 1.9 + hal * .13) + mix(vec3(.3, .42, .7) * .2, vec3(1., .72, .45) * .2, smoothstep(.55, .8, gur(vec2(atan(y2.x, -y2.z) * 22., y2.y * 5.)))) * smoothstep(.5, .2, y2.y)); } } else outgoingLight += gok * (.16 * fr + islak * (.03 + .22 * fr)); }
          #include <opaque_fragment>`);
    };
    m.userData.u = u; return m;
  }

  /* y: sahneKur'un verdiği parçalar. Dönen: { kur(tur, su), adim(dt, t, mer), sic(e), iz(x, z, r, g) } */
  root.havaKur = function (scene, y, hi) {
    const yagmur = taneler(hi ? 2600 : 900, false), kar = taneler(hi ? 2600 : 850, true), sicr = sicrama(hi ? 260 : 90), bm = birikintiMalzemesi(); let su = null, tur = 'gunes', si = 0, zaman = 0, kirli = false, say = 0, camurIz = 0;
    scene.add(yagmur, kar, sicr);
    // örtü: karda beyaz tabaka (koştukça açılır), çamurda ayak izleri. 1 piksel ~ 4,8 cm
    const PX = hi ? 28 : 18, W = F.fx * 2, H = F.fz * 2, c = document.createElement('canvas'); c.width = Math.round(W * PX); c.height = Math.round(H * PX); const g = c.getContext('2d'), t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = T.LinearFilter;
    const ort = new T.Mesh(new T.PlaneGeometry(W, H), new T.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 })); ort.rotation.x = -PI / 2; ort.position.y = .006; ort.receiveShadow = true; ort.renderOrder = 1; ort.visible = false; scene.add(ort);
    const X = x => (x + F.fx) * PX, Z = z => (z + F.fz) * PX;
    function karOrt() {
      g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, c.width, c.height); g.fillStyle = 'rgba(246,250,255,.96)'; g.fillRect(0, 0, c.width, c.height);
      for (let i = 0; i < 260; i++) { const x = Math.random() * c.width, z = Math.random() * c.height, r = (12 + Math.random() * 60) * PX / 28, q = g.createRadialGradient(x, z, 0, x, z, r), l = Math.random() < .5; q.addColorStop(0, l ? 'rgba(255,255,255,.55)' : 'rgba(196,212,232,.3)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(x - r, z - r, r * 2, r * 2); }
      // çizgiler süpürülmüş: kar altında da saha okunur
      g.globalCompositeOperation = 'destination-out'; g.lineCap = g.lineJoin = 'round'; for (const [w, a] of [[.42, .45], [.26, .9]]) { g.lineWidth = w * PX; g.strokeStyle = `rgba(0,0,0,${a})`; g.strokeRect(X(-F.hx), Z(-F.hz), F.L * PX, F.W * PX); g.beginPath(); g.moveTo(X(0), Z(-F.hz)); g.lineTo(X(0), Z(F.hz)); g.stroke(); g.beginPath(); g.arc(X(0), Z(0), 3 * PX, 0, 7); g.stroke(); for (const s of [-1, 1]) g.strokeRect(X(s > 0 ? F.hx - F.boxD : -F.hx), Z(-F.boxZ), F.boxD * PX, F.boxZ * 2 * PX); }
      g.fillStyle = 'rgba(0,0,0,.9)'; for (const s of [-1, 1]) { g.beginPath(); g.arc(X(s * (F.hx - F.pen)), Z(0), .24 * PX, 0, 7); g.fill(); }
    }
    // çamurlu gün: birikintilerin çevresinde düzensiz kahverengi kenar, sahada kurumuş lekeler
    function camurOrt(L) {
      g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, c.width, c.height); const leke = (x, z, a, b, r, o) => { g.fillStyle = `rgba(${r},${o})`; g.beginPath(); const f = Math.random() * 6; for (let i = 0; i <= 40; i++) { const t = i / 40 * 2 * PI, k = 1 + .1 * Math.sin(t * 3 + f) + .07 * Math.sin(t * 7 + f * 2) + .05 * Math.sin(t * 13 + f * 3); g.lineTo(X(x + Math.cos(t) * a * k), Z(z + Math.sin(t) * b * k)); } g.fill(); };
      for (let i = 0; i < 46; i++) { const x = (Math.random() - .5) * F.L, z = (Math.random() - .5) * F.W, r = .25 + Math.random() * .9; leke(x, z, r * 1.5, r, '112,76,42', .1 + Math.random() * .14); }
      for (const q of L || []) { leke(q.x, q.z, q.a * 1.12 + .34, q.b * 1.12 + .34, '120,80,44', .4); leke(q.x, q.z, q.a * 1.06 + .16, q.b * 1.06 + .16, '84,50,24', .85); for (let i = 0; i < 14; i++) { const a = Math.random() * 6.3, k = 1.25 + Math.random() * .5, r = .04 + Math.random() * .1; leke(q.x + Math.cos(a) * (q.a * k + .2), q.z + Math.sin(a) * (q.b * k + .2), r, r, '84,50,24', .75); } }
    }
    function suKur(L) {
      if (su) { scene.remove(su); su.geometry.dispose(); su = null; } if (!L || !L.length) return; const p = [], s = [], n = [], ix = [];
      L.forEach((q, i) => { for (const [u, v] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) { p.push(q.x + u * q.a * 1.25, 0, q.z + v * q.b * 1.25); s.push(u * 1.25, v * 1.25, q.k, q.tur === 'su' ? 0 : 1); n.push(0, 1, 0); } const b = i * 4; ix.push(b, b + 1, b + 2, b, b + 2, b + 3); });
      const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.Float32BufferAttribute(p, 3)); ge.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); ge.setAttribute('aS', new T.Float32BufferAttribute(s, 4)); ge.setIndex(ix); su = new T.Mesh(ge, bm); su.position.y = .01; su.receiveShadow = true; su.renderOrder = 1; scene.add(su);
    }
    return {
      get tur() { return tur; },
      kur(ad, L) {
        tur = GOR[ad] ? ad : 'gunes'; const h = { gece: 0, yildiz: 0, konum: [-31, 25, 22], ...GOR[tur], ...((ISIK[y.isik] || {})[tur] || {}) }, U = y.gok; U.gri.value = h.gri; U.yildiz.value = h.yildiz; y.GECE.value = h.gece; y.gunes.position.set(...h.konum); U.ufuk.value.set(h.ufuk); U.tepe.value.set(h.tepe); y.gunes.intensity = h.gunes; y.gunes.color.set(h.gRenk); y.hemi.intensity = h.gok; y.hemi.color.set(h.gokR); y.hemi.groundColor.set(h.yer); y.dolgu.intensity = h.dolgu;
        scene.fog.color.set(h.sis); scene.fog.near = h.sisA; scene.fog.far = h.sisB; y.KAR.value = h.kar; y.ISL.value = h.isl; y.bulut.color.set(h.bulut); y.bulut.emissive.set(h.bulut).lerp(C('#e6f0fb'), .5); y.bulut.emissiveIntensity = h.bulutI; y.yaprak.visible = !h.kar;
        yagmur.visible = sicr.visible = h.tane === 'yagmur'; kar.visible = h.tane === 'kar'; bm.userData.u.gok.value.set(h.ufuk); bm.userData.u.gece.value = h.gece; bm.userData.u.yag.value = h.tane === 'yagmur' ? 1 : 0; suKur(L);
        ort.visible = tur === 'kar' || tur === 'camur'; if (tur === 'kar') karOrt(); else if (tur === 'camur') camurOrt(L); else { g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, c.width, c.height); } t.needsUpdate = true; kirli = false;
      },
      adim(dt, z, mer) { zaman = z; for (const m of [yagmur, kar]) if (m.visible) { m.userData.u.zaman.value = z; m.userData.u.mer.value.set(mer.x * .9, 0, 5); } sicr.userData.u.zaman.value = z; bm.userData.u.zaman.value = z; if (kirli && ++say % (hi ? 4 : 10) === 0) { t.needsUpdate = true; kirli = false; } },
      // birikintiye basıldı ya da top düştü: halka
      sic(e) { const v = bm.userData.u.sic.value[si++ % 6]; v.set(e.x, e.z, zaman, Math.min(1, .25 + e.v * .08)); },
      /* maç boyunca biriken izler (kar ve çamur dışında): sert zeminde ince ayakkabı çizgileri, çimde ezik ve toprak. yon: çizginin yönü, uz: boyu, en: genişliği (m), kay: kayma izi, k: koyuluk */
      ciz(x, z, yon, uz, en, kay, k) {
        if (tur === 'kar' || tur === 'camur') return; if (y.isil(tur)) k *= .6; const RK = y.cim ? y.cim === 1 ? kay ? '104,78,40' : '92,92,40' : '18,52,26' : kay ? '250,244,222' : '14,34,40', n = kay ? 7 : 3;
        g.save(); g.globalCompositeOperation = 'source-over'; g.translate(X(x), Z(z)); g.rotate(yon); g.lineCap = 'round'; for (let i = 0; i < n; i++) { const o = ((i + .5) / n - .5) * en * PX + (Math.random() - .5) * 1.2, a = (Math.random() - .5) * .25 * uz * PX, l = uz * PX * (.35 + Math.random() * .2); g.lineWidth = Math.max(1, en * PX / n * (.5 + Math.random() * .7)); g.strokeStyle = `rgba(${RK},${(k * (.5 + Math.random() * .6)).toFixed(3)})`; g.beginPath(); g.moveTo(a - l, o); g.lineTo(a + l, o + (Math.random() - .5) * 1.5); g.stroke(); } g.restore(); kirli = true; ort.visible = true;
      },
      // zeminde iz: karda örtüyü açar, çamurda leke bırakır
      iz(x, z, r, k, yon, en) {
        if (tur !== 'kar' && tur !== 'camur') return; g.save(); g.translate(X(x), Z(z)); if (en) { g.rotate(yon); g.scale(1, en); } const px = 0, pz = 0, R = r * PX, q = g.createRadialGradient(px, pz, 0, px, pz, R);
        if (tur === 'kar') { g.globalCompositeOperation = 'destination-out'; q.addColorStop(0, `rgba(0,0,0,${k})`); q.addColorStop(.6, `rgba(0,0,0,${k * .7})`); q.addColorStop(1, 'rgba(0,0,0,0)'); } else { g.globalCompositeOperation = 'source-over'; q.addColorStop(0, `rgba(104,66,34,${k})`); q.addColorStop(.7, `rgba(104,66,34,${k * .7})`); q.addColorStop(1, 'rgba(104,66,34,0)'); }
        g.fillStyle = q; g.fillRect(px - R, pz - R, R * 2, R * 2); g.restore(); kirli = true;
      }
    };
  };
})(window);
