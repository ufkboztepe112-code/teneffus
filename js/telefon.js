/* Telefon işleri: tam ekran, yatay kilit ve maç sırasında ekranın kararmaması. Desteklenmeyen her şey sessizce geçilir. */
(function (root) {
  'use strict';
  const D = () => root.document, N = () => root.navigator, sus = p => Promise.resolve(p).catch(() => { }); let kilit = null, iste = false;
  const TELEFON = root.TELEFON = {
    // iPhone'da ve gömülü sayfalarda sayfa tam ekran olamaz: düğme hiç gösterilmez
    varMi: () => !!(D().fullscreenEnabled && D().documentElement.requestFullscreen),
    acik: () => !!D().fullscreenElement,
    // on: true aç, false kapat. Dönen söz: tam ekran açık mı
    async tam(on) {
      if (!TELEFON.varMi()) return false; const o = root.screen && root.screen.orientation;
      try { if (!on) { if (o && o.unlock) try { o.unlock(); } catch (e) { } if (TELEFON.acik()) await D().exitFullscreen(); return false; } if (!TELEFON.acik()) await D().documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch (e) { return TELEFON.acik(); }
      if (o && o.lock) try { await o.lock('landscape'); } catch (e) { } return TELEFON.acik();
    },
    // on: ekran açık kalsın. Sekme gizlenince kilit düşer, geri gelince yeniden alınır
    async uyanik(on) {
      iste = !!on; if (!iste) { const k = kilit; kilit = null; if (k) await sus(k.release()); return false; }
      if (kilit || !N().wakeLock || D().visibilityState !== 'visible') return !!kilit;
      try { const k = await N().wakeLock.request('screen'); if (!iste || kilit) { await sus(k.release()); return !!kilit; } kilit = k; if (k.addEventListener) k.addEventListener('release', () => { if (kilit === k) kilit = null; }); return true; } catch (e) { return false; }
    }
  };
  if (root.document && root.document.addEventListener) root.document.addEventListener('visibilitychange', () => { if (iste && D().visibilityState === 'visible') TELEFON.uyanik(true); });
})(typeof window !== 'undefined' ? window : globalThis);
