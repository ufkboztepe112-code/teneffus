/* Top, düdük ve hava sesleri WebAudio ile üretilir; spiker js/spiker_ses.js, tribün js/tribun_ses.js içinden çalınır. */
(function (root) {
  'use strict';
  let ac, master, ort, trb, spk, saha, sv = { spk: 1, trb: 1, saha: 1 }, havaG, havaTur = '', havaS = [], crowdG, noise, cheerB = [], groanB = [], vol = .8;
  const now = () => ac.currentTime, rnd = Math.random;
  const coz = async k => ac.decodeAudioData(Uint8Array.from(atob(k), c => c.charCodeAt(0)).buffer);   // base64 mp3 -> ses
  // sonu başına yumuşakça karışır: döngüde ek yeri duyulmaz
  function dongu(b, x) {
    const sr = b.sampleRate, X = x * sr | 0, N = b.length - X, o = ac.createBuffer(b.numberOfChannels, N, sr);
    for (let c = 0; c < b.numberOfChannels; c++) { const a = b.getChannelData(c), d = o.getChannelData(c); d.set(a.subarray(0, N)); for (let i = 0; i < X; i++) { const k = i / X * Math.PI / 2; d[i] = a[i] * Math.sin(k) + a[N + i] * Math.cos(k); } } return o;
  }
  // son sınırlayıcı: .8'e kadar dokunmaz, üstünü yumuşatır; hoparlörde patlama olmaz
  function sinir() { const w = ac.createWaveShaper(), n = 4097, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1) * 2 - 1) * 4, a = Math.abs(x); c[i] = a < .8 ? x : Math.sign(x) * (.8 + .16 * Math.tanh((a - .8) / .16)); } w.curve = c; const g = ac.createGain(); g.gain.value = .25; g.connect(w); w.connect(ac.destination); return g; }
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const A = root.AudioContext || root.webkitAudioContext; if (!A) return; ac = new A(); master = ac.createGain(); master.gain.value = vol; const cp = ac.createDynamicsCompressor(); cp.threshold.value = -14; cp.ratio.value = 5; master.connect(cp); cp.connect(sinir());
    trb = ac.createGain(); trb.connect(master); saha = ac.createGain(); saha.connect(master); ort = ac.createGain(); ort.connect(trb); spk = ac.createGain(); spk.connect(master); seviye(); havaG = ac.createGain(); havaG.connect(ort); hava(havaTur);   // ort: tribün ve hava, spiker konuşurken kısılır
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1;
    crowdG = ac.createGain(); crowdG.gain.value = .07; crowdG.connect(ort); const T = root.TRIBUN_SES || {}, al = k => coz(T[k]).then(b => b, () => null);
    al('ugultu').then(u => { if (!u) return; const amb = dongu(u, 1.2); for (const [r, g] of [[1, .8], [.93, .6]]) { const c = ac.createBufferSource(), v = ac.createGain(); c.buffer = amb; c.loop = true; c.playbackRate.value = r; v.gain.value = g; c.connect(v); v.connect(crowdG); c.start(0, r < 1 ? 6 : 0); } });   // iki hız: tekrar fark edilmez
    Promise.all([al('sevinc1'), al('sevinc2')]).then(L => cheerB = L.filter(Boolean)); Promise.all([al('ah1'), al('ah2')]).then(L => groanB = L.filter(Boolean));
  }
  // ayrı ayrı kısılabilen üç grup: spiker, tribün ve hava, saha
  function seviye() { if (!ac) return; spk.gain.value = 1.15 * sv.spk; trb.gain.value = sv.trb; saha.gain.value = sv.saha; }
  function env(g, a, peak, d) { const t = now(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
  function tone(type, f0, f1, d, g, a = .002, dl = 0) { const o = ac.createOscillator(), v = ac.createGain(), t = now() + dl; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); v.gain.setValueAtTime(.0001, t); v.gain.linearRampToValueAtTime(g, t + a); v.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(v); v.connect(saha); o.start(t); o.stop(t + d + .05); }
  function burst(type, f, q, d, g, a = .001) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = noise; b.type = type; b.frequency.value = f; b.Q.value = q; env(v, a, g, d); s.connect(b); b.connect(v); v.connect(saha); s.start(now(), rnd() * 1.5); s.stop(now() + a + d + .05); }
  /* Spiker: L = base64 mp3 listesi, art arda çalınır; toplam süreyi (sn) döndürür. null: sustur */
  const cozuk = new Map(); let spkN = [], spkNo = 0;
  function spiker(L) {
    const no = ++spkNo, kesik = spkN.some(n => n.son > now()) ? .14 : .01; for (const n of spkN) try { n.g.gain.setTargetAtTime(0, now(), .035); n.s.stop(now() + .2); } catch (e) { } spkN = []; if (!ac || ac.state !== 'running') return 0; if (!sv.spk) L = null; ort.gain.setTargetAtTime(L ? .5 : 1, now(), .12); if (!L) return 0;
    L = L.filter(Boolean); if (!L.length) return 0; const sn = L.reduce((a, b) => a + b.length * .75 / 7000 + .02, 0);   // 56 kbit/sn
    Promise.all(L.map(k => { if (!cozuk.has(k)) cozuk.set(k, coz(k)); return cozuk.get(k); })).then(B => { if (no !== spkNo) return; let t = now() + kesik; for (const b of B) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.connect(g); g.connect(spk); s.start(t); spkN.push({ s, g, son: t + b.duration }); t += b.duration; } ort.gain.setTargetAtTime(1, t + .1, .35); }).catch(() => { }); return sn + .02 + kesik;
  }
  /* Yağmur ve rüzgâr uğultusu */
  function hava(tur) {
    havaTur = tur; if (!ac || !havaG) return; for (const s of havaS) { s.g.gain.setTargetAtTime(0, now(), .3); s.s.stop(now() + 1.5); } havaS = [];
    const kat = (type, f, q, g, r) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = noise; s.loop = true; s.playbackRate.value = r; b.type = type; b.frequency.value = f; b.Q.value = q; v.gain.value = 0; v.gain.setTargetAtTime(g, now(), .5); s.connect(b); b.connect(v); v.connect(havaG); s.start(0, rnd()); havaS.push({ s, g: v }); return b; };
    if (tur === 'yagmur') { kat('bandpass', 1400, .4, .11, 1); kat('highpass', 5200, .5, .035, .9); } if (tur === 'kar') { const b = kat('bandpass', 420, 1.6, .1, .5), l = ac.createOscillator(), a = ac.createGain(); l.frequency.value = .13; a.gain.value = 160; l.connect(a); a.connect(b.frequency); l.start(); }
  }
  function play(L, g, r = 1) { const b = L[rnd() * L.length | 0]; if (!b) return; const s = ac.createBufferSource(), v = ac.createGain(); s.buffer = b; s.playbackRate.value = r; v.gain.value = g; s.connect(v); v.connect(ort); s.start(); }
  const S = {
    kick(p) { const k = .35 + .65 * p; tone('sine', 165 + 50 * p, 48, .13 + .06 * p, .95 * k, .001); tone('triangle', 380, 90, .05, .4 * k, .001); burst('bandpass', 1500 + 900 * p, .8, .045 + .03 * p, .75 * k); if (p > .6) burst('lowpass', 420, .7, .16, .5 * p, .003); },
    tik() { if (ac) tone('triangle', 520, 380, .05, .07); },      // menü düğmesi
    touch(v) { tone('sine', 150, 70, .055, .1 + .012 * v); burst('bandpass', 900, 1, .02, .06); },
    trap() { tone('sine', 130, 60, .08, .28); burst('lowpass', 700, .7, .04, .16); },
    bounce(v) { const g = Math.min(.5, v * .06); tone('sine', 210, 95, .07, g); burst('bandpass', 1200, 1, .02, g * .5); },
    post(v) { const g = Math.min(.5, .12 + v * .022); [523, 1187, 1930, 2741, 4020].forEach((f, i) => tone('sine', f, f * .995, 1.1 / (1 + i * .5), g / (1 + i * .8))); burst('bandpass', 2400, 1, .03, g); },
    net(v) { const g = Math.min(.5, v * .028); burst('bandpass', 3400, .6, .26, g, .012); burst('highpass', 5200, .5, .14, g * .5, .02); },
    fence(v) { const g = Math.min(.4, v * .03); for (let i = 0; i < 6; i++) tone('triangle', 900 + rnd() * 2300, 800, .1 + rnd() * .25, g * .2, .002, i * .022); burst('bandpass', 2600, .7, .3, g * .7, .004); },
    bariyer(v) { const g = Math.min(.5, v * .035); tone('triangle', 190, 90, .14, g, .001); tone('sine', 420, 260, .05, g * .5, .001); burst('lowpass', 1300, .8, .06, g); },
    su(v) { const g = Math.min(.42, .08 + v * .03); burst('bandpass', 1700, .6, .16, g, .006); burst('highpass', 4200, .5, .26, g * .45, .03); tone('sine', 520, 210, .07, g * .3, .004); }, camur(v) { const g = Math.min(.45, .1 + v * .035); burst('lowpass', 520, 1.2, .13, g, .01); tone('sine', 150, 62, .1, g * .6, .008); },
    block(v) { tone('sine', 120, 50, .1, .6); burst('lowpass', 900, .8, .06, .5); }, tackle(v) { burst('lowpass', 600, .7, .07, .45 * v); tone('sine', 110, 55, .07, .35 * v); }, slide() { burst('bandpass', 850, .5, .5, .3, .03); burst('highpass', 3000, .5, .4, .1, .03); }, swing() { burst('bandpass', 700, .8, .1, .07, .03); }, skill() { burst('bandpass', 1900, .9, .12, .11, .02); },
    save() { burst('lowpass', 1100, .8, .07, .7); tone('sine', 190, 80, .09, .6); }, grab() { burst('lowpass', 900, .8, .05, .35); tone('sine', 160, 90, .06, .25); },
    whistle(n) { for (let k = 0; k < n; k++) { const t = now() + k * .42, d = k === n - 1 ? (n > 1 ? .85 : .42) : .25, v = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 38; lg.gain.value = 130; l.connect(lg); for (const f of [2860, 3120]) { const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f; lg.connect(o.frequency); o.connect(v); o.start(t); o.stop(t + d + .05); } v.gain.setValueAtTime(.0001, t); v.gain.linearRampToValueAtTime(.13, t + .02); v.gain.setValueAtTime(.13, t + d - .05); v.gain.exponentialRampToValueAtTime(.0001, t + d); v.connect(saha); l.start(t); l.stop(t + d + .05); } },
    cheer(g) { play(cheerB, .5 * g, .95 + rnd() * .1); }, groan(g) { play(groanB, .7 * g, .95 + rnd() * .1); },
    // okul zili: Für Elise (kamu malı), eski elektronik zil tınısıyla
    bell() { const N = [76, 75, 76, 75, 76, 71, 74, 72, 69]; let t = 0; N.forEach((n, i) => { const f = 440 * Math.pow(2, (n - 69) / 12); for (const [m, g] of [[1, .15], [2, .07], [3, .035]]) tone('square', f * m, f * m, i === 8 ? 1.3 : .42, g * .5, .004, t); t += .2; }); },
    mood(x) { if (crowdG) crowdG.gain.setTargetAtTime(.05 + .16 * x, now(), .5); }
  };
  root.SES = new Proxy({ init, spiker, hava, setVol(v) { vol = v; if (master) master.gain.setTargetAtTime(v, now(), .05); }, setSv(o) { Object.assign(sv, o); seviye(); }, get vol() { return vol; }, pause(p) { if (ac) p ? ac.suspend() : ac.resume(); } }, { get: (o, k) => k in o ? o[k] : (...a) => { if (ac && ac.state === 'running' && S[k]) S[k](...a); } });
})(window);
