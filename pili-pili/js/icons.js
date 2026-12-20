/* Dibujos SVG del marcador de Pili Pili (misiones, chili, iconos). Global: PiliIcons. */
const PiliIcons = (() => {
  const card = (x, y, r = 0, f = '#fff') => `<rect x="${x}" y="${y}" width="14" height="20" rx="2.5" fill="${f}" stroke="#2a1210" stroke-width="2" transform="rotate(${r} ${x + 7} ${y + 10})"/>`;
  const T = (x, y, s, sz = 13, f = '#2a1210') => `<text x="${x}" y="${y}" font-size="${sz}" font-weight="800" text-anchor="middle" fill="${f}" font-family="Lilita One,Nunito,sans-serif">${s}</text>`;
  const arr = (d, c = '#d7261e') => `<path d="${d}" stroke="${c}" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  const chili = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M10 0c1 0 2 1 2 2-1 0-2 1-2 2" stroke="#2f8f3a" stroke-width="2" fill="none"/><path d="M10 4c4 0 6 4 4 9-2 5-8 7-14 6 6-2 8-6 8-10 0-3 1-5 2-5z" fill="#d7261e"/></g>`;
  const svg = b => `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="23" fill="#ffe9c7"/>${b}</svg>`;

  return {
    MISSION: {
      descarte: svg(chili(10, 10, 1.3) + T(38, 22, '−', 22, '#d7261e')),
      primera: svg(card(6, 14) + card(28, 14) + T(13, 29, '1º', 10) + T(35, 29, 'Úl', 10) + chili(17, 30, .8)),
      malditos: svg(card(8, 10) + card(26, 10) + T(15, 25, '13', 9) + T(33, 25, '7', 9) + chili(16, 26, 1)),
      sin0: svg(T(24, 33, '0', 26) + arr('M12 36L36 12')),
      sin1: svg(T(24, 33, '1', 26) + arr('M12 36L36 12')),
      nocopiar: svg(card(9, 14) + card(25, 14) + T(16, 29, '2', 10) + T(32, 29, '2', 10) + arr('M8 38L40 10')),
      azar: svg(card(10, 13, -8) + card(24, 13, 8, '#ffe0a3') + T(31, 28, '?', 13, '#d7261e') + T(17, 44, '+1', 10, '#d7261e')),
      intercambio: svg(card(7, 14) + card(27, 14) + arr('M18 10q6-6 12 0') + arr('M30 38q-6 6-12 0')),
      tres: svg(`<circle cx="24" cy="27" r="13" fill="#fff" stroke="#2a1210" stroke-width="2.5"/><path d="M21 9h6M24 9v5M35 15l3-3" stroke="#2a1210" stroke-width="2.5" stroke-linecap="round"/>` + T(24, 32, '3', 14, '#d7261e')),
      ciegas: svg(`<path d="M8 24q16-14 32 0q-16 14-32 0z" fill="#fff" stroke="#2a1210" stroke-width="2.5"/><circle cx="24" cy="24" r="5" fill="#2a1210"/><path d="M10 36L38 12" stroke="#d7261e" stroke-width="4" stroke-linecap="round"/>`),
      pareja: svg(`<circle cx="17" cy="22" r="8" fill="#fff" stroke="#2a1210" stroke-width="2.5"/><circle cx="31" cy="22" r="8" fill="#fff" stroke="#2a1210" stroke-width="2.5"/>` + arr('M17 34q7 6 14 0') + chili(17, 30, .6)),
    },
    NONE: svg(card(10, 14, -8) + card(17, 13) + card(24, 14, 8) + T(24, 44, '5', 10)),
    CHILI: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2c1 0 2 1 2 2-1 0-2 1-2 2" stroke="#2f8f3a" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M14 6c5 0 7 5 5 10-2 5-9 7-16 6 7-3 9-7 9-11 0-3 1-5 2-5z" fill="#d7261e"/></svg>`,
    DIR: d => `<svg viewBox="0 0 40 40" aria-hidden="true" style="transform:scaleX(${d})"><path d="M30 12A13 13 0 1 0 33 24" stroke="currentColor" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M24 11h8V3" stroke="currentColor" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    DICE: `<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="4" y="4" width="24" height="24" rx="6" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="11" cy="11" r="2.4" fill="currentColor"/><circle cx="21" cy="21" r="2.4" fill="currentColor"/><circle cx="16" cy="16" r="2.4" fill="currentColor"/></svg>`,
    CLOCK: `<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="18" r="11" fill="none" stroke="currentColor" stroke-width="3"/><path d="M13 3h6M16 18v-6M25 9l2-2" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>`,
    CHECK: `<svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="17" fill="#2f8f3a"/><path d="M10 19l5 5 11-12" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  };
})();
