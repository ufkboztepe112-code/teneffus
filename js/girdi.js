/* Klavye, oyun kolu ve dokunmatik girişi tek bir duruma toplar. */
(function (root) {
  'use strict';
  // K: basılı tuşlar, Y: son okumadan beri basılanlar (iki kare arasında basılıp bırakılan tuş kaybolmasın)
  const K = {}, Y = {}, EYLEM = ['pass', 'shoot', 'lob', 'thru', 'skill', 'sprint'], DEPAR = { ShiftLeft: 'sprint', ShiftRight: 'sprint', Space: 'sprint' };
  /* Tuş düzenleri. h: hücum, s: savunma (yoksa hücumla aynı); t: klavye, k: oyun kolu düğmesi. Tuşun işi basıldığı anda belli olur, bırakılana kadar değişmez. */
  const DUZEN = {
    klasik: { h: { t: { KeyS: 'pass', KeyD: 'shoot', KeyA: 'lob', KeyE: 'thru', KeyW: 'skill', ...DEPAR }, k: { 0: 'pass', 1: 'shoot', 2: 'lob', 3: 'thru', 5: 'skill', 7: 'sprint', 11: 'skill' } }, taktik: { t: 'KeyQ', k: 4 } },
    pes: { h: { t: { KeyS: 'pass', KeyD: 'shoot', KeyA: 'lob', KeyW: 'thru', KeyQ: 'skill', KeyE: 'sprint', ...DEPAR }, k: { 0: 'pass', 1: 'lob', 2: 'shoot', 3: 'thru', 4: 'skill', 5: 'sprint', 7: 'sprint', 11: 'skill' } },
      s: { t: { KeyS: 'shoot', KeyD: 'thru', KeyA: 'lob', KeyW: 'skill', KeyQ: 'pass', KeyE: 'sprint', ...DEPAR }, k: { 0: 'shoot', 1: 'lob', 2: 'thru', 3: 'skill', 4: 'pass', 5: 'sprint', 7: 'sprint' } }, taktik: { t: 'KeyT', k: 8 } }
  }, KOL = { 0: 'A', 1: 'B', 2: 'X', 3: 'Y', 4: 'LB', 5: 'RB', 7: 'RT', 8: 'View', 11: 'R3' };
  const st = { x: 0, z: 0, sprint: false, pass: false, shoot: false, lob: false, thru: false, skill: false, source: 'klavye' }, touch = { x: 0, z: 0, b: {}, y: {} }, G = { on: {}, fired: {}, is: {} }, L = {}; let D = null;      // L: maç işleyene kadar saklanan basışlar (hızlı ekranda her karede maç adımı olmaz)
  const GAME = new Set([...Object.keys(DUZEN.pes.h.t), 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
  root.addEventListener('keydown', e => { if (GIRDI.active && GAME.has(e.code)) e.preventDefault(); if (!e.repeat) { K[e.code] = Y[e.code] = harita().t[e.code] || 1; st.source = 'klavye'; GIRDI.onKey && GIRDI.onKey(e); } });
  root.addEventListener('keyup', e => { K[e.code] = 0; }); root.addEventListener('blur', () => { for (const k in K) K[k] = Y[k] = 0; });
  let kilit = false;
  const bas = k => K[k] || Y[k], harita = sav => { const D = DUZEN[GIRDI.duzen] || DUZEN.klasik; return (sav === undefined ? GIRDI.sav : sav) && D.s || D.h; };
  const GIRDI = root.GIRDI = {
    st, touch, depar: .92, active: false, duzen: 'klasik', sav: false,      // sav: tuşlar şu an savunma için mi (maç döngüsü yazar)
    DUZEN,
    // tuşların ekrandaki adları: { pass, shoot, lob, thru, skill, sprint, taktik }
    adlar(kol, sav) { const M = harita(!!sav)[kol ? 'k' : 't'], T = (DUZEN[GIRDI.duzen] || DUZEN.klasik).taktik, ad = c => kol ? KOL[c] : c.startsWith('Shift') ? 'Shift' : c.replace('Key', ''), A = { taktik: ad(kol ? T.k : T.t) }; for (const c in M) if (!A[M[c]]) A[M[c]] = ad(c); return A; },
    taktik(kod) { return kod === (DUZEN[GIRDI.duzen] || DUZEN.klasik).taktik.t; },
    onKey: null, onPad: null,
    bas(k) { touch.b[k] = touch.y[k] = true; }, cek(k) { touch.b[k] = false; },      // ekrandaki düğmeler; y: iki kare arasındaki kısa dokunuş
    birak() { kilit = true; },                                    // basılı eylem tuşları bırakılana kadar oyuna geçmez
    islendi() { for (const k in L) L[k] = false; D = null; },               // maç en az bir adım ilerledi: saklanan basışlar kullanıldı
    read() {
      const once = GIRDI.active;
      let x = (bas('ArrowRight') ? 1 : 0) - (bas('ArrowLeft') ? 1 : 0), z = (bas('ArrowDown') ? 1 : 0) - (bas('ArrowUp') ? 1 : 0); const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; }
      for (const k of EYLEM) st[k] = false; for (const c in K) { if (st[K[c]] === false) st[K[c]] = true; if (st[Y[c]] === false) st[Y[c]] = true; } for (const k in Y) Y[k] = 0;
      const pads = navigator.getGamepads ? navigator.getGamepads() : []; let pad = null; for (const p of pads) if (p && p.connected && p.mapping === 'standard') { pad = p; break; }
      if (pad) {
        let px = pad.axes[0], pz = pad.axes[1]; const b = i => pad.buttons[i] && pad.buttons[i].pressed; if (b(14)) px = -1; if (b(15)) px = 1; if (b(12)) pz = -1; if (b(13)) pz = 1;
        const m = Math.hypot(px, pz); if (m > .2) { const s = Math.min(1, (m - .2) / .7) / m; x = px * s; z = pz * s; st.source = 'kol'; }
        const H = harita().k; for (const i in KOL) { if (!b(+i)) G.is[i] = ''; else { if (!G.is[i]) G.is[i] = H[i] || '-'; if (G.is[i] in st) { st[G.is[i]] = true; st.source = 'kol'; } } }
        const Y = px < -.55 ? 'sol' : px > .55 ? 'sag' : pz < -.55 ? 'yukari' : pz > .55 ? 'asagi' : '', an = performance.now(), yeni = Y !== G.yon; if (yeni || an > G.yT) { G.yon = Y; G.yT = an + (yeni ? 380 : 130); if (Y && !GIRDI.active && GIRDI.onPad) GIRDI.onPad(Y); }      // menüde gezme: basılı tutunca yineler
        for (const [i, n] of [[9, 'start'], [0, 'ok'], [1, 'geri'], [(DUZEN[GIRDI.duzen] || DUZEN.klasik).taktik.k, 'taktik']]) { if (b(i) && !G.on[i]) GIRDI.onPad && GIRDI.onPad(n); G.on[i] = b(i); }
      }
      GIRDI.pad = pad;
      if (Math.hypot(touch.x, touch.z) > .15) { x = touch.x; z = touch.z; st.source = 'dokunma'; } for (const k in touch.b) { if (touch.b[k] || touch.y[k]) st[k] = true; touch.y[k] = false; } if (Math.hypot(touch.x, touch.z) > GIRDI.depar) st.sprint = true;
      const var_ = x || z;      // D: basışla aynı andaki yön de maç adımına kadar saklanır
      if (var_ && ['pass', 'shoot', 'lob', 'thru', 'skill'].some(k => st[k] && !L[k])) D = { x, z, e: 1 }; else if (var_ && !D) D = { x, z }; if (D && (D.e || !var_)) { x = D.x; z = D.z; }
      for (const k of EYLEM) st[k] = L[k] = !!(L[k] || st[k]);
      if (!once && GIRDI.active) kilit = true;                    // menüyü kapatan basış maçta pas olmasın
      if (kilit) { const E = ['pass', 'shoot', 'lob', 'thru', 'skill']; if (E.some(k => st[k])) for (const k of E) st[k] = L[k] = false; else kilit = false; }
      st.x = x; st.z = z; return st;
    },
    rumble(a, ms) { const p = GIRDI.pad, v = p && p.vibrationActuator; if (v && v.playEffect && st.source === 'kol') v.playEffect('dual-rumble', { duration: ms, strongMagnitude: a, weakMagnitude: a * .6 }).catch(() => { }); }
  };
})(window);
