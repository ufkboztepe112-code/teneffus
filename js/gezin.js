/* Menülerde ok tuşlarıyla ve oyun koluyla gezme: o yöndeki en yakın düğmeye geçer. Seçme Enter ya da A, geri Esc ya da B (js/ana.js). */
(function (root) {
  'use strict';
  const YON = { ArrowUp: 'yukari', ArrowDown: 'asagi', ArrowLeft: 'sol', ArrowRight: 'sag' };
  /* Kutular { x, y, w, h }: a'dan verilen yöndeki en uygun kutunun sırası, yoksa -1 */
  function sec(a, L, yon) {
    const yatay = yon === 'sol' || yon === 'sag', s = yon === 'sag' || yon === 'asagi' ? 1 : -1; let en = -1, ep = 1e9;
    L.forEach((b, i) => {
      const ox = Math.max(0, Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w)), oy = Math.max(0, Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h)), dx = b.x + b.w / 2 - a.x - a.w / 2, dy = b.y + b.h / 2 - a.y - a.h / 2;
      if (yatay ? dx * s < 4 || oy > 0 || ox === 0 && Math.abs(dx) < 4 : dy * s < 4 || Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > Math.min(a.h, b.h) * .5) return;      // yana giderken aynı satır, yukarı aşağı giderken başka satır
      const p = yatay ? ox + Math.abs(dy) * .5 : oy + ox * .6 + Math.abs(dx) * .15; if (p < ep) { ep = p; en = i; }
    });
    return en;
  }
  const GEZIN = root.GEZIN = {
    sec,
    panel: () => [...document.querySelectorAll('.pan')].find(p => !p.classList.contains('hide')),
    git(yon) {
      const P = GEZIN.panel(); if (!P) return; document.body.classList.add('gez'); const kutu = e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
      const D = [...P.querySelectorAll('button,input')].filter(e => !e.disabled && e.getClientRects().length), a = document.activeElement; if (!P.contains(a) || !D.includes(a)) { const g = P.querySelector('.go') || D[0]; if (g) g.focus(); return; }
      const L = D.filter(e => e !== a), i = sec(kutu(a), L.map(kutu), yon); if (i < 0) { if (yon === 'yukari') P.scrollTop = 0; else if (yon === 'asagi') P.scrollTop = P.scrollHeight; return; }
      let e = L[i]; const g = e.closest('.seg'); if (g && !g.contains(a)) e = g.querySelector('[aria-pressed=true]:not(:disabled)') || e;      // seçenek satırına girince seçili olana gelir
      e.focus({ preventScroll: true }); e.scrollIntoView({ block: 'nearest' });
    }
  };
  if (!root.addEventListener || typeof document === 'undefined') return;
  root.addEventListener('keydown', e => {
    const y = YON[e.code]; if (!y || root.GIRDI && root.GIRDI.active || !GEZIN.panel()) return; const a = document.activeElement; if (a && a.tagName === 'INPUT' && (y === 'sol' || y === 'sag')) return; e.preventDefault(); GEZIN.git(y);
  }, true);
  root.addEventListener('pointerdown', () => document.body.classList.remove('gez'), true);
})(typeof window !== 'undefined' ? window : globalThis);
