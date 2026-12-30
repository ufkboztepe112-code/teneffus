/* Top fiziği: hava direnci, Magnus (falso), sekme, yuvarlanma, direk ve file. Birimler metre / saniye. */
(function (root) {
  'use strict';
  const SAHA = { L: 40, W: 22, hx: 20, hz: 11, goalW: 3.4, goalH: 2.15, goalD: 1.25, boxD: 7, boxZ: 6.5, pen: 6.5, fx: 24.6, fz: 14.2, bz: 11.5 };   // bz: kenar bariyeri (taç yok, top bariyerden döner)
  const R = 0.12, G = 9.81;
  const DRAG = 0.0135, MAG = 0.0056;       // 430 g, 22 cm top için
  const MU = 0.55, REST = 0.62, ROLL = 0.62;
  const KURU = { mu: MU, rest: REST, roll: ROLL, su: [] };                       // zemin: top.zem ile değişir (yağmur, kar, çamur)
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  function newBall() {
    return { x: 0, y: R, z: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, inNet: 0, agda: false };
  }
  // verilen nokta hangi su birikintisinin / çamurun içinde?
  function birikinti(z, x, y) { for (const q of z.su) { const a = (x - q.x) / q.a, b = (y - q.z) / q.b; if (a * a + b * b < 1) return q; } return null; }
  function air(b, dt) {
    const v = Math.hypot(b.vx, b.vy, b.vz), k = DRAG * v;
    const ax = -k * b.vx + MAG * (b.wy * b.vz - b.wz * b.vy);
    const ay = -k * b.vy + MAG * (b.wz * b.vx - b.wx * b.vz) - G;
    const az = -k * b.vz + MAG * (b.wx * b.vy - b.wy * b.vx);
    b.vx += ax * dt; b.vy += ay * dt; b.vz += az * dt;
    const s = 1 - .25 * dt; b.wx *= s; b.wy *= s; b.wz *= s;
  }
  // zemin: kayma sürtünmesi topun dönüşüyle hızını birbirine bağlar
  function ground(b, dt, ev) {
    if (b.y > R) return;
    b.y = R; const Z = b.zem || KURU, q = Z.su.length ? birikinti(Z, b.x, b.z) : null, rest = Z.rest * (q ? .45 : 1), roll = q ? q.roll : Z.roll;
    if (q !== (b.suda || null)) { b.suda = q; if (q && ev && Math.hypot(b.vx, b.vy, b.vz) > 2) ev.push({ type: 'su', tur: q.tur, v: Math.hypot(b.vx, b.vy, b.vz), x: b.x, z: b.z }); }
    let jMax;
    if (b.vy < -0.7) {
      const vin = -b.vy; b.vy = vin * rest * (1 - clamp((vin - 6) * .02, 0, .15));
      jMax = Z.mu * (1 + rest) * vin;
      if (ev && vin > 1) ev.push({ type: 'bounce', v: vin, x: b.x, z: b.z });
    } else { b.vy = 0; jMax = Z.mu * G * dt; }
    const ux = b.vx + R * b.wz, uz = b.vz - R * b.wx, u = Math.hypot(ux, uz);
    if (u > 1e-4) {
      const j = Math.min(jMax, u * .4), jx = -ux / u * j, jz = -uz / u * j;
      b.vx += jx; b.vz += jz;
      b.wx += -1.5 * jz / R; b.wz += 1.5 * jx / R;
    }
    if (b.vy === 0) {
      const v = Math.hypot(b.vx, b.vz);
      if (v > 1e-4) {
        const s = Math.max(0, 1 - roll * dt / v);
        b.vx *= s; b.vz *= s; b.wx *= s; b.wz *= s;
      }
      b.wy *= 1 - 1.5 * dt;
    }
  }
  function hitSeg(b, ax, ay, az, bx, by, bz, rad, ev) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, L2 = dx * dx + dy * dy + dz * dz;
    const t = clamp(((b.x - ax) * dx + (b.y - ay) * dy + (b.z - az) * dz) / L2, 0, 1);
    let nx = b.x - ax - dx * t, ny = b.y - ay - dy * t, nz = b.z - az - dz * t;
    const d = Math.hypot(nx, ny, nz), min = R + rad;
    if (d >= min || d < 1e-6) return false;
    nx /= d; ny /= d; nz /= d;
    b.x += nx * (min - d); b.y += ny * (min - d); b.z += nz * (min - d);
    const vn = b.vx * nx + b.vy * ny + b.vz * nz;
    if (vn < 0) {
      const j = -vn * 1.72; b.vx += nx * j; b.vy += ny * j; b.vz += nz * j;
      b.wx *= .5; b.wy *= .5; b.wz *= .5;
      if (ev && -vn > 1) ev.push({ type: 'post', v: -vn, x: b.x, y: b.y, z: b.z });
    }
    return true;
  }
  /* Topun bir yüzeye çarpması. n: yüzeyin dışa bakan birim dikmesi, e: geri verme, f: yüzey boyunca kayıp, u: yüzeyin hızı, J: yüzeyin verebileceği en çok hız değişimi (parmak ucu, gevşek ayak). Çarpma hızını döndürür. */
  function sektir(b, nx, ny, nz, e, f, ux, uy, uz, J) {
    const x = b.vx - (ux || 0), y = b.vy - (uy || 0), z = b.vz - (uz || 0), vn = x * nx + y * ny + z * nz; if (vn >= 0) return 0;
    const j = Math.min(J || 99, -vn * (1 + e)) + vn, k = 1 - f;
    b.vx = (ux || 0) + (x - vn * nx) * k + nx * j; b.vy = (uy || 0) + (y - vn * ny) * k + ny * j; b.vz = (uz || 0) + (z - vn * nz) * k + nz * j; b.wx *= .3; b.wy *= .3; b.wz *= .3;
    return -vn;
  }
  /* Bacak ya da gövde gibi dik bir silindire değen topun temas yönü: geliş çizgisi eksenin ne kadar yanından geçiyorsa top o kadar yana seker. x, z: eksenden topa; vx, vz: topun eksene göre hızı. [nx, nz, kayıklık -1..1] */
  function yuzey(x, z, vx, vz, r) {
    const v = Math.hypot(vx, vz); if (v < .5) { const l = Math.hypot(x, z) || 1; return [x / l, z / l, 0]; }
    const dx = vx / v, dz = vz / v, s = clamp((z * dx - x * dz) / r, -.96, .96), c = Math.sqrt(1 - s * s); return [-dx * c - dz * s, -dz * c + dx * s, s];
  }
  const YAY = 250, SON = 27;                      // filenin esnekliği ve sönümü (geri dönüşte ipler gevşektir)
  const netDepth = y => SAHA.goalD - .55 * clamp(y / SAHA.goalH, 0, 1);

  function goalFrame(b, s, ev, dt) {                 // s: +1 sağ kale, -1 sol kale
    const gx = SAHA.hx * s, h = SAHA.goalW / 2, H = SAHA.goalH;
    if (Math.abs(b.x - gx) > 2.2 || Math.abs(b.z) > h + 1 || b.y > H + 1) return;
    hitSeg(b, gx, 0, -h, gx, H, -h, .05, ev);
    hitSeg(b, gx, 0, h, gx, H, h, .05, ev);
    hitSeg(b, gx, H, -h, gx, H, h, .05, ev);
    const d = (b.x - gx) * s;                    // çizgiden içeri derinlik
    if (b.inNet === s) {
      // file yay gibi esner: top gömülür, yavaşlar, geri bırakılınca aşağı düşer
      const zs = Math.sign(b.z) || 1, px = d - netDepth(b.y) + R, pz = Math.abs(b.z) - h + R, py = b.y - H + R, it = (x, v) => v + Math.min(0, -(YAY * (v < 0 ? .25 : 1) * x + SON * v)) * dt, su = 1 - 7 * dt; let hit = 0;
      if (px > 0) { hit = b.vx * s; b.vx = it(px, b.vx * s) * s; b.vy *= su; b.vz *= su; }
      if (pz > 0) { hit = Math.max(hit, b.vz * zs); b.vz = it(pz, b.vz * zs) * zs; b.vx *= su; b.vy *= su; }
      if (py > 0) { hit = Math.max(hit, b.vy); b.vy = it(py, b.vy); b.vx *= su; b.vz *= su; }
      if (d < R) { b.x = gx + s * R; if (b.vx * s < 0) b.vx = 0; }
      const ag = px > 0 || pz > 0 || py > 0, ilk = ag && !b.agda; b.agda = ag;
      if (ilk && hit > 2 && ev) ev.push({ type: 'net', v: hit, x: b.x, y: b.y, z: b.z, s });
    } else if (d > 0 && d <= R + .1 && Math.abs(b.z) < h && b.y < H) {
      // ağızdan giriyor, çizgiyi geçince gol sayılacak
    } else if (d > 0 && d < netDepth(b.y) + R && Math.abs(b.z) < h + R && b.y < H + R) {
      // dışarıdan fileye çarpma
      const px = netDepth(b.y) + R - d, pz = h + R - Math.abs(b.z), py = H + R - b.y;
      let hit = 0;
      if (pz <= px && pz <= py) { hit = Math.abs(b.vz); b.z = Math.sign(b.z) * (h + R); if (b.vz * b.z < 0) b.vz *= -.15; b.vx *= .7; }
      else if (py < px) { hit = Math.abs(b.vy); b.y = H + R; if (b.vy < 0) b.vy *= -.2; }
      else { hit = Math.abs(b.vx); b.x = gx + s * (netDepth(b.y) + R); if (b.vx * s < 0) b.vx *= -.15; }
      if (hit > 2 && ev) ev.push({ type: 'net', v: hit * .6, x: b.x, y: b.y, z: b.z, s });
    }
  }
  // kenar bariyeri: uzak kenarda 80, yakın kenarda 20 cm'lik tahta; üstü file. Tahta topu canlı, file yumuşak geri çevirir
  const tahtada = b => b.y < (b.z > 0 ? .2 : .8) + R;
  function yandan(b) { const k = tahtada(b); b.vz *= k ? -.58 : -.3; b.vx *= k ? .88 : .8; b.wy *= .5; }
  function fence(b, ev) {
    const X = SAHA.fx - R, Z = SAHA.bz - R;
    let hit = 0, yan = false;
    if (Math.abs(b.x) > X) { hit = Math.abs(b.vx); b.x = Math.sign(b.x) * X; if (b.vx * b.x > 0) { b.vx *= -.45; b.vz *= .8; } }
    if (Math.abs(b.z) > Z) { hit = Math.max(hit, Math.abs(b.vz)); yan = true; b.z = Math.sign(b.z) * Z; if (b.vz * b.z > 0) yandan(b); }
    if (hit > 2 && ev) ev.push({ type: yan && tahtada(b) ? 'bariyer' : 'fence', yan, v: hit, x: b.x, y: b.y, z: b.z });
  }
  /* Bir fizik adımı. Gol olursa +1/-1 (kale yönü) döner. */
  function stepBall(b, dt, ev, noAir) {
    const v = Math.hypot(b.vx, b.vy, b.vz), n = Math.max(1, Math.ceil(v * dt / .06)), h = dt / n;
    let goal = 0;
    for (let i = 0; i < n; i++) {
      if (!noAir) air(b, h); else b.vy -= G * h;
      const ox = b.x;
      b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h;
      if (noAir) { if (b.y < R) { b.y = R; b.vy = b.vy < -1.5 ? -b.vy * .35 : 0; } } else ground(b, h, ev);
      const s = Math.sign(b.x), line = SAHA.hx + R;
      if (!b.inNet && Math.abs(b.x) >= line && Math.abs(ox) < line + .3 && Math.abs(b.z) < SAHA.goalW / 2 && b.y < SAHA.goalH && b.vx * s > 0) {
        b.inNet = s; goal = s;
      }
      goalFrame(b, 1, ev, h); goalFrame(b, -1, ev, h);
      fence(b, ev);
    }
    return goal;
  }
  // çarpışmasız tahmin (kaleci ve koşu hesapları için)
  function predict(b, T, step) {
    const c = Object.assign({}, b), out = [], n = 4;
    for (let t = step; t <= T + 1e-6; t += step) {
      for (let i = 0; i < n; i++) {
        const h = step / n;
        air(c, h); c.x += c.vx * h; c.y += c.vy * h; c.z += c.vz * h; ground(c, h); if (Math.abs(c.z) > SAHA.bz - R) { c.z = Math.sign(c.z) * (SAHA.bz - R); if (c.vz * c.z > 0) yandan(c); }
      }
      out.push({ x: c.x, y: c.y, z: c.z, t });
    }
    return out;
  }
  // T saniyede hedefe varacak ilk hızı bulur (direnç ve falso dahil)
  function solve(from, to, T, spin) {
    let vx = (to.x - from.x) / T, vz = (to.z - from.z) / T, vy = (to.y - from.y) / T + .5 * G * T;
    const n = Math.max(8, Math.ceil(T * 90)), h = T / n;
    for (let k = 0; k < 6; k++) {
      const c = { x: from.x, y: from.y, z: from.z, vx, vy, vz, wx: spin.x, wy: spin.y, wz: spin.z };
      for (let i = 0; i < n; i++) { air(c, h); c.x += c.vx * h; c.y += c.vy * h; c.z += c.vz * h; }
      vx -= (c.x - to.x) / T; vy -= (c.y - to.y) / T; vz -= (c.z - to.z) / T;
    }
    return { vx, vy, vz };
  }
  // yerden pasın d metre sonra va hızıyla varması için çıkış hızı
  function rollSpeed(d, va, roll = ROLL) {
    let v = va;
    for (let s = 0; s < d; s += .25) v += (roll + DRAG * v * v) / v * .25;
    return v;
  }
  root.FIZIK = { SAHA, R, G, newBall, stepBall, predict, solve, rollSpeed, birikinti, clamp, sektir, yuzey };
})(typeof window !== 'undefined' ? window : globalThis);
