/* Antrenman görevleri: hareketleri sırayla öğretir. Grafikten bağımsızdır (Node'da da çalışır).
   Yeni görev eklemek için DERSLER'e satır eklemek yeterli.
   tus: ekranda parlayan düğme; yazi(t): t tuş adlarıdır; yer(m, p, d): topu süren oyuncu ve hücum yönüne göre sahayı kurar; olay(e, m, h): bitti mi */
(function (root) {
  'use strict';
  // rakibi sahaya çağırır; kukla: olduğu yerde durur, topa karışmaz
  const cagir = (m, r, x, z, h, kukla) => { const q = m.players[(1 - m.human) * 5 + r]; q.yok = false; q.kukla = !!kukla; Object.assign(q, { x, z, h, tx: x, tz: z, vx: 0, vz: 0, act: null }); return q; };
  const arkadas = (m, r, x, z) => { const q = m.players[m.human * 5 + r]; Object.assign(q, { x, z, tx: x, tz: z, vx: 0, vz: 0, act: null, run: 0 }); return q; };
  const DERSLER = [
    { id: 'sut', tus: 'shoot', ad: 'Şut', hedef: 'Bir gol at', yazi: t => `Kaleye dön, ${t.sut} basılı tut, güç çubuğu dolmadan bırak.`, yer: (m, p, d) => { p.x = d * 8; p.z = 0; }, olay: (e, m, h) => e.type === 'goal' && e.t === h },
    { id: 'falso', tus: 'shoot', ad: 'Falso', hedef: 'Falsolu bir şut çek', yazi: t => `Şut çek, ayağından çıkar çıkmaz ${t.yukari} ya da ${t.asagi} bas. Top havada kıvrılır.`, yer: (m, p, d) => { p.x = d * 6; p.z = 2; }, olay: e => e.type === 'falso' },
    { id: 'calim', tus: 'skill', ad: 'Çalım', hedef: 'Rakibi çalımla geç', yazi: t => `Rakibin üstüne sür, yaklaşınca ${t.calim} bas, sonra koşmaya devam et.`, yer: (m, p, d) => { p.x = d * 1; p.z = 0; cagir(m, 3, d * 6, 0, d > 0 ? Math.PI : 0, true); }, olay: (e, m, h) => e.type === 'gecti' && e.p.t === h },
    { id: 'verkac', tus: 'pass', ad: 'Verkaç', hedef: 'Pası ver, koş, topu geri al', yazi: t => `Bir arkadaşına dön, koşarken (${t.depar}) ${t.pas} bas. İlk oyuncun boşluğa koşar; topu ${t.pas} ile ona geri at.`, yer: (m, p, d) => { p.x = d * -3; p.z = 0; arkadas(m, 3, d * 3, 3.5); }, olay: (e, m, h) => e.type === 'verkac' && e.p.t === h },
    { id: 'duvar', tus: 'thru', ad: 'Bariyer pası', hedef: 'Topu bariyerden sektirip arkadaşına ulaştır', yazi: t => `Yan bariyere yakınken ona doğru yönel. Sarı halka çıkınca ${t.ara} bas.`, yer: (m, p, d) => { p.x = d * -3; p.z = -7.4; arkadas(m, 1, d * 3, -4.6); }, olay: (e, m, h) => e.type === 'duvarok' && e.t === h },
    { id: 'kap', tus: 'shoot', ad: 'Müdahale', hedef: 'Topu rakibin ayağından al', yazi: t => `Rakibin önüne geç, iyice yaklaşınca ${t.sut} bas. Kayarak girmek için ${t.orta}; arkadan kayarsan faul olur.`, yer: (m, p, d) => { p.x = d * -5; p.z = 0; const q = cagir(m, 4, d * 3, 1, d > 0 ? Math.PI : 0, false); m.antSahip = q; }, olay: (e, m, h) => e.type === 'kaptin' }
  ];
  // js/mac.js antYer sonunda çağrılır: sıradaki görevin sahasını kurar
  root.Mac.prototype.dersYer = function (p, d) {
    const D = DERSLER.find(q => q.id === this.ant.ders); this.antSahip = null; for (const q of this.players) q.kukla = false; if (!D) return;
    for (const q of this.team(this.human)) if (q !== p && q.r) q.kukla = D.id === 'kap'; D.yer(this, p, d); p.h = d > 0 ? 0 : Math.PI;
  };
  root.ANTRENMAN = {
    DERSLER,
    /* durum: { no } ; olay her maç olayında çağrılır, görev bitince true döner */
    olay(no, e, m) { const D = DERSLER[no]; return !!D && !!m.ant && D.olay(e, m, m.human); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
