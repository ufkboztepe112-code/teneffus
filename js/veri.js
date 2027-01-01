/* Okullar, sınıflar, oyuncular ve zorluk ayarları.
   Yeni okul/saha eklemek için OKULLAR listesine yeni bir kayıt eklemek yeterli. */
(function (root) {
  'use strict';
  // sırayla: hız, şut, pas, top kontrolü, savunma (0-1)
  const O = (ad, no, st, gorunum) => ({
    ad, no, hiz: st[0], sut: st[1], pas: st[2], kontrol: st[3], savunma: st[4], ...gorunum
  });
  const OKULLAR = [{
    id: 'cinar',
    ad: 'Çınar Lisesi',
    saha: 'cinar',
    takimlar: [{
      ad: '10-A', tarz: 'Kanatlardan oynar, sahayı geniş kullanır', taktik: { hat: .55, pres: .5, genis: .9, risk: .55, tempo: .55, uzak: .45, kisa: .3 }, desen: 'serit', forma: '#d8262c', forma2: '#ffffff', sort: '#ffffff', corap: '#d8262c', kaleci: '#f2b705',
      oyuncular: [
        O('Tolga', 1, [.45, .4, .6, .5, .7], { ten: '#e2b08c', sac: '#2a1b12', stil: 'kabarik', yuz: 'b', goz: '#5a3518', en: 1.05, ayakkabi: '#17181c', ayakkabi2: '#f2b705', boy: 1.05 }),
        O('Emre', 4, [.55, .5, .65, .55, .85], { ten: '#d9a27c', sac: '#1b1310', stil: 'sifir', yuz: 'b', goz: '#3d2413', en: 1.06, ayakkabi: '#17181c', ayakkabi2: '#ffffff', takilar: ['kolbandi'], aks: '#ffd23f', boy: 1.04 }),
        O('Kerem', 7, [.9, .65, .65, .8, .4], { ten: '#c98f66', sac: '#17100c', stil: 'perde', yuz: 'c', goz: '#4a2a12', en: .95, ayakkabi: '#ff7a1a', ayakkabi2: '#ffffff', boy: .97 }),
        O('Can', 8, [.7, .6, .88, .75, .6], { ten: '#efc3a0', sac: '#6b4423', stil: 'yana', yuz: 'a', goz: '#4d7a3a', en: .98, ayakkabi: '#2d6fd0', ayakkabi2: '#ffffff', takilar: ['gozluk'], aks: '#1a1c22', boy: 1.0 }),
        O('Arda', 10, [.75, .9, .75, .88, .35], { ten: '#e0ab84', sac: '#24170f', stil: 'kivircik', yuz: 'f', goz: '#5a3518', ayakkabi: '#f4f4f0', ayakkabi2: '#d8262c', takilar: ['bileklik'], aks: '#ffffff', boy: .98 })
      ]
    }, {
      ad: '10-C', tarz: 'Önde basar, topu rakip sahada kapar', taktik: { hat: .7, pres: .85, genis: .5, risk: .55, tempo: .6, uzak: .5, kisa: .2 }, desen: 'capraz', forma: '#1f57c4', forma2: '#ffd23f', sort: '#14233f', corap: '#1f57c4', kaleci: '#2fae66',
      oyuncular: [
        O('Volkan', 1, [.45, .4, .55, .5, .7], { ten: '#dba67f', sac: '#1a120d', stil: 'arka', yuz: 'e', goz: '#3d2413', en: 1.04, ayakkabi: '#17181c', ayakkabi2: '#2fae66', boy: 1.06 }),
        O('Burak', 5, [.55, .55, .6, .5, .85], { ten: '#e8b993', sac: '#3a2416', stil: 'diken', yuz: 'd', goz: '#3f6f9c', en: 1.08, ayakkabi: '#17181c', ayakkabi2: '#ffd23f', takilar: ['kolbandi'], aks: '#ff5a36', boy: 1.05 }),
        O('Yusuf', 11, [.88, .65, .65, .8, .45], { ten: '#b97f57', sac: '#120c09', stil: 'kivirust', yuz: 'c', goz: '#2c190c', en: .96, ayakkabi: '#c8f02c', ayakkabi2: '#17181c', boy: .98 }),
        O('Mert', 6, [.7, .6, .82, .7, .65], { ten: '#f0c8a8', sac: '#8a5a2c', stil: 'uzunca', yuz: 'a', goz: '#5f8a4a', ayakkabi: '#f4f4f0', ayakkabi2: '#1f57c4', takilar: ['bant'], aks: '#ffd23f', boy: 1.0 }),
        O('Ozan', 9, [.72, .9, .65, .75, .4], { ten: '#d49b72', sac: '#1d140e', stil: 'ibik', yuz: 'e', goz: '#4a2a12', en: 1.03, ayakkabi: '#e8452f', ayakkabi2: '#ffd23f', takilar: ['bileklik'], aks: '#ffd23f', boy: 1.03 })
      ]
    }, {   // teknik takım: pas ve top kontrolü yüksek, savunması zayıf
      ad: '11-B', tarz: 'Kısa pas ve verkaçla gelir', taktik: { hat: .6, pres: .5, genis: .7, risk: .4, tempo: .85, uzak: .25, kisa: .9 }, oz: 'Pasları ve tekniği güçlü', desen: 'halka', forma: '#7a3fc0', forma2: '#ffffff', kontur: '#4a2180', yazi: '#ffffff', sort: '#ffffff', corap: '#7a3fc0', kaleci: '#ff8a1f',
      oyuncular: [
        O('Kaan', 1, [.45, .4, .7, .55, .68], { ten: '#e6b896', sac: '#3a2416', stil: 'uzunca', yuz: 'a', goz: '#3f6f9c', en: 1.03, ayakkabi: '#17181c', ayakkabi2: '#ff8a1f', boy: 1.05 }),
        O('Barış', 3, [.58, .5, .72, .62, .76], { ten: '#cf9a72', sac: '#1a120d', stil: 'sifir', yuz: 'd', goz: '#3d2413', en: 1.05, ayakkabi: '#f4f4f0', ayakkabi2: '#7a3fc0', takilar: ['kolbandi'], aks: '#ffd23f', boy: 1.03 }),
        O('Elif', 11, [.86, .62, .74, .86, .38], { ten: '#e8b993', sac: '#3b2114', stil: 'kkuyruk', yuz: 'k', goz: '#4d7a3a', en: .94, ayakkabi: '#ff5fa2', ayakkabi2: '#ffffff', takilar: ['bant'], aks: '#ffffff', boy: .96 }),
        O('Deniz', 8, [.66, .58, .93, .82, .5], { ten: '#f0c8a8', sac: '#a8662e', stil: 'kivircik', yuz: 'c', goz: '#5f8a4a', en: .97, ayakkabi: '#2d6fd0', ayakkabi2: '#ffffff', takilar: ['gozluk'], aks: '#4a2180', boy: .99 }),
        O('Efe', 10, [.72, .82, .82, .9, .3], { ten: '#d9a27c', sac: '#17100c', stil: 'perde', yuz: 'f', goz: '#4a2a12', ayakkabi: '#c8f02c', ayakkabi2: '#17181c', takilar: ['bileklik'], aks: '#ffffff', boy: .98 })
      ]
    }, {   // küçükler: çok hızlı, gücü az
      ad: '9-D', tarz: 'Geride bekler, savunma arkasına koşar', taktik: { hat: .45, pres: .7, genis: .6, risk: .75, tempo: .7, uzak: .4, kisa: .5 }, oz: 'Küçük ama çok hızlı', desen: 'gogus', forma: '#ffcf1f', forma2: '#1c2430', kontur: 'rgba(0,0,0,.0)', yazi: '#ffcf1f', sort: '#1c2430', corap: '#ffcf1f', kaleci: '#17a6b8',
      oyuncular: [
        O('Umut', 1, [.55, .35, .55, .5, .66], { ten: '#dba67f', sac: '#24170f', stil: 'diken', yuz: 'c', goz: '#5a3518', ayakkabi: '#17181c', ayakkabi2: '#17a6b8', boy: .99 }),
        O('Baran', 4, [.72, .45, .58, .55, .76], { ten: '#b97f57', sac: '#120c09', stil: 'kivirust', yuz: 'b', goz: '#2c190c', en: 1.02, ayakkabi: '#e8452f', ayakkabi2: '#ffffff', takilar: ['kolbandi'], aks: '#d8262c', boy: .97 }),
        O('Ece', 7, [.97, .58, .66, .8, .42], { ten: '#efc3a0', sac: '#8a5a2c', stil: 'ktopuz', yuz: 'k', goz: '#3f6f9c', en: .93, ayakkabi: '#ff7a1a', ayakkabi2: '#ffffff', boy: .92 }),
        O('Tuna', 6, [.84, .55, .74, .72, .56], { ten: '#f0c8a8', sac: '#c08a3e', stil: 'yana', yuz: 'a', goz: '#3f6f9c', en: .95, ayakkabi: '#f4f4f0', ayakkabi2: '#1c2430', takilar: ['bileklik'], aks: '#1c2430', boy: .94 }),
        O('Emir', 9, [.93, .74, .6, .78, .35], { ten: '#c98f66', sac: '#17100c', stil: 'ibik', yuz: 'f', goz: '#4a2a12', en: .96, ayakkabi: '#c8f02c', ayakkabi2: '#17181c', boy: .95 })
      ]
    }, {   // son sınıflar: güçlü şut ve savunma, yavaş
      ad: '12-E', tarz: 'Geride durur, uzaktan vurur', taktik: { hat: .3, pres: .3, genis: .4, risk: .4, tempo: .35, uzak: .95, kisa: 0 }, oz: 'Güçlü şut, sağlam savunma', desen: 'zikzak', forma: '#22262f', forma2: '#e0b04a', kontur: '#22262f', yazi: '#f3d58a', sort: '#22262f', corap: '#e0b04a', kaleci: '#d8d8d2',
      oyuncular: [
        O('Serkan', 1, [.4, .5, .6, .5, .8], { ten: '#d49b72', sac: '#1a120d', stil: 'arka', yuz: 'e', goz: '#3d2413', en: 1.08, ayakkabi: '#17181c', ayakkabi2: '#e0b04a', boy: 1.09 }),
        O('Hakan', 5, [.5, .62, .6, .5, .95], { ten: '#c98f66', sac: '#120c09', stil: 'sifir', yuz: 'd', goz: '#2c190c', en: 1.1, ayakkabi: '#17181c', ayakkabi2: '#ffffff', takilar: ['kolbandi'], aks: '#ffffff', boy: 1.08 }),
        O('Berk', 7, [.74, .72, .64, .7, .56], { ten: '#e8b993', sac: '#6b4423', stil: 'uzunca', yuz: 'a', goz: '#4d7a3a', en: 1.02, ayakkabi: '#e8452f', ayakkabi2: '#ffffff', boy: 1.04 }),
        O('Onur', 8, [.6, .74, .8, .68, .7], { ten: '#dba67f', sac: '#3a2416', stil: 'kabarik', yuz: 'b', goz: '#5a3518', en: 1.04, ayakkabi: '#f4f4f0', ayakkabi2: '#e0b04a', takilar: ['gozluk'], aks: '#e0b04a', boy: 1.04 }),
        O('Cenk', 9, [.62, .97, .6, .7, .42], { ten: '#e2b08c', sac: '#24170f', stil: 'diken', yuz: 'e', goz: '#3f6f9c', en: 1.07, ayakkabi: '#2d6fd0', ayakkabi2: '#ffffff', takilar: ['bileklik'], aks: '#e0b04a', boy: 1.07 })
      ]
    }, {   // dengeli, kızların çoğunlukta olduğu takım
      ad: '11-F', tarz: 'Dengeli oynar, maça göre değişir', taktik: { hat: .5, pres: .5, genis: .6, risk: .5, tempo: .5, uzak: .5, kisa: .4 }, oz: 'Her yönden dengeli', desen: 'yarim', forma: '#f0609c', forma2: '#ffffff', kontur: '#8c2150', yazi: '#ffffff', sort: '#8c2150', corap: '#f0609c', kaleci: '#2fae66',
      oyuncular: [
        O('Defne', 1, [.5, .4, .62, .56, .74], { ten: '#e8b993', sac: '#24170f', stil: 'ktopuz', yuz: 'k', goz: '#5a3518', en: 1.0, ayakkabi: '#17181c', ayakkabi2: '#2fae66', boy: 1.02 }),
        O('Selin', 4, [.62, .5, .68, .6, .82], { ten: '#d9a27c', sac: '#1b1310', stil: 'kkut', yuz: 'k', goz: '#3d2413', en: 1.0, ayakkabi: '#f4f4f0', ayakkabi2: '#f0609c', takilar: ['kolbandi'], aks: '#ffd23f', boy: 1.0 }),
        O('Zeynep', 7, [.84, .7, .7, .8, .42], { ten: '#f0c8a8', sac: '#a8662e', stil: 'kuzun', yuz: 'k', goz: '#4d7a3a', en: .94, ayakkabi: '#2d6fd0', ayakkabi2: '#ffffff', takilar: ['bant'], aks: '#ffffff', boy: .96 }),
        O('Kuzey', 6, [.7, .62, .8, .74, .6], { ten: '#cf9a72', sac: '#1a120d', stil: 'yana', yuz: 'f', goz: '#4a2a12', ayakkabi: '#17181c', ayakkabi2: '#f0609c', boy: 1.0 }),
        O('Derya', 10, [.78, .86, .74, .82, .4], { ten: '#c98f66', sac: '#17100c', stil: 'kkuyruk', yuz: 'k', goz: '#2c190c', en: .97, ayakkabi: '#ffcf1f', ayakkabi2: '#17181c', takilar: ['bileklik'], aks: '#ffd23f', boy: .98 })
      ]
    }]
  }];
  /* Başka okulların takımları. K: ad, numara, özellikler, saç biçimi, yüz, ten ve saç rengi sırası, göz sırası, ek görünüm */
  const TEN = ['#f0c8a8', '#e8b993', '#e0ab84', '#d9a27c', '#c98f66', '#b97f57'], SAC = ['#17100c', '#24170f', '#3a2416', '#6b4423', '#a8662e', '#c08a3e'], GOZ = ['#3d2413', '#5a3518', '#4d7a3a', '#3f6f9c'];
  const K = (ad, no, st, stil, yuz, t, s, g, ek) => O(ad, no, st, { ten: TEN[t], sac: SAC[s], stil, yuz, goz: GOZ[g], ayakkabi: '#17181c', ayakkabi2: '#ffffff', ...ek });
  const okul = (id, ad, kisa, saha, d, oyuncular) => OKULLAR.push({ id, ad, saha, takimlar: [{ ad: kisa, kontur: '', ...d, oyuncular }] });
  okul('sahil', 'Sahil Lisesi', 'Sahil', 'sahil', { tarz: 'Sabırla paslaşır, boşluğu bekler', oz: 'Pasları güçlü', taktik: { hat: .55, pres: .4, genis: .85, risk: .35, tempo: .8, uzak: .3, kisa: .75 }, desen: 'halka', forma: '#1fa6b8', forma2: '#ffffff', kontur: '#0d5d6b', yazi: '#ffffff', sort: '#ffffff', corap: '#1fa6b8', kaleci: '#ff8a1f' }, [
    K('Levent', 1, [.45, .4, .66, .55, .7], 'uzunca', 'a', 2, 4, 3, { en: 1.03, boy: 1.05, ayakkabi2: '#ff8a1f' }), K('Doruk', 4, [.58, .5, .7, .6, .78], 'diken', 'd', 3, 3, 2, { en: 1.04, boy: 1.03, takilar: ['kolbandi'], aks: '#ffd23f' }), K('Nehir', 7, [.86, .62, .74, .84, .42], 'kkuyruk', 'k', 1, 4, 3, { en: .94, boy: .96, ayakkabi: '#ff7a1a', takilar: ['bant'], aks: '#ffffff' }),
    K('Ege', 8, [.68, .6, .9, .82, .54], 'kivircik', 'c', 1, 5, 2, { en: .97, ayakkabi: '#f4f4f0', ayakkabi2: '#1fa6b8' }), K('Poyraz', 10, [.78, .82, .78, .86, .36], 'perde', 'f', 2, 5, 3, { boy: .99, ayakkabi: '#c8f02c', ayakkabi2: '#17181c', takilar: ['bileklik'], aks: '#ffd23f' })]);
  okul('yayla', 'Yayla Lisesi', 'Yayla', 'yayla', { tarz: 'Hiç durmadan koşar, sert basar', oz: 'Yorulmaz, sağlam savunma', taktik: { hat: .6, pres: .8, genis: .5, risk: .5, tempo: .45, uzak: .6, kisa: .2 }, desen: 'gogus', forma: '#2e8b4a', forma2: '#fff3d8', kontur: 'rgba(0,0,0,0)', yazi: '#24512f', sort: '#fff3d8', corap: '#2e8b4a', kaleci: '#d8d8d2' }, [
    K('Halil', 1, [.42, .45, .55, .5, .76], 'arka', 'e', 3, 1, 0, { en: 1.08, boy: 1.07 }), K('Kadir', 5, [.6, .55, .6, .5, .9], 'sifir', 'd', 4, 0, 0, { en: 1.09, boy: 1.05, takilar: ['kolbandi'], aks: '#c9402f' }), K('Yunus', 11, [.88, .66, .64, .74, .56], 'kivirust', 'c', 4, 1, 1, { en: 1, boy: 1, ayakkabi: '#e8452f' }),
    K('İpek', 6, [.76, .62, .78, .72, .66], 'kkut', 'k', 1, 3, 2, { en: .98, boy: .98, ayakkabi: '#ffcf1f', ayakkabi2: '#17181c' }), K('Hamza', 9, [.74, .88, .62, .7, .5], 'kabarik', 'b', 3, 2, 1, { en: 1.06, boy: 1.05, takilar: ['bileklik'], aks: '#fff3d8' })]);
  okul('kule', 'Kule Koleji', 'Kule', 'kule', { tarz: 'Önde basar, hızlı ve sık şut çeker', oz: 'Hızlı ve teknik', taktik: { hat: .7, pres: .75, genis: .7, risk: .6, tempo: .7, uzak: .6, kisa: .45 }, desen: 'capraz', forma: '#4b3aa0', forma2: '#ff8b3d', sort: '#1f1a45', corap: '#4b3aa0', kaleci: '#2fae66' }, [
    K('Koray', 1, [.5, .42, .66, .55, .76], 'yana', 'a', 0, 2, 3, { en: 1.02, boy: 1.06 }), K('Batuhan', 3, [.68, .56, .7, .62, .84], 'uzunca', 'e', 2, 1, 1, { en: 1.04, boy: 1.05, takilar: ['kolbandi'], aks: '#ffffff' }), K('Azra', 7, [.92, .68, .74, .86, .46], 'ktopuz', 'k', 0, 3, 2, { en: .94, boy: .95, ayakkabi: '#ff5fa2' }),
    K('Alp', 8, [.76, .66, .88, .8, .6], 'perde', 'f', 1, 0, 0, { ayakkabi: '#f4f4f0', ayakkabi2: '#ff8b3d', takilar: ['gozluk'], aks: '#1f1a45' }), K('Rüzgar', 10, [.86, .88, .76, .9, .4], 'ibik', 'c', 2, 3, 3, { boy: 1, ayakkabi: '#ff7a1a', takilar: ['bant'], aks: '#ff8b3d' })]);
  okul('sanayi', 'Sanayi Lisesi', 'Sanayi', 'hali', { tarz: 'İkili mücadeleyi sever, uzaktan vurur', oz: 'Çok güçlü, sert', taktik: { hat: .4, pres: .65, genis: .45, risk: .45, tempo: .35, uzak: .9, kisa: .05 }, desen: 'yarim', forma: '#5b6470', forma2: '#ff9d2e', kontur: '#22262f', yazi: '#ffffff', sort: '#22262f', corap: '#ff9d2e', kaleci: '#c8f02c' }, [
    K('Engin', 1, [.45, .55, .6, .5, .84], 'sifir', 'e', 4, 0, 0, { en: 1.1, boy: 1.08 }), K('Orhan', 4, [.58, .66, .62, .54, .97], 'arka', 'd', 3, 0, 1, { en: 1.12, boy: 1.08, takilar: ['kolbandi'], aks: '#ff9d2e' }), K('Samet', 11, [.82, .78, .66, .76, .6], 'diken', 'e', 4, 1, 1, { en: 1.04, boy: 1.03, ayakkabi: '#e8452f' }),
    K('Sinan', 6, [.7, .78, .8, .72, .76], 'kabarik', 'b', 2, 2, 2, { en: 1.05, boy: 1.04, ayakkabi: '#2d6fd0' }), K('Tarık', 9, [.72, .98, .64, .76, .52], 'ibik', 'd', 3, 1, 0, { en: 1.08, boy: 1.07, takilar: ['bileklik'], aks: '#ffffff' })]);
  okul('liman', 'Liman Lisesi', 'Liman', 'sahil', { tarz: 'Kontra atağı bekler, uzun oynar', oz: 'Hızlı hücumcular', taktik: { hat: .3, pres: .45, genis: .65, risk: .8, tempo: .6, uzak: .5, kisa: .3 }, desen: 'serit', forma: '#1c3f7c', forma2: '#ffffff', sort: '#ffffff', corap: '#1c3f7c', kaleci: '#ffcf1f' }, [
    K('Kemal', 1, [.45, .42, .6, .5, .74], 'kabarik', 'b', 2, 0, 0, { en: 1.05, boy: 1.05 }), K('Erdem', 5, [.62, .52, .62, .54, .86], 'arka', 'd', 3, 2, 1, { en: 1.05, boy: 1.04, takilar: ['kolbandi'], aks: '#e8453a' }), K('Ceren', 7, [.95, .66, .68, .82, .42], 'kuzun', 'k', 1, 1, 0, { en: .94, boy: .96, ayakkabi: '#ff5fa2' }),
    K('Selim', 8, [.74, .64, .82, .74, .62], 'yana', 'a', 0, 4, 3, { ayakkabi: '#f4f4f0', ayakkabi2: '#1c3f7c' }), K('Sarp', 9, [.92, .84, .64, .8, .4], 'kivircik', 'f', 2, 2, 2, { ayakkabi: '#e8452f', takilar: ['bant'], aks: '#ffffff' })]);
  okul('vadi', 'Vadi Lisesi', 'Vadi', 'yayla', { tarz: 'Dengeli, hata yapmayı sevmez', oz: 'Her yönden dengeli', taktik: { hat: .5, pres: .5, genis: .6, risk: .35, tempo: .55, uzak: .45, kisa: .5 }, desen: 'zikzak', forma: '#8cc63f', forma2: '#1d4d2b', kontur: '#1d4d2b', yazi: '#ffffff', sort: '#1d4d2b', corap: '#8cc63f', kaleci: '#e8453a' }, [
    K('Melis', 1, [.5, .42, .64, .56, .76], 'ktopuz', 'k', 1, 2, 1, { boy: 1.02 }), K('Semih', 4, [.62, .54, .68, .58, .84], 'sifir', 'e', 3, 0, 0, { en: 1.05, boy: 1.04, takilar: ['kolbandi'], aks: '#ffd23f' }), K('Utku', 7, [.84, .68, .7, .8, .52], 'uzunca', 'c', 0, 5, 3, { en: .97, ayakkabi: '#ff7a1a' }),
    K('Taha', 6, [.74, .66, .82, .76, .64], 'perde', 'a', 2, 1, 2, { takilar: ['gozluk'], aks: '#1d4d2b', ayakkabi: '#2d6fd0' }), K('Metehan', 10, [.8, .84, .74, .84, .46], 'kivirust', 'f', 4, 0, 1, { en: 1.02, boy: 1.02, ayakkabi: '#f4f4f0', ayakkabi2: '#8cc63f', takilar: ['bileklik'], aks: '#ffffff' })]);
  okul('zirve', 'Zirve Spor Lisesi', 'Zirve', 'hali', { tarz: 'Hem basar hem paslaşır, boşluk vermez', oz: 'Kupanın son şampiyonu', taktik: { hat: .65, pres: .75, genis: .75, risk: .5, tempo: .7, uzak: .6, kisa: .6 }, desen: 'capraz', forma: '#15171d', forma2: '#e9b949', kontur: '#15171d', yazi: '#f3d58a', sort: '#15171d', corap: '#e9b949', kaleci: '#e8453a' }, [
    K('Atlas', 1, [.55, .5, .74, .6, .88], 'arka', 'e', 2, 0, 3, { en: 1.07, boy: 1.09, ayakkabi2: '#e9b949' }), K('Göktuğ', 4, [.74, .64, .76, .66, .94], 'diken', 'd', 3, 1, 1, { en: 1.08, boy: 1.07, takilar: ['kolbandi'], aks: '#e9b949' }), K('Asya', 7, [.96, .78, .8, .9, .54], 'kkuyruk', 'k', 1, 0, 2, { en: .96, boy: .98, ayakkabi: '#ffcf1f', ayakkabi2: '#17181c', takilar: ['bant'], aks: '#e9b949' }),
    K('Aras', 8, [.8, .76, .94, .88, .7], 'yana', 'f', 0, 3, 3, { boy: 1.02, ayakkabi: '#f4f4f0', ayakkabi2: '#e9b949' }), K('Bora', 10, [.88, .96, .8, .92, .5], 'perde', 'c', 3, 0, 0, { en: 1.03, boy: 1.03, ayakkabi: '#e9b949', ayakkabi2: '#17181c', takilar: ['bileklik'], aks: '#ffffff' })]);
  const TAKIMLAR = []; for (const o of OKULLAR) for (const t of o.takimlar) { t.id = o.id === 'cinar' ? t.ad : o.id; t.okul = o.ad; t.saha = o.saha; TAKIMLAR.push(t); }
  /* Yalnız kariyerde, ilk kupadan sonra çıkan rakipler. Oyuncu isimlerinin spiker sesi var, takım adlarının henüz yok (altyazıyla geçer) */
  const OZEL = [], ozel = (id, ad, d, oyuncular) => OZEL.push({ id, ad, okul: ad, saha: 'cinar', kontur: '', ...d, oyuncular }), KIR = '#b9b6ae', yildiz = (id, i) => ({ ...TAKIMLAR.find(t => t.id === id).oyuncular[i] });
  ozel('hoca', 'Hocalar', { tarz: 'Yerini bilir, az koşar, topu iyi kullanır', oz: 'Tecrübeli, pasları temiz', taktik: { hat: .35, pres: .35, genis: .6, risk: .3, tempo: .6, uzak: .6, kisa: .7 }, desen: 'gogus', forma: '#6d2536', forma2: '#f3e6c8', kontur: 'rgba(0,0,0,0)', yazi: '#6d2536', sort: '#1f2a3c', corap: '#6d2536', kaleci: '#17a6b8' }, [
    K('Osman Hoca', 1, [.4, .5, .74, .58, .84], 'arka', 'e', 2, 0, 0, { sac: KIR, en: 1.1, boy: 1.08, takilar: ['gozluk'], aks: '#2a2a2e' }), K('Hasan Hoca', 3, [.5, .6, .78, .62, .92], 'sifir', 'd', 3, 0, 1, { en: 1.1, boy: 1.07, takilar: ['kolbandi'], aks: '#ffd23f' }), K('Fatma Hoca', 7, [.78, .66, .84, .82, .6], 'ktopuz', 'k', 1, 2, 2, { boy: 1, ayakkabi: '#f4f4f0', ayakkabi2: '#6d2536' }),
    K('Murat Hoca', 8, [.62, .76, .94, .84, .7], 'yana', 'b', 1, 1, 3, { sac: '#6f6a62', en: 1.05, boy: 1.06, takilar: ['gozluk'], aks: '#6d2536' }), K('Mustafa Hoca', 10, [.66, .92, .86, .84, .5], 'kabarik', 'e', 2, 0, 0, { sac: KIR, en: 1.07, boy: 1.06, ayakkabi: '#2d6fd0' })]);
  ozel('mezun', 'Mezunlar', { tarz: 'Güçlü basar, uzaktan sert vurur', oz: 'Okulun eski yıldızları', taktik: { hat: .5, pres: .65, genis: .55, risk: .5, tempo: .5, uzak: .8, kisa: .35 }, desen: 'halka', forma: '#17384a', forma2: '#e9a13b', kontur: '#0d2230', yazi: '#ffffff', sort: '#17384a', corap: '#e9a13b', kaleci: '#c8f02c' }, [
    K('Oktay', 1, [.48, .55, .68, .56, .87], 'uzunca', 'e', 2, 1, 0, { en: 1.08, boy: 1.09 }), K('Serdar', 4, [.62, .66, .7, .6, .95], 'arka', 'd', 4, 0, 0, { en: 1.1, boy: 1.08, takilar: ['kolbandi'], aks: '#ffffff' }), K('Caner', 11, [.88, .78, .72, .84, .56], 'ibik', 'c', 3, 1, 1, { en: 1.02, boy: 1.04, ayakkabi: '#e8452f' }),
    K('Esra', 6, [.78, .72, .9, .84, .68], 'kkuyruk', 'k', 0, 3, 2, { boy: 1.01, ayakkabi: '#f4f4f0', ayakkabi2: '#e9a13b' }), K('Gökhan', 9, [.8, .96, .74, .84, .5], 'diken', 'b', 1, 2, 3, { en: 1.07, boy: 1.07, takilar: ['bileklik'], aks: '#e9a13b' })]);
  ozel('karma', 'Karma', { tarz: 'Her okulun en iyisi, her yerden gelir', oz: 'Beş okulun yıldızları', taktik: { hat: .6, pres: .7, genis: .8, risk: .6, tempo: .65, uzak: .6, kisa: .5 }, desen: 'yarim', forma: '#d63d7a', forma2: '#2a2f6b', kontur: '#2a2f6b', yazi: '#ffffff', sort: '#2a2f6b', corap: '#d63d7a', kaleci: '#ffcf1f' }, [yildiz('zirve', 0), yildiz('sanayi', 1), yildiz('liman', 2), yildiz('sahil', 3), yildiz('kule', 4)]);
  /* Sahalar. isik: gündüz, akşam ya da gece (js/hava.js). zem: topun zeminde davranışını çarpar (sürtünme, sekme, yavaşlama). hava: orada olabilen havalar */
  const SAHALAR = {
    cinar: { ad: 'Çınar Lisesi', yer: 'Çınar Lisesi bahçesinde', isik: 'gunduz', hava: ['gunes', 'yagmur', 'camur', 'kar'] },
    sahil: { ad: 'Sahil Lisesi', yer: 'Sahil Lisesinde, deniz kıyısında', isik: 'gunduz', hava: ['gunes', 'yagmur'] },
    yayla: { ad: 'Yayla Lisesi', yer: 'Yayla Lisesinin çim sahasında', cim: 1, isik: 'gunduz', zem: { mu: 1.05, rest: .86, roll: 1.3 }, hava: ['gunes', 'yagmur', 'camur', 'kar'] },
    kule: { ad: 'Kule Koleji', yer: 'Kule Kolejinde, akşamüstü', isik: 'aksam', hava: ['gunes', 'yagmur', 'kar'] },
    hali: { ad: 'Halı saha', yer: 'Yıldız Halı Saha’da, gece', cim: 1, isik: 'gece', zem: { mu: 1.1, rest: .95, roll: 1.2 }, hava: ['gunes', 'yagmur', 'kar'] }
  };
  // hız çarpanı, müdahale sıklığı, hata payı, kaleci refleksi (sn), kaleci uçuş süresi (sn), karar aralığı (sn); oyuncunun pasını geç okuma (sn), pası kesme erimi (oran), topu yeni alana dalmadan bekleme (sn), topa basmayanların oyuncuya uzaklığı (m)
  const ZORLUK = {
    kolay: { ad: 'Kolay', hiz: .88, mudahale: .65, hata: 1.95, refleks: .245, ucus: .4, karar: .66, tepki: .5, erim: .6, rahat: 1, ara: 7 },
    orta: { ad: 'Orta', hiz: .98, mudahale: 1.6, hata: .94, refleks: .118, ucus: .293, karar: .262, tepki: .32, erim: .8, rahat: .6, ara: 6 },
    zor: { ad: 'Zor', hiz: 1.036, mudahale: 2.25, hata: .54, refleks: .086, ucus: .25, karar: .075, tepki: .15, erim: 1, rahat: .3, ara: 4.5 }
  };
  /* Kariyerde zorluk adım adım artar: 0 kolay, 1 orta, 2 zor, 3 en üst. Aradaki değerler karıştırılır. Kariyerin zoru (UC) tek maçtakinden biraz kolaydır. */
  const UC = { ad: 'Zor', hiz: 1.005, mudahale: 1.85, hata: .75, refleks: .102, ucus: .273, karar: .165, tepki: .2, erim: .9, rahat: .4, ara: 5 }, UST = { ad: 'Usta', hiz: 1.025, mudahale: 2.1, hata: .6, refleks: .092, ucus: .258, karar: .1, tepki: .15, erim: 1, rahat: .3, ara: 4.5 };
  const zorluk = g => { const L = [ZORLUK.kolay, ZORLUK.orta, UC, UST], x = Math.max(0, Math.min(3, g)), i = Math.min(2, Math.floor(x)), t = x - i, o = {}; for (const k in L[0]) o[k] = k === 'ad' ? L[Math.round(x)].ad : L[i][k] + (L[i + 1][k] - L[i][k]) * t; return o; };
  // senin takım arkadaşların: seçilen zorluktan etkilenmez
  const TAKIM = { hiz: .975, mudahale: 1.35, hata: 1.12, refleks: .185, ucus: .355, karar: .33 };
  /* Hava ve zemin. mu/rest/roll: topun zemin sürtünmesi, sekmesi, yavaşlaması; hiz/tutus/kay: oyuncunun hızı, tutunması, kayma mesafesi.
     su: [tür, adet, içinde topun yavaşlaması, içinde oyuncunun hızı] */
  const HAVA = {
    gunes: { ad: 'Güneşli', mu: .55, rest: .62, roll: .62, hiz: 1, tutus: 1, kay: 1 },
    yagmur: { ad: 'Yağmurlu', mu: .32, rest: .54, roll: .5, hiz: .98, tutus: .82, kay: 1.25, su: [['su', 5, 5.5, .84]] },
    camur: { ad: 'Çamurlu', mu: .55, rest: .44, roll: .95, hiz: .96, tutus: .86, kay: 1.12, su: [['camur', 5, 3.6, .76], ['su', 2, 5.5, .84]] },
    kar: { ad: 'Karlı', mu: .42, rest: .42, roll: 1.25, hiz: .95, tutus: .76, kay: 1.3 }
  };
  root.VERI = { OKULLAR, TAKIMLAR, OZEL, SAHALAR, ZORLUK, zorluk, TAKIM, HAVA };
})(typeof window !== 'undefined' ? window : globalThis);
