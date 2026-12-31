/* Kariyer ekranları: yeni kariyer, teklifler, kupa ağacı, takım gelişimi, rekorlar, ayarlar.
   Yalnız HTML üretir ve tıklamaları ana.js'e bildirir; kurallar js/kariyer.js içinde. */
(function (root) {
  'use strict';
  const K = root.KARIYER, V = root.VERI, kac = s => String(s).replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
  const havaAd = (saha, h) => h === 'gunes' && V.SAHALAR[saha].isik !== 'gunduz' ? 'Açık' : V.HAVA[h].ad;
  const zorNo = g => Math.min(5, Math.max(1, Math.round(g / 3 * 4) + 1)), nokta = g => { const n = zorNo(g); return `<span class="nk" role="img" aria-label="Zorluk 5 üzerinden ${n}">${'<i class="d"></i>'.repeat(n)}${'<i></i>'.repeat(5 - n)}</span>`; };
  const seg = (ad, L, sec) => `<div class="seg" data-seg="${ad}">${L.map(([v, t]) => `<button data-v="${v}" aria-pressed="${v == sec}">${t}</button>`).join('')}</div>`;
  let sekme = 'mac', onay = false, el, y;

  function teklif(m, tek) {
    const t = K.rakip(m.rakip), kaptan = t.oyuncular[4].ad;
    return `<article class="tk" style="border-color:${t.forma}"><h3>${root.ARMA(t)}${kac(t.ad)}${m.tur === undefined ? '' : `<em>${K.TUR[m.tur]}</em>`}</h3><p class="mj">“${kac(m.mesaj)}” <span>${kac(kaptan)}</span></p>
      <dl><div><dt>Yer</dt><dd>${V.SAHALAR[m.saha].ad}, ${havaAd(m.saha, m.hava).toLocaleLowerCase('tr')}</dd></div><div><dt>Tarzı</dt><dd>${kac(t.tarz)}</dd></div><div><dt>Zorluk</dt><dd>${nokta(m.guc)}${m.kayip ? ' <small>kolaylaştı</small>' : ''}</dd></div>${m.kosul ? `<div class="ks"><dt>Koşul</dt><dd>${K.KOSUL[m.kosul].yazi}${K.KOSUL[m.kosul].ek ? ' <small>kazanırsan +1 puan</small>' : ''}</dd></div>` : ''}<div><dt>Görev</dt><dd>${K.GOREVLER[m.gorev].yazi} <small>+1 puan</small></dd></div></dl>
      <div class="row"><button class="go" data-oyna="${m.id}">${m.kayip && m.tur === undefined ? 'Rövanş' : 'Oyna'}</button>${tek ? '' : `<button class="lnk" data-gec="${m.id}">Şimdi olmaz</button>`}</div></article>`;
  }
  function agac(k) {
    const T = k.kupa.tur, ad = id => { const t = id === 'sen' ? K.takim(k) : K.rakip(id); return root.ARMA(t) + (id === 'sen' ? 'Çınar' : t.ad); }, sut = [0, 1, 2].map(r => { const n = 4 >> r, L = T[r] || []; return `<div><b>${K.TUR[r]}</b><div>${Array.from({ length: n }, (_, i) => { const e = L[i], s = j => { if (!e) return '<span class="bos">?</span>'; const w = e[2] !== undefined && K.gecen(e) === e[j]; return `<span class="${e[j] === 'sen' ? 'sen ' : ''}${e[2] === undefined ? '' : w ? 'gec' : 'ele'}">${ad(e[j])}<u>${e[2] === undefined ? '' : e[2 + j] + (e[2] === e[3] && w ? ' p' : '')}</u></span>`; }; return `<div class="es">${s(0)}${s(1)}</div>`; }).join('')}</div></div>`; });
    return `<div class="ag">${sut.join('')}</div>`;
  }
  function maclar(k) {
    const kd = K.kademe(k), L = K.maclar(k, y.cfg.z);
    if (k.bitti) return `<p class="kt">${K.kupaAd(k.sezon)} sizin! ${k.sezon < 2 ? 'Yeni sezonda Hocalar, Mezunlar ve Karma takımı da sahada.' : 'Yeni sezonda rakipler daha da güçlü.'} Sonunda ${K.kupaAd(k.sezon + 1)} var. Gelişimin ve rekorların sende kalır.</p><button class="go" data-sezon>Yeni sezona başla</button>${agac(k)}`;
    return `<p class="kt">${kd.anlat}${kd.id === 'kupa' && K.ODULLER[k.kupalar] ? ` Ödülü: ${K.ODULLER[k.kupalar].ad} forması ve ${K.ODULLER[k.kupalar].topAd.toLocaleLowerCase('tr')}.` : ''}</p>` + (kd.id === 'kupa' ? `<div class="kp">${agac(k)}${teklif(L[0], 1)}</div>` : `<div class="tl">${L.map(m => teklif(m, L.length < 2)).join('')}</div>`);
  }
  const oyuncuAd = (k, i) => i === 4 && y.cfg.ad.trim() || V.TAKIMLAR[k.tk].oyuncular[i].ad, SIRA = [4, 3, 2, 1, 0];      // sen en üsttesin
  const ozel = k => !K.calisir(k) ? '<p class="kt">İlk kupadan sonra oyuncularını tek tek de çalıştırabilirsin.</p>' : `<p class="kt"><b>Özel çalışma:</b> ${K.YUCRET} puana bir yıldız. Yıldız, o oyuncunun bütün özelliklerini artırır.</p>` + SIRA.map(i => { const n = k.yil[i], ad = kac(oyuncuAd(k, i)); return `<div class="gl2"><span>${ad}</span><span class="yz" role="img" aria-label="${n} / ${K.YILDIZ} yıldız">${'<i class="d"></i>'.repeat(n)}${'<i></i>'.repeat(K.YILDIZ - n)}</span><button data-yil="${i}" ${k.puan >= K.YUCRET && n < K.YILDIZ ? '' : 'disabled'} aria-label="${ad} için özel çalışma">${n < K.YILDIZ ? 'Çalıştır' : 'Tamam'}</button></div>`; }).join('');
  const takim = k => `<p class="kt">${k.puan ? `<b>${k.puan} gelişim puanın var.</b> ` : 'Gelişim puanın yok. '}Her galibiyet 1, her maç görevi 1 puan kazandırır. Artış bütün takıma işler.</p>` + Object.entries(K.OZ).map(([q, ad]) => `<div class="gl2"><span>${ad}</span><span class="nk" role="img" aria-label="${k.gel[q]} / ${K.ENCOK}">${'<i class="d"></i>'.repeat(k.gel[q])}${'<i></i>'.repeat(K.ENCOK - k.gel[q])}</span><button data-gel="${q}" ${k.puan && k.gel[q] < K.ENCOK ? '' : 'disabled'} aria-label="${ad} geliştir">${k.gel[q] < K.ENCOK ? 'Geliştir' : 'Tamam'}</button></div>`).join('') + ozel(k);
  const odul = k => {
    const kart = (q, n, ad, stil) => { const kilit = n > k.kupalar, sec = K.giyili(k, q) === n; return `<button class="od" data-giy="${q}:${n}" aria-pressed="${sec}" ${kilit ? 'disabled' : ''}>${stil === 'none' ? '' : `<i class="${q}" style="background:${stil}"></i>`}<b>${ad}</b><span>${kilit ? `${n}. kupayla açılır` : sec ? 'Seçili' : 'Seç'}</span></button>`; };
    const t = V.TAKIMLAR[k.tk], iki = f => `linear-gradient(115deg,${f.forma} 58%,${f.forma2} 58%)`, T = { altin: 'radial-gradient(circle at 35% 30%,#ffe9a0,#e0a21c 70%)', ates: 'radial-gradient(circle at 35% 30%,#ffb03a,#d3260f 75%)', karpuz: 'repeating-linear-gradient(90deg,#1f6b34 0 7px,#7cc557 7px 14px)', buz: 'radial-gradient(circle at 35% 30%,#f2fbff,#5aa9dc 75%)', retro: 'radial-gradient(circle at 35% 30%,#d69a5c,#7c4722 78%)', galaksi: 'radial-gradient(circle at 35% 30%,#ec58c4,#2a1c70 60%,#0e0926)' }, hepsi = k.kupalar >= K.ODULLER.length, sira = K.ODULLER[k.kupalar];
    return `<p class="kt">Kazandığın her kupa bir forma ve bir top açar, ilk üçü bir de gol sevinci. ${hepsi ? 'Hepsini topladın!' : `Sıradaki: ${sira.ad} forması ve ${sira.topAd.toLocaleLowerCase('tr')}.`}</p><div class="ods">${kart('forma', 0, 'Okul forması', iki(t))}${K.ODULLER.map((o, i) => kart('forma', i + 1, o.ad, iki(o.forma))).join('')}</div><div class="ods">${kart('top', 0, 'Klasik top', 'radial-gradient(circle at 35% 30%,#fff,#b9bcc2 80%)')}${K.ODULLER.map((o, i) => kart('top', i + 1, o.topAd, T[o.top])).join('')}</div><p class="kt">${kac(oyuncuAd(k, 4))} gol atınca:</p><div class="ods">${kart('sevinc', 0, 'Karışık', 'none')}${K.SEVINC.map((o, i) => kart('sevinc', i + 1, o.ad, 'none')).join('')}</div>`;
  };
  const rekor = k => {
    const R = k.rekor, I = k.ist, B = I.o[4], son = [...I.son].map(s => `<i class="${s === 'G' ? 'g' : 'm'}" title="${s === 'G' ? 'Galibiyet' : 'Yenilgi'}">${s}</i>`).join('');
    return `<div class="ben"><h3>${kac(oyuncuAd(k, 4))}</h3><dl>${[['Gol', B[0]], ['Asist', B[1]], ['Maçın oyuncusu', B[2]], ['Gol serisi', I.golS, `en iyi ${I.enGolS}`]].map(q => `<div><dd>${q[1]}</dd><dt>${q[0]}${q[2] ? `<small>${q[2]}</small>` : ''}</dt></div>`).join('')}</dl></div>
      <table class="kd"><tr><th>Kadro</th><th>Gol</th><th>Asist</th><th>Maçın oyuncusu</th></tr>${SIRA.map(i => `<tr${i === 4 ? ' class="sen"' : ''}><td>${kac(oyuncuAd(k, i))}</td>${I.o[i].map(n => `<td>${n}</td>`).join('')}</tr>`).join('')}</table>
      ${son ? `<p class="kt son">Son maçlar: ${son}</p>` : ''}<table class="rk">${[['Maç', R.mac], ['Galibiyet', R.gal], ['Attığımız gol', R.gol], ['Yediğimiz gol', R.yenen], ['Gol yemeden biten maç', I.temiz], ['Kalecinin kurtarışı', I.kurtaris], ['Üst üste galibiyet', `${R.seri} <small>(en iyi ${R.enSeri})</small>`], ['En farklı galibiyet', R.farkYazi ? kac(R.farkYazi) : '-'], ['Gol kralı', kac(K.golKrali(k))], ['Tamamlanan görev', R.gorev], ['Kupa', k.kupalar]].map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('')}</table>`;
  };
  const ayar = () => `<fieldset><legend>Zorluk</legend>${seg('z', Object.entries(V.ZORLUK).map(([v, z]) => [v, z.ad]), y.cfg.z)}</fieldset><fieldset><legend>Maç süresi</legend>${seg('s', y.sure, y.cfg.s)}</fieldset><p class="kt">Kariyerde zorluk her kademede artar. Buradaki seçim hepsini biraz aşağı ya da yukarı çeker.</p><button class="lnk" data-sil>${onay ? 'Eminim, her şeyi sil ve baştan başla' : 'Kariyeri baştan başlat'}</button>`;

  const uyari = () => y.kayitYok() ? '<p class="uy">Bu tarayıcı kaydı tutmuyor (gizli pencere olabilir). Sayfayı kapatınca kariyer silinir; Ayarlar bölümünden kayıt kodunu alabilirsin.</p>' : '';
  function ciz() {
    const k = y.cfg.kar; if (!k) {
      const t = V.TAKIMLAR[y.cfg.tk % 6];
      el.innerHTML = `<h2>Kariyer</h2>${uyari()}<p>Sınıfını seç, önce okulun birincisi ol. Sonra komşu okullar, gece halı saha maçları ve en sonda sekiz takımlı kupa var.</p><fieldset><legend>Sınıfın: ${kac(t.tarz)}</legend>${seg('tk', V.OKULLAR[0].takimlar.map((q, i) => [i, q.ad]), y.cfg.tk % 6)}</fieldset><fieldset><legend>Zorluk${y.cfg.w + y.cfg.l ? '' : '<small>ilk maçın için Kolay</small>'}</legend>${seg('z', Object.entries(V.ZORLUK).map(([v, z]) => [v, z.ad]), y.cfg.z)}</fieldset><fieldset><legend>Maç süresi</legend>${seg('s', y.sure, y.cfg.s)}</fieldset><div class="row"><button class="go" data-yeni>Kariyere başla</button><button class="lnk" data-geri>Ana menü</button></div>`; return;
    }
    const kd = K.kademe(k), no = kd.no;
    el.innerHTML = `<div class="kb"><h2>Kariyer</h2><span>${root.ARMA(K.takim(k))}${kac(K.takim(k).ad)}${k.sezon > 1 ? `, ${k.sezon}. sezon` : ''}</span><button class="lnk" data-geri>Ana menü</button></div>
      <ol class="yol">${['Sınıflar', 'Okullar', 'Halı saha', 'Kupa'].map((a, i) => { const s = i + 1 < no || k.bitti ? 3 : i + 1 === no ? kd.kazanilan : 0; return `<li class="${i + 1 === no ? 'simdi' : ''}"><span>${a}</span><i style="--d:${s}"></i></li>`; }).join('')}</ol>
      <div class="seg sk" data-seg="sekme">${[['mac', 'Maçlar'], ['takim', 'Takım' + (k.puan ? ` (${k.puan})` : '')], ['odul', 'Ödüller'], ['rekor', 'Rekorlar'], ['ayar', 'Ayarlar']].map(([v, t]) => `<button data-v="${v}" aria-pressed="${v === sekme}">${t}</button>`).join('')}</div>
      <div class="ic">${uyari()}${{ mac: maclar, takim, odul, rekor, ayar }[sekme](k)}</div>`;
  }
  root.EKRAN = {
    havaAd,
    /* yer: { cfg, sure, oyna(mac), kaydet(), geri(), takimDegis() } */
    kur(e, yer) {
      el = e; y = yer; el.addEventListener('click', q => {
        const b = q.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset, k = y.cfg.kar, z = onay; onay = false; let odak = null;
        if (d.geri !== undefined) return y.geri();
        if (d.oyna) return y.oyna(K.maclar(k, y.cfg.z).find(m => m.id === d.oyna));
        if (d.v !== undefined) { const s = b.parentNode.dataset.seg; if (s === 'sekme') sekme = d.v; else { y.cfg[s] = s === 'z' ? d.v : +d.v; if (s === 'tk') y.takimDegis(); } odak = `[data-seg="${s}"] [data-v="${d.v}"]`; }
        else if (d.gec) K.gec(k, d.gec); else if (d.gel) { K.gelistir(k, d.gel); odak = `[data-gel="${d.gel}"]`; } else if (d.yil) { K.calistir(k, +d.yil); odak = `[data-yil="${d.yil}"]`; } else if (d.giy) { const [q, n] = d.giy.split(':'); K.giy(k, q, +n); y.takimDegis(); odak = `[data-giy="${d.giy}"]`; } else if (d.sezon !== undefined) K.yeniSezon(k);
        else if (d.yeni !== undefined) { y.cfg.kar = K.yeni(y.cfg.tk % 6); sekme = 'mac'; y.takimDegis(); } else if (d.sil !== undefined) { if (z) { y.cfg.kar = null; y.takimDegis(); } else { onay = true; odak = '[data-sil]'; } }
        y.kaydet(); ciz(); const o = odak && el.querySelector(odak) || el.querySelector('.go') || el.querySelector('button'); if (o && !o.disabled) o.focus({ preventScroll: true });
      });
    },
    ciz(s) { if (s) sekme = s; onay = false; ciz(); el.scrollTop = 0; }
  };
})(window);
