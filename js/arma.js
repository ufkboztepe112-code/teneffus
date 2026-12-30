/* Takım armaları: formanın iki rengiyle çizilmiş küçük kalkanlar (SVG yazısı üretir).
   Sınıflarda sayı ve şube, okullarda okulun simgesi vardır. Yeni okul eklenince SIM listesine simgesi eklenir. */
(function (root) {
  'use strict';
  const KALKAN = 'M5 5H59V39C59 54 46 63 32 69C18 63 5 54 5 39Z';
  // simgeler 64 x 72'lik alanın ortasına çizilir; f: dolgu, c: çizgi rengi
  const cizgi = (d, k = 5) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${k}" stroke-linecap="round" stroke-linejoin="round"/>`, dolu = d => `<path d="${d}" fill="currentColor"/>`;
  const disli = () => { let d = ''; for (let i = 0; i < 16; i++) { const r = i % 2 ? 11.5 : 16, a = i * Math.PI / 8; for (const s of [-.13, .13]) d += `${d ? 'L' : 'M'}${(32 + Math.cos(a + s) * r).toFixed(1)} ${(37 + Math.sin(a + s) * r).toFixed(1)}`; } return `<path fill-rule="evenodd" fill="currentColor" d="${d}ZM32 31.5a5.5 5.5 0 1 0 .01 0Z"/>`; };
  const SIM = {
    cinar: dolu('M32 16L36.5 25L43 21.5L42.5 30L53 29L47.5 37L51 42.5L40 45.5L39 50L34 48.5V59H30V48.5L25 50L24 45.5L13 42.5L16.5 37L11 29L21.5 30L21 21.5L27.5 25Z'),
    sahil: cizgi('M13 27q6.3 -8 12.7 0t12.7 0t12.7 0M13 39q6.3 -8 12.7 0t12.7 0t12.7 0M19 51q4.4 -6 8.8 0t8.8 0t8.8 0'),
    yayla: dolu('M10 51L25 24L33 37L39 29L54 51Z') + '<circle cx="43" cy="20" r="4.5" fill="currentColor"/>',
    kule: dolu('M20 17h6v5h3.5v-5h5v5H38v-5h6v13h-3l2.5 26H20.5L23 30h-3ZM29 56V45a3 3 0 0 1 6 0v11Z').replace('/>', ' fill-rule="evenodd"/>'),
    sanayi: disli(),
    liman: '<circle cx="32" cy="20" r="4" fill="none" stroke="currentColor" stroke-width="4"/>' + cizgi('M32 25V55M23 31H41M15 41C17 51 24 55 32 55C40 55 47 51 49 41', 4.6),
    vadi: cizgi('M12 22L27 48L32 40L37 48L52 22', 6) + '<circle cx="32" cy="22" r="6" fill="currentColor"/>',
    hoca: dolu('M32 19L55 29L32 39L9 29Z') + cizgi('M19 35V46C25 52 39 52 45 46V35M53 30V44', 4.4),
    mezun: cizgi('M18 18H46M21 18V28C21 38 26 42 32 42S43 38 43 28V18M21 22H13C13 31 17 33 22 34M43 22H51C51 31 47 33 42 34M32 42V52M22 54H42', 4.4),
    karma: dolu(['32 27 11', '15 35 7', '49 35 7', '22 52 7', '42 52 7'].map(q => { const [x, y, r] = q.split(' ').map(Number); return Array.from({ length: 10 }, (_, i) => { const u = i % 2 ? r * .42 : r, a = i * Math.PI / 5 - Math.PI / 2; return `${i ? 'L' : 'M'}${(x + Math.cos(a) * u).toFixed(1)} ${(y + Math.sin(a) * u).toFixed(1)}`; }).join('') + 'Z'; }).join('')),
    zirve: dolu('M32 14L37.3 28.5L52.5 29L40.5 38.5L44.7 53.2L32 44.5L19.3 53.2L23.5 38.5L11.5 29L26.7 28.5Z')
  };
  root.ARMA = t => {
    const a = t.forma, b = t.forma2 || '#ffffff', q = /^(\d+)-(.+)$/.exec(t.ad), id = t.ad === 'Çınar' ? 'cinar' : t.id;
    const ic = q ? `<path d="M5 5H59V24H5Z" fill="${b}"/><text x="32" y="21" fill="${a}" font-size="18">${q[2]}</text><text x="32" y="53" fill="${b}" font-size="31">${q[1]}</text>` : `<g style="color:${b}">${SIM[id] || SIM.zirve}</g>`;
    return `<svg class="arma" viewBox="0 0 64 74" aria-hidden="true"><path d="${KALKAN}" fill="${a}"/>${ic}<path d="${KALKAN}" fill="none" stroke="#f6f3e7" stroke-width="5" stroke-linejoin="round"/></svg>`;
  };
  if (typeof module !== 'undefined') module.exports = root.ARMA;
})(typeof window !== 'undefined' ? window : globalThis);
