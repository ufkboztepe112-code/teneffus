/* Yapay zekâ: pozisyon alma, pres, markaj, pas/şut/çalım kararları ve kaleci. */
(function (root) {
  'use strict';
  const { SAHA: F, G, clamp } = root.FIZIK, M = root.Mac, hyp = Math.hypot, lerp = (a, b, t) => a + (b - a) * t, ORTA = .8;      // ORTA: ortanın değeri, büyüdükçe daha çok orta yapılır
  Object.assign(M.prototype, {
    steer(p, tx, tz, sprint, arrive) {
      if (Math.abs(p.x) > F.hx - 1 || Math.abs(tx) > F.hx) { const y = this.kaleYol(p, tx, tz); if (y) { tx = y.x; tz = y.z; arrive = .2; } }
      const dx = tx - p.x, dz = tz - p.z, d = hyp(dx, dz), r = arrive || .9;
      if (d < .12) { p.mx = p.mz = 0; p.sprint = false; return; }
      const k = Math.min(1, d / r); p.mx = dx / d * k; p.mz = dz / d * k; p.sprint = !!sprint && d > 1.2;
    },
    /* Gidilen yolda kale varsa ilk uğranacak yer: içerideki önden çıkar, dışarıdaki köşelerden dolaşır. Yol açıksa null */
    kaleYol(p, tx, tz) {
      const s = Math.sign(Math.abs(p.x) > F.hx - 1 ? p.x : tx) || 1, W = F.goalW / 2, D = F.goalD, px = p.x * s - F.hx, pz = p.z, qx = tx * s - F.hx, ic = (x, z) => x > 0 && x < D && Math.abs(z) < W, pi = ic(px, pz) && p.agIc !== false, ti = ic(qx, tz); if (px <= 0 && qx <= 0 || pi && ti) return null;
      const yer = (x, z) => ({ x: s * (F.hx + x), z }), kapi = W - .42;
      if (pi) { const z = pz + (tz - pz) * (px / ((px - qx) || 1)); return qx < 0 && Math.abs(z) < kapi ? null : yer(-.45, clamp(pz, -kapi, kapi)); }
      // köşelerden geçen en kısa yol (kalenin çevresinde .3 metre pay)
      const E = .3, acik = (ax, az, bx, bz) => { let u = 0, v = 1; for (const [a, b, lo, hi] of [[ax, bx, -.05, D + E], [az, bz, -W - E, W + E]]) { const d = b - a; if (Math.abs(d) < 1e-6) { if (a <= lo || a >= hi) return true; continue; } let t0 = (lo - a) / d, t1 = (hi - a) / d; if (t0 > t1) [t0, t1] = [t1, t0]; u = Math.max(u, t0); v = Math.min(v, t1); if (u >= v) return true; } return false; };
      let hx = qx, hz = tz; if (ti) { if (px <= 0) { const z = pz + (tz - pz) * (-px / ((qx - px) || 1)); if (Math.abs(z) < kapi) return null; return yer(-.3, clamp(tz, -kapi, kapi)); } hx = -.3; hz = clamp(tz, -kapi, kapi); }
      if (acik(px, pz, hx, hz)) return ti ? yer(hx, hz) : null; const K = [[-.4, W + .45], [-.4, -W - .45], [D + .45, W + .45], [D + .45, -W - .45]]; let en = null, eu = 1e9;
      for (let i = 0; i < 4; i++) { const [ax, az] = K[i], d0 = hyp(ax - px, az - pz); if (!acik(px, pz, ax, az)) continue; if (acik(ax, az, hx, hz)) { const u = d0 + hyp(hx - ax, hz - az); if (u < eu) { eu = u; en = K[i]; } } else for (let j = 0; j < 4; j++) { if (i === j || i + j === 3) continue; const [bx, bz] = K[j], u = d0 + hyp(bx - ax, bz - az) + hyp(hx - bx, hz - bz); if (u < eu && acik(bx, bz, hx, hz)) { eu = u; en = K[i]; } } }
      return en && yer(en[0], en[1]);
    },
    // yerini alma: hedef yumuşak izlenir, varınca durur; hedef belirgin uzaklaşmadan yeniden koşmaz
    yerles(p, x, z, hizli, pay) {
      if (this.time - (p.yt || -9) > .5) { p.yx = x; p.yz = z; } const k = Math.min(1, (this.time - (p.yt || 0)) * 4); p.yt = this.time; p.yx += (x - p.yx) * k; p.yz += (z - p.yz) * k;
      const d = hyp(p.yx - p.x, p.yz - p.z), e = pay || 1; if (d < .5 * e) p.durdu = true; else if (d > 1.7 * e) p.durdu = false;
      if (p.durdu) { p.mx = p.mz = 0; p.sprint = false; return; }
      this.steer(p, p.yx, p.yz, hizli, 2.6);
    },
    // topla ilgisi olmayan oyuncu topun dibine girmez: hedefi en az r uzağa iter (itme yönü hedefin kendi tarafı)
    acik(x, z, r) {
      const b = this.sb || this.ball, dx = x - b.x, dz = z - b.z, d = hyp(dx, dz); if (d >= r) return { x, z };
      const l = d || 1, uz = clamp(b.z + (d ? dz / l : 1) * r, -10, 10), e = Math.sqrt(Math.max(0, r * r - (uz - b.z) ** 2)); return { x: clamp(b.x + (dx < 0 ? -1 : 1) * e, -18.4, 18.4), z: uz };
    },
    // oyuncunun topa en erken yetişeceği nokta
    intercept(p, yuk) {
      const P = this.path, sp = lerp(p.jog, p.spr, clamp(p.stam / 22, .25, 1)) * .92 * this.hava.hiz * (p.suYavas || 1), b = this.ball;      // yorgunluk ve zemin hesaba girer
      const ust = this.orta && !this.owner && this.time - this.orta.t < 2.5 && p.r ? 1.95 : yuk || 1.35;      // ortaya kafa yüksekliğinde de çıkılır
      for (const q of P) if (q.y < ust && hyp(q.x - p.x, q.z - p.z) - .45 <= sp * Math.max(0, q.t - .06)) return q;
      const l = P[P.length - 1] || { x: b.x, z: b.z, t: 0 };
      return { x: l.x, z: l.z, y: .1, t: l.t + hyp(l.x - p.x, l.z - p.z) / sp };
    },
    // ara pası alan geri dönüp topu erken karşılamaz: rakip önce yetişmiyorsa önüne atılan yere koşar
    bulus(p) {
      const h = this.onu, e = this.intercept(p); if (!h || h.p !== p) return e; let rt = 9; for (const q of this.players) if (q.t !== p.t && !q.yok) rt = Math.min(rt, this.intercept(q).t);
      const sp = lerp(p.jog, p.spr, clamp(p.stam / 22, .25, 1)) * .92 * this.hava.hiz * (p.suYavas || 1); let en = e, bd = hyp(e.x - h.x, e.z - h.z);
      for (const q of this.path) if (q.y < 1.35 && q.t < rt - .2 && hyp(q.x - p.x, q.z - p.z) - .3 <= sp * Math.max(0, q.t - .08)) { const d = hyp(q.x - h.x, q.z - h.z); if (d < bd) { bd = d; en = q; } }
      return en;
    },
    xg(x, z, t) {                                               // buradan gol olasılığı tahmini
      const gx = this.gx(t), dx = (gx - x) * Math.sign(gx); if (dx < .3) return .01;
      const d = hyp(dx, z), h = F.goalW / 2, a = Math.atan2(z + h, dx) - Math.atan2(z - h, dx);
      return clamp(a * .95, 0, .75) * Math.exp(-d / 13);
    },
    laneBlock(x0, z0, x1, z1, t, w) {                           // hattı kesen rakip sayısı (yumuşak)
      const dx = x1 - x0, dz = z1 - z0, L = hyp(dx, dz) || 1; let s = 0;
      for (const q of this.players) if (q.t !== t && q.r > 0) {
        const u = ((q.x - x0) * dx + (q.z - z0) * dz) / L; if (u < .3 || u > L + .5) continue;
        const e = Math.abs((q.x - x0) * dz - (q.z - z0) * dx) / L; s += clamp(1.25 - e / (w + u * .07), 0, 1);
      }
      return s;
    },
    // yerden pasın araya girilmeden varma şansı: rakip hatta toptan önce yetişebiliyor mu?
    passSafe(x0, z0, x1, z1, t, v, gec) {      // gec: rakibin pası geç okuma süresi
      const dx = x1 - x0, dz = z1 - z0, L = hyp(dx, dz) || 1; let m = 1.2;
      for (const q of this.players) if (q.t !== t) for (let u = 1; u <= L; u += 1.2) {
        const px = x0 + dx * u / L, pz = z0 + dz * u / L, tb = u / v, to = Math.max(0, hyp(q.x + q.vx * .15 - px, q.z + q.vz * .15 - pz) - .75) / (q.spr * .85) + .16 + (gec || 0);
        m = Math.min(m, to - tb);
      }
      return clamp(.62 + m * 1.5, .04, .97);
    },
    value(x, z, t) { const u = (x * Math.sign(this.gx(t)) + 20) / 40; return .02 + .12 * u * u + this.xg(x, z, t); },

    ai(dt) {
      const b = this.ball, sb = this.sb || (this.sb = { x: b.x, z: b.z }), kk = 1 - Math.exp(-dt / (hyp(b.x - sb.x, b.z - sb.z) > 9 ? .25 : .6)); sb.x += (b.x - sb.x) * kk; sb.z += (b.z - sb.z) * kk;      // dizilişler topun kendisini değil yumuşatılmış yerini izler
      for (const p of this.players) {
        if (p.yok) continue; if (p.kukla && p !== this.ctrl) { p.mx = p.mz = 0; p.sprint = false; p.look = p.face = b; if (p.act && p.act.type !== 'stumble' && p.act.type !== 'fall') p.act = null; continue; }      // antrenmanda duran oyuncu
        if (p === this.ctrl && !(p.r === 0 && !p.holding)) { p.look = this.ball; if (p.holding) p.holdT += dt; if (this.owner === p) p.dribT += dt; continue; }
        if (this.state === 'restart' && this.restart.taker === p) {
          if (!this.restart.ready) { const s = this.takerSpot(); this.steer(p, s.x, s.z, true, .5); p.sprint = true; if (p.act && p.act.type !== 'jest' && p.act.type !== 'fall' && p.act.type !== 'slide') p.act = null; }      // yerdeki önce kalkar, sonra topa gider
          continue;
        }
        if (p.r === 0) this.aiKeeper(p, dt); else if (this.owner === p) this.aiBall(p, dt); else this.aiOff(p, dt);
      }
      // insan oyuncu duran topu kullanırken yerine koşsun
      if (this.state === 'restart' && this.ctrl === this.restart.taker && !this.restart.ready) { const s = this.takerSpot(); this.steer(this.ctrl, s.x, s.z, true, .5); }
    },

    /* ---- takım planı ---- */
    // sınıfın oyun tarzı (veri.js, 0-1) + skor ve kalan süre. Geride kalan öne çıkar ve basar, önde olan geri çekilip topu saklar.
    plan(t) {
      const T = this.teams[t]; if (T.pl && this.time < T.plT) return T.pl; T.plT = this.time + .5;
      const P = { hat: .5, pres: .5, genis: .5, risk: .5, tempo: .5, uzak: .5, ...T.d.taktik }, f = T.goals - this.teams[1 - t].goals;
      const g = this.ant ? 0 : this.golden ? .6 : clamp((this.half - 1 + Math.min(1, this.clock / this.halfLen)) / 2, 0, 1);
      const acil = f < 0 ? clamp((g - .35) * 1.3 + (-f - 1) * .2, 0, 1) : 0, tut = f > 0 ? clamp((g - .55) * 1.7 + (f - 1) * .15, 0, 1) : 0, ek = (k, a, b) => { P[k] = clamp(P[k] + a * acil - b * tut, 0, 1); };
      ek('hat', .4, .3); ek('pres', .45, .25); ek('risk', .35, .3); ek('tempo', .35, .35); ek('uzak', .25, 0); { const s = T.secim || 0; for (const [k, a] of [['hat', .3], ['pres', .28], ['risk', .3], ['tempo', .12]]) P[k] = clamp(P[k] + a * s, 0, 1); if (s < 0) P.uzak = clamp(P.uzak - .15, 0, 1); }      // maç içinde seçilen taktik
      P.acil = acil; P.tut = tut;
      const d = acil > .45 ? 'baski' : tut > .4 ? 'koru' : ''; if (d !== (T.durum || '')) { T.durum = d; if (d) this.emit('taktik', { t, durum: d }); }
      return T.pl = P;
    },
    // işleri oyunculara toplam bedel en az olacak şekilde dağıtır (en çok 4 kişi)
    paylas(L, W, bedel) {
      let en = 1e9, S = null; const n = Math.min(L.length, W.length), don = (i, kul, top, d) => {
        if (top >= en) return; if (i === n) { en = top; S = d.slice(); return; }
        for (let k = 0; k < L.length; k++) if (!(kul >> k & 1)) { d[i] = L[k]; don(i + 1, kul | 1 << k, top + bedel(L[k], W[i], i), d); }
      };
      don(0, 0, 0, []); return S || [];
    },

    /* ---- hücum dizilişi ---- */
    // kalıcı mevkiler: 0 geri, 1 sol kanat, 2 sağ kanat, 3 forvet. Top kimde olursa olsun herkes kendi mevkisinde kalır;
    // ancak biri başka bir mevkiye iyice kaydıysa (uzun sürüş, insan oyuncu) yerler değişir
    dizilis(t) {
      const T = this.teams[t]; if (T.diz && this.time < T.dizT) return T.diz; T.dizT = this.time + .25;
      const dir = T.dir, P = this.plan(t), b = this.sb, bu = b.x * dir, bz = b.z, o = this.owner, rs = this.state === 'restart' ? this.restart : null, D = T.diz = new Map();
      const sahip = rs ? rs.taker : o && o.t === t ? o : this.passTo && this.passTo.t === t ? this.passTo : null, L = this.team(t).filter(q => q.r > 0 && !q.yok);
      if (Math.abs(bz) > 3 && T.yan !== -Math.sign(bz) && this.time > (T.yanT || 0)) { T.yan = -Math.sign(bz); T.yanT = this.time + 2.5; } const s = T.yan || (T.yan = this.rand() < .5 ? -1 : 1), en = lerp(6.2, 8.6, P.genis); let W;      // s: topun karşı kanadı
      const kanat = (y, uzak, yakin) => y === s ? uzak : yakin;
      if (sahip && sahip.r === 0) W = [[-12, -s * 3.5], ...[-1, 1].map(y => [kanat(y, -9.5, -5), y * 7.4]), [1.5 + 4 * P.hat, s * 1.5]];      // kaleciden çıkış: iki yan açılır
      else W = [
        [clamp(bu - lerp(8.5, 5.5, P.hat), -14, 4 + 6 * P.hat), bz * .35],
        ...[-1, 1].map(y => [clamp(bu + (sahip && sahip.gorev === 0 && y === s ? -2.5 : kanat(y, lerp(-.5, 3.5, P.risk), lerp(2, 4.5, P.risk))), -9.5, 13.5), y * kanat(y, en - clamp((bu - 8) / 5, 0, 1) * 2.4, en - .6)]),      // geri oyuncu öne çıkarsa uzak kanat arkasını kollar; topa uzak kanat gol ağzına kapanır
        [clamp(bu + lerp(6.5, 9.5, P.risk), 0, 16), clamp(-bz * .3, -2.6, 2.6)]];
      const R = [1, 2, 3, 4], S = this.paylas(L, W, (q, w, i) => Math.min(14, hyp(w[0] * dir - q.x, w[1] - q.z)) * (q === sahip ? .5 : 1) - (q.r === R[i] || i === 1 && q.r === 3 && dir < 0 || i === 2 && q.r === 2 && dir < 0 ? 1.5 : 0) - (q.gorev === i ? 5 : 0));
      S.forEach((q, i) => { q.gorev = i; if (q !== sahip && q !== this.ctrl) D.set(q.id, W[i]); });
      return D;
    },
    // koşulacak boşluk: ileri doğru beş yönden rakibe uzak ve pas alınabilir olanı
    bosluk(p) {
      const dir = this.teams[p.t].dir, b = this.ball; let en = null, bs = -1e9;
      for (const a of [-.9, -.45, 0, .45, .9]) {
        const x = clamp(p.x + dir * Math.cos(a) * 6.5, -17.6, 17.6), z = clamp(p.z + Math.sin(a) * 6.5, -9.4, 9.4); let near = 9, dost = 9;
        for (const q of this.players) if (q.t !== p.t) near = Math.min(near, hyp(q.x + q.vx * .4 - x, q.z + q.vz * .4 - z)); else if (q !== p && q.r) dost = Math.min(dost, hyp(q.x - x, q.z - z));
        const s = Math.min(near, 5) * .5 + Math.min(dost, 4) * .3 - this.laneBlock(p.x, p.z, x, z, p.t, .7) * .7 - this.laneBlock(b.x, b.z, x, z, p.t, .8) * .9 + this.xg(x, z, p.t) * 5 + Math.cos(a); if (s > bs) { bs = s; en = { x, z }; }
      }
      en.s = bs; return en;
    },
    kos(p, sure, h) { h = h || this.bosluk(p); p.run = sure; p.rx = h.x; p.rz = h.z; },
    // verkaç: pası veren durmaz, boşluğa koşar; topu alan onu görür. zorla: oyuncu Shift ile pas verdi
    verkac(p, mate, zorla) {
      const dir = this.teams[p.t].dir, P = this.plan(p.t), d = hyp(mate.x - p.x, mate.z - p.z);
      if (p.r === 0 || mate.r === 0 || d > 15 || p.x * dir > 14.5 || p.stam < 12) return;
      if (!zorla) { if (!this.team(p.t).some(q => q.r && q !== p && q !== mate && q.x * dir < p.x * dir + 1) || this.rand() > (this.human === p.t ? .8 : .35 + .45 * P.risk)) return; }      // arkada kimse kalmıyorsa koşmaz
      const h = this.bosluk(p); if (h.s < (zorla ? .5 : 1.4)) return; if (zorla) { p.vkM = mate; p.vkS = this.time + 4.5; } this.kos(p, 1.5, h); p.vk = this.time + 2.2;
    },

    /* ---- duran top organizasyonu ---- */
    // oyuncunun gideceği yer; null: genel dizilişte kalır
    duranYer(p) {
      const r = this.restart, k = r.kind; if (k !== 'corner' && k !== 'freekick') return null;
      const t = r.team, dir = this.teams[t].dir, sz = Math.sign(r.z) || 1, gx = this.gx(t), uz = hyp(gx - r.x, r.z); if (k === 'freekick' && uz > 15) return null;
      if (!r.is) {                                                 // görevler bir kez dağıtılır
        r.is = new Map(); const A = this.team(t).filter(q => q.r && q !== r.taker && !q.yok), son = A.slice().sort((a, b) => b.c.savunma - a.c.savunma)[0], on = A.filter(q => q !== son).sort((a, b) => b.c.hiz - a.c.hiz);
        const u = this.rand(), P = this.plan(t); r.oyun = k === 'corner' ? u < .22 + .25 * (P.kisa || 0) ? 'kisa' : u < .55 ? 'on' : u < .82 ? 'arka' : 'geri' : 'orta';
        if (son) r.is.set(son.id, 'geri'); if (on[0]) r.is.set(on[0].id, r.oyun === 'kisa' ? 'kisa' : 'on'); if (on[1]) r.is.set(on[1].id, 'arka');
        const D = this.team(1 - t).filter(q => q.r && q !== this.ctrl && !q.yok), hx = Math.sign(gx), W = k === 'corner'
          ? [['alan', gx - hx * 1, sz * 1.5], ['m', on[1]], ['m', on[0]], ['cizgi', gx - hx * 8.5, 0]]
          : uz < 12.5 && D.length > 3 ? [['baraj', -.68], ['baraj', 0], ['baraj', .68], ['m', on[0]]] : [['baraj', -.36], ['baraj', .36], ['m', on[1]], ['m', on[0]]];      // yakından serbest vuruşta baraj üç kişi
        const yer = w => w[0] === 'm' ? w[1] || { x: gx - hx * 6, z: 0 } : w[0] === 'baraj' ? { x: r.x + (gx - r.x) / uz * 4, z: r.z - r.z / uz * 4 } : { x: w[1], z: w[2] };
        this.paylas(D, W, (q, w) => { const y = yer(w); return hyp(q.x - y.x, q.z - y.z); }).forEach((q, i) => r.is.set(q.id, W[i]));
      }
      const g = r.is.get(p.id); if (!g) return null; const git = r.ready && (this.human !== t || r.wait > .5 || this.charge);      // vuruştan hemen önce koşu başlar
      if (p.t === t) {
        if (k === 'freekick') return g === 'geri' ? { x: r.x - dir * 4.5, z: r.z * .4 } : g === 'on' ? { x: gx - dir * (git ? 3.6 : 6), z: sz * 2.6 } : { x: gx - dir * (git ? 3 : 5.5), z: -sz * 2.8 };
        return g === 'geri' ? { x: gx - dir * 9.8, z: sz * 1.4 } : g === 'kisa' ? { x: gx - dir * 4.6, z: sz * 7.2 } : g === 'on' ? git ? { x: gx - dir * 2.6, z: sz * 1.9, kos: 1 } : { x: gx - dir * 6.8, z: sz * 1.2 } : git ? { x: gx - dir * 3, z: -sz * 1.7, kos: 1 } : { x: gx - dir * 6.4, z: -sz * 3.4 };
      }
      if (g[0] === 'm') { const m = g[1]; if (!m) return null; const ax = gx - m.x, az = -m.z, l = hyp(ax, az) || 1; return { x: m.x + ax / l * .85, z: m.z + az / l * .85, kos: git }; }
      if (g[0] === 'baraj') { const ux = (gx - r.x) / uz, uy = -r.z / uz; return { x: r.x + ux * 4.1 - uy * g[1], z: r.z + uy * 4.1 + ux * g[1], baraj: 1 }; }
      return { x: g[1], z: g[2] };
    },

    // rakip topun 4 metre yakınına giremez: yerine giderken bu çemberin çevresinden dolaşır, karşısında takılıp kalmaz
    dolas(p, y) {
      const r = this.restart, R = 4; if (p.t === r.team || r.kind === 'penalty') return y; const ax = p.x - r.x, az = p.z - r.z, dx = y.x - p.x, dz = y.z - p.z, l = hyp(dx, dz); if (l < .5) return y; const k = clamp(-(ax * dx + az * dz) / (l * l), 0, 1); if (hyp(ax + dx * k, az + dz * k) > R - .15) return y;
      const a = Math.atan2(az, ax), f = M.angDiff(Math.atan2(y.z - r.z, y.x - r.x), a), s = a + Math.sign(f || 1) * Math.min(Math.abs(f), .6); return { x: r.x + Math.cos(s) * (R + .75), z: clamp(r.z + Math.sin(s) * (R + .75), -10.8, 10.8) };
    },

    /* ---- topsuz oyun ---- */
    aiOff(p, dt) {
      const o = this.owner, T = this.teams[p.t], dir = T.dir, b0 = this.ball; p.face = b0; p.think -= dt;
      const wide = this.state === 'restart';
      if (!o && !wide && this.sek && this.time < this.sek.s && p.t !== this.sek.t) { p.mx *= .96; p.mz *= .96; p.sprint = false; return; }      // bariyere vurulan topun nereye sekeceğini rakip hemen kestiremez
      if (!o && !wide && this.kor && this.time < this.kor.s && p.t !== this.kor.t && this.passTo && this.passTo.t === this.kor.t) { p.mx *= .97; p.mz *= .97; p.sprint = false; return; }      // oyuncunun pasını rakip biraz geç okur
      if (!o && !wide) {                                        // sahipsiz top
        const mine = this.intercept(p); let first = true;
        for (const q of this.team(p.t)) if (q !== p && q.r > 0 && !(q.act && q.act.type === 'fall')) { const bias = q === this.passTo ? -1.2 : q === this.ctrl ? .25 : 0; if (this.intercept(q).t + bias < mine.t - (p === this.passTo ? 1.2 : 0)) { first = false; break; } }
        if (first) { this.steer(p, mine.x, mine.z, true, .4); p.sprint = hyp(mine.x - p.x, mine.z - p.z) > .8; return; }
      }
      if (wide && this.restart.kind === 'kickoff') { const y = [[-11, 0], [-6, -6], [-6, 6], [-3.4, 1.6]][p.r - 1]; this.steer(p, y[0] * dir, y[1], false, 1); return; }      // santrada herkes yerinde bekler
      if (wide) { const y = this.duranYer(p); if (y) { const q = this.dolas(p, y); this.steer(p, q.x, q.z, y.kos || hyp(y.x - p.x, y.z - p.z) > 2, .6); p.think = 0; if (y.baraj && M.YENI.baraj && hyp(y.x - p.x, y.z - p.z) < .3 && !p.act) this.setAct(p, 'jest', { ce: M.JEST.baraj, dur: 20 }); return; } }
      const att = wide ? this.restart.team === p.t : o ? o.t === p.t : this.passTo ? this.passTo.t === p.t : this.lastTouch && this.lastTouch.t === p.t;
      // top el değiştirince uzaktakiler hemen dönüp koşmaz, yarım saniye tartar (kendi kalesi yakındaysa beklemez)
      const T0 = att ? p.t : 1 - p.t; if (this.faz !== T0) { if (this.fazY !== T0) { this.fazY = T0; this.fazT = this.time; } if (wide || this.time - this.fazT > .55) this.faz = T0; } else this.fazY = T0;
      if (this.faz !== T0 && p !== this.passTo && this.dBall(p) > 3.5 && !(!att && (hyp(-this.gx(p.t) - b0.x, b0.z) < 13 || p === this.savun(p.t).pr))) { p.run = 0; p.mx *= .93; p.mz *= .93; p.sprint = false; return; }
      if (att) this.support(p, dir); else this.defend(p, dt, dir);
    },
    support(p, dir) {
      const b = this.ball, o = this.owner;
      if (p.run > 0) { if (p.rx === null || p.rx === undefined) this.steer(p, clamp(p.x + dir * 6, -18, 18), p.z * .96, true); else { this.steer(p, p.rx, p.rz, true); if (hyp(p.rx - p.x, p.rz - p.z) < .6) p.run = 0; } return; }
      if (p.think <= 0) {
        p.think = .6 + this.rand() * .3; const T = this.teams[p.t], y = this.dizilis(p.t).get(p.id) || [clamp(b.x * dir - 6, -15, 8), b.z * .3], hu = y[0], hz = y[1], em = p.gorev === 0, P = this.plan(p.t);
        // görev yerinin çevresindeki sabit noktalardan pas alınabilir olanı; bulunduğu yer yeterliyse değiştirmez
        const puan = (x, z) => {
          let near = 9; for (const q of this.players) if (q.t !== p.t) near = Math.min(near, hyp(q.x - x, q.z - z));
          let mate = 9; for (const q of this.team(p.t)) if (q !== p && q.r) mate = Math.min(mate, hyp(q.x - x, q.z - z), q.run > 0 || q === o || q.tx === undefined ? 9 : hyp(q.tx - x, q.tz - z));
          return Math.min(near, 5) * .5 - Math.max(0, 5.5 - hyp(b.x - x, b.z - z)) * .9 - this.laneBlock(b.x, b.z, x, z, p.t, .8) * 1.6 + Math.min(mate, 6) * .42 - Math.max(0, 4.2 - mate) * .8 + this.xg(x, z, p.t) * 5 - hyp(x - hu * dir, z - hz) * .3;
        };
        const eski = hyp(p.tx - hu * dir, p.tz - hz) < (em ? 3.2 : 4.6); let bs = eski ? puan(p.tx, p.tz) + 1.4 : -1e9;
        for (let i = 0; i < 9; i++) {
          const a = i * Math.PI / 4, r = i === 8 ? 0 : i % 2 ? 2.8 : 1.6, x = clamp(hu + Math.cos(a) * r * (em ? .6 : 1), -16, 17.3) * dir, z = clamp(hz + Math.sin(a) * r, -9.8, 9.8), s = puan(x, z); if (s > bs) { bs = s; p.tx = x; p.tz = z; }
        }
        // savunma arkasına koşu: takımdan aynı anda bir kişi, top rahat bir ayaktayken
        if (!em && o && o.r && o.t === p.t && p.stam > 35 && p.x * dir < 12 && this.time > (T.kosT || 0) && this.nearestOpp(o, true).d > 1.6 && !this.team(p.t).some(q => q.run > 0) && this.rand() < .16 + .3 * P.risk) { const h = this.bosluk(p); if (h.s > 2.4) { this.kos(p, 1.3, h); T.kosT = this.time + 3.2 - 1.4 * P.tempo; } }
      }
      const d = hyp(p.tx - p.x, p.tz - p.z), geri = (p.tx - p.x) * dir > 5; this.yerles(p, p.tx, p.tz, (d > 7 || geri) && p.stam > 25);
    },

    /* ---- savunma ---- */
    // görev dağılımı: topa basan, gerekirse ikinci adam, markaj ve en geride süpürücü
    savun(t) {
      const T = this.teams[t]; if (T.sv && this.time < T.svT) return T.sv; T.svT = this.time + .12;
      const b = this.ball, rs = this.state === 'restart' ? this.restart : null, o = rs ? rs.taker : this.owner, own = -this.gx(t), s = Math.sign(own), P = this.plan(t), des = this.baski(t), M1 = this.team(t).filter(q => q.r > 0 && !q.yok), c = this.ctrl;
      const cost = q => hyp(q.x - b.x, q.z - b.z) + ((q.x - b.x) * s < -.5 ? 2.2 : 0) + (q.act && q.act.type === 'fall' ? 9 : 0) - (q.pressing ? 1.8 : 0), sira = M1.slice().sort((x, y) => cost(x) - cost(y)), pr = sira[0], uz = hyp(own - b.x, b.z);
      // insan topa uzaktaysa arkadaşı beklemez basar; yüksek baskıda rakip sahada iki kişi basar
      const iki = t !== this.human && this.human >= 0 ? null : des && o && !rs || pr === c && this.dBall(c) > 2.8 || P.pres > .72 && uz > 15 || o && !rs && o.dribT > 4 ? sira.find(q => q !== pr && q !== c) : null;
      const F1 = M1.filter(q => q !== pr && q !== iki && q !== c), sb = this.sb, k = lerp(.46, .28, P.hat); if (Math.abs(sb.z) > 2.5 && T.syan !== Math.sign(sb.z) && this.time > (T.syT || 0)) { T.syan = Math.sign(sb.z); T.syT = this.time + 2; } const y = T.syan || 1;
      // blok: kademe (topla kale arasında), ters kanat (içeri kapanır), ön (topun önünü kapatır, kontraya hazır)
      const W = [[lerp(sb.x, own, k), sb.z * .55], [lerp(sb.x, own, k * .9), clamp(sb.z * .25 - y * 4, -7, 7)], [s * clamp(sb.x * s + lerp(3.2, .5, P.pres) + 2 * P.tut, -9, 8 + 4 * P.tut), sb.z * .35 + y * .8]];
      const uzk = (f, w) => hyp(w[0] - f.x, w[1] - f.z), g = new Map(), A = this.paylas(F1, W.slice(0, F1.length), (f, w, i) => uzk(f, w) - (f.blok === i ? 3 : 0));
      // bölgesine giren en tehlikeli rakibi alır: kaleden uzakta gevşek, kale önünde sıkı
      const R = this.players.filter(q => q.t !== t && q.r > 0 && q !== o && !q.yok).map(q => ({ q, u: hyp(own - q.x, q.z) })).sort((x, y) => x.u - y.u).slice(0, A.length), E = A.map((f, i) => ({ f, w: W[i], i }));
      for (const e of E) { e.f.blok = e.i; g.set(e.f.id, { x: e.w[0], z: e.w[1], q: null, w: 0 }); }
      this.paylas(E, R, (e, r) => hyp(e.w[0] - r.q.x, e.w[1] - r.q.z) * .6 + hyp(e.f.x + s - r.q.x, e.f.z - r.q.z) * .7 - (e.f.mark === r.q ? 2 : 0)).forEach((e, i) => {
        const r = R[i], G1 = g.get(e.f.id), yakin = clamp((16 - r.u) / 4, 0, 1), bolge = clamp((6.5 - hyp(e.w[0] - r.q.x, e.w[1] - r.q.z)) / 4, 0, 1); e.f.mark = r.q; G1.q = r.q; G1.w = Math.max(yakin, bolge * .5, r.q.run > 0 && r.u < 18 ? .8 : 0);
      });
      return T.sv = { pr, iki, g };
    },
    // insan oyuncu E ile ikinci adamı baskıya, W ile kaleciyi topa çağırıyor mu?
    baski(t) { return t === this.human && this.time - (this.baskiT === undefined ? -9 : this.baskiT) < .2; },
    cik(t) { return t === this.human && this.time - (this.cikT === undefined ? -9 : this.cikT) < .2; },
    defend(p, dt, dir) {
      const b = this.ball, o = this.owner, own = -this.gx(p.t), s = Math.sign(own), df = this.diff[p.t], V = this.savun(p.t), P = this.plan(p.t); p.pressing = p === V.pr; p.run = 0;
      if ((p === V.pr || p === V.iki) && this.state === 'play' && o && !o.holding) {
        const gx = own - b.x, gz = -b.z, gl = hyp(gx, gz) || 1, d = hyp(p.x - b.x, p.z - b.z), ov = hyp(o.vx, o.vz);
        if (gl > lerp(20, 42, P.pres) && d > 1.6 && o.dribT < 2.5 && !this.baski(p.t)) {                // geride bekleyen takım: topun önünde dur, içeri sokma
          const k = clamp(gl - lerp(20, 42, P.pres), 2, 4.5); this.steer(p, b.x + gx / gl * k, b.z + gz / gl * k, d > 7 || ov > 5.2, .9); return;
        }
        if (p === V.iki && V.pr !== this.ctrl) {                   // ikinci adam geri pas yolunu kapatır
          this.steer(p, b.x + gx / gl * 1.2 + o.vx * .3, b.z - Math.sign(b.z || 1) * 2.4 + o.vz * .3, true, .8); if (d > 1.1) return;
        }
        const bek = this.rahat(o), off = bek ? 1.7 : d > 2.6 ? .9 : .75, lead = clamp(d / 7, 0, .5);
        this.steer(p, b.x + o.vx * lead + gx / gl * off, b.z + o.vz * lead + gz / gl * off, d > 2.2 || ov > 4.6, .5);
        const od = hyp(o.x - b.x, o.z - b.z), rate = df.mudahale * (.5 + p.c.savunma) * (od > .62 ? 1.9 : .8) * (.6 + .4 * P.pres) * (1 + clamp(o.dribT - 2, 0, 4) * .35);      // topu uzun tutan sıkıştırılır
        if (bek) return;      // topu yeni alana hemen dalmaz, önünde durur
        if (d < 1.2 && p.tackCd <= 0 && this.rand() < rate * dt) this.startTackle(p);
        else if (d > 1.4 && d < 2.6 && ov > 5 && (p.x - o.x) * s < .4 && this.xg(b.x, b.z, o.t) > .05 && !this.inBox(p) && this.rand() < .6 * df.mudahale * dt) this.startSlide(p);
        return;
      }
      if (p === V.pr && this.state === 'restart') { const gx = own - b.x, gl = hyp(gx, b.z) || 1; this.steer(p, clamp(b.x + gx / gl * 3.6, -18.6, 18.6), b.z * (1 - 3.6 / gl), false, 1); return; }      // duran topta önünde durur
      const g = V.g.get(p.id), sb = this.sb; let tx = lerp(sb.x, own, .3), tz = sb.z * .3;
      if (g) {
        tx = g.x; tz = g.z;
        if (g.w > .02) {                                          // rakiple kale arasına, biraz top tarafına
          const m = g.q, gx = own - m.x, gz = -m.z, gl = hyp(gx, gz) || 1, bx = b.x - m.x, bz = b.z - m.z, bl = hyp(bx, bz) || 1, k = clamp(1 + bl * .08, 1.2, 2.6);
          tx = lerp(tx, m.x + m.vx * .2 + gx / gl * k + bx / bl * .7, g.w); tz = lerp(tz, m.z + m.vz * .2 + gz / gl * k + bz / bl * .7, g.w);
        }
      }
      if (hyp(own - b.x, b.z) > 10 && !(g && g.w > .75)) { const y = this.acik(tx, tz, 4.8); tx = y.x; tz = y.z; }
      if (o && this.state === 'play') {      // topu süreni en çok iki kişi kovalar: diğerleri topun dibine girmez, kendi kalesi tarafında bekler
        const dx = tx - b.x, dz = tz - b.z, d = hyp(dx, dz), r = 4.6 * clamp((hyp(own - b.x, b.z) - 4) / 5, .5, 1); if (d < r) { const gx = own - b.x, gl = hyp(gx, b.z) || 1, ex = dx / (d || 1) + gx / gl * .6, ez = dz / (d || 1) - b.z / gl * .6, l = hyp(ex, ez) || 1; tx = b.x + ex / l * r; tz = b.z + ez / l * r; }
        // yerine dönerken topun üstünden geçmez, çevresinden dolaşır
        const yx = tx - p.x, yz = tz - p.z, L = hyp(yx, yz) || 1, bx = b.x + o.vx * .3 - p.x, bz = b.z + o.vz * .3 - p.z, u = (bx * yx + bz * yz) / L, e = (bx * yz - bz * yx) / L;
        if (u > 0 && u < L + 1 && u < 10 && Math.abs(e) < 6) { const w = (e > 0 ? 1 : -1) * (6.4 - Math.abs(e)), n = Math.max(u, 1.5); tx = clamp(p.x + yx / L * n - yz / L * w, -18.6, 18.6); tz = clamp(p.z + yz / L * n + yx / L * w, -10, 10); }
      }
      const dd = hyp(tx - p.x, tz - p.z), arka = (p.x - b.x) * s < -1; this.yerles(p, clamp(tx, -18.6, 18.6), clamp(tz, -10, 10), dd > 5 || arka && dd > 2 || g && g.w > .7 && dd > 2, g && g.w > .7 ? .55 : 1);      // topun gerisine koşarak döner
      // oyuncuya karşı topa yalnız bir kişi basar: ötekiler top sürene doğru koşmaz, çevresinden geçer (kendi kalesinin önünde serbest)
      if (o && o.t === this.human && df.ara && hyp(own - b.x, b.z) > 9) {
        const ox = o.x - p.x, oz = o.z - p.z, l = hyp(ox, oz) || 1, y = (p.mx * ox + p.mz * oz) / l, en = clamp((l - df.ara) / 3, 0, 1) + .12; if (l < df.ara + 3 && y > en) { p.mx -= ox / l * (y - en); p.mz -= oz / l * (y - en); if (l < df.ara) p.sprint = false; }
      }
    },

    /* ---- toplu oyun ---- */
    passOptions(p) {
      const b = this.ball, dir = this.teams[p.t].dir, out = [];
      for (const m of this.team(p.t)) {
        if (m === p) continue; const x = m.x + m.vx * .45, z = m.z + m.vz * .45, d = hyp(x - b.x, z - b.z); if (d < 2.5 || d > 27) continue;
        let near = 9; for (const q of this.players) if (q.t !== p.t && q.r > 0) near = Math.min(near, hyp(q.x - x, q.z - z));
        const lane = this.laneBlock(b.x, b.z, x, z, p.t, .75);
        const open = clamp(near / 3.2, .2, 1), back = m.r === 0 ? .75 : 1;
        let pr = this.passSafe(b.x, b.z, x, z, p.t, 9.5) * (.8 + .2 * open) * back;
        out.push({ m, kind: 'pass', pr, v: this.value(x, z, p.t) * (.7 + .3 * open), d });
        if (d > 8 && lane > .6) { pr = clamp(.72 - d * .012, .1, .7) * open * back; out.push({ m, kind: 'lob', pr, v: this.value(x, z, p.t) * .85, d }); }
        // orta: kanattan kale önündeki arkadaşın kafasına
        if (m.r && d > 6 && Math.abs(b.z) > 3.8 && b.x * dir > 5 && hyp(this.gx(p.t) - x, z) < 8 && Math.abs(z) < 4.8) out.push({ m, kind: 'lob', pr: clamp(.68 - d * .012, .1, .6) * (.55 + .45 * open), v: this.value(x, z, p.t) * ORTA, d });
        if (m.r > 1 && (m.x - p.x) * dir > -1 && m.x * dir < 11) {
          const tx = clamp(m.x + dir * 6, -18, 18), tl = this.laneBlock(b.x, b.z, tx, m.z, p.t, .9); let tn = 9; for (const q of this.players) if (q.t !== p.t) tn = Math.min(tn, hyp(q.x - tx, q.z - m.z));
          if (tn > 3) out.push({ m, kind: 'thru', pr: this.passSafe(b.x, b.z, tx, m.z, p.t, 9.5) * clamp(.85 - tl * .3, .1, .85), v: this.value(tx, m.z, p.t), d });
        }
      }
      // bariyer pası: kenarda sıkışınca, önü kapalı arkadaşa bariyerden sektirerek
      if (this.owner === p && p.r && Math.abs(b.z) > 5.5) for (const m of this.team(p.t)) if (m !== p && m.r > 0) {
        const D = this.duvarPasi(p, null, m); if (D && D.g > .3) out.push({ m, kind: 'duvar', pr: D.g * .85, v: this.value(D.tx, D.tz, p.t), d: hyp(D.tx - b.x, D.tz - b.z), yon: { x: D.wx - b.x, z: D.W - b.z } });
      }
      return out;
    },
    aiBall(p, dt) {
      const b = this.ball, dir = this.teams[p.t].dir, gx = this.gx(p.t), df = this.diff[p.t], P = this.plan(p.t); p.face = null; p.dribT += dt; p.think -= dt;
      const o = this.nearestOpp(p, true), press = clamp((2.6 - o.d) / 2, 0, 1);
      if (p.act && p.act.kind) { p.mx *= .6; p.mz *= .6; return; }
      if (p.think <= 0) {
        p.think = df.karar * (.7 + .6 * this.rand());
        const n = () => 1 + (this.rand() - .5) * .35 * df.hata, d = hyp(gx - b.x, b.z);
        const facing = Math.cos(M.angDiff(p.h, Math.atan2(-b.z, gx - b.x)));
        const gk = this.players[(1 - p.t) * 5], ks = F.goalW / 2 - .45, KO = [-1, 1].map(s => ({ s, b: this.laneBlock(b.x, b.z, gx, s * ks, p.t, .5) })), kose = s => KO[s > 0 ? 1 : 0].b;      // iki köşenin yolu ayrı ayrı bakılır
        const blk = Math.min(this.laneBlock(b.x, b.z, gx, b.z * .15, p.t, .5), KO[0].b + .15, KO[1].b + .15);
        const shoot = this.xg(b.x, b.z, p.t) * Math.pow(.33, blk) * clamp(1 - (d - 10.5) * .13 * (1.35 - P.uzak), .3, 1) * (facing > .2 ? 1.75 : .7) * n() * (.75 + .5 * p.c.sut) + (d < 13 && blk < 1 ? .012 * p.dribT : 0) + (d > 9 && d < 16 && blk < .9 ? .05 * (P.uzak - .5) : 0);
        // çalım yönü
        let bd = null, bs = -1e9; const base = Math.atan2(-b.z * .6, gx - b.x);
        for (let i = 0; i < 12; i++) {
          const a = base + i / 12 * Math.PI * 2, x = p.x + Math.cos(a) * 3, z = p.z + Math.sin(a) * 3;
          if (Math.abs(x) > 19.3 || Math.abs(z) > Math.max(9.9, Math.abs(p.z) - .5)) continue; let dg = 0;
          for (const q of this.players) if (q.t !== p.t) { const e = hyp(q.x + q.vx * .3 - x, q.z + q.vz * .3 - z), e2 = hyp(q.x - p.x - Math.cos(a) * 1.4, q.z - p.z - Math.sin(a) * 1.4); dg += clamp(1.4 - Math.min(e, e2 + .3) / 2, 0, 1.2); }
          const s = this.value(x, z, p.t) + Math.cos(a) * dir * (b.x * dir < 6 ? .022 : .006) - dg * .09 - Math.abs(M.angDiff(a, p.h)) * .022; if (s > bs) { bs = s; bd = a; }
        }
        const keep = (bs + .02) * (1 - .45 * press) * (1.12 - .24 * P.tempo) * clamp(1.12 - .2 * p.dribT, .2, 1) * n(), kayip = .125 * (1.3 - .6 * P.risk);
        let best = null, pv = -1; for (const q of this.passOptions(p)) { const vk = q.m.vk > this.time, geri = !vk && q.m === p.alan ? .7 : 1, il = clamp((q.m.x - p.x) * dir / 10, -1, 1), v = (q.pr * q.v * (vk ? 1.35 : 1) * geri * (1 + (.12 + .2 * P.risk) * il) + (q.pr > .75 ? .03 * P.tut : 0) - (1 - q.pr) * kayip) * n() * (1 + (.05 + .1 * P.tempo) * Math.min(p.dribT, 3)); if (v > pv) { pv = v; best = q; } }
        const human = this.human === p.t;
        if (shoot > Math.max(keep, pv) && d < 17 && !human) {
          let side = this.rand() < .82 ? -Math.sign(gk.z - b.z * .1 || .1) : Math.sign(gk.z || .1); if (kose(side) > kose(-side) + .35) side = -side;      // yolu kapalı köşe yerine açık olanı
          const power = clamp(.42 + d * .025 + (this.rand() - .4) * .3, .35, .92);
          this.startKick(p, 'shot', power, null, { tz: side * (F.goalW / 2 - .3 - this.rand() * .35), h: this.rand() < .5 ? .3 + this.rand() * .4 : .9 + this.rand() * .8 }); return;
        }
        if (best && pv > keep && p.dribT > (best.m.vk > this.time ? .05 : press > .3 ? .25 : .8 - .4 * P.tempo)) { this.startKick(p, best.kind, clamp(best.d / 22, .15, .8), best.yon || { x: best.m.x - p.x, z: best.m.z - p.z }, { mate: best.m }); return; }
        if (press > .85 && b.x * dir < -12 && this.rand() < .5) { this.startKick(p, 'clear', .8, { x: dir, z: Math.sign(b.z || 1) * .35 }); return; }
        if (o.d < 1.7 && p.skillCd <= 0 && this.rand() < .04 + .16 * p.c.kontrol) this.startSkill(p, Math.cos(bd || p.h), Math.sin(bd || p.h));
        p.dirA = bd === null ? base : bd;
      }
      if (p.dirA === undefined) p.dirA = p.h;
      let ax = Math.cos(p.dirA), az = Math.sin(p.dirA);
      if (Math.abs(p.z) > 9.6 && az * p.z > 0) az = 0; if (Math.abs(p.x) > 18.6 && ax * p.x > 0) ax = 0;
      p.mx = ax; p.mz = az; p.sprint = p.stam > 20 && (o.d > 2.4 && Math.abs(p.x) < 14 || o.d < 1.5 && Math.cos(M.angDiff(p.h, Math.atan2(o.p.z - p.z, o.p.x - p.x))) < 0);
    },
    aiHeader(p) {
      const gx = this.gx(p.t), d = hyp(gx - this.ball.x, this.ball.z), own = hyp(-gx - this.ball.x, this.ball.z);
      this.passTo = null;
      if (d < 9) this.startKick(p, 'header', .7, { x: gx - p.x, z: -p.z }, { tz: (this.rand() < .5 ? -1 : 1) * 1.2, h: .5 + this.rand() });
      else this.startKick(p, 'header', .5, { x: Math.sign(gx), z: Math.sign(p.z) * (own < 9 ? .7 : .1) }, { asPass: own < 9 ? 'clear' : 'pass' });
    },
    aiRestart(p, r) {
      if (r.kind === 'penalty') { const s = this.rand() < .5 ? -1 : 1; this.startKick(p, 'shot', .5 + this.rand() * .32, null, { tz: r.hedef || s * (F.goalW / 2 - .35 - this.rand() * .4), h: .25 + this.rand() * 1.3 }); return; }
      const d = hyp(this.gx(p.t) - r.x, r.z);
      if (r.kind === 'freekick' && d < 14 && this.laneBlock(r.x, r.z, this.gx(p.t), 0, p.t, .4) < 1.6) { const s = this.rand() < .5 ? -1 : 1; this.startKick(p, 'shot', .5 + this.rand() * .3, null, { tz: s * 1.3, h: .8 + this.rand() * .9 }); return; }
      let best = null, bv = -9; for (const q of this.passOptions(p)) { if (r.kind === 'goalkick' && q.kind === 'thru') continue; const v = q.pr * (.25 + q.v) - (1 - q.pr) * .15 + (r.kind === 'corner' ? this.xg(q.m.x, q.m.z, p.t) + (q.kind === 'lob' && r.oyun !== 'kisa' ? .12 : 0) : 0) + (r.is && r.is.get(q.m.id) === r.oyun ? .14 : 0) + this.rand() * .05; if (v > bv) { bv = v; best = q; } }
      if (best) this.startKick(p, best.kind, clamp(best.d / 22, .2, .8), { x: best.m.x - p.x, z: best.m.z - p.z }, { mate: best.m });
      else this.startKick(p, 'lob', .5, { x: this.teams[p.t].dir, z: 0 });
    },

    /* ---- kaleci ---- */
    // elindeki topu en uygun arkadaşına atar
    kaleciAt(p) {
      let best = null, bv = -9; for (const q of this.passOptions(p)) if (q.kind !== 'thru') { const v = q.pr * (.3 + q.v) - (1 - q.pr) * .2; if (v > bv) { bv = v; best = q; } }
      if (best) { p.h = Math.atan2(best.m.z - p.z, best.m.x - p.x); this.startKick(p, best.kind, .5, { x: best.m.x - p.x, z: best.m.z - p.z }, { mate: best.m }); }
      else this.startKick(p, 'lob', .6, { x: this.teams[p.t].dir, z: 0 });
    },
    aiKeeper(p, dt) {
      const b = this.ball, own = -this.gx(p.t), s = Math.sign(own), o = this.owner, df = this.diff[p.t]; p.face = b; if (this.pk && this.pk.p === p && this.pk.el) return;      // penaltıda kaleci oyuncunun elinde
      if (p.act && (p.act.type === 'dive' || p.act.type === 'throw')) { p.mx = p.mz = 0; return; }
      if (p.holding) {
        p.holdT += dt; p.mx = p.mz = 0; p.face = { x: 0, z: p.z * .5 };
        if (p.holdT > .9) { p.holdT = .5; this.kaleciAt(p); }
        return;
      }
      if (o === p) { if (this.inBox(p)) this.hold(p); else this.aiBall(p, dt); return; }
      // şut tehdidi: kaleci düzlemini nerede geçecek?
      const v = hyp(b.vx, b.vz); let th = null;
      if (!o && b.vx * s > 3.5 && v > 6 && this.state === 'play') {
        let q0 = { x: b.x, y: b.y, z: b.z, t: 0 };
        for (const q of this.path) {
          if (!th && q.x * s >= p.x * s) { const k = clamp((p.x - q0.x) / ((q.x - q0.x) || 1), 0, 1); th = { t: lerp(q0.t, q.t, k), y: lerp(q0.y, q.y, k), z: lerp(q0.z, q.z, k) }; }
          if (q.x * s >= F.hx) { const k = clamp((own - q0.x) / ((q.x - q0.x) || 1), 0, 1), gz = lerp(q0.z, q.z, k), gy = lerp(q0.y, q.y, k); if (Math.abs(gz) > F.goalW / 2 + .5 || gy > F.goalH + .35) th = null; break; }
          q0 = q;
        }
        if (th && (b.x - p.x) * s > 0) th = null;
      }
      if (th) {
        if (!p.threat) p.seen = df.refleks * (.8 + this.rand() * .5) * (1.2 - .35 * p.c.savunma);
        p.threat += dt;
        if (p.threat > p.seen) {
          if (p.err === undefined || p.threat - dt <= p.seen) p.err = (this.rand() + this.rand() - 1) * .3 * df.hata;
          const dz = th.z + p.err * clamp(th.t * 2, .3, 1) - p.z, ad = Math.abs(dz);
          if (ad < .38 && th.y < 1.9) { p.mx = 0; p.mz = clamp(dz * 3, -1, 1); }
          else if ((ad > 1.3 || th.y < .5 || th.t > .62) && th.t > clamp(df.ucus * (1.15 - .3 * p.c.savunma) * 1.1 + .1 + Math.max(0, ad - 1.9) / 4.4, .4, .62)) {      // yavaş topta erken atlamaz, önce yer tutar; yakınına gelen yüksek topta beklemez, yoksa top üstünden geçer
            p.mx = 0; p.mz = Math.sign(dz) * clamp(ad, .4, 1); p.sprint = ad > 1.2; }
          else this.startDive(p, dz, th.y, th.t);
        } else { p.mx = p.mz = 0; }
        return;
      }
      p.threat = 0; p.err = undefined;
      { const r = this.restart; if (M.YENI.baraj && this.state === 'restart' && r.kind === 'freekick' && r.team !== p.t && !r.kal && this.st > .9 && hyp(own - r.x, r.z) < 14 && !p.act) { r.kal = 1; this.setAct(p, 'jest', { ce: M.JEST.goster, dur: 1.5, power: r.z > 0 ? 1 : -1 }); } }      // kaleci barajı eliyle yerleştirir
      // sahipsiz topa çıkış
      if (!o && this.state === 'play') {
        const it = this.intercept(p, M.YENI.kaleci && this.orta && this.orta.takim !== p.t ? 2.3 : 0); if (Math.abs(it.x - own) < F.boxD - .4 && Math.abs(it.z) < F.boxZ - .4) {
          let ot = 9; for (const q of this.players) if (q.t !== p.t) ot = Math.min(ot, this.intercept(q).t); let mt = 9; for (const q of this.team(p.t)) if (q.r > 0) mt = Math.min(mt, this.intercept(q).t);
          if (it.t < ot + .05 && (it.t < mt + .3 || ot < mt + .5)) { this.steer(p, it.x, it.z, true, .3); return; }
        }
      }
      const dx = b.x - own, d = hyp(dx, b.z) || 1; let out = clamp(d * .15, .55, 2.4);
      if (o && o.t !== p.t && d < 9.5) {                         // bire bir: açıyı kapat
        const cover = this.team(p.t).some(q => q.r > 0 && (q.x - b.x) * s > .2 && hyp(q.x - b.x, q.z - b.z) < 3.2 && Math.abs((q.x - b.x) * b.z + (q.z - b.z) * (own - b.x)) / d < 1.6);
        out = cover ? clamp(d * .22, .7, 1.7) : clamp(d - 2.2, .7, 3.8);
        if (d < 2.6) out = Math.max(.7, d - .7);
      }
      if (this.cik(p.t) && this.state === 'play' && !(o && o.t === p.t) && d < 17) { const k = clamp(d - .5, .7, F.boxD - .5) / d; this.steer(p, own + dx * k, clamp(b.z * k, -F.boxZ + .5, F.boxZ - .5), true, .4); return; }      // W: kaleci ceza alanı içinde topun üstüne çıkar
      const tx = own + dx / d * out, tz = clamp(b.z / d * out, -1.5, 1.5);
      this.steer(p, tx, tz, hyp(tx - p.x, tz - p.z) > 1.6, .5);
    },

    aiGoal() {
      const g = this.goalInfo, Y = M.YENI.sevinc, gol = g.own || g.p.yok ? this.vurucu(g.t) : g.p; let sira = 0;
      for (const p of this.players) {
        if (p.yok) continue; p.face = null; if (this.busy(p)) { p.mx = p.mz = 0; if (p === gol) g.kalk = this.st; continue; }
        if (p.t === g.t && Y && p.r > 0 && p !== gol) {               // arkadaşları golcünün yanlarına ve arkasına sarılır, sonuncusu sırtına atlar
          const n = sira++, son = n === 2 || n === 1 && this.team(p.t).length < 5, a = gol.h + (son ? Math.PI : (n ? -1 : 1) * 1.75), R = son ? p.act && p.act.ce === 3 ? .34 : 1.05 : .7, x = gol.x + Math.cos(a) * R, z = gol.z + Math.sin(a) * R, d = hyp(x - p.x, z - p.z);
          if (this.st < .25) continue; if (p.act && p.act.ce) { p.mx = p.mz = 0; p.face = p.act.ce === 3 ? { x: p.x + Math.cos(gol.h) * 5, z: p.z + Math.sin(gol.h) * 5 } : gol; if (p.act.ce === 3) { const k = .2; p.x += (x - p.x) * k; p.z += (z - p.z) * k; if (p.act.t > 2.6) p.act.ce = 0; } continue; }
          this.steer(p, x, z, true, .5); if (this.st > .95 && d < (son ? .4 : .3) && hyp(gol.vx, gol.vz) < .8 && !this.busy(gol) && this.st > (g.kalk || 0) + .5 && (!son || this.st > 1.7)) { this.setAct(p, 'celebrate', { ce: son ? 3 : 1 }); if (gol.act && !gol.act.ce) gol.act.ce = 2; } else if (!p.act && this.st > .3 + p.r * .12) this.setAct(p, 'celebrate');
        } else if (p.t === g.t) {
          if (p === g.p && !g.own) { if (this.st < Math.max(.85, (g.kalk || 0) + .4)) this.steer(p, g.s * 17, 9.6, true); else p.mx = p.mz = 0;      // koşup durur: sevinci kamera karşısında görünsün
            if (!p.act) this.setAct(p, 'celebrate'); }
          else if (p.r > 0) { const q = gol; if (hyp(q.x - p.x, q.z - p.z) > 1.6) this.steer(p, q.x, q.z, true); else { p.mx = p.mz = 0; } if (!p.act && this.st > .3 + p.r * .12) this.setAct(p, 'celebrate'); }
          else { p.mx = p.mz = 0; if (!p.act) this.setAct(p, 'celebrate'); }
        } else { p.mx *= .9; p.mz *= .9; if (!p.act && this.st > .4) this.setAct(p, 'sad'); }
      }
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
