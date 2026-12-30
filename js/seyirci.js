/* Tribün kalabalığı: oyuncu modellerinden sadeleştirilmiş, oturan ve coşan iki duruşu birden taşıyan seyirciler.
   Her tip tek seferde çizilir (InstancedMesh); hareketin tamamı ekran kartında hesaplanır. */
(function (root) {
  'use strict';
  const T = root.THREE, PI = Math.PI, hazir = {}, IZ = [.05, .042, .055, .055, .06, .06, .07, .07, .02, .016, .016, .016, .016];
  /* Modeli dört duruşta dondurur (oturan, coşan, ayakta, elleri başında), yakın köşeleri birleştirir. */
  function pisir(k, kaba) {
    const ad = k.stil + k.yuz + kaba; if (hazir[ad]) return hazir[ad];
    const K = new root.Karakter({ ten: '#fff', sac: '#fff', forma: '#fff', sort: '#fff', corap: '#fff', uniforma: true, tohum: .5, ...k }, false), g = K.mesh.geometry, n = g.attributes.position.count, bp = g.attributes.position, bo = g.attributes.aBoya, V = new T.Vector3();
    const durus = (c, mod = 1, hb = 0) => { K.first = true; K.zip = 0; K.fan(mod, c, .3, 1, 0, 0, 0, PI / 2, 0, hb); K.tilt.position.y = c ? 0 : K.tilt.position.y; K.root.updateMatrixWorld(true); K.mesh.skeleton.update(); const o = new Float32Array(n * 3); for (let i = 0; i < n; i++) { K.mesh.getVertexPosition(i, V).applyMatrix4(K.mesh.matrixWorld); o[i * 3] = V.x; o[i * 3 + 1] = V.y; o[i * 3 + 2] = V.z; } return o; };
    const D = [durus(0), durus(3), durus(0, 0), durus(0, 0, 1)], ku = new Map(), no = new Int32Array(n), S = [];
    for (let i = 0; i < n; i++) {
      const p = Math.round(bo.getX(i) * 255), q = IZ[Math.min(p, 12)] * kaba, key = p + '_' + Math.round(bp.getX(i) / q) + '_' + Math.round(bp.getY(i) / q) + '_' + Math.round(bp.getZ(i) / q); let j = ku.get(key); if (j === undefined) { ku.set(key, j = S.length); S.push(new Array(15).fill(0)); S[j][0] = p; }
      no[i] = j; const s = S[j]; s[1]++; D.forEach((d, e) => { for (let t = 0; t < 3; t++) s[2 + e * 3 + t] += d[i * 3 + t]; }); s[14] += bo.getY(i);
    }
    const ix = [], x = g.index, var_ = new Set(); for (let i = 0; i < x.count; i += 3) { const a = no[x.getX(i)], b = no[x.getX(i + 1)], c = no[x.getX(i + 2)]; if (a === b || b === c || a === c) continue; const key = [a, b, c].sort((u, v) => u - v).join(); if (var_.has(key)) continue; var_.add(key); ix.push(a, b, c); }
    const f = (j, m) => Float32Array.from(S.flatMap(s => Array.from({ length: m }, (_, t) => s[j + t] / s[1]))), ge = new T.InstancedBufferGeometry();
    ge.setAttribute('position', new T.BufferAttribute(f(2, 3), 3)); ge.setAttribute('aUst', new T.BufferAttribute(f(5, 3), 3)); ge.setAttribute('aAyak', new T.BufferAttribute(f(8, 3), 3)); ge.setAttribute('aBas', new T.BufferAttribute(f(11, 3), 3)); ge.setAttribute('aBoya', new T.BufferAttribute(Float32Array.from(S.flatMap(s => [s[0], s[14] / s[1]])), 2)); ge.setIndex(ix); ge.computeVertexNormals(); K.birak(); ge.userData.ucgen = ix.length / 3; return hazir[ad] = ge;
  }
  /* yerler: [{x, y, z, h, yan, tip, ten, sac, ust}]; u: { zaman } ortak saat. Dönen: { kosku: Vector2 } */
  root.seyirciKur = function (scene, yerler, zaman, sade, kaba) {
    const kosku = { value: new T.Vector2() }, uzgun = { value: new T.Vector2() }, ayak = { value: new T.Vector2() }, dalga = { value: new T.Vector2(0, 99) },      // dalga: x başlangıç ucu, y geçen süre; coşku 0,8 saniyede öbür uca varır
      m = new T.MeshLambertMaterial({ color: '#fff' });
    m.onBeforeCompile = s => {
      s.uniforms.zaman = zaman; s.uniforms.kosku = kosku; s.uniforms.dalga = dalga; s.uniforms.sade = sade; s.uniforms.uzgun = uzgun; s.uniforms.ayak = ayak;
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec3 aUst, aAyak, aBas, iTen, iSac, iForma; attribute vec2 aBoya; attribute vec3 iYan; uniform float zaman; uniform vec2 kosku, dalga, uzgun, ayak; varying vec3 vRk;`)
        .replace('#include <begin_vertex>', `
        float cs = (iYan.x < .5 ? kosku.x : kosku.y) * smoothstep(0., .3, dalga.y - abs(instanceMatrix[3].x - dalga.x) / 45.), w = smoothstep(0., 1., clamp(cs * 1.7 - iYan.y * .6, 0., 1.)); float ka = smoothstep(0., 1., clamp((iYan.x < .5 ? ayak.x : ayak.y) * 1.8 - iYan.y * .8, 0., 1.)) * step(.2, iYan.y), uz = iYan.x < .5 ? uzgun.x : uzgun.y, bs = smoothstep(.1, .8, uz) * step(.35, fract(iYan.y * 7.3));      // hücumda çoğu ayağa kalkar; gol kaçınca üçte ikisi ellerini başına götürür
        vec3 transformed = mix(mix(mix(position, aAyak, ka), aBas, bs), aUst, w);
        float yk = max(0., transformed.y - .6); uz *= 1. - w; transformed.z += .12 * uz * yk; transformed.y -= .06 * uz * yk; transformed.x += sin(zaman * 1.2 + iYan.y * 40.) * .035 * yk * (1. - w) + sin(zaman * 8. + iYan.y * 30.) * .16 * w * max(0., yk - .7); transformed.z += sin(zaman * .9 + iYan.y * 23.) * .025 * yk * (1. - w);
        transformed.y += w * abs(sin(zaman * (5.4 + iYan.y) + iYan.y * 19.)) * .24;
        int pr = int(aBoya.x + .5); vec3 rk = pr == 0 ? iTen : pr == 1 ? iSac : pr <= 3 ? iForma : pr == 4 ? vec3(.024, .03, .055) : pr == 5 ? vec3(.02) : pr <= 8 ? vec3(.02, .02, .024) : pr == 9 ? vec3(.9) : pr <= 13 ? vec3(.02) : iSac * .7;
        vRk = rk * mix(1., aBoya.y, .8);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRk; uniform float sade;').replace('#include <color_fragment>', 'diffuseColor.rgb = mix(vRk, vec3(dot(vRk, vec3(.3, .59, .11))), .16 * sade) * (1. - .12 * sade);');
    };
    const BY = yerler.filter((_, i) => i % 9 === 4), bay = new Set(BY), sirasi = q => bay.has(q) ? -2 : Math.sin(q.x * 91.7 + q.z * 37.3);      // bayrak taşıyanlar önce: düşük kalitede her yerden seyrelir, bayraklar sahipsiz kalmaz
    m.customProgramCacheKey = () => 'seyirci'; const L = [], M = new T.Matrix4(), Q = new T.Quaternion(), Y = new T.Vector3(0, 1, 0), c = new T.Color();
    for (const tip of new Set(yerler.map(q => q.tip))) {
      const y = yerler.filter(q => q.tip === tip).sort((a, b) => sirasi(a) - sirasi(b)), [stil, yuz] = tip.split('/'), ge = pisir({ stil, yuz }, kaba || 1).clone(), o = new T.InstancedMesh(ge, m, y.length), R = { iTen: 'ten', iSac: 'sac', iForma: 'ust' };
      for (const a in R) ge.setAttribute(a, new T.InstancedBufferAttribute(Float32Array.from(y.flatMap(q => c.set(q[R[a]]).toArray())), 3)); ge.setAttribute('iYan', new T.InstancedBufferAttribute(Float32Array.from(y.flatMap(q => [q.yan, Math.random(), 0])), 3));
      y.forEach((q, i) => o.setMatrixAt(i, M.compose(new T.Vector3(q.x, q.y, q.z), Q.setFromAxisAngle(Y, q.h || 0), new T.Vector3(q.s, q.s, q.s)))); o.frustumCulled = false; o.userData.tip = tip; o.userData.y = y; scene.add(o); L.push(o);
    }
    /* taraftar bayrakları: takım renginde, golde yükselip hızlı sallanır */
    const NB = BY.length, bg = new T.PlaneGeometry(.62, .42, 8, 1).translate(.33, 1.86, 0), bm = new T.MeshLambertMaterial({ side: T.DoubleSide }), sg = new T.CylinderGeometry(.012, .012, 1.15, 5).translate(0, 1.52, 0), sm = new T.MeshLambertMaterial({ color: '#d9c7a0' });
    const sal = m => { m.onBeforeCompile = s => { s.uniforms.zaman = zaman; s.uniforms.kosku = kosku; s.uniforms.dalga = dalga; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 iB; uniform float zaman; uniform vec2 kosku, dalga;').replace('#include <begin_vertex>', `vec3 transformed = position; { float c = (iB.x < .5 ? kosku.x : kosku.y) * smoothstep(0., .3, dalga.y - abs(instanceMatrix[3].x - dalga.x) / 45.), w = smoothstep(0., .6, c), a = sin(zaman * mix(1.6, 7., w) + iB.y * 20.) * mix(.16, .55, w), r = max(0., transformed.x); transformed.z += sin(transformed.x * 9. - zaman * mix(4., 11., w) + iB.y * 9.) * .07 * r / .6; vec2 q = vec2(transformed.x, transformed.y - 1.); transformed.xy = vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a)) + vec2(0., 1. + w * .3); }`); }; m.customProgramCacheKey = () => 'taraftar'; return m; };
    const bz = [], iB = new T.InstancedBufferAttribute(Float32Array.from(BY.flatMap(q => [q.yan, Math.random()])), 2); for (const [g, mt] of [[bg, sal(bm)], [sg, sal(sm)]]) { g.setAttribute('iB', iB); const o = new T.InstancedMesh(g, mt, Math.max(1, NB)); BY.forEach((q, i) => o.setMatrixAt(i, M.compose(new T.Vector3(q.x + .26, q.y - .1, q.z + .16), Q.identity(), new T.Vector3(1, 1, 1)))); o.frustumCulled = false; o.visible = NB > 0; scene.add(o); bz.push(o); }
    return { ayak: ayak.value, kosku: kosku.value, uzgun: uzgun.value, dalga: dalga.value, liste: L, pay(k) { for (const o of L) { const n = o.instanceMatrix.count, b = [...BY].filter(q => q.tip === o.userData.tip).length; o.count = Math.max(b, Math.ceil(n * k)); } }, takim(a, b) {      // seyircilerin çoğu tuttuğu takımın renginde
      for (const o of L) { const f = o.geometry.attributes.iForma; o.userData.y.forEach((q, i) => { const d = q.yan ? b : a, z = Math.abs(Math.sin(q.x * 47.3 + q.z * 11.1) * 99) % 1; c.set(z < .52 ? d.forma : z < .7 ? d.forma2 : q.ust); f.setXYZ(i, c.r, c.g, c.b); }); f.needsUpdate = true; }
      BY.forEach((q, i) => bz[0].setColorAt(i, c.set((q.yan ? b : a)[i % 3 === 2 ? 'forma2' : 'forma']))); if (bz[0].instanceColor) bz[0].instanceColor.needsUpdate = true; } };
  };
})(window);
