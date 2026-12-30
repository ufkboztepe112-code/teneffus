/* Kariyer: kademeler, teklifler, kupa kurası, görevler, takım gelişimi ve rekorlar.
   Grafikten bağımsızdır (Node'da da çalışır). Durum düz bir nesnedir, js/ana.js onu kaydeder.
   Yeni maç eklemek için KADEMELER ya da SEZON içindeki listeye satır eklemek yeterli: [takım, saha, hava, güç, görev, mesaj, koşul]. */
(function (root) {
  'use strict';
  const V = root.VERI, T = id => V.TAKIMLAR.find(t => t.id === id) || V.OZEL.find(t => t.id === id), clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  /* say: [şu an, hedef]. m: maç */
  const GOREVLER = {
    uc: { yazi: '3 gol at', say: m => [m.teams[0].goals, 3] },
    isabet: { yazi: '5 isabetli şut çek', say: m => [m.teams[0].onT, 5] },
    pas: { yazi: '15 isabetli pas yap', say: m => [m.teams[0].passOk, 15] },
    calim: { yazi: '2 rakibi çalımla geç', say: m => [m.teams[0].gecti || 0, 2] },
    verkac: { yazi: '2 verkaç tamamla (depar + pas, topu geri al)', say: m => [m.teams[0].vkOk || 0, 2] },
    asist: { yazi: 'Asistli bir gol at', say: m => [m.scorers.filter(s => s.t === 0 && s.as).length, 1] },
    duvar: { yazi: '2 isabetli bariyer pası yap', say: m => [m.teams[0].duvarOk || 0, 2] },
    fark: { yazi: '2 farkla kazan', say: m => [clamp(m.teams[0].goals - m.teams[1].goals, 0, 2), 2] },
    temiz: { yazi: 'Gol yeme', kirik: m => m.teams[1].goals > 0 },
    faul: { yazi: 'En çok bir faul yap', kirik: m => m.teams[0].fouls > 1 }
  };
  /* Maçın koşulu. ek: kazanınca fazladan gelişim puanı, guc: rakibin gücüne eklenen pay */
  const KOSUL = { geride: { yazi: 'Rakip 1-0 önde başlar', ek: 1 }, derbi: { yazi: 'Derbi: rakip formunun zirvesinde', ek: 1, guc: .25 }, kisa: { yazi: 'Kısa maç: süre yarıya iner', ek: 0 } };
  /* Kayıt kodu: seçilmiş alanlar, JSON, base64. Okurken her alan yeniden denetlenir. */
  const ALAN = { z: v => !!V.ZORLUK[v], s: v => [90, 120, 180].includes(v), ad: v => typeof v === 'string' && v.length <= 12 && !/[<>]/.test(v), tk: v => Number.isInteger(v) && !!V.TAKIMLAR[v] };
  function kodYap(c) { const o = { v: 1, kar: c.kar }; for (const k in ALAN) o[k] = c[k]; return 'TNF' + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))); }
  function kodOku(s) {
    try { s = String(s).replace(/\s/g, ''); if (!s.startsWith('TNF')) return null; const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.slice(3)), c => c.charCodeAt(0)))), y = {}; y.kar = o.kar ? temizle(o.kar) : null; if (o.kar && !y.kar) return null; for (const k in ALAN) if (ALAN[k](o[k])) y[k] = o[k]; return y; } catch (e) { return null; }
  }
  // koddan gelen kariyer alan alan yeniden kurulur: yalnız bilinen alanlar, sayılar ve bilinen kimlikler geçer
  // kupa ağacı: ilk turda sekiz ayrı takım ve sen ilk maçta; sonraki turlar öncekinin galipleri; yalnız son tur oynanmamış olabilir
  // eşleşmeyi geçen: skor eşitse penaltıları kazanan (e[4]: 0 ilk takım, 1 ikinci)
  const gecen = e => e[e[2] === e[3] ? e[4] || 0 : e[2] > e[3] ? 0 : 1];
  function kupaOku(t, bitti) {
    if (!Array.isArray(t) || t.length < 1 || t.length > 3 || bitti && t.length < 3) return null; const Y = []; let bekle = null;
    for (let i = 0; i < t.length; i++) {
      const L = t[i], oynandi = i < t.length - 1 || bitti; if (!Array.isArray(L) || L.length !== 4 >> i || !L.every(Array.isArray)) return null; const ad = L.flatMap(e => [e[0], e[1]]);
      if (!ad.every(x => x === 'sen' || typeof x === 'string' && Object.hasOwn(GUC, x)) || new Set(ad).size !== ad.length || !ad.slice(0, 2).includes('sen') || bekle && ad.some((x, j) => x !== bekle[j])) return null;
      const N = L.map(e => { if (!oynandi) return [e[0], e[1]]; const y = [e[0], e[1], Math.floor(clamp(+e[2] || 0, 0, 99)), Math.floor(clamp(+e[3] || 0, 0, 99))]; if (e[4] === 0 || e[4] === 1) y.push(e[4]); return y; }); if (oynandi && N.some(e => e[2] === e[3] && e[4] === undefined)) return null; bekle = oynandi ? N.map(gecen) : null; Y.push(N);
    }
    return bitti && bekle[0] !== 'sen' ? null : { tur: Y };
  }
  function temizle(q) {
    const sayi = (v, b) => Math.floor(clamp(+v || 0, 0, b)), k = yeni(0); if (!gecerli(q) || !Number.isInteger(q.tk) || !Number.isInteger(q.kad)) return null; k.tk = q.tk; k.kad = q.kad; k.sezon = Math.max(1, sayi(q.sezon, 99)); k.puan = sayi(q.puan, 99); k.kupalar = sayi(q.kupalar, 99); k.bitti = q.bitti === true;
    for (const o in k.gel) k.gel[o] = sayi(q.gel[o], ENCOK); for (const a in k.rekor) if (typeof k.rekor[a] === 'number') k.rekor[a] = sayi(q.rekor[a], 1e6); if (/^\d{1,3}-\d{1,3} [\p{L}\d -]{1,20}$/u.test(q.rekor.farkYazi)) k.rekor.farkYazi = q.rekor.farkYazi;
    for (const [a, n] of Object.entries(q.rekor.golcu || {}).slice(0, 200)) if (/^[\p{L}\d '.-]{1,20}$/u.test(a) && a !== '__proto__') k.rekor.golcu[a] = sayi(n, 1e6);
    if (Array.isArray(q.yil)) k.yil = k.yil.map((_, i) => sayi(q.yil[i], YILDIZ));
    if (q.ist && Array.isArray(q.ist.o)) { const I = k.ist; I.o = I.o.map((_, i) => [0, 1, 2].map(j => sayi(q.ist.o[i] && q.ist.o[i][j], 1e6))); for (const a of ['temiz', 'kurtaris', 'golS', 'enGolS']) I[a] = sayi(q.ist[a], 1e6); if (/^[GM]{0,5}$/.test(q.ist.son)) I.son = q.ist.son; } else { k.ist = null; tamamla(k); }
    if (q.giy) k.giy = { forma: sayi(q.giy.forma, 9), top: sayi(q.giy.top, 9), ...(q.giy.sevinc ? { sevinc: sayi(q.giy.sevinc, 9) } : {}) };
    if (KADEMELER[k.kad].id === 'kupa') { k.kupa = kupaOku(q.kupa && q.kupa.tur, k.bitti); if (!k.kupa) return null; } else k.bitti = false;
    const id = liste(k).map(m => m.id), L = v => Array.isArray(v) ? id.filter(x => v.includes(x)) : []; k.yen = L(q.yen).slice(0, KADEMELER[k.kad].hedef - 1); if (Array.isArray(q.sira)) { const s = [...new Set(q.sira)].filter(x => id.includes(x)); k.sira = s.concat(id.filter(x => !s.includes(x))); } for (const x of [...id, 'kupa']) if (q.kayip && q.kayip[x]) k.kayip[x] = sayi(q.kayip[x], 99);
    if (KADEMELER[k.kad].id === 'kupa') { k.yen = []; k.sira = null; } if (!k.bitti && !maclar(k, 'orta').length) return null;      // oynanacak maçı olmayan kayıt açılmaz
    return k;
  }
  const gorevTamam = (g, m) => { const G = GOREVLER[g]; if (!G) return false; if (G.kirik) return !G.kirik(m); const [a, b] = G.say(m); return a >= b; };
  // mola ekranı için: "3 gol at (1/3)"
  const gorevYazi = (g, m) => { const G = GOREVLER[g]; if (!G) return ''; if (!m) return G.yazi; if (G.kirik) return G.yazi + (G.kirik(m) ? ' (olmadı)' : ' (sürüyor)'); const [a, b] = G.say(m); return `${G.yazi} (${Math.min(a, b)}/${b})`; };

  const SINIF = { '9-D': ['Küçüğüz diye kolay sanmayın, yetişemezsiniz!'], '10-C': ['Topu size göstermeyeceğiz.'], '11-F': ['Biz hazırız, siz hazır mısınız?'], '11-B': ['Paslarımızı saymaya başlayın.'], '12-E': ['Son senemiz, kupayı bırakmayız.'], '10-A': ['Bahçenin sahibi biziz.'] };
  const KADEMELER = [
    { id: 'sinif', ad: 'Sınıf maçları', hedef: 3, anlat: 'Üç sınıfı yen, okulun birincisi ol.', bitti: 'Okulun birincisi oldunuz! Artık Çınar Lisesini siz temsil ediyorsunuz. Komşu okullardan teklifler geldi.' },
    { id: 'komsu', ad: 'Komşu okullar', hedef: 3, anlat: 'Teklif gelen okullara git, üç maç kazan.', bitti: 'Adınız duyuldu. Akşamları Yıldız Halı Sahada maç teklif ediyorlar.', L: [
      ['sahil', 'sahil', 'gunes', .8, 'pas', 'Cumartesi sahilde maç var. Rüzgâra alışık mısınız?'],
      ['yayla', 'yayla', 'gunes', .9, 'temiz', 'Buranın havası incedir, çabuk yorulursunuz. Bekliyoruz!'],
      ['kule', 'kule', 'gunes', 1.1, 'verkac', 'Okuldan sonra bizim sahaya gelin. Işıkları açarız.'],
      ['liman', 'sahil', 'yagmur', 1, 'isabet', 'Yağmur çamur dinlemeyiz. Siz?'],
      ['vadi', 'yayla', 'kar', 1, 'uc', 'Kar yağdı, saha bembeyaz. Turuncu top bizden.']] },
    { id: 'hali', ad: 'Halı saha teklifleri', hedef: 3, anlat: 'Gece maçlarında üç galibiyet al, kupaya katıl.', L: [
      ['sahil', 'hali', 'gunes', 1.25, 'fark', 'Rövanş zamanı! Akşam sekizde halı sahadayız.'],
      ['sanayi', 'hali', 'gunes', 1.35, 'faul', 'Saha paramız hazır. Kaybeden çayları ısmarlar.'],
      ['vadi', 'hali', 'yagmur', 1.35, 'asist', 'Bir kişi eksiğimiz vardı, tamamladık. Oynayalım mı?'],
      ['yayla', 'hali', 'kar', 1.45, 'duvar', 'Kasabaya indik, bir maç yapmadan dönmeyiz.'],
      ['kule', 'hali', 'gunes', 1.6, 'uc', 'O maçı unutmadık. Bu gece hesaplaşma var.']] },
    { id: 'kupa', ad: 'Kupa', hedef: 3, anlat: 'Kaybeden elenir. Üç maç kazanan kupayı kaldırır.', bitti: 'Şampiyon Çınar Lisesi! Kupa artık okulun vitrininde.' }
  ];
  /* İkinci ve üçüncü sezonun maçları; sonra listeler görevleri değişerek döner. Hocalar, Mezunlar ve Karma (VERI.OZEL) yalnız burada ve kupada çıkar */
  const SEZON = { komsu: [null, [
    ['sahil', 'cinar', 'gunes', .85, 'calim', 'Bu kez biz geliyoruz. Bakalım bahçeniz nasılmış.'],
    ['hoca', 'cinar', 'gunes', .9, 'temiz', 'Teneffüste sahadayız gençler. Kaybeden ödev yapar.'],
    ['kule', 'kule', 'kar', 1.1, 'isabet', 'Karı küredik, ışıkları yaktık. Üşümeden bitirelim.', 'kisa'],
    ['liman', 'sahil', 'gunes', 1.05, 'fark', 'Geçen sezonu unutun. Bu sezon başka takımız.', 'derbi'],
    ['yayla', 'yayla', 'camur', 1, 'duvar', 'Yağmur dindi, saha çamur. Yedek çorap getirin.']], [
    ['vadi', 'cinar', 'yagmur', .9, 'verkac', 'Yağmurda da geliriz. Siz de çıkın sahaya.'],
    ['sahil', 'sahil', 'yagmur', .95, 'asist', 'Rüzgâr bizden yana. Bir golle önde başlıyoruz!', 'geride'],
    ['yayla', 'yayla', 'kar', 1, 'isabet', 'Dağ yolu açıldı. Bu sefer kolay dönmeyeceksiniz.', 'derbi'],
    ['hoca', 'kule', 'gunes', 1.05, 'calim', 'Nöbet bitti, sıra maçta. Akşama Kule sahasındayız.'],
    ['liman', 'cinar', 'camur', 1.05, 'pas', 'Gemi kalkmadan bir maç yapalım. Uzun sürmez.', 'kisa']]],
  hali: [null, [
    ['mezun', 'hali', 'gunes', 1.3, 'pas', 'Okulu bitirdik ama topu bırakmadık.'],
    ['sanayi', 'hali', 'yagmur', 1.35, 'temiz', 'Yağmur bizi durdurmaz. Sizi durdurur mu?'],
    ['kule', 'hali', 'kar', 1.45, 'asist', 'Kar altında gece maçı. Daha güzeli yok.'],
    ['vadi', 'hali', 'gunes', 1.4, 'uc', 'Bir gol avans isteriz. Var mısınız?', 'geride'],
    ['karma', 'hali', 'gunes', 1.5, 'verkac', 'Her okulun en iyisini topladık. Korkmayın, gelin.']], [
    ['zirve', 'hali', 'gunes', 1.5, 'temiz', 'Kupayı geri istiyoruz. Önce bir prova yapalım.', 'derbi'],
    ['mezun', 'hali', 'yagmur', 1.35, 'duvar', 'Bizim zamanımızda bariyer pası dersti.'],
    ['karma', 'hali', 'kar', 1.5, 'uc', 'Geçen sefer yeni tanışmıştık. Artık takımız.'],
    ['sanayi', 'hali', 'gunes', 1.4, 'faul', 'Yarın iş var, kısa keselim.', 'kisa'],
    ['sahil', 'hali', 'yagmur', 1.3, 'fark', 'Islanmaya alışığız. Bir de siz deneyin.', 'geride']]] };
  // her sezonun kupası: adı, sahası ve üç turun havası
  const KUPALAR = [{ ad: 'Halı Saha Kupası', saha: 'hali', hava: ['gunes', 'yagmur', 'gunes'] }, { ad: 'Kış Kupası', saha: 'yayla', hava: ['gunes', 'kar', 'kar'] }, { ad: 'Sahil Kupası', saha: 'sahil', hava: ['yagmur', 'gunes', 'gunes'] }, { ad: 'Kule Kupası', saha: 'kule', hava: ['gunes', 'yagmur', 'kar'] }];
  const kupaAd = sezon => { const n = KUPALAR.length, t = Math.floor((sezon - 1) / n); return KUPALAR[(sezon - 1) % n].ad + (t ? ' ' + (t + 1) : ''); };
  const SINIF_SIRA = [['9-D', 'gunes', 0, 'uc'], ['10-C', 'gunes', .25, 'calim'], ['11-F', 'yagmur', .45, 'isabet'], ['10-A', 'camur', .5, 'verkac'], ['11-B', 'camur', .65, 'temiz'], ['12-E', 'kar', .85, 'asist']];
  const TUR = ['Çeyrek final', 'Yarı final', 'Final'], KUPA_GUC = [1.9, 2.15, 2.4], KUPA_GOREV = ['isabet', 'verkac', 'uc'], GUC = { sahil: 1, liman: 1.05, vadi: 1.05, yayla: 1.15, kule: 1.3, sanayi: 1.45, zirve: 1.8, hoca: 1.35, mezun: 1.5, karma: 1.55 };
  const KUPA_SOZ = { sahil: 'Kupa sahile gidecek.', liman: 'Bu kez gemiyi kaçırmayız.', vadi: 'Sessiz geldik, gürültülü gideriz.', yayla: 'Kupayı dağın tepesine dikeceğiz.', kule: 'Planımız hazır, sıra uygulamada.', sanayi: 'Demir gibi savunma, çelik gibi şut.', zirve: 'Zirve bizim, kupa da bizim olacak.', hoca: 'Sınav bu sefer sahada.', mezun: 'Bu kupayı biz de kaldırmıştık.', karma: 'Beş okul, tek takım.' };

  // her kupa bir forma ve bir top açar (sırayla). Eski kayıtlarda kazanılmış kupalar da sayılır
  const ODULLER = [
    { ad: 'Şampiyon', topAd: 'Altın top', top: 'altin', forma: { forma: '#f2bd2b', forma2: '#16244a', sort: '#16244a', corap: '#f2bd2b', desen: 'yildiz', yazi: '#16244a', kontur: '#fff3c4' } },
    { ad: 'Şimşek', topAd: 'Ateş topu', top: 'ates', forma: { forma: '#1c2030', forma2: '#34dcc4', sort: '#1c2030', corap: '#34dcc4', desen: 'simsek', yazi: '#eafffb', kontur: '#0c0f18' } },
    { ad: 'Efsane', topAd: 'Karpuz top', top: 'karpuz', forma: { forma: '#5c2d91', forma2: '#ffcf3f', sort: '#ffffff', corap: '#5c2d91', desen: 'alev', yazi: '#ffffff', kontur: '#34154f' } },
    { ad: 'Buz', topAd: 'Buz topu', top: 'buz', forma: { forma: '#2f86c9', forma2: '#e9f8ff', sort: '#e9f8ff', corap: '#2f86c9', desen: 'buz', yazi: '#ffffff', kontur: '#174f7d' } },
    { ad: 'Nostalji', topAd: 'Deri top', top: 'retro', forma: { forma: '#efe0bd', forma2: '#8c2f2a', sort: '#3a2a20', corap: '#8c2f2a', desen: 'gogus', yazi: '#8c2f2a', kontur: 'rgba(0,0,0,0)' } },
    { ad: 'Galaksi', topAd: 'Gezegen topu', top: 'galaksi', forma: { forma: '#17123c', forma2: '#ec58c4', sort: '#17123c', corap: '#ec58c4', desen: 'galaksi', yazi: '#ffffff', kontur: '#0b0822' } }];
  const giyili = (k, q) => { const n = k.giy && k.giy[q] || 0; return n <= Math.min(k.kupalar, ODULLER.length) ? n : 0; };
  // ilk üç kupa kaptanın gol sevincini de seçtirir; sv: js/hareket.js içindeki sevincin sırası
  const SEVINC = [{ ad: 'Diz çökme', sv: 0 }, { ad: 'Göğe bakma', sv: 1 }, { ad: 'Dönüp zıplama', sv: 2 }], sevinc = k => { const n = giyili(k, 'sevinc'); return n && SEVINC[n - 1] ? SEVINC[n - 1].sv : -1; };
  const giy = (k, q, n) => { if (!(q === 'forma' || q === 'top' || q === 'sevinc' && n <= SEVINC.length) || !(n >= 0 && n <= Math.min(k.kupalar, ODULLER.length))) return false; k.giy = { ...k.giy, [q]: n }; return true; };
  const top = k => { const n = giyili(k, 'top'); return n ? ODULLER[n - 1].top : ''; };

  /* z: 'kolay' | 'orta' | 'zor'; tk: sınıfın sırası */
  const yeni = tk => ({ v: 1, tk, sezon: 1, kad: 0, yen: [], sira: null, kayip: {}, puan: 0, gel: { hiz: 0, sut: 0, pas: 0, kontrol: 0, savunma: 0 }, yil: [0, 0, 0, 0, 0], kupa: null, bitti: false, kupalar: 0, rekor: { mac: 0, gal: 0, gol: 0, yenen: 0, seri: 0, enSeri: 0, fark: 0, farkYazi: '', gorev: 0, golcu: {} }, ist: bosIst() });
  /* İstatistik. o: kadro sırasıyla [gol, asist, maçın oyuncusu]; temiz: gol yemeden biten maç; golS: senin üst üste gol attığın maç; son: son beş sonuç (G, M) */
  const bosIst = () => ({ o: [0, 1, 2, 3, 4].map(() => [0, 0, 0]), temiz: 0, kurtaris: 0, golS: 0, enGolS: 0, son: '' });
  // eski kayıtta olmayan alanlar: goller gol krallığı listesinden doldurulur. ad: kaptana yazılan isim
  function tamamla(k, ad) {
    if (!Array.isArray(k.yil) || k.yil.length !== 5) k.yil = [0, 0, 0, 0, 0]; if (k.ist && Array.isArray(k.ist.o) && k.ist.o.length === 5) return k; k.ist = bosIst(); const R = k.rekor.golcu || {};
    V.TAKIMLAR[k.tk].oyuncular.forEach((c, i) => { k.ist.o[i][0] = (R[c.ad] || 0) + (i === 4 && ad && ad !== c.ad && R[ad] || 0); }); return k;
  }
  const gecerli = k => !!(k && k.v === 1 && V.TAKIMLAR[k.tk] && KADEMELER[k.kad] && k.gel && k.rekor);

  function liste(k) {
    const K = KADEMELER[k.kad]; if (K.id === 'sinif') return SINIF_SIRA.filter(s => s[0] !== V.TAKIMLAR[k.tk].id).map(([id, hava, guc, gorev]) => ({ id: 'sinif:' + id, rakip: id, saha: 'cinar', hava, guc, gorev, mesaj: SINIF[id][0] }));
    if (K.id === 'kupa') { const u = k.kupa, r = u.tur.length - 1, e = u.tur[r][0]; if (r > 2 || k.bitti) return []; const id = e[0] === 'sen' ? e[1] : e[0], C = KUPALAR[(k.sezon - 1) % KUPALAR.length], G = [KUPA_GOREV, ['pas', 'asist', 'isabet'], ['calim', 'isabet', 'asist']][(k.sezon - 1) % 3]; return [{ id: 'kupa:' + r + ':' + id, rakip: id, saha: C.saha, hava: C.hava[r], guc: KUPA_GUC[r] + (GUC[id] - 1.2) * .35, gorev: G[r], mesaj: KUPA_SOZ[id], tur: r }]; }
    const S = SEZON[K.id], L = S[(k.sezon - 1) % S.length] || K.L, tur = Math.floor((k.sezon - 1) / S.length);      // dördüncü sezondan sonra aynı maçlar başka görevlerle gelir
    return L.map(([rakip, saha, hava, guc, gorev, mesaj, kosul], i) => { if (tur) gorev = L[(i + tur) % L.length][4]; if (kosul === 'geride' && gorev === 'temiz') gorev = 'uc'; return { id: K.id + ':' + rakip, rakip, saha, hava, guc: guc + (kosul && KOSUL[kosul].guc || 0), gorev, mesaj, ...(kosul ? { kosul } : {}) }; });
  }
  /* Şu an oynanabilecek maçlar: en çok iki teklif açık durur; kaybedilen teklif sıranın sonuna gider */
  function maclar(k, z) {
    const L = liste(k), kupa = KADEMELER[k.kad].id === 'kupa', hep = L.map(m => m.id), sira = !kupa && k.sira ? k.sira.concat(hep.filter(x => !k.sira.includes(x))) : hep, kay = { kolay: -.75, orta: 0, zor: .55 }[z] || 0;
    return sira.map(id => L.find(m => m.id === id)).filter(m => m && (kupa || !k.yen.includes(m.id))).slice(0, 2).map(m => ({ ...m, kayip: k.kayip[m.id] || 0, guc: m.guc })).map(m => { if (m.tur !== undefined) m.kayip = k.kayip.kupa || 0; m.guc = clamp(m.guc + kay + (k.sezon - 1) * .5 - Math.min(3, m.kayip) * .12, 0, 3); return m; });      // her yenilgi aynı maçı biraz kolaylaştırır (en çok üç kez)
  }
  const kademe = k => { const K = KADEMELER[k.kad]; return { ...K, ad: K.id === 'kupa' ? kupaAd(k.sezon) : K.ad, no: k.kad + 1, kazanilan: K.id === 'kupa' ? (k.bitti ? 3 : k.kupa.tur.length - 1) : k.yen.length }; };
  // teklifi geri çevir: sıranın sonuna gider
  const gec = (k, id) => { const L = liste(k); k.sira = (k.sira || L.map(m => m.id)).filter(x => x !== id).concat(id); };

  /* ---- kupa: 8 takım, eleme. tur: her turun maçları [takım, takım, gol, gol] ---- */
  function kura(k, r) {
    const A = ['sahil', 'liman', 'vadi', 'yayla', 'kule', ...(k.sezon > 1 ? ['hoca', 'mezun', 'karma'] : [])]; for (let i = A.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1));[A[i], A[j]] = [A[j], A[i]]; }
    k.kupa = { tur: [[['sen', A[0]], [A[1], A[2]], ['sanayi', A[3]], ['zirve', A[4]]]] };
  }
  function oyna(a, b, r) { const p = 1 / (1 + Math.exp(-(GUC[a] - GUC[b]) * 2.6)), w = r() < p, y = Math.floor(r() * 3), f = 1 + Math.floor(r() * 2.4); return w ? [y + f, y] : [y, y + f]; }
  function turGec(k, skor, r) {
    const t = k.kupa.tur[k.kupa.tur.length - 1]; t.forEach((e, i) => { const [x, y] = i ? oyna(e[0], e[1], r) : e[0] === 'sen' ? skor : [skor[1], skor[0]]; e[2] = x; e[3] = y; if (x === y) e[4] = e[0] === 'sen' ? 0 : 1; });      // buraya yalnız kazanınca gelinir: eşitse penaltılarla geçilmiştir
    const W = t.map(gecen); if (W.length > 1) { const n = []; for (let i = 0; i < W.length; i += 2) n.push([W[i], W[i + 1]]); k.kupa.tur.push(n); }
  }

  /* Maç bitince: durum güncellenir. s: { gol, yenen, kazandi (penaltılarla biten maçta), gorev: bool, golcu: [ad], rakipAd, ist: kadro sırasıyla [gol, asist], yildiz: maçın oyuncusunun sırası, kurtaris, avans: rakibin maça önde başladığı gol }. Dönen: { kazandi, puan, gorev, kademe, sampiyon, elendi, yazi } */
  function sonuc(k, mac, s, r) {
    r = r || Math.random; const w = s.kazandi === undefined ? s.gol > s.yenen : s.kazandi, R = k.rekor, I = tamamla(k).ist, ek = w && mac.kosul && KOSUL[mac.kosul].ek || 0, o = { kazandi: w, gorev: s.gorev, ek, puan: (w ? 1 : 0) + (s.gorev ? 1 : 0) + ek, kademe: false, sampiyon: false, elendi: false, yazi: '' };
    k.puan += o.puan; R.mac++; R.gol += s.gol; R.yenen += s.yenen; if (s.gorev) R.gorev++; for (const a of s.golcu || []) R.golcu[a] = (R.golcu[a] || 0) + 1;
    (s.ist || []).forEach((q, i) => { I.o[i][0] += q[0]; I.o[i][1] += q[1]; }); if (s.yildiz >= 0 && I.o[s.yildiz]) I.o[s.yildiz][2]++; if (s.yenen === (s.avans || 0)) I.temiz++; I.kurtaris += s.kurtaris || 0; I.son = (I.son + (w ? 'G' : 'M')).slice(-5); if (s.ist) { I.golS = s.ist[4][0] ? I.golS + 1 : 0; I.enGolS = Math.max(I.enGolS, I.golS); }
    if (w) { R.gal++; R.seri++; R.enSeri = Math.max(R.enSeri, R.seri); if (s.gol - s.yenen > R.fark) { R.fark = s.gol - s.yenen; R.farkYazi = `${s.gol}-${s.yenen} ${s.rakipAd}`; } } else R.seri = 0;
    const K = KADEMELER[k.kad];
    if (K.id === 'kupa') {
      if (!w) { o.elendi = true; o.yazi = `${TUR[mac.tur]} maçında elendiniz. Yeni kupa için kura yeniden çekildi.`; k.kayip.kupa = (k.kayip.kupa || 0) + 1; kura(k, r); }
      else { turGec(k, [s.gol, s.yenen], r); if (mac.tur === 2) { k.bitti = true; k.kupalar++; o.sampiyon = o.kademe = true; o.yazi = K.bitti; o.odul = ODULLER[k.kupalar - 1] || null; } else o.yazi = mac.tur ? 'Finaldesiniz! Kupaya bir maç kaldı.' : 'Yarı finaldesiniz.'; }
      return o;
    }
    if (!w) { k.kayip[mac.id] = (k.kayip[mac.id] || 0) + 1; if (maclar(k).length > 1) gec(k, mac.id); return o; }
    k.yen.push(mac.id); if (k.yen.length >= K.hedef) { o.kademe = true; o.yazi = K.id === 'hali' ? `${kupaAd(k.sezon)} davetiyesi geldi. Sekiz takım, tek kupa.` : K.bitti; k.kad++; k.yen = []; k.sira = null; k.kayip = {}; if (KADEMELER[k.kad].id === 'kupa') kura(k, r); }
    return o;
  }
  // kupadan sonra: aynı takımla, daha güçlü rakiplerle yeni sezon. Sınıf maçları yeniden oynanmaz
  function yeniSezon(k) { k.sezon++; k.kad = 1; k.yen = []; k.sira = null; k.kayip = {}; k.kupa = null; k.bitti = false; }

  /* ---- gelişim: her puan bütün takımın bir özelliğini yükseltir ---- */
  const OZ = { hiz: 'Hız', sut: 'Şut', pas: 'Pas', kontrol: 'Top kontrolü', savunma: 'Savunma' }, ENCOK = 5, ADIM = .04;
  const gelistir = (k, oz) => { if (k.puan < 1 || !(oz in OZ) || k.gel[oz] >= ENCOK) return false; k.puan--; k.gel[oz]++; return true; };
  // özel çalışma: ilk kupadan sonra tek oyuncunun bütün özelliklerini artırır; yıldız başına 2 puan, oyuncu başına en çok 3 yıldız
  const YILDIZ = 3, YUCRET = 2, YADIM = .02, calisir = k => k.kupalar > 0, calistir = (k, i) => { tamamla(k); if (!calisir(k) || k.puan < YUCRET || !(k.yil[i] < YILDIZ)) return false; k.puan -= YUCRET; k.yil[i]++; return true; };
  // kariyerdeki takım: gelişmiş özellikler; birinci kademeden sonra okulun adıyla oynar
  function takim(k) { const t = V.TAKIMLAR[k.tk], n = giyili(k, 'forma'); return { ...t, ...(n ? ODULLER[n - 1].forma : {}), ad: k.kad ? 'Çınar' : t.ad, oyuncular: t.oyuncular.map((c, i) => { const o = { ...c }; for (const q in OZ) o[q] = Math.min(1, c[q] + k.gel[q] * ADIM + (k.yil && k.yil[i] || 0) * YADIM); return o; }) }; }
  const golKrali = k => { const L = Object.entries(k.rekor.golcu).sort((a, b) => b[1] - a[1])[0]; return L ? `${L[0]} (${L[1]} gol)` : '-'; };

  root.KARIYER = { SEVINC, sevinc, KOSUL, KUPALAR, kupaAd, YILDIZ, YUCRET, calisir, calistir, tamamla, gecen, ODULLER, giy, giyili, top, KADEMELER, GOREVLER, TUR, OZ, ENCOK, yeni, gecerli, maclar, kademe, gec, sonuc, yeniSezon, gelistir, takim, golKrali, gorevTamam, gorevYazi, kodYap, kodOku, rakip: T };
})(typeof window !== 'undefined' ? window : globalThis);
