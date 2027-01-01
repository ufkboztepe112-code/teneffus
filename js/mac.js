/* Maç simülasyonu: oyuncu hareketi, top kontrolü, vuruşlar, kaleci, kurallar.
   Grafikten bağımsızdır; Node içinde de çalışır (test/mac.test.js). Yapay zekâ: yapayzeka.js */
(function (root) {
  'use strict';
  const { SAHA: F, R, G, newBall, stepBall, predict, solve, rollSpeed, birikinti, clamp, sektir, yuzey } = root.FIZIK;
  const hyp = Math.hypot, lerp = (a, b, t) => a + (b - a) * t, PI = Math.PI;
  const angDiff = (a, b) => { let d = (a - b) % (2 * PI); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; return d; };
  // hareket kodları (çizim tarafı bunlara göre canlandırır)
  const ACT = { none: 0, kick: 1, tackle: 2, slide: 3, dive: 4, fall: 5, header: 6, celebrate: 7, throw: 8, stumble: 9, skill: 10, chest: 11, sad: 12, punch: 13, jest: 14 };      // jest: topla ilgisiz hareket (itiraz, özür, el uzatma, baraj...), çeşidi ce
  const DUR = { kick: .5, tackle: .5, slide: 1.05, dive: 1.25, fall: 1.35, header: .6, celebrate: 9, throw: .6, stumble: .4, skill: .32, chest: .35, sad: 9, punch: .55, jest: 1.2 };
  const SPD = { kick: .6, tackle: .75, slide: 0, dive: 0, fall: 0, header: .5, celebrate: .8, throw: .15, stumble: .5, skill: 1, chest: .8, sad: .22, punch: .3, jest: 0 };
  const JEST = { itiraz: 1, ozur: 2, uzat: 3, toka: 4, koy: 5, baraj: 6, goster: 7, zipla: 8, duduk: 9, isaret: 10, kart: 11, avantaj: 12, nokta: 13 };
  const CEZA = 60, SERI = 5;                                   // ikinci sarı kartın kenarda bekleme süresi (sn), penaltı atışlarında ilk seri
  const VMAX = 26.5;                                         // en sert şutun ayaktan çıkış hızı (95 km/sa)
  const kutle = p => clamp(64 * (p.c.boy || 1) ** 2 * (p.c.en || 1), 54, 76);      // kg, boy ve enden
  const DAYAN = 6.2;                                            // ayaktaki oyuncunun yıkılmadan karşıladığı hız değişimi (m/sn, 64 kg)
  const FORM = [[-19.2, 0], [-11, 0], [-6, -6], [-6, 6], [-1.4, 0]];

  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }

  class Mac {
    constructor(o) {
      this.rand = rng(o.seed || (Math.random() * 1e9));
      this.human = o.human === undefined ? 0 : o.human;     // -1: iki takım da yapay zekâ
      this.halfLen = o.halfLen || 120;
      this.diff = [o.diffHome || root.VERI.TAKIM, o.diff || root.VERI.ZORLUK.orta];
      if (o.antrenman) this.diff[1] = Object.assign({}, this.diff[1], { hiz: Math.min(this.diff[1].hiz, .92), karar: Math.max(this.diff[1].karar, .48), mudahale: Math.min(this.diff[1].mudahale, 1.45), hata: Math.max(this.diff[1].hata, 1.05), refleks: Math.max(this.diff[1].refleks, .128), ucus: Math.max(this.diff[1].ucus, .305) });      // antrenmandaki rakip zorluk ayarından bağımsız, sakin oynar
      this.teams = [o.home, o.away].map((d, i) => ({ d, dir: i ? -1 : 1, goals: 0, shots: 0, onT: 0, passes: 0, passOk: 0, tackles: 0, fouls: 0, saves: 0, corners: 0, poss: 0 }));
      this.players = [];
      [o.home, o.away].forEach((d, t) => d.oyuncular.forEach((c, r) => {
        const k = this.diff[t].hiz;
        this.players.push({
          id: this.players.length, t, r, c, x: 0, y: 0, z: 0, vx: 0, vz: 0, h: 0, mx: 0, mz: 0, sprint: false,
          jog: (4.5 + .5 * c.hiz) * k, spr: (6.3 + 1.5 * c.hiz) * k, stam: 100, act: null, phase: this.rand() * 6, look: null,
          noTouch: 0, touchT: 9, alT: 9, omT: 9, om: 0, isS: -9, touchLen: .34, gap: 0, tdx: 1, tdz: 0, skillT: 0, skillCd: 0, tackCd: 0, think: this.rand() * .3, tx: 0, tz: 0, run: 0, threat: 0,
          holding: false, holdT: 0, gorev: -1, rx: null, rz: 0, vk: 0, alan: null, goals: 0, assists: 0, saves: 0, tackles: 0, passOk: 0, shots: 0, dribT: 0, face: null, mark: null
        });
      }));
      this.hava = root.VERI.HAVA[o.hava] || root.VERI.HAVA.gunes; const z = o.zem || {}; this.zem = { mu: this.hava.mu * (z.mu || 1), rest: this.hava.rest * (z.rest || 1), roll: this.hava.roll * (z.roll || 1), su: this.birikintiler() };
      this.ball = newBall(); this.ball.zem = this.zem; this.bq = [0, 0, 0, 1];
      this.owner = null; this.lastTouch = null; this.passTo = null; this.passFrom = null; this.assist = null; this.shotBy = null;
      this.ctrl = this.human >= 0 ? this.players[this.human * 5 + 4] : null; this.switchCd = 0;
      this.inp = { x: 0, z: 0, sprint: false, pass: false, shoot: false, lob: false, thru: false, skill: false };
      this.prevBtn = {}; this.charge = null; this.buffer = null; this.after = null;
      this.ev = []; this.path = []; this.pathT = 0;
      this.time = 0; this.clock = 0; this.half = 1; this.golden = false; this.over = 0;
      this.state = 'restart'; this.st = 0; this.koTeam = this.rand() < .5 ? 0 : 1; this.firstKo = this.koTeam;
      this.scorers = [];
      this.altin = o.seri === undefined || o.seri === null ? Infinity : +o.seri; this.seri = this.seriGel = this.galip = null; this.av = null; this.kartlar = []; this.pk = null;      // seri: altın gol süresi (sn), dolunca penaltı atışları; verilmezse altın gol sınırsızdır
      this.ant = o.antrenman ? { t: 0, ders: o.ders || '' } : null; if (this.ant) for (const p of this.players) if (p.t !== this.human && p.r > 0) p.yok = true;   // antrenman: rakip yalnızca kaleci
      if (o.toren && !this.ant) this.torenKur(); else this.kickoff(this.koTeam);
    }
    // hava türüne göre sahaya su birikintisi ve çamur dağıtır (orta nokta, penaltı noktaları ve kale ağızları boş kalır)
    birikintiler() {
      const L = [], r = this.rand; for (const [tur, n, roll, yavas] of this.hava.su || []) for (let i = 0, d = 0; i < n && d < 200; d++) {
        const a = 1 + r() * .9, q = { tur, roll, yavas, a, b: a * (.6 + r() * .25), x: (r() * 2 - 1) * 16.5, z: (r() * 2 - 1) * 9, k: r() * 9 }, pen = hyp(Math.abs(q.x) - (F.hx - F.pen), q.z);
        if (hyp(q.x, q.z) < a + 1.2 || pen < a + .8 || L.some(o => hyp(o.x - q.x, o.z - q.z) < o.a + a + .8)) continue; L.push(q); i++;
      }
      return L;
    }
    emit(type, o) { this.ev.push(Object.assign({ type }, o)); }
    gx(t) { return this.teams[t].dir * F.hx; }               // t takımının hücum ettiği kale
    team(t) { return this.players.slice(t * 5, t * 5 + 5).filter(p => !p.yok); }      // kenarda bekleyen cezalı oyuncu takımda sayılmaz
    vurucu(t) { const L = this.team(t); return L[L.length - 1]; }                      // santra ve penaltı: sahadaki en ilerideki oyuncu
    busy(p) { return p.act && p.act.type !== 'celebrate' && p.act.type !== 'sad' && p.act.type !== 'jest'; }
    dBall(p) { return hyp(p.x - this.ball.x, p.z - this.ball.z); }
    nearestOpp(p, skipGK) {
      let b = null, bd = 1e9;
      for (const q of this.players) if (q.t !== p.t && !(skipGK && q.r === 0)) { const d = hyp(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; b = q; } }
      return { p: b, d: bd };
    }
    setAct(p, type, o) { p.act = Object.assign({ type, t: 0, dur: DUR[type], done: false }, o); return p.act; }

    /* ---------- oyunu başlatma / duran toplar ---------- */
    kickoff(team) {
      const b = this.ball; Object.assign(b, newBall()); this.sb = null; this.kartGoster();
      for (const p of this.players) {
        if (p.dis) continue;
        const dir = this.teams[p.t].dir, f = FORM[p.r];
        p.x = f[0] * dir; p.z = f[1] * dir; p.vx = p.vz = 0; p.y = 0; p.act = null; p.h = dir > 0 ? 0 : PI; p.mx = p.mz = 0; p.holding = false; p.noTouch = 0; p.look = null;
        if (p.r === 4 && p.t !== team) p.x = -4.4 * dir;
        p.tx = p.x; p.tz = p.z; p.yt = -9; p.durdu = false; p.run = 0; p.vk = 0; p.vkM = null; p.mark = null;
      }
      this.owner = this.passTo = this.passFrom = this.shotBy = this.sek = null;
      if (this.ant) return this.antYer();
      this.setRestart('kickoff', team, 0, 0);
      const r = this.restart, k = r.taker; k.x = -.55 * this.teams[team].dir; k.z = 0;
      const m = this.team(team).filter(q => q !== k).pop(); m.x = -1.2 * this.teams[team].dir; m.z = 4 * this.teams[team].dir;
    }
    // antrenman: topu rastgele bir noktada oyuncunun ayağına koyar
    antYer() {
      const h = this.human, d = this.teams[h].dir, p = this.players[h * 5 + 4], b = this.ball; this.state = 'play'; this.st = 0; this.ant.t = 0; this.ant.gir = 0; this.ant.kap = -9; this.charge = this.buffer = this.after = this.assist = null;
      for (const q of this.players) if (q.t !== h && q.r) { q.yok = true; q.x = q.tx = 60 * d; q.z = q.tz = 30; }
      p.x = d * (2 + this.rand() * 6); p.z = (this.rand() * 2 - 1) * 6; p.h = d > 0 ? 0 : PI; if (this.dersYer) this.dersYer(p, d); b.x = p.x + d * .45; b.z = p.z; b.y = R; this.lastTouch = this.passFrom = null; const s = this.antSahip; if (s) { b.x = s.x - d * .45; b.z = s.z; } this.take(s || p); this.ctrl = p; this.emit('hazir', {});
    }
    setRestart(kind, team, x, z, kim) {
      this.kartGoster(); this.av = this.pk = null;
      this.state = 'restart'; this.st = 0; this.owner = null; this.passTo = null; this.buffer = null; this.charge = null; this.after = null; this.assist = this.passFrom = this.sek = null;      // düdükten önceki pas asist sayılmaz
      for (const p of this.players) p.holding = false;
      let taker = kim;
      if (taker) { } else if (kind === 'goalkick') taker = this.players[team * 5];
      else if (kind === 'kickoff' || kind === 'penalty') taker = this.vurucu(team);
      else {
        let bd = 1e9;
        for (const p of this.team(team)) if (p.r > 0) { const d = hyp(p.x - x, p.z - z) + (p.r === 1 && kind === 'corner' ? 5 : 0) - (kind === 'freekick' ? p.c.sut * 5 : 0); if (d < bd) { bd = d; taker = p; } }
      }
      this.restart = { kind, team, x, z, taker, ready: false, wait: 0, placed: kind === 'kickoff', go: .5 + this.rand() * .7 };
      if (kind === 'kickoff') this.placeBall();
      if (this.human === team) this.ctrl = taker; else if (kind === 'penalty' && this.human >= 0 && !this.ant) { this.ctrl = this.players[this.human * 5]; this.pk = { p: this.ctrl, r: this.restart, el: 0, yan: 0, atla: -9 }; }      // rakip penaltısında kaleciyi oyuncu yönetir
      for (const p of this.players) if (p.act && p.act.kind && !p.act.done) p.act.done = true;       // düdükten önce başlamış vuruş boşa gider
      this.emit('restart', { kind, team });
    }
    /* Duran topta top yerine ışınlanmaz: yakınsa yuvarlanır, uzaksa biri atar, arada kale varsa çevresinden dolaşır. */
    getir(dt) {
      const r = this.restart, b = this.ball;
      if (!r.yol) {
        if (this.st < .3) return; const x = b.x, z = b.z, s = Math.sign(x) || 1, d = hyp(r.x - x, r.z - z); let ara = false;
        for (let u = 0; u <= 1; u += .1) { const X = lerp(x, r.x, u) * s, Z = lerp(z, r.z, u); if (X > F.hx - .3 && X < F.hx + F.goalD + .3 && Math.abs(Z) < F.goalW / 2 + .35) ara = true; }
        r.yol = { x, y: b.y, z, t: 0, T: ara ? 1.1 : clamp(.35 + d * .05, .35, .95), kx: ara ? s * Math.max(x * s, F.hx + 2) + s * .5 : (x + r.x) / 2, kz: ara ? (Math.sign(z) || Math.sign(r.z) || 1) * 4.4 : (z + r.z) / 2, hop: ara || d < 2.5 ? 0 : 1 };
      }
      const y = r.yol; y.t += dt; if (y.t >= y.T) { this.placeBall(); return; }
      const u = 1 - Math.pow(1 - y.t / y.T, 1.6), a = (1 - u) * (1 - u), c = 2 * u * (1 - u), e = u * u, x = a * y.x + c * y.kx + e * r.x, z = a * y.z + c * y.kz + e * r.z;
      const q = y.t / y.T, k = q < .72 ? q / .72 : (q - .72) / .28, h = y.hop * G * (y.T * (q < .72 ? .72 : .28)) ** 2 / 2 * k * (1 - k);      // büyük bir sekme, sonra küçük bir sekme
      b.vx = (x - b.x) / dt; b.vz = (z - b.z) / dt; b.vy = 0; b.x = x; b.z = z; b.y = R + Math.max(0, (y.y - R) * (1 - q * 3)) + h; b.wx = b.vz / R * .6; b.wz = -b.vx / R * .6; b.wy = 0;
    }
    placeBall() { const r = this.restart; Object.assign(this.ball, newBall(), { x: r.x, z: r.z }); r.placed = true; }
    // vuranın topa göre duracağı yer
    takerSpot() {
      const r = this.restart, dir = this.teams[r.team].dir; let ax = dir, az = 0;
      if (r.kind === 'corner') { ax = -dir * .25; az = -Math.sign(r.z); }
      else if (r.kind === 'freekick' || r.kind === 'penalty') { ax = this.gx(r.team) - r.x; az = -r.z; }
      const l = hyp(ax, az), back = r.koy === 1 ? .52 : r.koy === 2 ? r.kind === 'corner' ? .9 : 1.25 : r.kind === 'penalty' ? 1.3 : .55;      // koy: 1 topu eliyle yerleştiriyor, 2 geri çekildi
      return { x: r.x - ax / l * back, z: r.z - az / l * back, h: Math.atan2(az, ax) };
    }
    stepRestart(dt) {
      const r = this.restart, p = r.taker;
      if (!r.placed) this.getir(dt);
      const s = this.takerSpot(), d = hyp(p.x - s.x, p.z - s.z), uz = r.kind === 'kickoff' ? 3 : 4, L = F.hx - F.boxD - .4, yon = Math.sign(this.gx(r.team));
      // yerini alan bir daha giremez: penaltıda ceza alanına, öbürlerinde topun 4 metre yakınına
      for (const q of this.players) if (q.pd === r) {
        if (r.kind === 'penalty') { if (q.x * yon > L) { q.x = yon * L; if (q.vx * yon > 0) q.vx = 0; } }
        else { const dx = q.x - r.x, dz = q.z - r.z, l = hyp(dx, dz) || 1; if (l < uz) { q.x += dx / l * (uz - l); q.z += dz / l * (uz - l); const v = (q.vx * dx + q.vz * dz) / l; if (v < 0) { q.vx -= dx / l * v; q.vz -= dz / l * v; } } }
      }
      if (!r.placed) return;
      if (!r.ready && Mac.YENI.yerlestir && (r.kind === 'freekick' || r.kind === 'corner' || r.kind === 'penalty') && r.koy !== 2) {      // topu eliyle düzeltir, sonra geri geri çekilir
        if (!r.koy) r.koy = 1; if (r.koyA) { if (p.act !== r.koyA) r.koy = 2; } else if (d < .16 && !p.act) { p.vx = p.vz = 0; r.koyA = this.setAct(p, 'jest', { ce: JEST.koy, dur: .85 }); } else if (this.st > 6) r.koy = 2; return;
      }
      if (!r.ready) {
        const don = Math.abs(angDiff(s.h, p.h)); if (r.kart && this.st < 1.9) r.bos = false;      // hakem kartını gösterir
        if (r.bos && !(p.act && p.act.type === 'fall') && (d < .2 && don < .3 || this.st > 3.5 && d < .6) || this.st > 9) { p.vx = p.vz = 0; p.act = null; r.ready = true; if (r.kind === 'penalty' && this.human !== r.team) { const y = this.rand() < .5 ? -1 : 1; r.hedef = y * (F.goalW / 2 - .35 - this.rand() * .4); r.egik = (this.rand() < .72 ? 1 : -1) * y * Math.sign(this.gx(r.team)) * .3; } if (r.kind === 'penalty' || r.kind === 'freekick') this.emit('whistle', { n: 1 }); }
      } else if (!p.act) {
        if (!(this.human === r.team && this.charge && this.charge.t < 2.5)) r.wait += dt;      // nişan alırken süre işlemez
        const kx = s.x - p.x, kz = s.z - p.z, ks = Math.min(1, 2 * dt / (d || 1)); p.x += kx * ks; p.z += kz * ks; p.vx = p.vz = 0;      // kalan birkaç santimi adım adım kapatır
        if (!r.dondu) { const a = angDiff(s.h + (r.egik || 0), p.h); p.h += clamp(a, -9 * dt, 9 * dt); if (Math.abs(a) < .03 || this.human === r.team && hyp(this.inp.x, this.inp.z) > .25) r.dondu = true; }
        const minWait = r.kind === 'penalty' ? 1 : .15;
        if (r.wait > minWait && (this.human !== r.team || r.wait > this.sinir())) { if (r.wait > r.go + (r.kind === 'penalty' ? .6 : 0)) this.aiRestart(p, r); }
      }
    }
    // insan oyuncunun duran topu ya da elindeki topu kullanması için süre (saniye); dolunca bilgisayar kullanır
    sinir() { return this.restart.taker.r === 0 ? 5 : 7; }
    // o süreden kalan; sayılmıyorsa null
    kalan() {
      const h = this.human, r = this.restart, p = this.ctrl; if (h < 0 || this.ant) return null;
      if (this.state === 'restart') return r.team === h && r.ready && !r.taker.act ? Math.max(0, this.sinir() - r.wait) : null;
      return this.state === 'play' && p && p.holding && this.owner === p ? Math.max(0, 5 - p.holdT) : null;
    }
    /* Duran topta yer açma, itilerek değil koşarak: yakındaki rakipler 4 metreye çekilir; penaltıda kaleci ve vuran dışında herkes yayın arkasında aralıklı dizilir. Herkes çekilmeden top kullanılmaz (r.bos). */
    mesafe() {
      const r = this.restart, uz = r.kind === 'kickoff' ? 3 : 4, pen = r.kind === 'penalty', yon = Math.sign(this.gx(r.team)), L = F.hx - F.boxD - .4; r.bos = true;
      if (pen && !r.yay) { const A = this.players.filter(q => q !== r.taker && q.r > 0 && !q.yok).sort((a, b) => a.z - b.z); r.yay = new Map(A.map((q, i) => { const o = A.length >> 1, a = i < o ? -.26 - (o - 1 - i) * .36 : .26 + (i - o) * .36; return [q.id, { x: r.x - yon * 4.3 * Math.cos(a), z: r.z + 4.3 * Math.sin(a) }]; })); }
      for (const q of this.players) {
        if (q === r.taker || !q.r || q.yok || !pen && q.t === r.team) continue; const sen = this.human === q.t && q === this.ctrl;
        if (pen) {
          const y = r.yay.get(q.id); if (q.x * yon <= L) q.pd = r; else if (q.pd !== r) r.bos = false;
          if (q.pd !== r || !sen || hyp(this.inp.x, this.inp.z) < .25) { this.steer(q, y.x, y.z, true, .6); q.face = this.ball; }
          continue;
        }
        const dx = q.x - r.x, dz = q.z - r.z, l = hyp(dx, dz) || 1; if (l >= uz - .02) { q.pd = r; continue; } if (q.pd === r) continue; r.bos = false;
        let x = r.x + dx / l * (uz + .7), z = clamp(r.z + dz / l * (uz + .7), -10.8, 10.8); if (Math.abs(x) > 19.2) x = Math.sign(x) * 19.2;
        if (hyp(x - r.x, z - r.z) < uz + .2) { const e = Math.sqrt(Math.max(0, (uz + .7) ** 2 - (z - r.z) ** 2)); x = r.x + (Math.abs(r.x) > 14 ? -Math.sign(r.x) : Math.sign(dx) || 1) * e; }      // çizgiyle top arasında kalan yana kaçar
        this.steer(q, x, z, true, .5); q.face = this.ball;
      }
      if (r.is && this.st < 4.4) for (const [id, g] of r.is) if (g[0] === 'baraj') { const q = this.players[id], y = this.duranYer(q); if (y && q.act && q.act.ce === JEST.baraj && hyp(y.x - q.x, y.z - q.z) > .35) q.act = null; if (y && !q.yok && !(q.act && q.act.type === 'fall') && hyp(y.x - q.x, y.z - q.z) > .4) r.bos = false; }      // baraj kurulmadan düdük çalmaz
      this.takerGit();
    }
    // topu kullanacak oyuncu yerine gider
    takerGit() {
      const r = this.restart, p = r.taker, s = this.takerSpot(); if (r.ready) return; if (p.act && (p.act.type === 'fall' || p.act.type === 'jest')) { p.mx = p.mz = 0; return; } const dx = s.x - p.x, dz = s.z - p.z, d = hyp(dx, dz);
      if (d > .1) { const v = Math.min(1, Math.sqrt(15 * d) / Math.max(8.6, p.spr * 1.15)); p.mx = dx / d * v; p.mz = dz / d * v; } else p.mx = p.mz = 0;      // frenleyerek varır, noktayı geçip geri dönmez
      if (d < 1.6) p.face = { x: p.x + Math.cos(s.h) * 5, z: p.z + Math.sin(s.h) * 5 };      // topun başına gelirken vuracağı yöne döner
    }

    /* ---------- vuruş ---------- */
    // kind: shot | pass | thru | lob | clear | header
    startKick(p, kind, power, aim, o) {
      if (this.busy(p) && p.act.type !== 'skill' && p.act.type !== 'chest') return false;
      if (aim && this.human === p.t && !(o && o.mate)) aim = this.guvenli(p, aim, power, kind);
      const inHands = p.holding, type = inHands ? 'throw' : kind === 'header' ? 'header' : 'kick';
      const hit = inHands ? .22 : kind === 'shot' ? .13 + .1 * power : kind === 'header' ? .14 : kind === 'lob' || kind === 'clear' ? .15 : .085;
      const a = this.setAct(p, type, Object.assign({ kind, power, aim, hit, dur: type === 'kick' ? hit + .34 : DUR[type] }, o)); if (Mac.YENI.hava && !a.ce) a.ce = type === 'header' && hyp(p.vx, p.vz) > 3.4 ? 1 : type === 'kick' && kind === 'shot' && this.ball.y > .42 && this.state === 'play' ? 1 : 0;
      return true;
    }
    pickMate(p, aim, power, kind) {
      const ideal = kind === 'lob' ? 9 + 14 * power : 5 + 15 * power, dir = this.teams[p.t].dir; let best = null, bs = 1e9;
      const santra = this.state === 'restart' && this.restart.kind === 'kickoff' && this.restart.taker === p;      // santrada herkes geride: yön ne olursa olsun bir arkadaş bulunur
      const aa = Math.atan2(aim.z, aim.x), lim = kind === 'lob' ? 1.15 : 2.2;      // oyuncunun yerden pası, o yönde kimse yoksa en yakın yöndeki arkadaşa gider
      for (const m of this.team(p.t)) {
        if (m === p || m.yok) continue;
        const lx = m.x + m.vx * .35 - p.x, lz = m.z + m.vz * .35 - p.z, d = hyp(lx, lz), a = Math.abs(angDiff(Math.atan2(lz, lx), aa));
        if (a > 1.15 && !santra && (this.human !== p.t || a > lim) || santra && m.r === 0) continue;
        let s = a * 1.6 + Math.max(0, a - 1.15) * 3 + Math.abs(d - ideal) * .035 + (m.r === 0 ? .7 : 0) + (d < 2 ? .6 : 0);
        if (kind === 'thru') s -= clamp(lx * dir / 20, -.4, .4);
        if (kind !== 'lob') s += (this.human === p.t ? .8 : .5) * (1 - this.passSafe(p.x, p.z, p.x + lx + (kind === 'thru' ? dir * 3 : 0), p.z + lz, p.t, 11));      // benzer yöndeki iki arkadaştan önü açık olan
        if (s < bs) { bs = s; best = m; }
      }
      return best;
    }
    /* Oyuncunun yerden pası ve ara pası: birkaç buluşma yeri ve top hızı denenir, rakibin araya giremeyeceği ve arkadaşın yetişeceği seçilir.
       Dönen: { x, z, v: topun çıkış hızı, g: güven }. Nişan çizgisi de bunu kullanır. */
    pasCoz(p, mate, kind, power) {
      const b = this.ball, dir = this.teams[p.t].dir, thru = kind === 'thru', sp = mate.spr * .92 * this.hava.hiz, tep = (this.diff[1 - p.t].tepki || 0) * .8; let best = null, bs = -9;
      const dene = (yer, ceza) => { for (const h of [0, 2, 4, 6]) {
        let T = .5, x = 0, z = 0, v = 9, ort = 8; for (let i = 0; i < (thru ? 1 : 4); i++) { [x, z] = yer(T); x = clamp(x, -F.hx + .8, F.hx - 1.2); z = clamp(z, -F.hz + .6, F.hz - .6); const d = hyp(x - b.x, z - b.z); v = Math.min(18, rollSpeed(d, (thru ? 4.6 : 5.8) + 3 * power + (thru ? 0 : 3.5 * clamp((power - .4) / .6, 0, 1)) + h, this.zem.roll)); ort = v * Math.max(.5, .9 - 1.1 * d / (v * v)); T = d / ort; }      // ort: topun yoldaki ortalama hızı (kayma ve yuvarlanma kaybı)
        const yx = x - mate.x, yz = z - mate.z, l = hyp(yx, yz), on = l > .5 ? (mate.vx * yx + mate.vz * yz) / l : 0, Ty = Math.max(0, l - .5) / sp + (thru ? .4 * clamp(1 - on / sp, 0, 1.6) : 0);      // arkadaşın oraya varma süresi: duran ya da ters koşan geç kalır
        const g = this.passSafe(b.x, b.z, x, z, p.t, ort, tep), s = g - Math.max(0, Ty - T) * 1.5 - Math.max(0, T - Ty - .5) * .12 - h * .03 - ceza; if (s > bs) { bs = s; best = { x, z, v, g }; }
      } };
      if (!thru) for (const k of [1, .5, 0]) dene(T => [mate.x + mate.vx * .8 * k * T, mate.z + mate.vz * .8 * k * T], (1 - k) * .06);
      else for (const L of [3, 4.5, 6, 7.5]) for (const y of [0, -.35, .35]) { const gz = clamp(-mate.z * .06, -.35, .35) + y, n = hyp(1, gz); dene(() => [mate.x + dir * L / n, mate.z + L * gz / n + mate.vz * .3], (7.5 - L) * .035 + Math.abs(y) * .1); }
      return best;
    }
    /* Kendi kalesine doğru, o yönde arkadaş yokken verilen pas en uygun arkadaşa çevrilir. Kaleci geriye hiç atmaz; diğerleri yalnız top kaleye gidecekse. */
    guvenli(p, aim, power, kind) {
      const own = -this.gx(p.t), s = Math.sign(own), b = this.ball; if (kind === 'shot' || kind === 'header' || aim.x * s <= .05 || p.r && this.pickMate(p, aim, power, kind)) return aim;
      if (p.r) { const z = b.z + aim.z / aim.x * (own - b.x), d = hyp(own - b.x, z - b.z); if (Math.abs(z) > F.goalW / 2 + .8 || d > 26) return aim; }
      else { const q = this.pickMate(p, aim, power, kind); if (q && (own - q.x) * s > 2.5 && (q.x - p.x) * s < 0) return aim; }
      let en = null, bs = -9; for (const q of this.team(p.t)) { if (q === p || !q.r || q.yok) continue; const dx = q.x - p.x, dz = q.z - p.z, d = hyp(dx, dz) || 1, v = this.passSafe(p.x, p.z, q.x, q.z, p.t, 11) + .25 * (dx * aim.x + dz * aim.z) / d - d * .015 - (dx * s > 0 ? 1 : 0); if (v > bs) { bs = v; en = { x: dx / d, z: dz / d }; } }
      return en || { x: -s, z: 0 };
    }
    /* ---------- bariyer pası ---------- */
    // Top yan bariyerden sekip arkadaşın önüne düşer. yon: oyuncunun bastığı yön (yapay zekâda yerine kime verilir).
    // Bariyer yakın değilse ya da o yönde zaten bir arkadaş varsa null döner, o zaman normal pas atılır.
    duvarPasi(p, yon, kime) {
      const b = this.ball, dir = this.teams[p.t].dir, yz = Math.sign(yon ? yon.z : b.z) || 1, W = yz * (F.bz - R), d1 = Math.abs(W - b.z); if (yon && Math.abs(yon.z) < .6 || d1 > 8.5) return null;
      const ix = yon && Math.abs(yon.x) > .3 ? Math.sign(yon.x) : dir; let en = null, bs = -1e9;
      if (yon) for (const m of this.team(p.t)) if (m !== p && m.r && Math.abs(angDiff(Math.atan2(m.z - p.z, m.x - p.x), Math.atan2(yon.z, yon.x))) < .55) return null;
      for (const m of kime ? [kime] : this.team(p.t)) {
        if (!m.r || m.yok) continue; const ben = m === p, tx = clamp(ben ? p.x + ix * 6.5 : m.x + m.vx * .4 + ix * 1.8, -17.4, 17.4), tz = clamp(ben ? p.z + (yz * 8 - p.z) * .5 : m.z + (yz * 7.6 - m.z) * .5, -9.4, 9.4), dx = tx - b.x, d2 = Math.abs(W - tz) * 1.5; if (dx * ix < 1.5 || hyp(dx, d1 + d2) > 15.5) continue;
        const wx = b.x + dx * d1 / (d1 + d2), g = Math.min(this.passSafe(b.x, b.z, wx, W, p.t, 12), this.passSafe(wx, W, tx, tz, p.t, 6.5)), s = g - Math.abs(Math.abs(dx) - 7) * .025 - (ben ? .3 : 0); if (s > bs) { bs = s; en = { m, tx, tz, wx, W, g }; }
      }
      return en;
    }
    // sekince tam hedefe giden vuruşu bulur: hız adım adım artar, yön her denemede düzeltilir
    duvarCoz(D) {
      const b = this.ball, d1 = Math.abs(D.W - b.z), d2 = Math.abs(D.W - D.tz) * 1.5, s = Math.sign(D.W);
      for (let v = 10; v <= 21; v += 1.5) {
        let k = (D.tx - b.x) / (d1 + d2), c, q = null; for (let i = 0; i < 4; i++) {
          const n = hyp(1, k), vx = v * k / n, vz = v * s / n; c = { vx, vz, vy: .3 }; const P = predict(Object.assign({}, b, c, { wx: vz / R * .8, wy: 0, wz: -vx / R * .8 }), 2.6, .05); q = null; let sek = false, o = b;
          for (const e of P) { if (!sek && (e.z - o.z) * s < 0) sek = true; if (sek && (e.z - D.tz) * s <= 0) { q = { x: e.x, v: hyp(e.x - o.x, e.z - o.z) / .05 }; break; } o = e; }
          if (!q) break; k -= (q.x - D.tx) / (d1 + d2);
        }
        if (q && q.v > 3.4) return c;
      }
      return null;
    }
    doKick(p, a) {
      const b = this.ball, T = this.teams[p.t], dir = T.dir, df = this.diff[p.t], gx = this.gx(p.t);
      const human = this.human === p.t, press = this.nearestOpp(p).d;
      let aim = a.aim || { x: Math.cos(p.h), z: Math.sin(p.h) }; const al = hyp(aim.x, aim.z) || 1; aim = { x: aim.x / al, z: aim.z / al };
      if (human && !a.mate) { const g = this.guvenli(p, aim, a.power, a.kind); if (g !== aim) { aim = g; if (p.holding) p.h = Math.atan2(g.z, g.x); } }
      if (p.holding) { b.x = p.x + Math.cos(p.h) * .55; b.z = p.z + Math.sin(p.h) * .55; b.y = a.kind === 'pass' ? .45 : 1.5; }
      else if (a.kind !== 'header') b.y = Math.max(b.y, R);
      const r1 = () => this.rand() + this.rand() - 1;       // üçgen dağılım
      if (p.holding && Math.abs(b.x) > F.hx - .3) b.x = Math.sign(b.x) * (F.hx - .3);      // kale çizgisine dönük kaleci topu çizginin arkasına uzatmaz
      const from = { x: b.x, y: b.y, z: b.z };
      const speed = hyp(p.vx, p.vz), firstTime = a.first ? .035 : 0;
      let vel, spin = { x: 0, y: 0, z: 0 }, mate = null, tgt, orta = false, coz = null;
      const eMul = human ? 1 : df.hata; if (this.sek) this.sek.b = 0;

      if (a.kind === 'shot' || a.kind === 'header') {
        const pw = a.power, dx = gx - b.x, d0 = hyp(dx, b.z);
        let tz;
        if (a.tz !== undefined) tz = a.tz;
        else if (Math.abs(aim.z) > .3 && aim.x * dir > -.35) tz = Math.sign(aim.z) * (F.goalW / 2 - .34) * clamp(Math.abs(aim.z) * 1.5, .5, 1);
        else tz = clamp(b.z + aim.z / Math.max(.3, Math.abs(aim.x)) * Math.abs(dx), -(F.goalW / 2 - .45), F.goalW / 2 - .45);
        let h = a.h !== undefined ? a.h : .25 + 1.35 * Math.pow(pw, 1.25);
        const S = a.kind === 'header' ? 11 + 4 * pw : 12.5 + 13 * pw + 2.5 * p.c.sut;
        // isabet: güç, baskı, denge, ilk vuruş ve yetenek
        const bal = Math.abs(angDiff(p.h, Math.atan2(tz - b.z, dx)));
        let sig = (.018 + .035 * pw * pw + (press < 1.3 ? .03 : 0) + Math.min(.09, bal * .035) + (speed > 6 ? .012 : 0) + firstTime + (a.kind === 'header' ? .05 : 0)) * (1.35 - .65 * p.c.sut) * eMul;
        if (this.restart && a.restart) sig *= .7;
        tz += r1() * sig * d0; h += r1() * sig * d0 * .7;
        if (pw > .86) h += (pw - .86) * 9 * this.rand() * (1.4 - p.c.sut * .6);
        h = Math.max(.15, h);
        const sg = Math.sign(tz) * Math.sign(dx);
        if (a.kind === 'shot') {
          if (pw < .78) spin.y = sg * (22 + 30 * (1 - pw)) * clamp(d0 / 9, .3, 1);    // plase: içe doğru falso
          else { spin.y = r1() * 12; spin.x = 14 * (tz - b.z) / d0; spin.z = -14 * dx / d0; }   // sert: üstten falso, top alçalır
        }
        const dist = hyp(dx, tz - b.z);
        let T0 = Math.max(.12, dist / S); vel = solve(from, { x: gx, y: h, z: tz }, T0, spin); for (let i = 0, v; i < 3 && (v = hyp(vel.vx, vel.vy, vel.vz)) > VMAX; i++) { T0 *= v / VMAX; vel = solve(from, { x: gx, y: h, z: tz }, T0, spin); } { const v = hyp(vel.vx, vel.vy, vel.vz); if (v > VMAX) for (const e of ['vx', 'vy', 'vz']) vel[e] *= VMAX / v; }      // uzaktan da ayaktan çıkış hızı aynı sınırda kalır
        if (!this.seri) { T.shots++; p.shots++; } this.shotBy = { p, t: this.time, onT: !!this.seri, d: d0, kafa: a.kind === 'header' }; this.passTo = null; this.passFrom = null;
        if (this.assist && (this.assist.to !== p || this.time - this.assist.t > 7)) this.assist = null;
        this.emit('shot', { p, power: pw, first: !!a.first, vole: !!a.vole, kafa: a.kind === 'header', ce: a.ce || 0, d: d0, x: b.x, y: b.y, z: b.z });
      } else {
        const lobby = a.kind === 'lob' || a.kind === 'clear', duvar = this.state === 'play' && !p.holding && (a.kind === 'duvar' ? this.duvarPasi(p, null, a.mate) : human && a.kind === 'thru' && !a.mate ? this.duvarPasi(p, aim) : null), dv = duvar && this.duvarCoz(duvar);
        mate = dv ? duvar.m === p ? null : duvar.m : a.mate || (a.kind === 'clear' ? null : this.pickMate(p, aim, a.power, a.kind));
        const sig = (.012 + (press < 1.2 ? .02 : 0) + firstTime * .6 + (lobby ? .012 : 0)) * (1.4 - .8 * p.c.pas) * eMul;
        if (dv) { const e = r1() * sig, c = Math.cos(e), s = Math.sin(e); vel = { vx: dv.vx * c - dv.vz * s, vz: dv.vx * s + dv.vz * c, vy: dv.vy }; spin = { x: vel.vz / R * .8, y: 0, z: -vel.vx / R * .8 }; duvar.m.run = 0; if (duvar.m === p) this.kos(p, 1.6, { x: duvar.tx, z: duvar.tz }); T.duvar = (T.duvar || 0) + 1; this.sek = { t: p.t, p, s: this.time + .44, b: 1, v: 0 }; }
        else if (mate) {
          let T0 = .5, tx = mate.x, tz = mate.z; const thru = a.kind === 'thru';
          let lvx = mate.vx, lvz = mate.vz;
          if (thru) { const sp = mate.spr * .92 * this.hava.hiz, gxz = clamp(-mate.z * .06, -.35, .35), n = hyp(1, gxz); lvx = dir * sp / n; lvz = sp * gxz / n + mate.vz * .3; mate.run = 1.6; mate.rx = null; }
          for (let i = 0; i < 4; i++) {
            tx = clamp(mate.x + lvx * T0 * (thru ? 1 : .8), -F.hx + .8, F.hx - 1.2); tz = clamp(mate.z + lvz * T0 * .8, -F.hz + .6, F.hz - .6);
            const d = hyp(tx - b.x, tz - b.z); T0 = lobby ? .55 + d * .04 : d / (rollSpeed(d, 5, this.zem.roll) * .82);
          }
          if (human && !lobby && !a.restart) coz = this.pasCoz(p, mate, a.kind, a.power); if (coz) { tx = coz.x; tz = coz.z; } tgt = { x: tx, z: tz }; orta = a.kind === 'lob' && hyp(gx - tx, tz) < 9 && Math.abs(tz) < 5.5 && hyp(tx - b.x, tz - b.z) > 5.5;
        } else { const d = lobby ? 9 + 14 * a.power : 6 + 14 * a.power; tgt = { x: b.x + aim.x * d, z: b.z + aim.z * d }; }
        if (!dv) { const sert = a.kind === 'pass' && a.type !== 'throw' ? clamp((a.power - .4) / .6, 0, 1) : 0; let dx = tgt.x - b.x, dz = tgt.z - b.z; const d = hyp(dx, dz) || 1, e = r1() * (coz ? sig * .4 + .012 * sert : sig + .05 * sert), c = Math.cos(e), s = Math.sin(e);
        [dx, dz] = [dx * c - dz * s, dx * s + dz * c]; const k = 1 + r1() * sig * (coz ? .6 : 1.5); dx *= k; dz *= k;
        if (lobby) {
          const ux = dx / d, uz = dz / d, bs = 18; spin = { x: -bs * uz, y: 0, z: bs * ux };      // ters falso: top yumuşak iner
          vel = solve(from, { x: b.x + dx, y: orta ? 1.7 : mate ? .5 : .2, z: b.z + dz }, orta ? .45 + d * .042 : .55 + d * (a.kind === 'clear' ? .034 : .04), spin);      // kale önüne orta kafa yüksekliğine iner
        } else {
          const v = coz ? coz.v : Math.min(18, rollSpeed(d, 4.2 + (a.kind === 'thru' ? .6 : 1.6) + 3 * a.power + 3.5 * sert, this.zem.roll));
          vel = { vx: dx / d * v, vz: dz / d * v, vy: .25 + .5 * a.power }; spin = { x: vel.vz / R * .8, y: 0, z: -vel.vx / R * .8 };
        } }
        if (a.kind !== 'clear' && !(dv && !mate)) { T.passes++; this.passFrom = { p, t: this.time }; }
        this.passTo = mate; this.shotBy = null; this.onu = coz && a.kind === 'thru' ? { p: mate, x: coz.x, z: coz.z } : null;
        if (human && a.kind !== 'clear') {      // pası verenin dibindeki rakip, top yanından geçerken onu kapamaz; ötekiler de pası zorluğa göre biraz geç okur
          const g = this.diff[1 - p.t].tepki || 0; this.kor = { t: p.t, s: this.time + g }; for (const q of this.players) if (q.t !== p.t) { const d = hyp(q.x - b.x, q.z - b.z); if (d < 2.2) q.noTouch = Math.max(q.noTouch, .22 + g * .5); }
        }
        if (mate && !dv && a.kind !== 'clear' && !a.restart) this.verkac(p, mate, human && a.kind === 'pass' && !!a.vk);      // a.vk: pas tuşuna basarken depardaydı
        this.emit('pass', { p, mate, tur: dv ? 'duvar' : a.kind, lob: lobby, orta, v: hyp(vel.vx, vel.vz) });
        if (human && mate && mate.r > 0) { this.ctrl = mate; this.switchCd = .6; }
      }
      Object.assign(b, vel, { wx: spin.x, wy: spin.y, wz: spin.z }); this.orta = orta ? { t: this.time, takim: p.t } : null;
      p.noTouch = .4; p.holding = false; this.owner = null; this.lastTouch = p; this.pathT = 0;
      this.after = human && a.kind === 'shot' ? { t: .4 } : null;
      if (this.state === 'restart') { this.restart.vur = this.time; for (const q of this.players) if (q.act && q.act.type === 'jest') { if (q.act.ce === JEST.baraj && a.kind === 'shot') this.setAct(q, 'jest', { ce: JEST.zipla, dur: .55 }); else q.act = null; }      // baraj şutla birlikte sıçrar
        this.state = 'play'; this.restart.kick = this.restart.kind; this.lastRestart = { p, kind: this.restart.kind }; } else this.lastRestart = null;
    }

    /* ---------- topa sahip olma ---------- */
    // topa dokunan oyuncu takım arkadaşının pasını aldıysa isabetli pas ve olası asist yazılır
    pasGeldi(p) {
      const f = this.passFrom, prev = this.lastTouch;
      if (f && f.p.t === p.t && f.p !== p) { this.teams[p.t].passOk++; f.p.passOk++; this.assist = { from: f.p, to: p, t: this.time }; p.alan = f.p; } else if (prev && prev.t !== p.t) this.assist = null;
      if (f && p.vkM === f.p && p.vkS > this.time) { this.teams[p.t].vkOk = (this.teams[p.t].vkOk || 0) + 1; p.vkM = null; this.emit('verkac', { p, mate: f.p }); }      // verkaç, pas geri gelince tamamdır
      this.passFrom = null;
    }
    take(p, trap) {
      const b = this.ball; this.pasGeldi(p); if (this.sek && this.sek.b) { this.sek.b = 0; if (this.sek.t === p.t && this.sek.p !== p && this.sek.v) { this.teams[p.t].duvarOk = (this.teams[p.t].duvarOk || 0) + 1; this.emit('duvarok', { t: p.t, p }); } }
      this.passFrom = null; this.passTo = null; this.shotBy = null; this.after = null;
      if (this.lastTouch !== p) p.alZ = this.time; this.owner = p; this.lastTouch = p; this.lastRestart = null; p.touchT = 9; p.dribT = 0; p.think = Math.max(p.think, this.human === p.t ? .12 : this.diff[p.t].karar * .5);
      if (trap) { const u = clamp((b.y - .22) / .5, 0, 1) * clamp(b.vy / 3, 0, 1), k = .3 - .2 * p.c.kontrol + .08 * u; p.alT = 0; b.vx = p.vx + (b.vx - p.vx) * k; b.vz = p.vz + (b.vz - p.vz) * k; b.vy = Math.min(b.vy, 0) * .2 + .25 * u * b.vy; this.emit('trap', { p }); }
      if (this.human === p.t) this.ctrl = p;
    }
    hold(p) { this.buffer = this.charge = null; this.take(p); p.holding = true; p.holdT = 0; this.emit('catch', { p }); }

    loose(dt) {
      const b = this.ball; let best = null, bd = 1e9;
      for (const p of this.players) {
        if (p.noTouch > 0 || p.act && (p.act.type === 'fall' || p.act.type === 'dive' || p.act.type === 'slide' || p.act.type === 'header' && !p.act.done || p.act.ce === 2 && p.act.kind)) continue;
        if (p.r === 0 && this.shotBy && this.shotBy.p.t !== p.t && this.elle(p)) continue;      // rakip şutu gkTouch çözer: kurtarış yazılır
        const fx = p.x + Math.cos(p.h) * .2, fz = p.z + Math.sin(p.h) * .2, d = hyp(fx - b.x, fz - b.z);
        const reach = p === this.passTo ? this.human === p.t ? .95 : .82 : p === this.ctrl ? .74 : .66 * (this.passFrom && this.passFrom.p.t === this.human && p.t !== this.human && p.r ? this.diff[p.t].erim || 1 : 1);
        if (d < reach && d < bd) { bd = d; best = p; }
      }
      if (!best) return;
      const p = best, rel = hyp(b.vx - p.vx, b.vz - p.vz, b.vy);
      if (Mac.YENI.kaleci && p.r === 0 && !p.act && this.elle(p) && b.y > 1.45 && b.y < 2.5 && (this.nearestOpp(p).d < 1.5 || b.y > 2.1)) {      // kalabalıkta ya da çok yüksekte yumrukla uzaklaştırır
        const s = -Math.sign(this.gx(p.t)), y = Math.sign(b.z || p.z) || 1; p.h = Math.atan2(b.z - p.z, b.x - p.x); this.setAct(p, 'punch'); sektir(b, -s * .72, .5, y * .48, .35, .4, -s * 5.5, 3, y * 3.5); { const v = hyp(b.vx, b.vz), k = clamp(v, 6.5, 11) / (v || 1); b.vx *= k; b.vz *= k; b.vy = clamp(b.vy, 3, 5.5); }
        this.lastTouch = p; p.noTouch = .6; p.alT = 0; this.shotBy = this.after = this.passFrom = this.passTo = null; this.pathT = 0; this.emit('cel', { p, v: rel, parry: true, yumruk: true, x: b.x, y: b.y, z: b.z }); return;
      }
      if (p.r === 0 && this.elle(p) && b.y < 2.1) { if (!(this.lastTouch && this.lastTouch.t !== p.t && rel > 8)) { this.hold(p); return; } }
      // hazır bekleyen vuruş: gelişine
      const can = 12 + 7 * p.c.kontrol + (p === this.passTo ? 5 : 0), sert = rel > can && this.shotBy && this.shotBy.p.t !== p.t;      // sert rakip şutu komut beklese de önce gövdeye çarpar
      if (this.buffer && !sert && p === this.ctrl && b.y < 2.3 && (!this.buffer.p || this.buffer.p === p)) {
        const q = this.buffer;
        const S = .14, yy = b.y + b.vy * S - .5 * G * S * S, xx = hyp(b.x + b.vx * S - p.x - p.vx * S * .5, b.z + b.vz * S - p.z - p.vz * S * .5);      // kafa 140 ms sonra değer: top o ana dek inecekse ya da geçip gidecekse ayakla beklenir
        if (b.y > 1.15) { if (yy > .9 && xx < 1 && this.startKick(p, 'header', q.power, q.aim, { first: true, vk: q.vk, asPass: q.kind !== 'shot' ? q.kind : 0 })) { this.buffer = null; this.owner = null; return; } }
        else if (this.busy(p) && p.act.type !== 'skill' && p.act.type !== 'chest') { if (rel <= can) { this.take(p, true); Object.assign(q, { p, t: .2 }); return; } }      // önceki hareketi bitiyor: topu alır, komut hareket bitince çıkar
        else { this.buffer = null; this.take(p); this.startKick(p, q.kind, q.power, q.aim, { first: true, vk: q.vk }); return; }
      }
      if (rel > can) {                                        // sert şut gövdeye çarpar
        let merkez = 0, deg = bd < .42; if (b.y < .45) { const sx = -Math.sin(p.h) * .11, sz = Math.cos(p.h) * .11; deg = Math.min(hyp(b.x - p.x - sx, b.z - p.z - sz), hyp(b.x - p.x + sx, b.z - p.z + sz)) < .22; }      // alçak top bacağa değmeli: bacakların yanından ve arasından geçebilir
        if (deg && b.y < 1.75 + p.y) {
          // topun geliş yönü ile değdiği yerin eğimi: ortadan gelen geri, kenardan gelen yana; ayak ve baldır yukarı, göğüs aşağı yöneltir
          const v0 = hyp(b.vx, b.vz), al = b.y < .45, yn = (b.x - p.x) * -Math.sin(p.h) + (b.z - p.z) * Math.cos(p.h) < 0 ? -.11 : .11, ex = al ? p.x - Math.sin(p.h) * yn : p.x, ez = al ? p.z + Math.cos(p.h) * yn : p.z;
          const N = yuzey(b.x - ex, b.z - ez, b.vx - p.vx, b.vz - p.vz, al ? .22 : .36), ny = clamp(.1 - .1 * b.y, -.05, .09) + (this.rand() - .5) * .14, nl = hyp(1, ny); merkez = 1 - Math.abs(N[2]);
          sektir(b, N[0] / nl, ny / nl, N[1] / nl, al ? .32 : .18, .3, p.vx, 0, p.vz); b.vy = clamp(b.vy, -1, 4.2);
          const v1 = hyp(b.vx, b.vz), en = Math.max(3, v0 * .6); if (v1 > en) { b.vx *= en / v1; b.vz *= en / v1; }
          const own = -Math.sign(this.gx(p.t)); if (!this.shotBy && b.vx * own > 2 && F.hx - b.x * own < 10) { b.vx = 2 * own; b.vz *= .6; b.vy = Math.min(b.vy, 1.6); }   // uzaklaştırılan top arkadaşına çarpınca kendi kalesine fırlamasın
          b.wx = b.wy = b.wz = 0;
          this.lastTouch = p; p.noTouch = .25; this.passTo = null; this.after = null; this.emit('block', { p, v: rel, x: b.x, y: b.y, z: b.z }); this.pathT = 0;
          if (rel > 17 && merkez > .55) this.setAct(p, 'stumble');
        }
        return;
      }
      { const dx = p.x + Math.cos(p.h) * .2 - b.x, dz = p.z + Math.sin(p.h) * .2 - b.z, yak = (dx * (b.vx - p.vx) + dz * (b.vz - p.vz)) / (bd || 1); if (yak > 1.5 && bd > (b.y < .8 ? .34 : .22) && !this.players.some(q => q.t !== p.t && hyp(q.x - b.x, q.z - b.z) < .8)) return; }      // top hâlâ geliyorsa ayağa ya da göğse değene kadar beklenir
      if (p !== this.ctrl && p.r && !p.act && this.gelisine(p)) return;
      if (b.y < .8) this.take(p, true);
      else if (b.y < 1.55 && b.vy < 2) { p.alT = 0; this.lastTouch = p; b.vx = p.vx * .9 + b.vx * .08; b.vz = p.vz * .9 + b.vz * .08; b.vy = -1; p.noTouch = .12; if (!p.act) this.setAct(p, 'chest'); this.emit('trap', { p }); this.passTo = p; }
      else if (b.y < 2.25 && !p.act && p !== this.ctrl) this.aiHeader(p);
    }
    /* Uçarak kafa ve röveşata: topun az sonra nerede olacağına bakılır, kale yakınında ve uygun yükseklikteyse oyuncu atılır. İnsanda bekleyen şut komutu gerekir. */
    havada() {
      const b = this.ball; if (!Mac.YENI.hava || this.state !== 'play' || this.owner || b.y < .45 && b.vy < 2 || hyp(b.vx, b.vz) < 2) return;
      for (const p of this.players) {
        const q = this.buffer, ben = p === this.ctrl; if (!p.r || p.yok || p.act || p.noTouch > 0 || ben && !(q && q.kind === 'shot' && (!q.p || q.p === p)) || !ben && p.havT > this.time) continue; const gx = this.gx(p.t), u = hyp(gx - p.x, p.z); if (u > 10 || hyp(b.x - p.x, b.z - p.z) > 5) continue;
        const yer = s => [b.x + b.vx * s - p.x, b.y + b.vy * s - .5 * G * s * s, b.z + b.vz * s - p.z], kx = (gx - p.x) / u, kz = -p.z / u, sp = hyp(p.vx, p.vz);
        { const [x, y, z] = yer(.2), d = hyp(x, z), il = (x * kx + z * kz) / (d || 1); if (y > .55 && y < 1.35 && d > 1.05 && d < 1.85 && il > .45 && sp > 2.2 && (ben || this.nearestOpp(p, true).d > .7)) {      // topa koşarak yetişemez, uçar
          const o = { ce: 2, hit: .2, dx: x / d, dz: z / d, v: d * 3.4, dur: 1.45, tz: q && ben ? undefined : -Math.sign(this.players[(1 - p.t) * 5].z || .1) * 1.1, h: .3 + this.rand() * .8 }; p.h = Math.atan2(z, x); this.startKick(p, 'header', .75, ben ? q.aim : { x: kx, z: kz }, o); p.stam -= 5; if (ben) this.buffer = null; return; } }
        { const [x, y, z] = yer(.26), d = hyp(x, z), yon = Math.cos(p.h) * kx + Math.sin(p.h) * kz; if (y > 1.35 && y < 1.9 && d < .6 && yon < -.25 && u < 9 && this.nearestOpp(p, true).d > .9) {      // sırtı kaleye dönük, top baş hizasında
          if (!ben && this.rand() > .3) { p.havT = this.time + 1.5; continue; } this.setAct(p, 'kick', { ce: 2, kind: 'shot', first: true, vole: 1, power: .6, aim: ben ? q.aim : { x: kx, z: kz }, hit: .26, dur: 1.5, tz: ben ? undefined : (this.rand() < .5 ? -1 : 1) * 1.2, h: .5 + this.rand() }); p.vx *= .4; p.vz *= .4; p.stam -= 6; if (ben) this.buffer = null; return; } }
      }
    }
    // yapay zekâ havadan gelen topa kale yakınında bekletmeden vurur: yüksekse kafa, diz ile göğüs arasındaysa vole
    gelisine(p) {
      const b = this.ball, u = hyp(this.gx(p.t) - b.x, b.z); if (b.y < .42 || u > 10.5 || !this.lastTouch || this.xg(b.x, b.z, p.t) < .07) return false;
      if (b.y > 1.2) { if (b.y > 2.25 || b.y + b.vy * .14 < 1) return false; this.aiHeader(p); return true; }
      if (this.laneBlock(b.x, b.z, this.gx(p.t), b.z * .2, p.t, .5) > 1.1) return false;
      this.take(p); this.startKick(p, 'shot', .45 + .3 * this.rand(), null, { first: true, vole: 1, tz: (this.rand() < .5 ? -1 : 1) * (F.goalW / 2 - .5 * this.rand() - .25), h: .3 + this.rand() * 1.1 }); return true;
    }
    inBox(p) { const own = -this.gx(p.t); return Math.abs(p.x - own) < F.boxD && Math.abs(p.z) < F.boxZ; }

    // ayağa bağlı değil: her dokunuşta top öne açılır, sonra oyuncu yetişir
    dribble(p, dt) {
      const b = this.ball, sp = hyp(p.vx, p.vz), dh = Math.abs(angDiff(p.h, Math.atan2(p.tdz, p.tdx)));
      const kicking = p.act && p.act.type === 'kick' && !p.act.done;
      p.touchT += dt;
      if (p.touchT >= p.touchLen || dh > .5 && p.touchT > .1) {
        const fast = clamp((sp - 4.2) / 3, 0, 1);
        p.touchT = 0; p.touchLen = lerp(.335, .435, fast); p.gap = kicking ? 0 : (sp < .6 ? 0 : lerp(.06, .62, fast) * (1.25 - .5 * p.c.kontrol));
        p.tdx = Math.cos(p.h); p.tdz = Math.sin(p.h);
        if (sp > 1) this.emit('touch', { p, v: sp });
      }
      const u = clamp(p.touchT / p.touchLen, 0, 1), lead = kicking ? .38 : .44 + .02 * sp + p.gap * 4 * u * (1 - u);
      let tx = p.x + p.tdx * lead, tz = p.z + p.tdz * lead;
      if (!kicking && (sp < 2.5 || Mac.YENI.topla && sp < 5)) {                               // durağanken topu rakipten sakla
        const o = this.nearestOpp(p); if (o.d < 1.6) { const l = o.d || 1, k = Mac.YENI.topla ? .25 * clamp((5 - sp) / 2.5, 0, 1) : .22; tx -= (o.p.x - p.x) / l * k; tz -= (o.p.z - p.z) / l * k; }
      }
      if (p !== this.ctrl) { const s = -Math.sign(this.gx(p.t)); if (tx * s > F.hx - .6 && Math.abs(tz) < F.goalW / 2 + .5) tx = s * (F.hx - .6); }   // yapay zekâ topu kendi kalesine sürmez
      const wx = p.vx + (tx - b.x) * 13, wz = p.vz + (tz - b.z) * 13; let ax = wx - b.vx, az = wz - b.vz;
      const l = hyp(ax, az), m = (u < .35 || p.skillT > 0 || kicking ? 85 : u < .65 && sp > 2.5 ? 8 : 38) * dt;      // iki dokunuş arasında top serbest yuvarlanır
      if (l > m) { ax *= m / l; az *= m / l; }
      b.vx += ax; b.vz += az; b.wx = b.vz / R; b.wz = -b.vx / R; b.wy = 0;
      if (hyp(b.x - p.x, b.z - p.z) > 1.75 || b.y > 1.2) { this.owner = null; p.noTouch = .05; }
    }

    // topu yeni alan oyuncuya rakip hemen dalmaz; süresi zorluğa bağlıdır (yalnız insanın takımı için)
    rahat(o) { return o.t === this.human && this.time - (o.alZ === undefined ? -9 : o.alZ) < (this.diff[1 - o.t].rahat || 0); }
    contest(dt) {
      const o = this.owner, b = this.ball; if (!o || o.holding || this.rahat(o)) return;
      const od = hyp(o.x - b.x, o.z - b.z);
      for (const q of this.players) {
        if (q.t === o.t || q.noTouch > 0 || q.act && q.act.type !== 'tackle' && q.act.type !== 'kick' && q.act.type !== 'chest') continue;
        const d = hyp(q.x + Math.cos(q.h) * .15 - b.x, q.z + Math.sin(q.h) * .15 - b.z);
        if (q.r === 0 && this.elle(q) && d < 1.05 && q.tackCd <= 0) {      // kaleci ayağa kapanır
          q.tackCd = .7; if (this.rand() < .3 + .3 * clamp(od - .4, 0, 1) + .2 * q.c.savunma) { this.teams[q.t].saves++; q.saves++; this.hold(q); this.emit('save', { p: q, x: b.x, y: b.y, z: b.z }); return; }
          continue;
        }
        if (d < .52 && od > .66 && o.skillT <= 0 && this.rand() < dt * 9 * (.6 + q.c.savunma * .8)) { this.win(q, o, true); return; }
      }
    }
    // tus: müdahale hareketiyle kazanıldı (kendiliğinden kapılan top antrenman görevini bitirmez)
    win(q, o, clean, tus) {
      const b = this.ball; this.teams[q.t].tackles++; q.tackles++;
      this.emit('tackle', { p: q, v: 1, x: b.x, z: b.z }); if (this.ant && tus && q === this.ctrl) this.ant.kap = this.time;
      o.noTouch = .45; if (!o.act || o.act.type !== 'fall') this.setAct(o, 'stumble');
      if (clean) { this.take(q); }
      else {
        this.owner = null; this.lastTouch = q; this.assist = null; q.noTouch = .12;
        // ayak topa ne kadar yandan değerse top o kadar yana gider; topun sahibi de arkasındaysa sıkışan top ondan sekip havalanır
        const c = Math.cos(q.h), s = Math.sin(q.h), y = this.ayakYan(q) , k = Math.sqrt(1 - y * y), ny = .12; sektir(b, (c * k - s * y) * .993, ny, (s * k + c * y) * .993, .3, .35, q.vx + c * 4.5, 0, q.vz + s * 4.5, 9);
        const rx = b.vx - o.vx, rz = b.vz - o.vz, ox = b.x - o.x, oz = b.z - o.z, l = hyp(rx, rz) || 1; if (rx * ox + rz * oz < 0 && Math.abs(ox * rz - oz * rx) / l < .3 && hyp(ox, oz) < .9) { const N = yuzey(ox, oz, rx, rz, .3); sektir(b, N[0], 0, N[1], .2, .3, o.vx * .6, 0, o.vz * .6); b.vy += 1.2; }
        const v = hyp(b.vx, b.vz), w = clamp(v, 2.5, 7.5) / (v || 1); b.vx *= w; b.vz *= w; b.vy = clamp(b.vy, 0, 2.4); this.pathT = 0;
      }
    }
    // topun, müdahale eden ayağın çizgisine göre yana kayıklığı: 0 tam ortadan, ±0,95 ucundan
    ayakYan(q) { const b = this.ball; return clamp(((b.z - q.z) * Math.cos(q.h) - (b.x - q.x) * Math.sin(q.h)) / .3 + (this.rand() - .5) * .3, -.95, .95); }
    /* ---------- denge ---------- */
    // Adım döngüsü: hızlandıkça ayak yerde daha az kalır. Basan ayak: 1 sol, -1 sağ, 0 ikisi de havada (dururken ikisi de yerde, 2)
    basan(q) { const v = hyp(q.vx, q.vz); if (v < .6) return 2; const f = q.phase / PI, u = f - Math.floor(f); return u < lerp(.66, .3, clamp(v / 7.5, 0, 1)) ? Math.floor(f) % 2 ? -1 : 1 : 0; }
    /* Sarsıntı. ix, iz: bedene gelen hız değişimi (m/sn). Kütle, yorgunluk, basan ayak ve darbenin yönü dayanma gücünü belirler; bacak: darbe ayağa gelir (kayarak girilen rakip). 0: sarsılmaz, 1: sendeler, 2: düşer */
    denge(q, ix, iz, bacak) {
      const J = hyp(ix, iz); if (J < .8) return 0; const c = Math.cos(q.h), s = Math.sin(q.h), b = this.basan(q), sol = (ix * s - iz * c) / J, ileri = (ix * c + iz * s) / J;
      const g = Math.sqrt(kutle(q) / 64) * (.78 + .22 * q.stam / 100);
      if (bacak) return J > (b ? 1.9 : 4.2) * g ? 2 : 1;                                   // ağırlık o ayaktaysa bacağı süpürülür, havadaysa üstünden aşar
      const r = J / (DAYAN * g * (b === 2 ? 1.05 : b ? 1 + .25 * sol * b : .8) * (ileri < -.4 ? .9 : 1)); return r > 1.25 ? 2 : r > 1 ? 1 : 0;      // basan ayağın yanına itilen dayanır, öbür yana itilen açığa düşer
    }
    // düşmenin çeşidi hıza ve yöne göre: 1 öne takla, 2 yana yuvarlanma, 3 göğüs üstünde kayma, 0 olduğu yere
    dusCe(a, v) { if (!Mac.YENI.dusme) return 0; if (!Mac.YENI.darbe) return a < .75 && v > 4.6 ? 1 : 0; return a < .75 ? v > 4.6 && this.rand() < .55 ? 1 : v > 2.8 ? 3 : 0 : a < 2.3 && v > 3 ? 2 : 0; }
    // darbeye uygun sendeleme ya da düşme; yon: gövdenin gittiği yön (oyuncunun baktığı yere göre, + sağı)
    sars(q, ix, iz, bacak, en) {
      const k = Math.max(en || 0, this.denge(q, ix, iz, bacak)); if (!k) return 0; const fx = q.vx * .7 + ix * (bacak ? -.45 : 1), fz = q.vz * .7 + iz * (bacak ? -.45 : 1), yon = hyp(fx, fz) > .3 ? angDiff(Math.atan2(fz, fx), q.h) : 0;
      if (bacak) { q.vx += ix * .25; q.vz += iz * .25; } if (k === 2 && this.owner === q) { this.owner = null; q.noTouch = .5; this.pathT = 0; } this.setAct(q, k === 2 ? 'fall' : 'stumble', { yon, ce: k === 2 ? this.dusCe(Math.abs(yon), hyp(q.vx, q.vz)) : 0, dur: k === 2 && bacak ? 1 : DUR[k === 2 ? 'fall' : 'stumble'] }); return k;
    }
    /* Faul: top faule uğrayan takımda kalacaksa hakem avantaj verir, oyun sürer. Arkadan ya da hızlı kayan ve üçüncü faulünü yapan sarı kart görür; ikinci sarı bir dakika kenarda bekletir. */
    foul(q, o) {
      if (this.state !== 'play') return;
      const kay = q.act && q.act.type === 'slide', hiz = hyp(q.vx, q.vz), arka = Math.cos(angDiff(q.h, o.h)) > .55, gv = kay ? hiz + 1.5 : 3; this.teams[q.t].fouls++; q.faul = (q.faul || 0) + 1;
      const own = -this.gx(q.t), pen = Math.abs(o.x - own) < F.boxD && Math.abs(o.z) < F.boxZ, ayak = !pen && !this.ant && this.owner === o && (o.x - own) * -Math.sign(own) > 11 && this.rand() < (kay ? .25 : .55) && !this.players.some(p => p.t === q.t && p !== q && hyp(p.x - o.x, p.z - o.z) < 1.8);      // bazen sendeler ama topu bırakmaz: avantaj sürer
      if (ayak) { this.setAct(o, 'stumble', { yon: 0 }); q.noTouch = Math.max(q.noTouch, .9); q.tackCd = Math.max(q.tackCd, 1.2); } else { this.sars(o, Math.cos(q.h) * gv, Math.sin(q.h) * gv, true, 2); o.act.dur = DUR.fall; }
      const kart = !this.ant && q.r > 0 && (kay && (arka || hiz > 6) || q.faul > 2) && !this.kartlar.includes(q);
      if (kart) this.kartlar.push(q);
      const f = { q, o, t: this.time, team: o.t, pen, own, kart, x: clamp(o.x, -F.hx + 1, F.hx - 1), z: clamp(o.z, -F.hz + .5, F.hz - .5) };
      this.emit('foul', { p: q, on: o, pen, kart });
      if (!pen && !this.av && !this.ant && this.avantajli(o, q)) { this.av = f; this.emit('avantaj', { t: o.t, p: o }); return; }
      this.faulCal(f);
    }
    faulCal(f) {
      this.av = null; const kart = this.kartlar.length > 0; this.emit('whistle', { n: 1 });
      if (f.pen) this.setRestart('penalty', f.team, f.own - Math.sign(f.own) * F.pen, 0); else this.setRestart('freekick', f.team, f.x, f.z);
      this.restart.kart = kart; this.restart.faul = f;
    }
    // topa faule uğrayan takımın bir arkadaşı rakipten belirgin önce mi yetişir?
    avantajli(o, q) {
      const b = this.ball, dir = this.teams[o.t].dir; if (b.x * dir < -9) return false; if (this.owner) return this.owner.t === o.t;
      this.path = predict(b, 2.4, .08); this.pathT = .045; let a = 9, r = 9; for (const p of this.players) if (!p.yok && p !== o && p !== q && !(p.act && p.act.type === 'fall')) { const t = this.intercept(p).t; if (p.t === o.t) { if (p.r) a = Math.min(a, t); } else r = Math.min(r, t); }
      return a < .95 && a < r - .2;
    }
    // avantaj: takım topu alıp ilerler ya da şut çekerse biter; top hemen kaybedilirse faul yerine dönülür
    avantajAdim() {
      const f = this.av, o = this.owner, t = this.time - f.t, s = this.shotBy; if (s && s.p.t === f.team && s.t > f.t) { this.av = null; return; }
      if (o && o.t !== f.team || !o && t > 1.2 && this.lastTouch && this.lastTouch.t !== f.team || !o && Math.abs(this.ball.x) > F.hx) { this.faulCal(f); return; }
      if (t > 2.4 || o && t > 1.1 && hyp(this.ball.x - f.x, this.ball.z - f.z) > 6) this.av = null;
    }
    // bekleyen kartlar oyun durunca gösterilir
    kartGoster() {
      const L = this.kartlar; if (!L.length || this.seri) return; this.kartlar = [];
      for (const q of L) { if (q.dis) continue; const n = q.sari = (q.sari || 0) + 1; this.teams[q.t].sari = (this.teams[q.t].sari || 0) + 1; this.emit('kart', { p: q, n: Math.min(2, n) }); if (n > 1) { q.sari = 1; this.disari(q); } }
    }
    /* Ceza: oyuncu yakın kenara yürüyüp bekler. Oyun hesabında sahada yoktur (yok), çizimde yeri dis içindedir. */
    disari(p) {
      p.dis = { t: CEZA, x: p.x, z: p.z, h: p.h, v: 0, f: p.phase }; Object.assign(p, { yok: true, x: 60, z: 30 + p.id, vx: 0, vz: 0, y: 0, mx: 0, mz: 0, act: null, holding: false, run: 0, mark: null });
      if (this.owner === p) this.owner = null; if (this.passTo === p) this.passTo = null; if (this.ctrl === p) { this.ctrl = this.vurucu(p.t); this.charge = this.buffer = null; }
    }
    disAdim(p, dt) {
      const d = p.dis, k = this.teams[p.t].dir, X = d.t > 0 ? -k * 5 : d.x, Z = d.t > 0 ? 12.6 : 10.9, dx = X - d.x, dz = Z - d.z, l = hyp(dx, dz), v = Math.min(3.6, l * 2.2); d.v += clamp(v - d.v, -7 * dt, 5 * dt);
      if (l > .1) { d.x += dx / l * d.v * dt; d.z += dz / l * d.v * dt; } const a = angDiff(l > .35 ? Math.atan2(dz, dx) : -PI / 2, d.h); d.h += clamp(a, -6 * dt, 6 * dt); d.f += d.v / 1.4 * dt * PI;
      if (this.state === 'play' || this.state === 'restart') d.t -= dt;
      if (d.t <= 0 && l < .15) { Object.assign(p, { yok: false, dis: null, x: d.x, z: d.z, h: d.h, tx: d.x, tz: d.z }); this.emit('don', { p }); }
    }

    /* ---------- hareketler ---------- */
    startTackle(p) {
      if (this.busy(p) || p.tackCd > 0) return;
      p.tackCd = .75; const b = this.ball, d = this.dBall(p);
      if (d < 2.4) p.h = Math.atan2(b.z - p.z, b.x - p.x);
      this.setAct(p, 'tackle'); const k = d < 2.2 ? 2.2 : 1; p.vx += Math.cos(p.h) * k; p.vz += Math.sin(p.h) * k;
      this.emit('swing', { p });
    }
    startSlide(p) {
      if (this.busy(p) || p.tackCd > 0) return;
      const b = this.ball, d = this.dBall(p), T = clamp(d / 8, 0, .45);
      if (d < 5) p.h = Math.atan2(b.z + b.vz * T - p.z, b.x + b.vx * T - p.x);
      p.tackCd = 1.4; this.setAct(p, 'slide', { dx: Math.cos(p.h), dz: Math.sin(p.h), v: clamp(p.vx * Math.cos(p.h) + p.vz * Math.sin(p.h) + .25, 3.2, 7.2), hitBall: false });      // kayma, geliş hızı kadar sürer
      p.stam -= 5;
      this.emit('slide', { p });
    }
    startSkill(p, ix, iz) {
      if (this.busy(p) || p.skillCd > 0 || this.owner !== p || p.holding || p.stam < 6) return;
      const c = Math.cos(p.h), s = Math.sin(p.h); let side = Math.sign(c * iz - s * ix);
      if (hyp(ix, iz) < .3 || Math.abs(c * iz - s * ix) < .25) { const o = this.nearestOpp(p, true).p; side = -Math.sign(c * (o.z - p.z) - s * (o.x - p.x)) || 1; }
      let a = p.h + side * .95, v = 6.6 + 1.6 * p.c.kontrol, ce = 0, dur = DUR.skill;
      if (Mac.YENI.calim) {                                             // çeşidi yön, hız ve önündeki rakip seçer
        const f = hyp(ix, iz) > .3 ? angDiff(Math.atan2(iz, ix), p.h) : 0, o = this.nearestOpp(p, true).p, on = Math.cos(p.h) * (o.x - p.x) + Math.sin(p.h) * (o.z - p.z), od = hyp(o.x - p.x, o.z - p.z), sp = hyp(p.vx, p.vz);
        if (Math.abs(f) > 1.95) { ce = 2; side = Math.sign(f); a = p.h + f; v = 5 + p.c.kontrol; dur = .4; }                    // geri: topukla dönüş
        else if (on > .4 && od < 2 && o.act && (o.act.type === 'slide' || o.act.type === 'tackle')) { ce = 1; a = p.h + f * .4; v = 5.8 + p.c.kontrol; dur = .42; }      // ayak uzatanın üstünden
        else if (on > .3 && od < 1.7 && sp > 3) { ce = 3; a = p.h + side * .7; v = 5.6 + 1.4 * p.c.kontrol; dur = .42; }                         // dibindeki rakibin çevresinde tam tur
      }
      if (p !== this.ctrl) { const s = -Math.sign(this.gx(p.t)); if ((p.x + Math.cos(a) * 3.4) * s > F.hx - 1 && Math.abs(p.z) < 4) return; }   // kendi kalesine doğru çalım atmaz
      this.setAct(p, 'skill', { side, ce, dur, don: ce === 2 ? angDiff(a, p.h) : 0 }); if (ce === 1) this.ball.vy = 3; p.skillT = ce ? dur : .36; p.skillCd = 1.25; p.stam -= 7; p.dash = { x: Math.cos(a) * v, z: Math.sin(a) * v }; if (ce !== 2) p.h += side * (ce === 1 ? 0 : .55);
      this.emit('skill', { p });
      const L = this.players.filter(q => q.t !== p.t && q.r > 0 && !q.yok && hyp(q.x - p.x, q.z - p.z) < 3.2 && (q.x - p.x) * c + (q.z - p.z) * s > .2); p.gec = L.length ? { t: this.time, c, s, L } : null;
      for (const q of this.players) if (q.t !== p.t && q.r > 0 && hyp(q.x - p.x, q.z - p.z) < 2.1 && !this.busy(q)) { if (this.rand() < .45 + .4 * p.c.kontrol - .25 * q.c.savunma) this.setAct(q, 'stumble', { dur: .5 }); }
    }
    // çalımdan sonra top hâlâ ayağındaysa ve önündeki rakip arkada kaldıysa adam geçilmiştir
    gecti(p) {
      const g = p.gec, t = this.time - g.t; if (this.owner !== p || t > 1.3) { p.gec = null; return; } if (t < .3) return;
      const q = g.L.find(q => (q.x - p.x) * g.c + (q.z - p.z) * g.s < -.35); if (q) { p.gec = null; this.teams[p.t].gecti = (this.teams[p.t].gecti || 0) + 1; this.emit('gecti', { p, q }); }
    }
    stepAct(p, dt) {
      const a = p.act, b = this.ball; if (!a) return; a.t += dt;
      if (a.type === 'kick' || a.type === 'throw' || a.type === 'header') {
        if (!a.done && a.t >= a.hit) {
          a.done = true;
          const d = hyp(b.x - p.x, b.z - p.z);
          if (a.ce === 2) {                                             // uçarak kafa ya da röveşata: top alnın ya da ayağın yanında mı?
            const kafa = a.type === 'header', hx = kafa ? p.x + a.dx * .8 : p.x, hz = kafa ? p.z + a.dz * .8 : p.z; if (hyp(b.x - hx, b.z - hz) < .62 && b.y > (kafa ? .4 : 1) && b.y < (kafa ? 1.6 : 2.2) && !this.owner && this.state === 'play') { this.pasGeldi(p); this.doKick(p, a); if (kafa) this.emit('head', { p }); }
          } else if (a.type === 'header') {
            if (d < 1 && b.y > .8 && b.y < 2.6 && !this.owner && this.state === 'play') { this.pasGeldi(p); if (a.asPass) { a.kind = a.asPass; this.doKick(p, a); } else this.doKick(p, a); this.emit('head', { p }); }
          } else if (this.state === 'restart' && this.restart.taker === p) { if (this.restart.ready) { a.restart = true; this.doKick(p, a); } }
          else if (this.owner === p && d < 1.5) this.doKick(p, a);
        }
      } else if (a.type === 'tackle') {
        const o = this.owner;
        if (!a.done && a.t > .08 && a.t < .3) {
          const d = hyp(p.x + Math.cos(p.h) * .55 - b.x, p.z + Math.sin(p.h) * .55 - b.z);
          if (d < .68 && b.y < (o && o.act && o.act.ce === 1 && o.act.type === 'skill' ? .22 : .8)) {
            a.done = true;
            if (o && o.t !== p.t && !o.holding) {
              const od = hyp(o.x - b.x, o.z - b.z), back = Math.cos(angDiff(p.h, o.h));       // arkadan mı?
              let s = .56 + .35 * (p.c.savunma - o.c.kontrol) + .3 * clamp(od - .45, 0, .8) - (back > .6 ? .28 : 0);
              if (o.skillT > 0) s *= .2;
              if (this.human === p.t) s += .1;
              if (this.rand() < s) this.win(p, o, Math.abs(this.ayakYan(p)) < .5, true);      // ayağın ortasıyla alınan top ayakta kalır, ucuyla değilen seker
              else { this.emit('tackle', { p, v: .4, x: b.x, z: b.z }); p.noTouch = .5; if (back > .6 && hyp(p.x - o.x, p.z - o.z) < 1 && this.rand() < .3) this.foul(p, o); }
            } else if (!o && p.noTouch <= 0) this.take(p, true);
          }
        }
      } else if (a.type === 'slide' && this.state === 'play') {
        const fx = p.x + a.dx * .65, fz = p.z + a.dz * .65;
        if (a.t < .62) {
          const o = this.owner;
          if (!a.hitBall && !(o && o.holding) && hyp(fx - b.x, fz - b.z) < .62 && b.y < (o && o.act && o.act.ce === 1 && o.act.type === 'skill' ? .22 : .6)) {
            a.hitBall = true; const h = hyp(p.vx, p.vz) + 2.6, y = clamp(((b.z - p.z) * a.dx - (b.x - p.x) * a.dz) / .42 + (this.rand() - .5) * .25, -.9, .9), k = Math.sqrt(1 - y * y);
            if (o && o.t !== p.t) { this.teams[p.t].tackles++; p.tackles++; o.noTouch = .5; if (this.ant && p === this.ctrl) this.ant.kap = this.time; }
            this.owner = null; this.lastTouch = p; this.passTo = null; this.assist = null; p.noTouch = .5;
            sektir(b, (a.dx * k - a.dz * y) * .985, .17, (a.dz * k + a.dx * y) * .985, .4, .4, a.dx * h, 0, a.dz * h, 15); { const v = hyp(b.vx, b.vz), w = clamp(v, 5, 11) / (v || 1); b.vx *= w; b.vz *= w; b.vy = clamp(b.vy, .4, 2.4); } this.pathT = 0; this.emit('tackle', { p, v: 1.3, x: b.x, z: b.z });
          }
          for (const q of this.players) if (q.t !== p.t && q.y < .3 && !(q.act && (q.act.type === 'fall' || q.act.type === 'dive')) && hyp(fx - q.x, fz - q.z) < .5) {
            if (a.hitBall) { if (!q.act || q.act.type !== 'stumble') this.sars(q, p.vx - q.vx * .5, p.vz - q.vz * .5, true, 1); }
            else if (q === this.owner || q === this.lastTouch) { this.foul(p, q); return; }
            else if (!q.act || q.act.type !== 'stumble') this.sars(q, 1, 0, false, 1);
          }
        }
      }
      if (p.act === a && a.t >= a.dur) p.act = null;
    }

    move(p, dt) {
      if (p.yok) return;
      const a = p.act, su = this.zem.su.length ? birikinti(this.zem, p.x, p.z) : null; let f = a ? SPD[a.type] : 1;
      const own = this.owner === p;
      p.noTouch -= dt; p.sicT = (p.sicT === undefined ? 9 : p.sicT) + dt; p.alT += dt; p.omT += dt; p.tackCd -= dt; p.skillCd -= dt; p.skillT -= dt; p.run -= dt;
      let l = hyp(p.mx, p.mz), ux = 0, uz = 0;
      if (l > .05) { ux = p.mx / l; uz = p.mz / l; l = Math.min(1, l); } else l = 0;
      const tired = clamp(p.stam / 22, .25, 1), spr = p.sprint && l > .5;
      const kos = this.state === 'restart' && this.restart.taker === p && !this.restart.ready;       // duran topa hızlı gider, yorulmaz
      let max = kos ? Math.max(8.6, p.spr * 1.15) : spr ? lerp(p.jog, p.spr, tired) : p.jog; if (own) max *= .92 + .04 * p.c.kontrol; max *= this.hava.hiz * (p.suYavas = su ? su.yavas : 1);
      if (su) { p.suT = (p.suT || 0) + hyp(p.vx, p.vz) * dt; if (p.suT > 1.1) { p.suT = 0; this.emit('su', { tur: su.tur, v: hyp(p.vx, p.vz), x: p.x, z: p.z, p }); } }
      if (this.charge && this.ctrl === p && own) max *= .9; if (p.sav > 0) max *= .82;
      if (this.state !== 'goal') p.stam = clamp(p.stam + (spr && !a && !kos ? -6.5 : l < .2 ? 9 : 4.5) * dt, 0, 100);
      if (a && a.ce === 2 && a.kind) { if (a.type === 'header') { const v = a.v * (a.t < .4 ? 1 : Math.max(0, 1 - (a.t - .4) / .45)); p.vx = a.dx * v; p.vz = a.dz * v; } else { p.vx *= 1 - 2.5 * dt; p.vz *= 1 - 2.5 * dt; } }
      else if (a && a.type === 'slide') { const v = a.v * Math.max(0, 1 - a.t / (.72 * this.hava.kay)); p.vx = a.dx * v; p.vz = a.dz * v; }
      else if (a && a.type === 'dive') { const k = a.t < .5 ? 1 : Math.max(0, 1 - (a.t - .5) / .2); p.vz = a.side * a.V * k; p.vx = 0; p.y = a.hop * Math.sin(PI * clamp(a.t / .5, 0, 1)); }
      else if (a && a.type === 'fall') { const k = Mac.YENI.darbe && a.ce ? (a.ce === 3 ? 2.6 : 3) / (this.hava.kay || 1) : 4; p.vx *= 1 - k * dt; p.vz *= 1 - k * dt; }      // hızlı düşen kayarak ya da yuvarlanarak gider
      else if (a && a.type === 'kick' && !a.done && this.state === 'restart' && this.restart.taker === p && this.restart.ready) {   // duran topa son adım: vuruş anında ayak topun yanında olur
        const b = this.ball, dx = b.x - Math.cos(p.h) * .42 - p.x, dz = b.z - Math.sin(p.h) * .42 - p.z, d = hyp(dx, dz), v = Math.min(8, d / Math.max(dt, a.hit - a.t)); p.vx = d > .02 ? dx / d * v : 0; p.vz = d > .02 ? dz / d * v : 0;
      }
      else if (p.skillT > .08 && p.dash) { p.vx = lerp(p.vx, p.dash.x, 18 * dt); p.vz = lerp(p.vz, p.dash.z, 18 * dt); }
      else {
        const wx = ux * l * max * f, wz = uz * l * max * f; let dx = wx - p.vx, dz = wz - p.vz; const d = hyp(dx, dz), sp = hyp(p.vx, p.vz);
        // hızlıyken yön değiştirmek zor: atalet
        const acc = (dx * p.vx + dz * p.vz < 0 ? 10.5 : 9 * (1 - .38 * clamp(sp / 7.5, 0, 1)) + 3 * Math.max(0, 1 - sp / 1.6)) * (own ? .95 : 1) * this.hava.tutus, m = acc * dt;      // m/sn²: ilk adım patlayıcı, 10 metre 1,8 sn; frenleyip durmak yaklaşık 1,9 metre
        if (d > m) { dx *= m / d; dz *= m / d; }
        p.vx += dx; p.vz += dz;
      }
      if (a && a.ce === 2 && a.kind) p.y = a.type === 'header' ? .3 * Math.sin(PI * clamp(a.t / .42, 0, 1)) : .24 * Math.sin(PI * clamp((a.t - .04) / .46, 0, 1)); else if (a && a.type === 'punch') p.y = .24 * Math.sin(PI * clamp((a.t + .1) / .4, 0, 1)); else if (a && a.type === 'jest') p.y = a.ce === JEST.zipla ? .34 * Math.sin(PI * clamp((a.t - .06) / .44, 0, 1)) : 0;
      else if (a && a.type === 'celebrate' && a.ce === 3) p.y = .4 * Math.min(1, a.t / .25) * clamp((2.6 - a.t) / .3, 0, 1);      // arkadaşının sırtına atlar
      else if (p.sicT < .46 && !a) p.y = p.sicH * Math.sin(PI * p.sicT / .46);      // yerdekinin üstünden atlar
      else if (a && a.type === 'header') p.y = .42 * Math.sin(PI * clamp(a.t / .5, 0, 1)); else if (!(a && a.type === 'dive')) p.y = 0;
      p.x = clamp(p.x + p.vx * dt, -F.fx + .5, F.fx - .5); p.z = clamp(p.z + p.vz * dt, -F.bz + .28, F.bz - .28);
      if (p.holding) { const s = -Math.sign(this.gx(p.t)); const e = 3 * dt, X = s * clamp(p.x * s, F.hx - F.boxD + .5, F.hx - .45), Z = clamp(p.z, -F.boxZ + .4, F.boxZ - .4); p.x += clamp(X - p.x, -e, e); p.z += clamp(Z - p.z, -e, e); }      // top elindeyken ceza alanında kalır
      // yön
      const sp = hyp(p.vx, p.vz); let want = null;
      if (a && (a.type === 'dive' || a.type === 'slide' || a.type === 'fall' || a.ce === 2 && a.kind)) want = null;
      else if (a && a.kind && !a.done && this.owner === p) { const A = a.mate && a.kind !== 'duvar' ? { x: a.mate.x - p.x, z: a.mate.z - p.z } : a.kind === 'shot' ? { x: this.gx(p.t) - p.x, z: (a.tz || 0) - p.z } : a.aim; if (A) want = Math.atan2(A.z, A.x); }
      else if (p.face && sp < 4.2) want = Math.atan2(p.face.z - p.z, p.face.x - p.x);
      else if (sp > .5 || l > .1) want = l > .1 ? Math.atan2(uz, ux) : Math.atan2(p.vz, p.vx);
      if (Mac.YENI.topla && own && !a && l < .1 && sp < 1.6 && !this.charge && !p.holding && this.state === 'play') {      // topla dururken rakiple topun arasına bedenini koyar: yan döner, komut gelince hemen bırakır
        const o = this.nearestOpp(p); if (o.d < 1.9) { const r = angDiff(Math.atan2(o.p.z - p.z, o.p.x - p.x), p.h); if (Math.abs(r) < 1.8) { p.h -= (Math.sign(r) || 1) * Math.min(1.8 - Math.abs(r), 5 * dt); want = null; } }
      }
      if (want !== null && Mac.YENI.kosu && !a && sp > 1.7 && this.state !== 'restart') {      // hızlı koşan gövde gidişten en çok bu kadar ayrılır: önce adımlar döner, yan yan kaymaz. Yönetilen oyuncu tuşa daha çok döner
        const y = Math.atan2(p.vz, p.vx), k = clamp((sp - 1.7) / 1.5, 0, 1), L = lerp(PI, p === this.ctrl || own ? .8 : .5, k); let e = angDiff(want, y); if (Math.abs(e) > 2.5) e = Math.abs(e) * (Math.sign(angDiff(p.h, y)) || 1); want = y + clamp(e, -L, L);
      }
      if (a && a.don) { const e = Math.min(1, dt / .26), k = Math.min(Math.abs(a.don), Math.abs(a.don0 || (a.don0 = a.don)) * e) * Math.sign(a.don); p.h += k; a.don -= k; if (Math.abs(a.don) < 1e-3) a.don = 0; want = null; }      // topukla dönüş
      if (want !== null) { const d = angDiff(want, p.h), m = (own ? 11 : 13) * (1 - .35 * clamp(sp / 7.5, 0, 1)) * dt; p.h += clamp(d, -m, m); }
      p.phase += (sp > .15 ? sp / lerp(1.15, 2.05, clamp(sp / 7, 0, 1)) : 0) * dt * PI;
    }
    /* Yerde yatan oyuncu: koşarak gelen üstünden atlar, yavaş gelen yanından dolanır. Topa kayan rakibin üstünden kendiliğinden atlanmaz */
    yerdeki() {
      if (!Mac.YENI.darbe || this.state !== 'play') return; for (const q of this.players) {
        const a = q.act; if (q.yok || !a || !(a.type === 'fall' && a.t > .12 && a.t < a.dur - .25 || a.type === 'slide' && a.t > .5 && a.t < .85)) continue;
        for (const p of this.players) {
          if (p === q || p.yok || p.act || p.r === 0) continue; const dx = q.x - p.x, dz = q.z - p.z, d = hyp(dx, dz), sp = hyp(p.vx, p.vz); if (d > 2.2) continue;
          if (sp > 2.6 && p.sicT > .7) { const on = (dx * p.vx + dz * p.vz) / sp, yan = Math.abs(dx * p.vz - dz * p.vx) / sp; if (on > .1 && on < .3 + sp * .17 && yan < .55) { p.sicT = 0; p.sicH = .3 + .02 * sp; this.emit('atla', { p }); } }
          else if (sp <= 2.6 && p.sicT > .46 && d < .62 && d > .01) { const k = (.62 - d) / d * .2; p.x -= dx * k; p.z -= dz * k; }
        }
      }
    }
    /* Omuz omuza mücadele: yan yana koşan iki rakip birbirine yaslanır. İri ve dinç olan yerini korur, hafif olan yavaş yavaş itilir, uzun sürerse savrulup birkaç adımda toparlanır.
       p.ik: rakibin yanı (+ sol) ve yaslanmanın gücü, p.sav: savrulmadan sonra yavaşladığı süre */
    ikili(dt) {
      if (!Mac.YENI.omuzla) return; const P = this.players, b = this.ball; for (const p of P) { p.ikH = 0; if (p.sav > 0) { p.x += p.savx * p.sav * 2.5 * dt; p.z += p.savz * p.sav * 2.5 * dt; p.sav = Math.max(0, p.sav - dt); } }
      if (this.state === 'play') for (let i = 1; i < 5; i++) for (let j = 6; j < 10; j++) {
        const p = P[i], q = P[j]; if (p.yok || q.yok || p.act || q.act || p.sav > 0 || q.sav > 0) continue; const dx = q.x - p.x, dz = q.z - p.z, d = hyp(dx, dz); if (d > 1.05 || d < .1) continue;
        const vp = hyp(p.vx, p.vz), vq = hyp(q.vx, q.vz); if (vp < 1.6 || vq < 1.6 || (p.vx * q.vx + p.vz * q.vz) / (vp * vq) < .6 || Math.abs(dx * (p.vx + q.vx) + dz * (p.vz + q.vz)) / (d * (vp + vq)) > .72 || hyp((p.x + q.x) / 2 - b.x, (p.z + q.z) / 2 - b.z) > 5) continue;
        const guc = r => kutle(r) * (.82 + .18 * r.stam / 100) * (.94 + .12 * r.c.savunma), gp = guc(p), gq = guc(q), f = (gp - gq) / (gp + gq), w = clamp((1.05 - d) / .25, 0, 1), nx = dx / d, nz = dz / d;
        for (const [r, s, o] of [[p, 1, q], [q, -1, p]]) {
          const it = r === this.ctrl ? .5 : 1, u = (.3 * s * clamp((d - .68) / .1, 0, 1) + clamp(f * 9, -.9, .9)) * it * w * dt; r.x += nx * u; r.z += nz * u;      // ikisi de yaslanır, fark hafif olanı iter
          r.ikH = w * (nx * s * Math.sin(r.h) - nz * s * Math.cos(r.h) >= 0 ? 1 : -1); if (r.ikO !== o) { r.ikO = o; r.ikT = 0; } r.ikT += dt; r.ikS = this.time;
        }
        const z = f < 0 ? p : q, g = z === p ? 1 : -1; if (z.ikT > .4 && this.rand() < dt * (.8 + 14 * Math.abs(f))) {      // hafif olan savrulur
          const k = (1.7 + 6 * Math.abs(f)) * (z === this.ctrl ? .7 : 1); z.savx = -nx * g * k; z.savz = -nz * g * k; z.vx *= .88; z.vz *= .88; z.sav = .4; z.omT = 0; z.om = 1.7 * Math.sign(z.ikH || 1); z.ikT = z.ikH = 0; this.emit('omuz', { p: z, q: z === p ? q : p });
        }
      }
      for (const p of P) { if (p.ikO && this.time - p.ikS > .3) { p.ikO = null; p.ikT = 0; } p.ik = (p.ik || 0) + clamp(p.ikH - (p.ik || 0), -5 * dt, 5 * dt); }
    }
    collide() {
      const P = this.players, G = this.state === 'restart' && this.restart.is, bar = q => { const g = G && G.get(q.id); return !!g && g[0] === 'baraj'; };
      for (let i = 0; i < 10; i++) for (let j = i + 1; j < 10; j++) {
        const a = P[i], b = P[j]; if (a.yok || b.yok || a.act && a.act.ce === 3 && a.act.type === 'celebrate' || b.act && b.act.ce === 3 && b.act.type === 'celebrate') continue; if (a.act && a.act.type === 'fall' || b.act && b.act.type === 'fall' || a.act && a.act.type === 'slide' || b.act && b.act.type === 'slide') continue;
        const dx = b.x - a.x, dz = b.z - a.z, d = hyp(dx, dz), m = G && bar(a) && bar(b) ? .4 : .66;      // barajdakiler birbirinin yanından geçip yerini alır
        if (d < m && d > 1e-4) {
          let ma = kutle(a), mb = kutle(b); if (this.state === 'restart' && !this.restart.ready) { const T = this.restart.taker; if (T === a) ma += 40; else if (T === b) mb += 40; }      // topun başına giden oyuncuya yol verilir
          const k = (m - d) / d / (ma + mb); a.x -= dx * k * mb; a.z -= dz * k * mb; b.x += dx * k * ma; b.z += dz * k * ma;      // iri olan yerini daha iyi korur
          const rv = ((b.vx - a.vx) * dx + (b.vz - a.vz) * dz) / d; if (rv < -1.5) for (const [p, s, m1] of [[a, 1, mb], [b, -1, ma]]) if (p.omT > .3) {
            if (a.t !== b.t && p.r && this.state === 'play' && !(p.act && p.act.type !== 'tackle')) this.sars(p, dx / d * rv * s * m1 / (ma + mb), dz / d * rv * s * m1 / (ma + mb));      // hızlı omuz omuza çarpışma dengeyi bozar
            p.omT = 0; p.om = clamp(-rv / 4, .45, 1) * clamp(2 * m1 / (ma + mb), .7, 1.3) * s * (dx * Math.sin(p.h) - dz * Math.cos(p.h)) / d; }      // omuz teması: yalnız çizim için, hafif olan daha çok sarsılır
          if (rv < 0) { const q = rv / (ma + mb) / d; a.vx += dx * q * mb; a.vz += dz * q * mb; b.vx -= dx * q * ma; b.vz -= dz * q * ma; }
        }
      }
      for (const p of P) for (const s of [-1, 1]) for (const z of [-F.goalW / 2, F.goalW / 2]) {      // direkler
        const dx = p.x - s * F.hx, dz = p.z - z, d = hyp(dx, dz); if (d < .4 && d > 1e-4) { p.x += dx / d * (.4 - d); p.z += dz / d * (.4 - d); }
      }
      for (const p of P) this.kaleFile(p);
    }
    /* Kalenin yan ve arka filesinden geçilmez. Kaleye yalnız önden girilir (p.agIc), içerideki yine önden çıkar. */
    kaleFile(p) {
      const s = Math.sign(p.x) || 1, X = p.x * s - F.hx, W = F.goalW / 2, D = F.goalD, z = Math.abs(p.z), y = Math.sign(p.z) || 1; if (X <= 0) { p.agIc = z < W; return; } if (p.yok || X >= D + .34 || z >= W + .34) { p.agIc = false; return; }
      if (p.agIc) { if (z > W - .3) { p.z = y * (W - .3); if (p.vz * y > 0) p.vz = 0; } if (X > D - .3) { p.x = s * (F.hx + D - .3); if (p.vx * s > 0) p.vx = 0; } }
      else if (W + .34 - z < D + .34 - X) { p.z = y * (W + .34); if (p.vz * y < 0) p.vz = 0; } else { p.x = s * (F.hx + D + .34); if (p.vx * s < 0) p.vx = 0; }
    }

    /* ---------- kaleci ---------- */
    // dokunulmasaydı kaleye girer miydi? (isabetli şut ve kurtarış sayısı için)
    kaleye(s, top) { const c = Object.assign({}, top || this.ball); for (let i = 0; i < 240; i++) { const g = stepBall(c, 1 / 120, null); if (g) return g === s; if (Math.abs(c.x) > F.hx + .4 || c.vx * s <= 0) return false; } return false; }
    elle(p) { const b = this.ball, s = -Math.sign(this.gx(p.t)); return this.inBox(p) && b.x * s > F.hx - F.boxD && Math.abs(b.z) < F.boxZ; }      // kaleci topu yalnız ceza alanında elle oynar
    gkTouch(p) {                                              // uçan / duran kalecinin topa teması
      const b = this.ball, a = p.act; if (this.owner || p.noTouch > 0) return;
      if (!this.lastTouch || this.lastTouch.t === p.t && !this.shotBy) return;
      const s = -Math.sign(this.gx(p.t)), v = hyp(b.vx, b.vy, b.vz); let hit = 0, uz = 0, uy = 0;      // uz, uy: topun avucun ortasına göre yeri
      if (Math.abs(b.x) > F.hx + .05 || !this.elle(p)) return;
      if (a && a.type === 'dive' && a.ce) { const dz = (b.z - p.z) * a.side; if (a.t > .5 || Math.abs(b.x - p.x) > .4 || b.y > .55 || dz < -.2 || dz > 1.02) return; hit = 3; uz = 0; }      // uzanan bacak
      else if (a && a.type === 'dive') {
        if (a.t > .75 || Math.abs(b.x - p.x) > .42) return;
        const th = a.ang * clamp(a.t / a.rise, 0, 1), ky = Math.cos(th), kz = Math.sin(th) * a.side;
        const dz = b.z - p.z, dy = b.y - p.y, k = clamp(dz * kz + dy * ky, .3, 2.12), d = hyp(dz - kz * k, dy - ky * k); uz = dz - kz * k; uy = dy - ky * k;
        if (d < (k > 1.5 ? .4 : .34)) hit = k > 1.5 ? 1 : 2;
      } else if (hyp(b.x - p.x, b.z - p.z) < .52 && b.y < 2.1 && !(a && a.type === 'fall')) { hit = 2; uz = (b.z - p.z) * .5; }
      if (!hit) return;
      const wasShot = this.shotBy && this.shotBy.p.t !== p.t;
      const gol = wasShot && this.kaleye(s);
      const say = () => { this.teams[p.t].saves++; p.saves++; }; if (gol && !this.shotBy.onT) { this.shotBy.onT = true; this.teams[1 - p.t].onT++; }
      if (hit < 3 && (v < 12.5 || v < 22) && this.rand() < (v < 12.5 ? 9 : v < 19 ? hit === 2 ? .7 : .3 : hit === 2 ? .18 : 0) * (1.65 - 2 * Math.min(.34, hyp(uz, uy)))) { if (gol) say(); const y = { x: b.x, y: b.y, z: b.z }; this.hold(p); if (wasShot) this.emit(gol ? 'save' : 'cel', { p, v, ...y }); if (a) p.actHold = true; return; }
      Object.assign(b, this.cel(p, s, hit, uz, uy)); b.wx = b.wy = b.wz = 0; const girdi = gol && this.kaleye(s); if (gol && !girdi) say();      // eline değse de girebilir
      this.lastTouch = p; p.noTouch = .55; p.alT = 0; if (!girdi) this.shotBy = null; this.after = null; this.passFrom = this.passTo = null; this.pathT = 0; this.emit(gol && !girdi ? 'save' : 'cel', { p, v, parry: true, x: b.x, y: b.y, z: b.z });
    }
    /* Çelme: kaleci avucunu topu kaleden uzağa gönderecek biçimde çevirir. Avuç sağlamsa top geri döner, parmak ucu ancak yolunu değiştirir: yandaki top direğin dışına, yüksek top üstten çıkar. */
    cel(p, s, hit, uz, uy) {
      const b = this.ball, dis = Math.abs(b.z) > .5 ? Math.sign(b.z) : Math.sign(b.z - p.z) || 1, uc = hit === 1 && hyp(uz, uy) > .3, J = uc ? 8 + 5 * p.c.savunma : hit === 1 ? 26 : 0, n = () => (this.rand() + this.rand() - 1) * .14; let son = null;
      const A = uc ? [[.5, .25, .83], [.45, .87, .2], [.9, .2, .4]] : [[.95, .12, .26], [.88, .2, .42], [.75, .25, .6], [.5, .3, .8]]; if (uc && b.y > 1.5 && Math.abs(b.z) < 1.35) A.unshift(A.splice(1, 1)[0]);      // avucun baktığı yön: geri, yukarı, dışa
      for (const [g, u, y] of A) {
        const a = u + uy * .5 + n(), d = dis * y + uz * .5 + n(), l = hyp(g, a, d), c = Object.assign({}, b); sektir(c, -s * g / l, a / l, d / l, .22, .3, 0, 0, p.vz * .4, J);
        const v = hyp(c.vx, c.vz); if (v > 11 && !uc) { c.vx *= 11 / v; c.vz *= 11 / v; } c.vy = clamp(c.vy, -2, 6.5); const gir = this.kaleye(s, c); if (!son || !gir) son = c; if (!gir) break;
      }
      return { vx: son.vx, vy: son.vy, vz: son.vz };
    }
    startDive(p, dz, h, tta) {
      if (Mac.YENI.kaleci && h < .5 && Math.abs(dz) > .3 && Math.abs(dz) < 1 && tta < .3) { this.setAct(p, 'dive', { ce: 1, side: Math.sign(dz), h, ang: .5, rise: .11, V: clamp(Math.abs(dz) - .75, 0, .25) / Math.max(.12, tta), hop: 0, dur: .7 }); p.face = null; p.h = this.teams[p.t].dir > 0 ? 0 : PI; this.emit('dive', { p }); return; }      // yatmaya vakit yok: ayağıyla çıkarır
      const df = this.diff[p.t], side = Math.sign(dz) || 1, rise = df.ucus * (1.15 - .3 * p.c.savunma), ang = Math.acos(clamp((h - .1) / 2.05, .06, .96));
      const f = clamp(tta / rise, .25, 1), V = clamp((Math.abs(dz) - 1.9 * Math.sin(ang * f)) / Math.max(.12, tta), .15, 4.4);
      this.setAct(p, 'dive', { side, h, ang, rise, V, hop: h > 1.1 ? .28 : .08 }); p.face = null; p.h = this.teams[p.t].dir > 0 ? 0 : PI; this.emit('dive', { p });
    }

    /* ---------- insan oyuncu ---------- */
    // tuşlar şu an hücum için mi (pas, şut) savunma için mi (değiştir, müdahale) çalışıyor? Rakibin rakibe pasında savunma.
    hucum() {
      const h = this.human, o = this.owner, q = this.passTo; if (this.state === 'restart') return this.restart.team === h; if (o) return o.t === h;
      return q ? q.t === h : !!(this.lastTouch && this.lastTouch.t === h || this.ctrl && this.dBall(this.ctrl) < 3.2);
    }
    handleHuman(dt) {
      const i = this.inp, p = this.ctrl, b = this.ball; if (!p) return;
      const edge = {}, up = {};
      for (const k of ['pass', 'shoot', 'lob', 'thru', 'skill']) { edge[k] = i[k] && !this.prevBtn[k]; up[k] = !i[k] && this.prevBtn[k]; this.prevBtn[k] = i[k]; }
      const il = hyp(i.x, i.z), aim = il > .25 ? { x: i.x / il, z: i.z / il } : null;
      const rs = this.state === 'restart' ? this.restart : null;
      if (this.pk) { this.charge = null; this.kaleciYonet(i, edge.shoot); return; }
      if (rs) {
        if (rs.team !== this.human || !rs.ready) { this.charge = null; if (rs.team === this.human) { for (const k of ['pass', 'lob', 'thru']) if (edge[k]) rs.erken = { k, t: this.time }; for (const k in up) if (i[k]) this.prevBtn[k] = false; if (rs.taker !== p) p.mx = p.mz = 0; } else { p.mx = i.x; p.mz = i.z; p.sprint = i.sprint; } return; }
        if (rs.erken) { const e = rs.erken; rs.erken = null; if (!i[e.k] && this.time - e.t < .9 && rs.kind !== 'penalty') { this.startKick(p, e.k, .35, aim, {}); return; } }      // oyuncu yerleşirken basılıp bırakılan pas
        p.mx = p.mz = 0; if (aim && !p.act) { const m = angDiff(Math.atan2(aim.z, aim.x), p.h); p.h += clamp(m, -7 * dt, 7 * dt); }
      } else if (this.state === 'play') {
        p.mx = i.x; p.mz = i.z; p.sprint = i.sprint; p.face = null;
        if (this.passTo === p && !this.owner) {                    // pası alan topa kendisi gider
          const t = this.bulus(p);
          this.steer(p, t.x, t.z, true); if (hyp(t.x - p.x, t.z - p.z) < .3) p.face = b;      // pas yoldayken basılan yön oyuncuyu toptan uzaklaştırmaz; top alınınca yön oyuncunundur
        }
      } else return;
      if (p.holding) { p.mx *= .5; p.mz *= .5; p.sprint = false; if (p.holdT > 5 && !this.busy(p)) { this.charge = null; this.kaleciAt(p); return; } }
      const free = !this.owner && !rs, attack = this.hucum();
      if (attack) {
        for (const k of ['pass', 'shoot', 'lob', 'thru']) if (edge[k]) this.buffer = null, this.charge = { k, t: 0, vk: i.sprint, o: this.owner === p || rs ? p : null };
        if (edge.skill && !rs) this.startSkill(p, i.x, i.z);
        if (this.charge && this.charge.o && this.charge.o !== p) this.charge = null;      // top ayağındayken basılan komut, kontrol geçince yeni oyuncuya kalmaz
        const c = this.charge;
        if (c) {
          if (aim) { c.aim = aim; c.aT = this.time; } const yon = aim || (c.aim && this.time - c.aT < .2 ? c.aim : null);      // yön tuşla birlikte bırakılsa da geçerlidir
          c.t += dt; c.p = clamp(c.t / (c.k === 'shoot' ? .8 : .7), 0, 1);
          if (up[c.k] || !i[c.k]) {
            const kind = c.k === 'shoot' ? 'shot' : c.k, power = Math.max(c.k === 'shoot' ? .12 : .05, c.p); this.charge = null;
            if (this.owner === p || rs) { if (!this.startKick(p, rs && rs.kind === 'penalty' ? 'shot' : kind === 'shot' && rs && p.r === 0 ? 'lob' : kind, power, yon, { vk: c.vk }) && !rs && !(p.act && p.act.kind)) this.buffer = { kind, power, aim: yon, vk: c.vk, p, t: p.holding ? 1.6 : .2 }; }      // hareketi bitmek üzereyken verilen komut kısa süre bekler (yerdeki kaleci kalkana kadar)
            else if (free) this.buffer = { kind, power, aim: yon, vk: c.vk, t: .75 };
          }
        }
      } else {
        this.charge = null;
        if (edge.pass) this.switchPlayer(aim);
        if (edge.shoot) this.startTackle(p);
        if (edge.lob) this.startSlide(p);
        if (i.thru) this.baskiT = this.time;      // basılı tutulurken ikinci oyuncu da topa basar
        if (i.skill) this.cikT = this.time;       // basılı tutulurken kaleci topun üstüne çıkar
      }
      if (this.buffer) { this.buffer.t -= dt; if (aim) this.buffer.aim = aim; if (this.buffer.t < 0) this.buffer = null; else if (this.buffer.p === p && this.owner === p && !this.busy(p)) { const q = this.buffer; this.buffer = null; this.startKick(p, q.kind, q.power, q.aim, { vk: q.vk }); } }
      // vuruş anına kadar yön verilebilir, topa vurulduktan hemen sonra falso eklenebilir
      if (p.act && p.act.kind && !p.act.done && aim) p.act.aim = p.act.mate ? aim : this.guvenli(p, aim, p.act.power, p.act.kind);
      if (this.after && this.shotBy) {
        this.after.t -= dt; if (this.after.t < 0) this.after = null;
        else { const v = hyp(b.vx, b.vz) || 1, side = (b.vx * i.z - b.vz * i.x) / v; b.wy = clamp(b.wy - side * 190 * dt, -70, 70); this.after.k = (this.after.k || 0) + Math.abs(side) * dt; if (this.after.k > .1 && !this.after.e) { this.after.e = 1; this.emit('falso', { p: this.shotBy.p }); } }
      }
    }
    /* Rakip penaltısında kaleci: yön köşeyi seçer, D atlatır. Vuruştan az önce basılırsa top ayaktan çıkınca atlar. Hiç dokunulmazsa kaleci kendi karar verir. */
    kaleciYonet(i, bas) {
      const k = this.pk, p = k.p, yan = Math.abs(i.z) > .35 ? Math.sign(i.z) : 0; if (yan || bas) k.el = 1; if (yan) { k.yan = yan; k.yT = this.time; } else if (this.time - (k.yT || -9) > .3) k.yan = 0;
      if (bas) k.atla = this.time; if (!k.el || p.act) return; const s = Math.sign(-this.gx(p.t)); p.sprint = false; p.face = this.ball; const x = s * (F.hx - .55), z = k.yan * .22; p.mx = clamp((x - p.x) * 2, -1, 1); p.mz = clamp((z - p.z) * 1.6, -.5, .5);      // seçtiği yana hafifçe kayar
      if (this.state !== 'play' || this.time - k.atla > .4) return; k.atla = -9; let q = null; for (const e of predict(this.ball, 1.3, .02)) if (e.x * s >= p.x * s) { q = e; break; } if (!q) return;
      const dz = q.z - p.z, oku = !k.yan ? Math.abs(dz) < .5 : Math.sign(dz) === k.yan || Math.abs(dz) < .3, e = () => (this.rand() + this.rand() - 1) * 1.8, hd = oku ? dz + e() : k.yan ? k.yan * 1.5 : 0; if (!k.yan && !oku) { this.setAct(p, 'jest', { ce: 0, dur: .4 }); return; } this.startDive(p, hd, oku ? clamp(q.y + e(), .3, 1.8) : .8, Math.max(.1, q.t)); if (p.act && !p.act.ce) p.act.rise *= .9;      // köşeyi önceden seçen daha çabuk uzanır, yüksekliği ancak kabaca kestirir
    }
    switchPlayer(aim) {
      const b = this.ball, own = -this.gx(this.human); let best = null, bs = 1e9;
      for (const q of this.team(this.human)) {
        if (q.r === 0 || q === this.ctrl || q.act && q.act.type === 'fall') continue;
        let s = hyp(q.x - b.x - b.vx * .3, q.z - b.z - b.vz * .3); if ((q.x - b.x) * Math.sign(own) < 0) s += 2.5;
        if (aim) s -= ((q.x - this.ctrl.x) * aim.x + (q.z - this.ctrl.z) * aim.z) * .5;
        if (s < bs) { bs = s; best = q; }
      }
      if (best) { this.ctrl = best; this.switchCd = 1.6; this.emit('switch', {}); }
    }
    autoSwitch(dt) {
      if (this.pk) return; this.switchCd -= dt; const o = this.owner, c = this.ctrl;
      if (o && o.t === this.human) { this.ctrl = o; return; }
      if (c.r === 0) { this.switchCd = 0; this.switchPlayer(null); return; }
      if (this.switchCd > 0 || this.busy(c) || this.passTo && this.passTo.t === this.human) return;
      let best = null, bd = 1e9; for (const q of this.team(this.human)) if (q.r > 0 && !(q.act && q.act.type === 'fall')) { const d = o ? this.dBall(q) : this.intercept(q).t * 6; if (d < bd) { bd = d; best = q; } }
      const cd = o ? this.dBall(c) : this.intercept(c).t * 6;
      if (best !== c && cd - bd > (o ? 4.5 : 2.5)) { this.ctrl = best; this.switchCd = 1.3; }
    }

    /* ---------- ana döngü ---------- */
    step(dt) {
      this.time += dt; this.st += dt; const b = this.ball, S = this.state, once = this.ctrl;
      if (S === 'full') { for (const p of this.players) { if (p.dis) this.disAdim(p, dt); if (!p.act) p.mx = p.mz = 0; this.stepAct(p, dt); this.move(p, dt); } return; }
      this.pathT -= dt;
      if (!this.owner && this.pathT <= 0) { this.path = predict(b, 2.4, .08); this.pathT = .045; }
      if (S === 'toren') { for (const p of this.players) { p.mx = p.mz = 0; } this.torenAdim(); }
      else if (this.seri && (S === 'play' || S === 'restart' || S === 'seri')) { this.seriAi(dt); if (this.human >= 0 && S !== 'seri') this.handleHuman(dt); }
      else if (S === 'play' || S === 'restart') { this.ai(dt); if (this.human >= 0) { if (S === 'play') this.autoSwitch(dt); this.handleHuman(dt); } if (this.state === 'restart') { this.mesafe(); this.tepki(); } }
      else if (S === 'goal') this.aiGoal(dt);
      for (const p of this.players) { if (p.dis) this.disAdim(p, dt); this.stepAct(p, dt); this.move(p, dt); if (p.gec) this.gecti(p); }
      this.collide(); this.ikili(dt); this.yerdeki(); this.iste();
      if (S === 'restart' && this.state === 'restart') this.stepRestart(dt);

      // top
      const o = this.owner; let goal = 0;
      if (o && o.holding) {
        const dv = o.act && o.act.type === 'dive', k = dv ? 1.5 : .34;
        if (dv) { const th = o.act.ang * clamp(o.act.t / o.act.rise, 0, 1), dn = clamp((o.act.t - .5) / .3, 0, 1); b.x = o.x + Math.cos(o.h) * .2; b.z = o.z + Math.sin(th) * k * o.act.side * (1 - .5 * dn); b.y = Math.max(.2, o.y + Math.cos(th) * k); }
        else { b.x = o.x + Math.cos(o.h) * k; b.z = o.z + Math.sin(o.h) * k; b.y = 1.05; }
        b.vx = b.vy = b.vz = 0; b.wx = b.wy = b.wz = 0;
      } else if (this.state === 'restart' && this.restart.placed) { /* top yerinde */ }
      else {
        if (o && this.state === 'play') { this.dribble(o, dt); }
        const n0 = this.ev.length; goal = stepBall(b, dt, this.ev, !!this.owner); if (this.sek && this.sek.b) for (let i = n0; i < this.ev.length; i++) if (this.ev[i].type === 'bariyer') this.sek.v = 1;
      }
      const w = hyp(b.wx, b.wy, b.wz);
      if (w > .01) { const q = this.bq, a = w * dt / 2, s = Math.sin(a) / w, x = b.wx * s, y = b.wy * s, z = b.wz * s, c = Math.cos(a), [X, Y, Z, W] = q; q[0] = c * X + x * W + y * Z - z * Y; q[1] = c * Y - x * Z + y * W + z * X; q[2] = c * Z + x * Y - y * X + z * W; q[3] = c * W - x * X - y * Y - z * Z; const n = Math.hypot(q[0], q[1], q[2], q[3]); for (let i = 0; i < 4; i++) q[i] /= n; }

      if (this.pk && this.state === 'play' && (this.lastTouch !== this.pk.r.taker || this.time - this.pk.r.vur > 1.3) && !(this.seri && this.pk.p.act)) this.pk = null;
      if (this.seri) { this.seriAdim(goal); return; }
      if (this.av && this.state === 'play') { this.avantajAdim(); if (this.state !== 'play') return; }
      if (this.state === 'play') {
        if (goal) { this.goal(goal); return; }
        this.outCheck();
        if (this.state === 'play') { this.havada(); this.gkTouch(this.players[0]); this.gkTouch(this.players[5]); if (!this.owner) this.loose(dt); else this.contest(dt); }
        const T = this.owner ? this.owner.t : this.lastTouch ? this.lastTouch.t : -1; if (T >= 0) this.teams[T].poss += dt;
      }
      if (this.ant && this.state === 'play') {      // top rakipte kalırsa baştan; müdahale görevinde top zaten rakiptedir
        const q = this.owner, s = this.antSahip, i = this.inp; if (i.shoot || i.lob) this.ant.gir = 1; if (s && q && q.t === this.human) { if (q === once && q.r > 0 && this.ant.gir && this.time - this.ant.kap < 3) { this.antSahip = null; this.emit('kaptin', { p: q }); } else { if (q === once && q.r > 0 && !this.ant.gir) this.emit('kapsiz', { p: q }); this.kickoff(0); return; } }      // topu kalecin ya da kendiliğinden biri alırsa sayılmaz
        this.ant.t = q && q.t !== this.human && q !== this.antSahip ? this.ant.t + dt : 0; if (this.ant.t > .8) this.kickoff(0);
      }
      if (this.state === 'play' || this.state === 'restart') this.tick(dt);
      else if (this.state === 'goal' && this.st > (this.ant ? 1.8 : 4.2)) this.afterGoal();
      else if (this.state === 'toren' && this.st > 3.6) this.torenBit();
      else if (this.state === 'half' && this.st > 2.5) this.seriGel ? this.seriKur() : this.golden ? this.kickoff(1 - this.firstKo) : this.startSecond();
    }
    outCheck() {
      const b = this.ball; if (this.state !== 'play' || b.inNet || this.owner && this.owner.holding) return;
      const lt = this.lastTouch ? this.lastTouch.t : 0, sz = Math.sign(b.z), sx = Math.sign(b.x);        // yan çizgide oyun durmaz: top bariyerden döner
      if (Math.abs(b.x) > F.hx + R) {
        const defT = this.gx(0) === F.hx * sx ? 1 : 0;         // bu kaleyi savunan
        if (this.shotBy && !this.shotBy.near) this.emit('miss', { p: this.shotBy.p, near: Math.abs(b.z) < F.goalW / 2 + .9 && b.y < F.goalH + 1 });
        if (this.ant) { this.kickoff(0); return; }
        if (lt === defT) { this.teams[1 - defT].corners++; this.setRestart('corner', 1 - defT, sx * (F.hx - .25), sz * (F.hz - .25)); }
        else this.setRestart('goalkick', defT, sx * (F.hx - 3.6), sz * 1.6);
      }
      if (this.state === 'restart') this.shotBy = null;
    }
    goal(s) {
      const t = this.gx(0) === F.hx * s ? 0 : 1, T = this.teams[t], lt = this.lastTouch; T.goals++;
      const own = lt && lt.t !== t; let sc = lt;
      if (own && this.shotBy && this.shotBy.p.t === t) sc = this.shotBy.p;     // savunmadan seken şut
      const isOwn = sc && sc.t !== t;
      if (this.shotBy && !this.shotBy.onT) T.onT++;
      let as = null; if (sc && !isOwn) { sc.goals++; if (this.assist && this.assist.to === sc && this.assist.from !== sc) { as = this.assist.from; as.assists++; } }
      this.scorers.push({ t, p: sc, own: isOwn, m: this.dakika(), as });
      this.state = 'goal'; this.st = 0; this.owner = null; this.koTeam = 1 - t; this.charge = this.buffer = this.after = null; this.passTo = null;
      this.goalInfo = { t, p: sc, own: isOwn, as, s };
      for (const p of this.players) { const a = p.act; if (a && !(['dive', 'fall', 'slide', 'header'].includes(a.type) || a.ce === 2 && a.kind)) p.act = null; }      // havadaki ve yerdeki oyuncu önce inip kalkar
      this.emit('goal', this.goalInfo); this.emit('whistle', { n: 1 });
    }
    afterGoal() { if (this.golden) return this.end(); for (const p of this.players) p.stam = Math.min(100, p.stam + 12); this.kickoff(this.koTeam); }      // sevinç geçilse de izlense de herkes aynı kadar dinlenir
    dakika() { if (this.golden) return 'altın gol'; const s = Math.floor(Math.min(this.clock, this.halfLen) + (this.half - 1) * this.halfLen); return (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0'); }
    tick(dt) {
      if (this.ant) return;
      if (this.golden) { this.clock += dt; if (this.clock > this.altin && !(this.state === 'restart' && this.restart.kind === 'penalty') && ((this.over += dt) > 7 || !this.sicak())) this.seriyeGec(); return; }      // altın gol süresi doldu
      this.clock += dt;
      if (this.clock < this.halfLen) return;
      if (this.state === 'restart' && this.restart.kind === 'penalty') { this.over = Math.min(this.over, 3.5); return; }      // verilen penaltı kullanılır, sonucu beklenir
      if (this.state === 'restart' && this.restart.kind === 'corner' && this.over < 7) this.over = Math.min(this.over, 3);
      this.over += dt;
      if (this.sicak() && this.over < 7) return;
      if (this.half === 1) { this.state = 'half'; this.st = 0; this.owner = null; this.charge = null; this.emit('whistle', { n: 2 }); this.emit('half', {}); }
      else if (this.teams[0].goals === this.teams[1].goals) { if (!this.altin) { this.seriyeGec(); return; } this.golden = true; this.clock = this.over = 0; this.state = 'half'; this.st = 0; this.owner = null; this.charge = null; this.emit('golden', {}); this.emit('whistle', { n: 2 }); }
      else this.end();
    }
    // süre dolsa da atağın sonu beklenir
    sicak() {
      const b = this.ball, o = this.owner; return o && (this.gx(o.t) - b.x) * Math.sign(this.gx(o.t)) < 13 || this.shotBy || !o && this.state === 'play' && (this.lastRestart && this.lastRestart.kind !== 'kickoff' && this.lastRestart.kind !== 'goalkick' || F.hx - Math.abs(b.x) < 9) || this.state === 'restart' && (this.restart.kind === 'penalty' || this.restart.kind === 'corner' || this.restart.kind === 'freekick');
    }
    /* ---------- penaltı atışları ---------- */
    // eşitlik bozulmayınca: iki takım aynı kaleye beşer kez vurur, sonra kaçıran kaybeder
    seriyeGec() { this.seriGel = true; this.state = 'half'; this.st = 0; this.owner = null; this.charge = null; this.over = 0; this.emit('whistle', { n: 2 }); this.emit('penaltilar', {}); }
    seriKur() {
      this.seri = { n: [[], []], ilk: this.rand() < .5 ? 0 : 1, k: 0, st: this.teams.map(t => [t.shots, t.onT, t.saves]) }; this.seriGel = false; this.golden = false; this.av = null; this.kartlar = [];
      for (const p of this.players) { const y = this.seriYer(p); Object.assign(p, { yok: false, dis: null, act: null, x: y.x, z: y.z, y: 0, vx: 0, vz: 0, mx: 0, mz: 0, h: 0, holding: false, stam: 100, noTouch: 0, tackCd: 0 }); }
      Object.assign(this.ball, newBall(), { x: F.hx - F.pen, z: 0 }); this.seriSira();
    }
    seriYer(p) { const y = p.t ? 1 : -1; return p.r ? { x: 1.5, z: y * (1.2 + (4 - p.r) * .95) } : { x: F.hx - 4.5, z: y * 8.4 }; }
    seriSira() {
      const s = this.seri, t = s.k % 2 ? 1 - s.ilk : s.ilk; this.teams[t].dir = 1; this.teams[1 - t].dir = -1; for (const p of this.players) p.act = null;
      this.shotBy = this.lastTouch = null; s.kaleci = this.players[(1 - t) * 5]; s.galip = null; this.setRestart('penalty', t, F.hx - F.pen, 0, this.players[t * 5 + 4 - s.n[t].length % 5]);
    }
    seriAi(dt) {
      const r = this.restart, k = this.seri.kaleci, S = this.state;
      for (const p of this.players) { if (p === k || p === r.taker) continue; const y = this.seriYer(p); this.steer(p, y.x, y.z, false, .6); p.face = this.ball; }
      if (S !== 'seri') { if (S === 'restart' && !r.ready && k.x < F.hx - 1.6) { this.steer(k, F.hx - 1.1, 0, true, .5); k.face = this.ball; } else this.aiKeeper(k, dt); } else k.mx = k.mz = 0;
      if (S === 'restart') { this.takerGit(); r.taker.sprint = true; r.bos = k.x > F.hx - 1.8 && Math.abs(k.z) < 1; } else r.taker.mx = r.taker.mz = 0;
    }
    seriAdim(goal) {
      const s = this.seri, k = s.kaleci, b = this.ball, r = this.restart;
      if (this.state === 'play') {
        if (goal) return this.seriSonuc(true); this.gkTouch(k); const t = this.time - r.vur;
        if (k.holding || Math.abs(b.x) > F.hx + R && !b.inNet || t > .3 && b.vx < .4 || t > 3) this.seriSonuc(false);
      } else if (this.state === 'seri' && this.st > 2) { if (s.galip === null) this.seriSira(); else this.end(); }
    }
    seriSonuc(ok) {
      const s = this.seri, r = this.restart, t = r.team, p = r.taker, k = s.kaleci; s.n[t].push(ok); s.k++; this.state = 'seri'; this.st = 0; this.shotBy = this.after = this.pk = null;
      const say = i => s.n[i].filter(Boolean).length, kal = i => Math.max(0, SERI - s.n[i].length), a = say(0), b = say(1), es = s.n[0].length === s.n[1].length;
      s.galip = a > b + kal(1) && (kal(0) || kal(1) || es) ? 0 : b > a + kal(0) && (kal(0) || kal(1) || es) ? 1 : null;
      if (!(p.act && p.act.kind && !p.act.done)) p.act = null; this.setAct(p, ok ? 'celebrate' : 'sad'); if (!(k.act && k.act.type === 'dive')) this.setAct(k, ok ? 'sad' : 'celebrate');
      this.emit('seri', { t, p, ok, k, n: s.n[t].length, son: s.galip !== null });
    }
    seriSkor() { return this.seri ? this.seri.n.map(L => L.filter(Boolean).length) : null; }
    // maçı önde bitiren (ya da penaltılarda kazanan) takım; eşitlikte -1
    onde() { const a = this.teams[0].goals, b = this.teams[1].goals; return this.seri && this.seri.galip !== null ? this.seri.galip : a > b ? 0 : b > a ? 1 : -1; }

    /* ---------- maç öncesi ---------- */
    // iki takım orta çizgide yan yana, kameraya dönük dizilir; kaptanlar ortada el sıkışır
    torenKur() {
      this.state = 'toren'; this.st = 0; for (const p of this.players) { const y = p.t ? 1 : -1; Object.assign(p, { x: y * (.95 + (4 - p.r) * .92), z: 1.5, h: PI / 2, vx: 0, vz: 0, act: null }); }
      Object.assign(this.ball, newBall(), { x: 0, z: 3.4 });
    }
    torenAdim() {
      if (!Mac.YENI.toka) return; const A = this.players[4], B = this.players[9];
      if (this.st > .45 && this.st < 1.3) for (const [p, q, y] of [[A, B, -1], [B, A, 1]]) { this.steer(p, y * .4, 2.5, false, .5); p.face = q; }
      else if (this.st >= 1.3 && !A.toka) for (const [p, h] of [[A, 0], [B, PI]]) { p.toka = 1; p.h = h; p.vx = p.vz = 0; this.setAct(p, 'jest', { ce: JEST.toka, dur: 1.9 }); }
      if (this.st > 1.25) { A.face = B; B.face = A; }
    }
    torenBit() { for (const p of this.players) p.face = null; this.kickoff(this.koTeam); }
    /* Faulden sonra: yapan itiraz eder ya da özür diler, yakındaki arkadaşı düşene elini uzatır */
    tepki() {
      const r = this.restart, f = r.faul, Y = Mac.YENI; if (!f || !Y.tepki || r.ready) return; const { q, o } = f;
      if (!q.yok && q.r && !r.tA && this.st > .3 && !this.busy(q)) { r.tA = 1; this.setAct(q, 'jest', { ce: f.kart || this.rand() < .3 ? JEST.itiraz : JEST.ozur, dur: 1.15 }); q.bak = f.kart ? null : o; }
      if (r.tA && q.act && q.act.type === 'jest') { q.mx = q.mz = 0; q.face = q.bak || { x: q.x, z: -14 }; }
      if (!r.tB) { let bd = 7; for (const p of this.team(o.t)) if (p !== o && p.r && p !== r.taker && !this.busy(p)) { const d = hyp(p.x - o.x, p.z - o.z); if (d < bd) { bd = d; r.tB = p; } } if (!r.tB) r.tB = o; }
      const p = r.tB; if (p === o || p.yok || this.st > 3 || !(o.act && o.act.type === 'fall') && !p.act) return; const c = Math.cos(o.h), s = Math.sin(o.h), d = hyp(p.x - o.x, p.z - o.z); p.face = o;
      if (p.act) { p.mx = p.mz = 0; return; } if (d < 1.02) { p.mx = p.mz = 0; p.vx *= .8; p.vz *= .8; if (o.act.t > .55) this.setAct(p, 'jest', { ce: JEST.uzat, dur: 1.1 }); } else { const y = (p.x - o.x) * -s + (p.z - o.z) * c > 0 ? 1 : -1; this.steer(p, o.x + c * .35 - s * y * .8, o.z + s * .35 + c * y * .8, d > 2, .5); }
    }
    // maç içi taktik: 1 hücum, 0 denge, -1 savunma
    taktikSec(t, v) { const T = this.teams[t]; T.secim = v; T.plT = T.dizT = T.svT = 0; this.emit('secim', { t, v }); }
    startSecond() { this.half = 2; this.clock = 0; this.over = 0; for (const t of this.teams) t.dir *= -1; for (const p of this.players) p.stam = Math.min(100, p.stam + 45); this.kickoff(1 - this.firstKo); }
    end() {
      this.state = 'full'; this.st = 0; this.owner = null; this.charge = null;
      if (this.seri) this.seri.st.forEach((e, i) => { [this.teams[i].shots, this.teams[i].onT, this.teams[i].saves] = e; });      // penaltı atışları maç istatistiğine girmez
      const w = this.galip = this.onde() === 0 ? 0 : 1; this.pk = this.av = null;
      for (const p of this.players) { p.act = null; this.setAct(p, p.t === w ? 'celebrate' : 'sad', { dur: 1e9 }); p.mx = p.mz = 0; }
      this.emit('whistle', { n: 3 }); this.emit('full', { w });
    }
    best() {
      const w = this.onde(); let b = null, bs = -1;
      for (const p of this.players) { const s = p.goals * 3 + p.assists * 1.8 + p.saves * .8 + p.tackles * .35 + p.passOk * .06 + (p.t === w ? .8 : 0); if (s > bs) { bs = s; b = p; } }
      return b;
    }
    /* Topla az sonra buluşacak oyuncu: [oyuncu, kalan süre, temas yeri (sol, yükseklik, ileri)]. Yalnız çizim için; el ve ayak temasa önceden hazırlanır. */
    bulusma() {
      const b = this.ball; if (this.owner || this.state !== 'play') return null; let en = null;
      for (const p of this.players) {
        if (p.yok || p.noTouch > .1 || p.act && (p.act.type !== 'dive' || p.act.ce)) continue; const vx = b.vx - p.vx, vz = b.vz - p.vz, c = Math.cos(p.h), s = Math.sin(p.h); let t = 9;
        if (p.r === 0 && this.shotBy && this.shotBy.p.t !== p.t) { const dx = b.x - p.x; if (p.act) t = dx * vx < 0 ? Math.max(0, Math.abs(dx) - .42) / Math.abs(vx) : 9; else t = yaklas(dx, b.z - p.z, vx, vz, .5, .52); if (t < .3 && Math.hypot(b.z + vz * t - p.z, b.y - p.y) > 2.6) t = 9; }
        else if (!p.act) t = yaklas(b.x - p.x - c * .2, b.z - p.z - s * .2, vx, vz, b.y < .8 ? .34 : .22, Mac.YENI.topla ? .8 : .7);
        if (t < .3 && (!en || t < en[1])) { const x = b.x - p.x + vx * t, z = b.z - p.z + vz * t; let y = b.y + b.vy * t - .5 * G * t * t; if (y < R) y = R; en = [p, t, x * s - z * c, y, x * c + z * s]; }
      }
      return en;
    }
    /* Boşluğa koşan oyuncu kolunu kaldırıp pas ister: takımda aynı anda bir kişi, aynı oyuncu 3 saniyede bir. Yalnız çizim için. */
    iste() { const o = this.owner; if (!o || this.state !== 'play') return; let q = null; for (const p of this.team(o.t)) { if (this.time - p.isS < .45) return; if (!q && p !== o && p !== this.ctrl && p.r && !p.act && p.run > 0 && this.time - p.isS > 3) q = p; } if (q) q.isS = this.time; }
    /* Topu saklarken en yakın rakibin yönü (bakışa göre, + sağ; 0: saklamıyor). Yalnız çizim için. */
    sakla(p) { const o = this.nearestOpp(p), sp = hyp(p.vx, p.vz); if (o.d > 1.7 || sp > 4.6) return 0; const r = angDiff(Math.atan2(o.p.z - p.z, o.p.x - p.x), p.h); return Math.abs(r) < .7 ? 0 : r; }
    /* Çizim ve tekrar için anlık durum */
    /* çizim için: [x, y, z, yön, ileri hız, yan hız, faz, hareket, an, temas anı, güç/yan, elde top, kaleci, vuruş türü, hazırlık, top onda, savunmacı topa yakın, dokunuş saati, dokunuş aralığı,
       19 topla buluşmaya kalan süre (9: yok), 20-22 buluşma yeri (sol, yükseklik, ileri), 23 topu alalı ya da çeleli, 24 omuz temasından beri, 25 temasın yönü ve gücü, 26 başın döneceği açı, 27 pas isteyeli, 28 istediği yön, 29 dayanıklılık, 30 hareketin çeşidi, 31 omuz omuza mücadele: rakibin yanı (+ sol) ve gücü, 32 top saklarken rakibin yönü (+ sağ), 33 yerdekinin üstünden atlayalı]. Düşme ve sendelemede 10. değer gövdenin gittiği yöndür; 16. değer kalecide 2 */
    snap() {
      const b = this.ball, P = [], B = this.bulusma(), gi = this.state === 'goal' && this.goalInfo;
      for (const p of this.players) {
        if (p.dis) { const d = p.dis; P.push([d.x, 0, d.z, d.h, d.v, 0, d.f, p.act ? ACT[p.act.type] : 0, p.act ? p.act.t : 0, 9, 0, 0, 0, 0, 0, 0, 0, 9, 0, 9, 0, 0, 0, 9, 9, 0, 0, 9, 0, 100, 0, 0, 0, 9]); continue; }
        const a = p.act, c = Math.cos(p.h), s = Math.sin(p.h);
        P.push([p.x, p.y, p.z, p.h, p.vx * c + p.vz * s, -p.vx * s + p.vz * c, p.phase, a ? ACT[a.type] : 0, a ? a.t : 0, a ? a.hit || a.rise || a.dur : 0, a ? (a.type === 'dive' ? a.side * a.ang : a.type === 'skill' ? a.side : a.type === 'fall' || a.type === 'stumble' ? a.yon || 0 : a.power || 0) : 0, p.holding ? 1 : 0, p.r === 0 ? 1 : 0,
          a && a.kind ? TUR[a.type === 'throw' && a.kind === 'thru' ? 'lob' : a.kind] || 0 : 0, this.charge && this.ctrl === p && !a ? (this.charge.p || 0) * (this.charge.k === 'shoot' ? 1 : -1) : 0, this.owner === p ? 1 : 0,
          this.state === 'play' && this.owner && this.owner.t !== p.t && Math.hypot(this.owner.x - p.x, this.owner.z - p.z) < 4.5 + (p.r ? 0 : 1) ? p.r ? 1 : 2 : 0, p.touchT, p.touchLen, ...(B && B[0] === p ? B.slice(1) : [9, 0, 0, 0]), p.alT, p.omT, p.om,
          gi && gi.p === p && gi.as && Math.hypot(gi.as.x - p.x, gi.as.z - p.z) < 6 ? clamp(angDiff(p.h, Math.atan2(gi.as.z - p.z, gi.as.x - p.x)), -1.1, 1.1) : 0, this.time - p.isS, p.run > 0 && p.rx !== null && p.rx !== undefined ? clamp(angDiff(p.h, Math.atan2(p.rz - p.z, p.rx - p.x)), -1.2, 1.2) : 0, p.stam, a ? a.ce || 0 : 0, p.ik || 0, this.owner === p && !a && !p.holding && this.state === 'play' ? this.sakla(p) : 0, p.sicT === undefined ? 9 : p.sicT]);
      }
      return { t: this.time, b: [b.x, b.y, b.z, ...this.bq], P };
    }
  }
  // top oyuncuya r kadar ne zaman yaklaşır? r'ye girmiyorsa en yakın geçiş anı (u'dan yakınsa)
  function yaklas(x, z, vx, vz, r, u) { const A = vx * vx + vz * vz, B = x * vx + z * vz, C = x * x + z * z - r * r; if (C <= 0) return 0; if (A < 1 || B >= 0) return 9; const D = B * B - A * C; if (D >= 0) return (-B - Math.sqrt(D)) / A; return Math.hypot(x - B / A * vx, z - B / A * vz) < u ? -B / A : 9; }
  const TUR = { shot: 1, pass: 2, thru: 2, duvar: 2, lob: 3, clear: 3 };
  /* Sonradan eklenen hareketler (1 açık, 0 kapalı): hava (uçan kafa, vole, röveşata), kaleci (ayakla çıkarma, yumruk, çökme, açı kapatma), dusme (yana, geriye, takla), calim (üstünden, topukla, tam tur), yerlestir (topu elle koyma), baraj (omuz omuza, sıçrama), tepki (itiraz, özür, el uzatma), sevinc (kucaklaşma, sırta atlama), toka (kaptanlar) */
  /* 28 Aralık 2026 paketi: kosu (ağırlıklı koşu ve dönüş), omuzla (omuz omuza mücadele), topla (topa göre vücut, saklama), darbe (darbeye göre düşme, yerdekinin üstünden atlama), ince (saç, forma, yorgunluk) */
  Mac.YENI = { kosu: 1, omuzla: 1, topla: 1, darbe: 1, ince: 1, hava: 1, kaleci: 1, dusme: 1, calim: 1, yerlestir: 1, baraj: 1, tepki: 1, sevinc: 1, toka: 1 };
  Mac.JEST = JEST; Mac.ACT = ACT; Mac.angDiff = angDiff;
  root.Mac = Mac;
})(typeof window !== 'undefined' ? window : globalThis);
