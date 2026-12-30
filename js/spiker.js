/* Spiker: maç olaylarını dinler, uygun cümleyi seçer, sırayla seslendirir ve altyazı verir.
   Sesler js/spiker_ses.js içinde. Yeni ses eklemek için oraya aynı kimlikle mp3 koymak yeterli. */
(function (root) {
  'use strict';
  const SES = () => root.SES, KAY = root.SPIKER_SES || {}, F = root.FIZIK.SAHA;
  const M = {
    vurdu: 'Vurdu!', sut: 'Şut!', kaleyi: 'Kaleyi gördü, vurdu!', kurtardi: 'Kaleci kurtardı!', mkurtaris: 'Müthiş bir kurtarış!', uctu: 'Kaleci uçtu ve çıkardı!', elinde: 'Top kalecinin ellerinde.', azfark: 'Az farkla dışarı!', kacti: 'Ah, kaçtı! Çok yakındı!', aut: 'Top auta gitti.', direk: 'Direk! Direkten döndü!', direk2: 'Olamaz, direğe çarptı!', savunma: 'Savunmaya çarptı!', kafa: 'Kafayı vurdu!',
    gol: 'Gooool! Gol, gol, gol!', gol2: 'Ve gol! Muhteşem bir vuruş!', gol3: 'Goool! Ağları havalandırdı!', gol4: 'İnanılmaz bir gol!', gol5: 'Top ağlarda! Harika bitirdi!', goluzak: 'Uzaktan vurdu ve gol!', golkafa: 'Kafayla gol!', kendi: 'Eyvah, kendi kalesine!', esit: 'Skoru eşitledi!', one: 'Öne geçtiler!', fark: 'Farkı açıyorlar!', asist: 'Harika bir asist!', altin: 'Maçı bitiren gol!',
    korner: 'Korner kullanılacak.', korner2: 'Korner! Tehlikeli olabilir.', autatis: 'Aut atışı.', kaleciatis: 'Kaleci topu oyuna sokacak.', faul: 'Düdük çaldı, faul!', faul2: 'Sert girdi, faul var.', penalti: 'Penaltı! Hakem noktayı gösterdi!', serbest: 'Serbest vuruş.', devre: 'İlk yarı sona erdi.', ikinci: 'İkinci yarı başladı!', bitti: 'Zil çaldı, maç bitti!', esitlik: 'Skor eşit! Şimdi atan kazanır!', basladi: 'Ve maç başladı!', sondk: 'Son bir dakika!',
    calim: 'Güzel çalım!', gecti: 'Rakibini geçti!', pas: 'Harika bir pas!', ara: 'Ara pasını attı!', orta: 'Ortayı yaptı!', kapti: 'Topu kaptı!', temiz: 'Temiz müdahale!', kayarak: 'Kayarak aldı topu!', hizlandi: 'Hızlandı, gidiyor!', kaleyedogru: 'Kaleye doğru ilerliyor!', karsi: 'Kaleciyle karşı karşıya!', paslasma: 'Güzel paslaşıyorlar.', bariyer: 'Top bariyerden döndü.', cevirme: 'Orta sahada top çeviriyorlar.', suda: 'Top suda kaldı!', camura: 'Çamura saplandı!',
    merhaba: 'Herkese merhaba! Teneffüs zili çaldı, maç saati geldi!', merhaba2: 'Çınar Lisesi bahçesinden merhaba sevgili futbolseverler!', hava_gunes: 'Hava güneşli, futbol için harika bir gün.', hava_yagmur: 'Yağmur yağıyor, zemin çok kaygan.', hava_camur: 'Saha çamur içinde, bugün formalar kirlenecek!', hava_kar: 'Kar yağıyor! Karda futbolun tadı bambaşka.', basliyor: 'Karşılaşma başlıyor!', tebrik: 'Tebrikler, hak edilmiş bir galibiyet!', rovans: 'Bugün olmadı, rövanşta görüşürüz.', moyuncu: 'Maçın oyuncusu!', antrenman: 'Antrenmana hoş geldin, bol bol şut çek!', birdaha: 'Hadi, bir tane daha!',
    merhaba_sahil: 'Sahil Lisesinden merhaba! Deniz kokusu da var, futbol da var!', merhaba_yayla: 'Yayla Lisesindeyiz! Dağların eteğinde harika bir maç bizi bekliyor!', merhaba_kule: 'Kule Kolejinden iyi akşamlar! Şehrin göbeğinde futbol var!', merhaba_hali: 'Yıldız Halı Sahadan iyi akşamlar! Işıklar yandı, maç saati geldi!', hava_gece: 'Hava açık, serin bir akşam. Tam futbol havası!',
    ceyrek: 'Kupada çeyrek final heyecanı! Kaybeden eleniyor!', yari: 'Yarı final maçı! Kazanan finale çıkacak!', final: 'Ve büyük final! Bu maçın sonunda kupa var!', sampiyon: 'Şampiyon Çınar Lisesi! Kupa sizin!', kademe: 'Tebrikler! Bir üst kademeye çıktınız!', elendi: 'Kupaya veda ettiniz ama başınız dik!'
  };
  // yazılan isim için ses bul: Türkçe harf farkı ve ikinci isim önemsiz ("ugur can" -> Uğur)
  const sade = s => s.toLocaleLowerCase('tr').replace(/[ıİ]/g, 'i').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/[^a-z]/g, ' ').trim(), AD = {};
  for (const k in KAY) if (k.startsWith('ad_') && !k.includes('~')) AD[sade(k.slice(3))] = k;
  const adSes = ad => AD[sade(ad)] || AD[sade(ad).split(' ')[0]] || null;
  const rnd = n => Math.floor(Math.random() * n), son = {}, sec = (grup, L) => { let i = rnd(L.length); if (L.length > 1 && i === son[grup]) i = (i + 1) % L.length; son[grup] = i; return L[i]; };

  let m = null, EV, DEP, acik = true, yaz = null, simdi = null, bek = null, t = 0, bosluk = 0, yaziT = 0, sah = null, pasS = 0, kos = 0, sonK = {}, sutT = -9, gorulen = false, sonra = [], basla = 0, oyunT = 0;
  const soy = (id) => ({ id, yazi: M[id] }), isim = p => ({ id: adSes(p.c.ad) || 'ad_kaptan', yazi: p.c.ad + '!' }), sinif = d => ({ id: 't_' + d.ad, yazi: d.ad });
  const metin = yazi => ({ id: '', yazi });      // sesi olmayan söz: yalnız altyazı
  // aynı türden sözün sıklığı (sn)
  const ara = (k, sn) => { if (t - (sonK[k] === undefined ? -1e9 : sonK[k]) < sn) return false; sonK[k] = t; return true; };
  /* pr: 1 dolgu (yalnız sessizlikte), 2 oyun içi, 3 önemli (bekler), 4+ keser */
  function de(L, pr, omur) {
    if (!acik || !m) return; L = L.filter(Boolean); const s = { L, pr, bitis: t + (omur || (pr > 4 ? 2.5 : pr > 2 ? 1.1 : .35)) };
    if (simdi) { if (pr >= 4 && pr > simdi.pr && simdi.sn - simdi.t > .55) return cal(s); if (pr >= 2 && (!bek || pr >= bek.pr)) bek = s; return; }
    if (bosluk > 0 && pr < 3) { if (pr === 2 && !bek) bek = s; return; } cal(s);
  }
  function cal(s) { bek = null; simdi = s; const v = id => { const k = id + '~2'; return KAY[k] && Math.random() < .5 ? k : id; }, K = s.L.map(q => KAY[v(q.id)]), sn = SES().spiker(K); s.t = 0; s.satir = []; let a = 0;
    s.L.forEach((q, i) => { if (!i || q.yeni) s.satir.push([a, q.yazi]); else s.satir[s.satir.length - 1][1] += ' ' + q.yazi; a += sn && K[i] ? K[i].length * .75 / 7000 + .02 : .5 + q.yazi.length * .055; }); s.sn = sn || a; satirYaz(s); yaziT = s.sn + .5; }
  // uzun konuşmada altyazı cümle cümle ilerler
  function satirYaz(s) { while (s.satir.length && s.satir[0][0] <= s.t) { const y = s.satir.shift()[1]; if (yaz) yaz(y); } }
  const S = {
    adVar: ad => !!adSes(ad), get acik() { return acik; }, ac(v) { acik = v; if (!v) S.sus(); }, altyazi(f) { yaz = f; },
    sus() { simdi = bek = null; sonra = []; yaziT = 0; SES().spiker(null); if (yaz) yaz(''); },
    // yeni maç: açılış konuşması
    kur(mac, ev, dep, hava, ant, saha, tur) {
      S.sus(); m = mac; EV = ev; DEP = dep; t = 0; bosluk = 0; sah = null; pasS = 0; sonK = {}; sutT = -9; gorulen = false; if (!m) return;
      if (ant) de([soy('antrenman')], 3); else de([soy(saha && saha !== 'cinar' ? 'merhaba_' + saha : sec('m', ['merhaba', 'merhaba2'])), tur === undefined ? { ...soy(hava === 'gunes' && (saha === 'kule' || saha === 'hali') ? 'hava_gece' : 'hava_' + hava), yeni: 1 } : { ...soy(['ceyrek', 'yari', 'final'][tur]), yeni: 1 }, { ...sinif(ev), yazi: ev.ad + ', ' + dep.ad + '.', yeni: 1 }, { ...sinif(dep), yazi: '' }], 3); basla = ant ? 0 : 1; oyunT = 0;
    },
    olay(e) {
      if (!m || !acik) return; const p = e.p;
      switch (e.type) {
        case 'shot': sutT = t; de([Math.random() < .75 && isim(p), soy(e.kafa ? 'kafa' : e.d > 11 ? sec('s', ['kaleyi', 'vurdu']) : sec('s', ['vurdu', 'sut']))], 3, .5); break;
        case 'pass': pasS++; if (e.tur === 'duvar') { if (e.mate && ara('duvar', 12)) de([soy('pas')], 2); } else if (e.tur === 'thru') { if (ara('ara', 7)) de([soy('ara')], 2); } else if (e.lob && Math.abs(p.x) > 7 && Math.sign(p.x) === m.teams[p.t].dir && ara('orta', 7)) de([soy('orta')], 2); else if (e.v > 13 && ara('pas', 22)) de([soy('pas')], 2); else if (pasS >= 5 && ara('paslasma', 26)) { pasS = 0; de([soy(Math.abs(p.x) < 6 ? 'cevirme' : 'paslasma')], 1); } break;
        case 'gecti': if (ara('calim', 5)) de([isim(p), soy(sec('c', ['calim', 'gecti']))], 2, .6); break;      // yalnız rakip gerçekten geçilince
        case 'verkac': if (ara('verkac', 9)) de([isim(p), soy('paslasma')], 2, .6); break;
        case 'cel': if (t - sutT < 3 && !e.parry) de([soy('elinde')], 4); break;
        case 'save': if (t - sutT < 3) de([soy(e.v > 13 || e.parry ? sec('k', ['kurtardi', 'mkurtaris', 'uctu']) : e.v > 8 ? 'kurtardi' : 'elinde')], 4); break;
        case 'post': de([soy(sec('d', ['direk', 'direk2']))], 5); break;
        case 'block': if (t - sutT < .8 && ara('savunma', 5)) de([soy('savunma')], 3); break;
        case 'miss': de([soy(e.near ? sec('a', ['azfark', 'kacti']) : 'aut')], e.near ? 4 : 3); break;
        case 'bariyer': if (e.v > 7 && ara('bariyer', 30)) de([soy('bariyer')], 1); break;
        case 'su': if (!p && ara('su', 18)) de([soy(e.tur === 'su' ? 'suda' : 'camura')], 2); break;
        case 'goal': gol(e); break;
        case 'restart': if (m.seri) break; if (e.kind === 'corner') de([soy(sec('r', ['korner', 'korner2']))], 3, 2); else if (e.kind === 'goalkick') de([soy(sec('g', ['autatis', 'kaleciatis']))], 2, 1.6); else if (e.kind === 'penalty') de([soy('penalti')], 5); else if (e.kind === 'freekick') de([soy(sec('f', ['faul', 'faul2'])), Math.random() < .4 && soy('serbest')], 4); else if (e.kind === 'kickoff' && m.half === 2 && !gorulen) { gorulen = true; de([soy('ikinci')], 4, 4); } break;
        case 'avantaj': if (ara('avantaj', 6)) de([metin('Avantaj! Hakem oyunu devam ettiriyor.')], 3); break;
        case 'kart': sonra.push([1.3, [isim(p), metin(e.n > 1 ? 'İkinci sarı kart! Bir dakika kenarda.' : 'Sarı kart gördü.')], 4]); break;
        case 'don': if (ara('don', 4)) de([isim(p), metin('Cezası bitti, oyuna dönüyor.')], 2); break;
        case 'penaltilar': de([metin('Skor eşit! Maçı penaltılar belirleyecek.')], 5, 4); break;
        case 'seri': de([soy(e.ok ? sec('G', ['gol2', 'gol3', 'gol5']) : e.k.act && e.k.act.type === 'dive' && Math.abs(m.ball.x) < F.hx ? sec('k', ['kurtardi', 'mkurtaris', 'uctu']) : 'kacti')], 5); break;
        case 'half': de([soy('devre')], 5); break; case 'golden': de([soy('esitlik')], 5, 4); break;
        case 'full': sonra = [[2.2, [soy(m.human === e.w ? 'tebrik' : 'rovans')], 6]]; de([soy('bitti')], 5, 3); break;
      }
    },
    mac_oyuncusu(p, ek) { de([ek && soy(ek), { ...soy('moyuncu'), yeni: ek ? 1 : 0 }, isim(p)], 6, 6); },
    adim(dt) {
      // "Karşılaşma başlıyor" ancak tam vaktinde söylenir: açılış konuşması santradan sonraya kaldıysa atlanır
      if (basla && m && dt && m.state !== 'toren') { if (m.state === 'play') oyunT += dt; if (oyunT > .5 || m.state !== 'play' && m.state !== 'restart') basla = 0; else if (!simdi && !bek) { basla = 0; de([soy('basliyor')], 3, .4); } }
      if (yaziT > 0 && (yaziT -= dt) <= 0 && yaz) yaz(''); if (!m || !dt) return; t += dt; bosluk -= dt;
      if (simdi) { simdi.t += dt; satirYaz(simdi); } if (simdi && simdi.t >= simdi.sn) { bosluk = simdi.pr > 2 ? .25 : .5; simdi = null; }
      if (!simdi && bek) { if (bek.bitis < t) bek = null; else if (bek.pr > 2 || bosluk <= 0) cal(bek); }
      for (const s of sonra) if ((s[0] -= dt) <= 0) { s.b = 1; de(s[1], s[2], 5); } if (sonra.length) sonra = sonra.filter(s => !s.b);
      if (m.state !== 'play') { sah = null; return; } const o = m.owner;
      if (o && o !== sah) {   // topa sahip olan değişti
        const kap = sah && sah.t !== o.t; if (kap) pasS = 0;
        if (kap && o.r > 0 && !(m.ant && o.t !== m.human) && ara('kap', 4)) { const a = o.act && o.act.type; de([isim(o), soy(a === 'slide' ? 'kayarak' : a === 'tackle' && Math.random() < .4 ? 'temiz' : 'kapti')], 2, .7); } else if (o.r > 0 && !simdi && ara('ad', 1.6)) de([isim(o)], 1); sah = o; kos = 0;
      }
      if (o && o.r > 0) {      // topla koşu
        const d = m.teams[o.t].dir, uz = F.hx - o.x * d, hiz = o.vx * d; kos = hiz > 4.5 ? kos + dt : 0; let on = 0; for (const q of m.players) if (q.t !== o.t && q.r > 0 && (q.x - o.x) * d > -.5) on++;
        if (uz < 12 && uz > 4 && Math.abs(o.z) < 6 && !on && ara('karsi', 14)) de([isim(o), soy('karsi')], 3, .5); else if (kos > 1.1 && ara('kosu', 13)) de([isim(o), soy(uz < 15 ? 'kaleyedogru' : 'hizlandi')], 2);
      }
      const kalan = m.halfLen - m.clock; if (!m.ant && m.half === 2 && !m.golden && m.halfLen > 80 && kalan < 60 && kalan > 38 && !simdi && ara('sondk', 9999))      // o an başka söz varsa ilk boşluğu bekler
        de([soy('sondk')], 3, 5);
    }
  };
  function gol(e) {
    const a = m.teams[0].goals, b = m.teams[1].goals, ben = e.t ? b : a, o = e.t ? a : b; if (m.ant) { de([soy(sec('G', ['gol', 'gol2', 'gol3', 'gol4', 'gol5']))], 6); sonra = [[1.9, [soy('birdaha')], 2]]; return; }
    if (e.own) de([soy('kendi')], 6); else { const s = m.shotBy, uzak = s && s.d > 12; de([soy(s && s.kafa ? 'golkafa' : uzak && Math.random() < .6 ? 'goluzak' : sec('G', ['gol', 'gol2', 'gol3', 'gol4', 'gol5'])), e.p && isim(e.p)], 6); }
    sonra = [[2.6, [m.golden ? soy('altin') : ben === o ? soy('esit') : ben === o + 1 ? soy('one') : ben > o ? soy('fark') : null, !e.own && e.as && soy('asist'), !e.own && e.as && isim(e.as)].filter(Boolean), 5]].filter(s => s[1].length);
  }
  root.SPIKER = S;
})(window);
