/* Maç görüntüsünün grafikten bağımsız hesapları: kameranın yakınlığı, nişan çizgisi, havadaki topun düşeceği yer. Oyunun kuralını etkilemez. */
(function (root) {
  'use strict';
  const { SAHA: F, clamp } = root.FIZIK, hyp = Math.hypot;
  /* Canlı kamera: 0 uzak, 1 yakın. Kale önünde ve ikili mücadelede yaklaşır; uzun topta uzaklaşır.
     bx: kameranın baktığı x. Yönettiğin oyuncu, topu süren ve pası alacak olan hep ekranda kalır. */
  function yakin(m, bx) {
    const b = m.ball, o = m.owner, r = m.state === 'restart' && m.restart, on = clamp((Math.abs(b.x) - 7) / 7, 0, 1);
    let y = r ? { corner: .5, freekick: .45, goalkick: .1 }[r.kind] || .35 : .45 + .35 * on;
    if (!r && o) y += .25 * clamp((3.2 - m.nearestOpp(o).d) / 2, 0, 1);
    else if (!r && !(m.shotBy && m.time - m.shotBy.t < 1.6)) y -= (.5 * clamp((hyp(b.vx, b.vz) - 11) / 7, 0, 1) + .4 * clamp((b.y - 1.1) / 2, 0, 1)) * (1 - .6 * on);
    let uz = 0; for (const q of [m.ctrl, o, m.passTo]) if (q && !q.yok) uz = Math.max(uz, Math.abs(q.x - bx));
    return clamp(Math.min(y, 1 - (uz - 6.2) / 3.4), 0, 1);
  }
  /* Tuşa basılıyken vuruşun gideceği yön: { tur: 'sut' | 'orta' | 'pas', x0, z0, x1, z1, h: havadan giderse tepe yüksekliği, p: güç }.
     Vuruştaki sapma burada yoktur; penaltıda köşe belli olmasın diye çizilmez. */
  function nisan(m) {
    const c = m.charge, p = m.ctrl; if (!c || !p || c.t < .05 || p.act && p.act.kind) return null;
    const r = m.state === 'restart' && m.restart.taker === p; if (m.owner !== p && !r || r && m.restart.kind === 'penalty') return null;
    const b = m.ball, i = m.inp, l = hyp(i.x, i.z), g = c.p || 0; let a = l > .25 ? i : c.aim && m.time - c.aT < .2 ? c.aim : { x: Math.cos(p.h), z: Math.sin(p.h) }; { const n = hyp(a.x, a.z) || 1; a = { x: a.x / n, z: a.z / n }; }
    const kind = c.k === 'shoot' ? r && p.r === 0 ? 'lob' : 'shot' : c.k, S = (tur, x, z, h) => ({ tur, x0: b.x, z0: b.z, x1: x, z1: z, h, p: g });
    if (kind === 'shot') {
      const gx = m.gx(p.t), dir = m.teams[p.t].dir, dx = gx - b.x, w = F.goalW / 2;
      const tz = Math.abs(a.z) > .3 && a.x * dir > -.35 ? Math.sign(a.z) * (w - .34) * clamp(Math.abs(a.z) * 1.5, .5, 1) : clamp(b.z + a.z / Math.max(.3, Math.abs(a.x)) * Math.abs(dx), .45 - w, w - .45);
      const d = hyp(dx, tz - b.z) || 1, u = Math.min(1, (1.6 + 3.6 * g) / d); return S('sut', b.x + dx * u, b.z + (tz - b.z) * u, 0);
    }
    a = m.guvenli(p, a, g, kind); const lob = kind === 'lob', t = m.pickMate(p, a, g, kind); let x, z;
    const q = t && !lob && !r && m.pasCoz(p, t, kind, Math.max(.05, g)); if (q) { x = q.x; z = q.z; } else if (t) { const s = kind === 'thru' ? 3.2 * m.teams[p.t].dir : 0; x = t.x + t.vx * .45 + s; z = t.z + t.vz * .45; } else { const d = (lob ? 9 : 6) + 14 * g; x = b.x + a.x * d; z = b.z + a.z * d; }
    x = clamp(x, .8 - F.hx, F.hx - .8); z = clamp(z, .6 - F.hz, F.hz - .6); return S(lob ? 'orta' : 'pas', x, z, lob ? .9 + hyp(x - b.x, z - b.z) * .13 : 0);
  }
  /* Havadaki sahipsiz topun yere ineceği yer ve kalan süre; şutta ve alçak topta yoktur */
  function dusme(m) {
    if (m.owner || m.state !== 'play' || !m.path || m.shotBy && m.time - m.shotBy.t < 1.6) return null; const b = m.ball; if (b.y < 1 && b.vy < 4) return null;
    const e = m.path.find(q => q.y < .22); return e && e.t > .2 && Math.abs(e.x) < F.hx && Math.abs(e.z) < F.hz ? { x: e.x, z: e.z, t: e.t } : null;
  }
  /* Alçak kamerada (tekrar) topu ve ona en yakın oyuncuyu ayağından birlikte sığdırır. P: kamera, b: top, o: oyuncu [x, y, z], y: istenen bakış yüksekliği, f: istenen açı (derece).
     Dönen: { y: topun uzaklığındaki bakış yüksekliği, f } */
  function cerceve(P, b, o, y, f) {
    const D = q => Math.max(1, hyp(q[0] - P.x, q[2] - P.z)), db = D([b.x, 0, b.z]), aci = (h, d) => Math.atan2(h - P.y, d), ust = Math.max(aci(b.y + .3, db), aci(1.95 + o[1], D(o))), alt = Math.min(aci(b.y - .2, db), aci(-.1, D(o)));
    const g = clamp((ust - alt) / .84 * 180 / Math.PI, f, 58), pay = g * Math.PI / 180 * .42, a = alt + pay < ust - pay ? (alt + ust) / 2 : clamp(aci(y, db), ust - pay, alt + pay); return { y: P.y + Math.tan(a) * db, f: g };
  }
  /* Kamera ile h arasında duran oyuncu sayısı. L: [x, y, z, ..., vx (4), vz (5)] kayıtları, haric: sayılmayacak sıra */
  function engel(P, h, L, haric) { let n = 0; L.forEach((q, i) => { if (i !== haric && arada(P, h, q)) n++; }); return n; }
  function arada(P, h, q) { const dx = h.x - P.x, dz = h.z - P.z, l = dx * dx + dz * dz || 1, u = ((q[0] - P.x) * dx + (q[2] - P.z) * dz) / l; return u > -.1 && u < .82 && hyp(P.x + dx * u - q[0], P.z + dz * u - q[2]) < .72; }
  /* Kamera ile h arasında kalenin yan ya da arka filesi (veya direği) var mı? */
  function agda(P, h) {
    const W = F.goalW / 2, dx = h.x - P.x, dz = h.z - P.z; for (const s of [1, -1]) { for (const y of [1, -1]) { const u = (y * W - P.z) / (dz || 1e-9), x = (P.x + dx * u) * s; if (u > 0 && u < 1 && x > F.hx - .3 && x < F.hx + F.goalD + .2) return true; }
      const u = (s * (F.hx + F.goalD) - P.x) / (dx || 1e-9); if (u > 0 && u < 1 && Math.abs(P.z + dz * u) < W + .1) return true; }
    return false;
  }
  /* Merceğin dibindeki oyuncu çizilmez: çok yakınsa hep, biraz uzaktaysa yalnız görüşü kapatıyorsa */
  const mercekte = (P, h, q) => { const d = hyp(q[0] - P.x, q[2] - P.z); return d < 1.25 || d < 2.6 && arada(P, h, q); };
  /* İsimlerin görünürlüğü. Topun çevresi kalabalıkken yalnız yönettiğin, topu süren ve pası alacak oyuncunun adı kalır.
     onceki: bir önceki kareki kalabalık durumu (sınırda yanıp sönmesin diye) */
  function isimler(m, onceki) {
    const b = m.ball, R = onceki ? 5.4 : 4.4, d = m.players.map(p => p.yok ? 99 : hyp(p.x - b.x, p.z - b.z)), kal = d.filter(x => x < R).length >= 4;
    return { kal, u: m.players.map((p, i) => p === m.ctrl || p === m.owner || p === m.passTo ? 1 : kal && d[i] < R + .8 ? 0 : d[i] < 7 ? 1 : .5) };
  }
  root.GORUS = { yakin, nisan, dusme, cerceve, engel, agda, mercekte, isimler };
})(typeof window !== 'undefined' ? window : globalThis);
