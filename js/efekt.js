/* Küçük görsel efektler: ayak altı temas gölgesi, gol konfetisi, vuruş parıltısı. Oyunun kuralını etkilemez, yalnız çizer.
   Hepsi tek seferde çizilen gruplardır (InstancedMesh); telefonda sayıları azalır. */
(function (root) {
  'use strict';
  const T = root.THREE, PI = Math.PI, M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), O = new T.Vector3(), rr = (a, b) => a + (b - a) * Math.random();
  const yuvar = (dur) => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); for (const [a, r] of dur) q.addColorStop(a, r); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); };
  root.efektKur = function (scene, hi) {
    /* temas gölgesi: her ayağın, gövdenin ve topun tam altında yumuşak koyuluk. Güneş gölgesi yana düşer; bu, ayağı yere bağlar. */
    const NG = 30, golge = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-PI / 2), new T.MeshBasicMaterial({ map: yuvar([[0, 'rgba(6,18,24,.62)'], [.45, 'rgba(6,18,24,.34)'], [1, 'rgba(6,18,24,0)']]), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), NG);
    golge.frustumCulled = false; golge.renderOrder = 2; scene.add(golge);
    const koy = (i, x, z, a, b, h) => golge.setMatrixAt(i, M.compose(P.set(x, .013, z), Q.setFromEuler(E.set(0, -h, 0)), O.set(a, 1, b)));
    // topun gölgesi: yükseldikçe genişler ve hafifler
    const tg = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-PI / 2), golge.material.clone()); tg.renderOrder = 2; scene.add(tg);
    // kayma izi: kayan oyuncunun arkasında uzar, sonra söner
    const kiz = Array.from({ length: 3 }, () => { const o = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-PI / 2), new T.MeshBasicMaterial({ map: yuvar([[0, 'rgba(255,255,255,1)'], [.6, 'rgba(255,255,255,.8)'], [1, 'rgba(255,255,255,0)']]), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })); o.visible = false; o.renderOrder = 1.2; scene.add(o); return { o, t: 9 }; }); let kn = 0;
    /* konfeti: patlat() ile savrulur, yere düşünce kalır ve söner */
    const NK = hi ? 300 : 150, konf = new T.InstancedMesh(new T.PlaneGeometry(.2, .13), new T.MeshBasicMaterial({ side: T.DoubleSide, toneMapped: false }), NK), kt = Array.from({ length: NK }, () => ({ t: 9, d: 0 })); let ks = 0, kvar = false; konf.frustumCulled = false; konf.visible = false; konf.setColorAt(0, new T.Color('#fff')); scene.add(konf);
    /* vuruş parıltısı: kısa süreli çizgi film yıldızı */
    const pt = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.translate(64, 64); g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 16; i++) { const a = i * PI / 8, r = i % 2 ? 17 : i % 4 ? 38 : 60; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })();
    const par = Array.from({ length: 4 }, () => { const s = new T.Sprite(new T.SpriteMaterial({ map: pt, transparent: true, depthWrite: false, fog: false })); s.visible = false; s.renderOrder = 4; scene.add(s); return { s, t: 9, d: .16, b: 1 }; }); let ps = 0;
    /* projektör gölgeleri: gece her oyuncunun kameraya doğru uzanan iki soluk gölgesi daha olur (asıl gölge ışıktan gelir) */
    const pg = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'), a = g.createLinearGradient(0, 0, 128, 0); a.addColorStop(0, 'rgba(3,12,20,0)'); a.addColorStop(.07, 'rgba(3,12,20,.62)'); a.addColorStop(.5, 'rgba(3,12,20,.38)'); a.addColorStop(1, 'rgba(3,12,20,0)'); g.filter = 'blur(4px)'; g.fillStyle = a; g.beginPath(); g.moveTo(4, 26); g.lineTo(62, 20); g.lineTo(98, 20); g.quadraticCurveTo(124, 32, 98, 44); g.lineTo(62, 44); g.lineTo(4, 38); g.fill(); return new T.CanvasTexture(c); })();
    const pro = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-PI / 2).translate(.46, 0, 0), new T.MeshBasicMaterial({ map: pg, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), 20); pro.frustumCulled = false; pro.renderOrder = 2; pro.visible = false; scene.add(pro); const ISI = [[-16.6, -14.7], [16.6, -14.7]];
    /* soğukta nefes buharı: ağızdan çıkar, büyürken dağılır. Hepsi tek çizim. */
    const NN = hi ? 48 : 24, ng = new T.InstancedBufferGeometry(), nA = new T.InstancedBufferAttribute(new Float32Array(NN * 4), 4), nO = new T.InstancedBufferAttribute(new Float32Array(NN), 1), nt = Array.from({ length: NN }, () => ({ t: 9, d: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 1 })), nk = []; let ns = 0, nvar = false;
    nA.setUsage(T.DynamicDrawUsage); nO.setUsage(T.DynamicDrawUsage); ng.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); ng.setIndex([0, 1, 2, 0, 2, 3]); ng.setAttribute('a', nA); ng.setAttribute('o', nO); ng.instanceCount = NN;
    const nef = new T.Mesh(ng, new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'attribute vec4 a; attribute float o; varying vec2 k; varying float v; void main(){ k = position.xy; v = o; vec4 q = viewMatrix * vec4(a.xyz, 1.); q.xy += position.xy * a.w; gl_Position = projectionMatrix * q; }', fragmentShader: 'varying vec2 k; varying float v; void main(){ float r = length(k); gl_FragColor = vec4(.9, .94, 1., v * pow(max(0., 1. - r), 1.4)); }' })); nef.frustumCulled = false; nef.renderOrder = 5; nef.visible = false; scene.add(nef);
    /* yer halkası: sert vuruşta topun altından açılan halka */
    const hal = Array.from({ length: 3 }, () => { const o = new T.Mesh(new T.RingGeometry(.8, 1, 36).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: '#fffdf0', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); o.visible = false; o.renderOrder = 3; scene.add(o); return { o, t: 9, r: 1 }; }); let hs = 0;
    /* ayak tozu: depar, sert duruş ve dönüşte yerden kalkan küçük, basık ve düzensiz bulutlar (yuvarlak olursa alçak kamerada top gibi durur). Hepsi tek çizim. */
    const NT = hi ? 96 : 48, tzg = new T.InstancedBufferGeometry(), tA = new T.InstancedBufferAttribute(new Float32Array(NT * 4), 4), tR = new T.InstancedBufferAttribute(new Float32Array(NT * 4), 4), tz = Array.from({ length: NT }, () => ({ t: 9, d: 1 })); let ts = 0, tvar = false;
    tA.setUsage(T.DynamicDrawUsage); tR.setUsage(T.DynamicDrawUsage); tzg.setAttribute('position', ng.getAttribute('position')); tzg.setIndex([0, 1, 2, 0, 2, 3]); tzg.setAttribute('a', tA); tzg.setAttribute('r', tR); tzg.instanceCount = NT;
    const tzM = new T.Mesh(tzg, new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'attribute vec4 a, r; varying vec2 k; varying vec4 v; varying float s; void main(){ k = position.xy; v = r; s = float(gl_InstanceID) * 2.4; vec4 q = viewMatrix * vec4(a.xyz, 1.); q.xy += position.xy * a.w * vec2(1.25, .5 + .16 * sin(s * 1.7)); gl_Position = projectionMatrix * q; }', fragmentShader: 'varying vec2 k; varying vec4 v; varying float s; void main(){ float t = atan(k.y, k.x), n = .13 * sin(t * 3. + s) + .09 * sin(t * 5. - s * 1.9) + .05 * sin(t * 9. + s * 3.1); float e = smoothstep(1., .1, length(k) * 1.18 + n); gl_FragColor = vec4(v.rgb * (.88 + .14 * k.y), v.a * e); }' })); tzM.frustumCulled = false; tzM.renderOrder = 4; tzM.visible = false; scene.add(tzM);
    const renk = new T.Color();
    return {
      gece: false, soguk: 0,
      /* i: oyuncu sırası, k: karakter, hx hz: hızı (m/sn). Koşan daha sık solur. */
      nefes(i, k, hx, hz, dt) {
        if (!this.soguk || !dt) return; const v = Math.hypot(hx, hz); const q = nk[i] || (nk[i] = { f: Math.random() }), es = q.f; q.f += dt / (v > 4 ? .85 : v > 1.5 ? 1.3 : 2.3); const p = q.f % 1; if (p > .3 || Math.floor(p / .06) === Math.floor((es % 1) / .06) && es % 1 <= p) return;      // solumanın ilk üçte birinde birkaç küçük bulut
        const b = k.bones[4]; b.updateWorldMatrix(true, false); P.set(0, .05, .26).applyMatrix4(b.matrixWorld); O.set(0, -.1, 1).transformDirection(b.matrixWorld); const n = nt[ns]; ns = (ns + 1) % NN; n.t = 0; n.d = rr(.7, 1.1); n.x = P.x; n.y = P.y; n.z = P.z; const g = rr(.5, .8); n.vx = O.x * g + hx; n.vy = O.y * g * .4 + .14; n.vz = O.z * g + hz; n.r = rr(.85, 1.2) * k.scale; n.o = i > 9 ? .4 : 1; nef.visible = nvar = true;
      },
      golgeler(P0, chars, b) {
        for (let i = 0; i < 10; i++) {
          const p = P0[i], k = chars[i]; if (!k.root.visible) { for (let j = 0; j < 3; j++) koy(i * 3 + j, 0, 0, 0, 0, 0); continue; }
          k.root.updateMatrixWorld(true); const yat = Math.max(0, Math.min(1, (.75 - k.bones[0].matrixWorld.elements[13] / k.scale) / .4)), h = k.bones[0].matrixWorld.elements;
          koy(i * 3, h[12], h[14], .62 + yat * .55, .62 + yat * .15, p[3]);                                        // gövde: yatınca uzar
          for (const [j, ad] of [[1, 11], [2, 14]]) { const e = k.bones[ad].matrixWorld.elements, u = Math.max(0, 1 - Math.max(0, e[13] - .1) / .3); koy(i * 3 + j, e[12] + Math.cos(p[3]) * .05, e[14] + Math.sin(p[3]) * .05, .46 * u, .27 * u, p[3]); }
        }
        const u = Math.max(0, b.y - .135), bg = .4 + u * .16; tg.visible = b.y > -1; tg.position.set(b.x, .014, b.z); tg.scale.set(bg, 1, bg); tg.material.opacity = Math.max(.16, .95 / (1 + u * .75));
        for (const q of kiz) if (q.o.visible) { const p = P0[q.id]; if (q.t < .5 && Math.hypot(p[0] - q.x, p[2] - q.z) < 5) { q.x1 = p[0]; q.z1 = p[2]; } const dx = q.x1 - q.x, dz = q.z1 - q.z, l = Math.hypot(dx, dz); q.o.position.set((q.x + q.x1) / 2, .012, (q.z + q.z1) / 2); q.o.rotation.y = -Math.atan2(dz, dx); q.o.scale.set(l * 1.15 + .1, 1, .34); q.o.material.opacity = .38 * Math.max(0, 1 - Math.max(0, q.t - .5) / .7); }
        golge.instanceMatrix.needsUpdate = true; pro.visible = this.gece;
        if (this.gece) { for (let i = 0; i < 10; i++) for (let j = 0; j < 2; j++) { const k = chars[i], h = k.bones[0].matrixWorld.elements, dx = h[12] - ISI[j][0], dz = h[14] - ISI[j][1], l = Math.hypot(dx, dz) || 1, y = Math.min(1.15, h[13]) / .93, u = k.root.visible ? Math.min(3.4, 1.65 * k.scale * l / 9.4) * Math.max(.35, y) : 0; pro.setMatrixAt(i * 2 + j, M.compose(P.set(h[12] - dx / l * .06, .0135, h[14] - dz / l * .06), Q.setFromEuler(E.set(0, -Math.atan2(dz, dx), 0)), O.set(u, 1, u ? .62 : 0))); } pro.instanceMatrix.needsUpdate = true; }
      },
      /* renkler: takım renkleri; guc: savrulma hızı */
      patlat(x, y, z, yx, yz, renkler, n, guc) {
        n = Math.round(n * (hi ? 1 : .5)); for (let j = 0; j < n; j++) { const q = kt[ks], i = ks; ks = (ks + 1) % NK; q.t = 0; q.d = rr(3, 4.8); q.x = x + rr(-.3, .3); q.y = y; q.z = z + rr(-.3, .3); const a = rr(.4, 1) * guc; q.vx = (yx + rr(-.45, .45)) * a; q.vy = rr(1, 1.75) * a; q.vz = (yz + rr(-.45, .45)) * a; q.f = rr(0, 7); q.w = rr(5, 11); konf.setColorAt(i, renk.set(renkler[j % renkler.length])); }
        konf.instanceColor.needsUpdate = true; konf.visible = kvar = true;
      },
      kayma(id, x, z, r) { const q = kiz[kn++ % 3]; q.id = id; q.x = q.x1 = x; q.z = q.z1 = z; q.t = 0; q.o.material.color.set(r); q.o.visible = true; },
      halka(x, z, r) { const q = hal[hs++ % 3]; q.t = 0; q.r = r; q.o.position.set(x, .018, z); q.o.visible = true; },
      /* vx vz: tozun savrulduğu yön; b: büyüklük (m) */
      toz(x, z, vx, vz, b, r, n) { renk.set(r).convertLinearToSRGB(); const g = this.gece ? .72 : 1; for (let j = 0; j < n; j++) { const q = tz[ts]; ts = (ts + 1) % NT; q.t = 0; q.d = rr(.26, .5); q.x = x + rr(-.09, .09); q.y = .05; q.z = z + rr(-.09, .09); q.vx = vx + rr(-.5, .5); q.vz = vz + rr(-.5, .5); q.vy = rr(.06, .3); q.b = b * rr(.7, 1.15); q.r = renk.r * g; q.g = renk.g * g; q.m = renk.b * g; } tzM.visible = tvar = true; },
      parla(x, y, z, b, d) { const q = par[ps++ % 4]; q.t = 0; q.b = b; q.d = d || .16; q.s.position.set(x, y, z); q.s.material.rotation = rr(0, 3); q.s.visible = true; },
      temizle() { for (const q of kiz) { q.t = 9; q.o.visible = false; } for (const q of kt) q.t = 9; for (const q of nt) q.t = 9; for (const q of par) { q.t = 9; q.s.visible = false; } for (const q of hal) { q.t = 9; q.o.visible = false; } for (const q of tz) q.t = 9; tzM.visible = tvar = false; konf.visible = kvar = false; },
      adim(dt, kam) {
        for (const q of kiz) if (q.o.visible && (q.t += dt) > 1.2) q.o.visible = false;
        for (const q of par) if (q.s.visible) { q.t += dt; const u = q.t / q.d; if (u >= 1) q.s.visible = false; else { q.s.scale.setScalar(q.b * (.45 + .75 * Math.sqrt(u))); q.s.material.opacity = .95 * (1 - u * u); } }
        for (const q of hal) if (q.o.visible) { q.t += dt; const u = q.t / .3; if (u >= 1) q.o.visible = false; else { q.o.scale.setScalar(q.r * (.25 + .75 * Math.sqrt(u))); q.o.material.opacity = .75 * (1 - u); } }
        if (tvar) { tvar = false; tz.forEach((q, i) => { if (q.t < q.d) { tvar = true; q.t += dt; const s = Math.exp(-3.2 * dt); q.vx *= s; q.vz *= s; q.vy *= s; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; } const u = Math.min(1, q.t / q.d); tA.setXYZW(i, q.x || 0, q.y || 0, q.z || 0, u >= 1 ? 0 : q.b * (.4 + .6 * Math.sqrt(u))); tR.setXYZW(i, q.r || 0, q.g || 0, q.m || 0, .5 * (1 - u) * (1 - u * .4)); }); tA.needsUpdate = tR.needsUpdate = true; tzM.visible = tvar; }
        if (nvar) { nvar = false; nt.forEach((n, i) => { if (n.t < n.d) { nvar = true; n.t += dt; const s = Math.exp(-1.5 * dt); n.vx *= s; n.vz *= s; n.vy = n.vy * s + .12 * dt; n.x += n.vx * dt; n.y += n.vy * dt; n.z += n.vz * dt; } const u = Math.min(1, n.t / n.d); nA.setXYZW(i, n.x, n.y, n.z, (.05 + .24 * u) * n.r); nO.setX(i, u >= 1 ? 0 : this.soguk * n.o * Math.min(1, u * 4) * (1 - u) * (1 - u)); }); nA.needsUpdate = nO.needsUpdate = true; nef.visible = nvar; }
        if (!kvar) return; kvar = false; kt.forEach((q, i) => {
          if (q.t < q.d) { kvar = true; q.t += dt; const s = Math.exp(-1.7 * dt); q.vx *= s; q.vz *= s; q.vy = Math.max(q.vy * s - 6.5 * dt, -1.5); if (q.y > .03) { q.x += (q.vx + Math.sin(q.t * 4 + q.f) * .35) * dt; q.y = Math.max(.03, q.y + q.vy * dt); q.z += q.vz * dt; q.f += q.w * dt; } }
          const u = q.t >= q.d ? 0 : Math.min(1, (q.d - q.t) * 2.5) * (kam ? Math.max(0, Math.min(1, (Math.hypot(q.x - kam.x, q.y - kam.y, q.z - kam.z) - 1.3) / 1.5)) : 1), yer = q.y <= .03; M.compose(P.set(q.x || 0, q.y || 0, q.z || 0), Q.setFromEuler(yer ? E.set(-PI / 2, 0, q.f) : E.set(q.f * 1.3, q.f, q.f * .7)), O.set(u, u, u)); konf.setMatrixAt(i, M);
        }); konf.instanceMatrix.needsUpdate = true; if (!kvar) konf.visible = false;
      }
    };
  };
})(window);
