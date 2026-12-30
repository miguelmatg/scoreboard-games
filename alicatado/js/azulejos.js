/*
 * Los ocho azulejos: cada jugador lleva el suyo. Global: Azulejos.
 * Al cargarse deja hechas las clases .az0 a .az7, con el dibujo de fondo y --k (color), --c (centro)
 * y --t (letra). En pequeño el dibujo va más suave para que mande la letra; en la tele y dentro de
 * .viva va entero.
 */
const Azulejos = (() => {
  const B = '#ffffff';
  const LISTA = [
    ['Sevilla', '#1f4fc0', '#ffffff', '#143482'], ['Teja', '#ee7d12', '#fff7ea', '#8a3a00'], ['Granada', '#0f7a4d', '#f1fbf3', '#0a4f33'], ['Triana', '#b01e3a', '#fff3f3', '#7d1228'],
    ['Lisboa', '#0a8ea3', '#effbfc', '#07505d'], ['Manises', '#7a3fb0', '#f8f2ff', '#4e2280'], ['Trencadís', '#d13f8c', '#fff2f8', '#861f56'], ['Nolla', '#33363d', '#ffffff', '#22242a'],
  ].map(([nombre, color, centro, letra]) => ({ nombre, color, centro, letra }));

  /* Un lado del borde, en un cuadro de 100 × 100; los otros tres son el mismo girado. */
  const lados = [
    c => [22, 36, 50, 64, 78].map(x => `<path d="M${x - 6.5} 12.5a6.5 6.5 0 0 1 13 0z" fill="${B}"/><circle cx="${x}" cy="11" r="2.4" fill="${c}"/>`).join('') + `<path d="M2 2h11a11 11 0 0 1-11 11z" fill="${B}"/>`,
    () => [22, 36, 50, 64, 78].map((x, i) => `<path d="M${x} 2.5l6 6l-6 6l-6-6z" fill="${i % 2 ? '#ffd98a' : B}"/>`).join('') + '<circle cx="8.5" cy="8.5" r="5" fill="#ffd98a"/>',
    () => `<path d="M15 15${[0, 1, 2, 3, 4, 5, 6].map(i => `L${20 + i * 10} 3L${25 + i * 10} 15`).join('')}z" fill="${B}"/><path d="M8.5 1.5l2 5l5 2l-5 2l-2 5l-2-5l-5-2l5-2z" fill="${B}"/>`,
    () => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => `<path d="M${15 + i * 7} ${i % 2 ? 1.5 : 8.2}h7v6.7h-7z" fill="${B}"/>`).join('') + '<path d="M4 4h8v8h-8z" fill="#ffd23e"/>',
    () => `<path d="M15 8.5${'q4.375-11 8.75 0t8.75 0'.repeat(4)}" fill="none" stroke="${B}" stroke-width="4"/><circle cx="8" cy="8" r="4.5" fill="${B}"/>`,
    () => [21, 32.6, 44.2, 55.8, 67.4, 79].map((x, i) => `<circle cx="${x}" cy="8.5" r="4.3" fill="${i % 2 ? '#f3cf57' : B}"/>`).join('') + `<circle cx="8.5" cy="8.5" r="6" fill="none" stroke="${B}" stroke-width="2.5"/>`,
    () => `<path d="M17 2L30 1.5L26 13.5L15 14z" fill="#ffd23e"/><path d="M32.5 1.5L46 2.5L42 14L28.5 13.5z" fill="#8fd6e8"/><path d="M48.5 2L58 1.5L62 13.5L44.5 14z" fill="${B}"/><path d="M60.5 1.5L74 2L71 14L64.5 13.5z" fill="#a8dc8f"/><path d="M76.5 2h7.5v12h-10.5z" fill="${B}"/><path d="M2 2h12.5l-2 11l-10.5 1z" fill="#ffb04a"/>`,
    () => [0, 1, 2, 3, 4].map(i => `<path d="M${15 + i * 14} 12.5V4.5h9.5v8h-5V9" fill="none" stroke="${B}" stroke-width="2.6"/>`).join('') + '<path d="M3 3h9l-9 9z" fill="#d9a441"/>',
  ];
  const fondo = (i, opacidad) => {
    const { color, centro } = LISTA[i], lado = lados[i](color);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M0 0h100v100h-100z" fill="${color}"/><g opacity="${opacidad}">${[0, 90, 180, 270].map(g => `<g transform="rotate(${g} 50 50)">${lado}</g>`).join('')}</g><path d="M15.5 15.5h69v69h-69z" fill="${centro}"/></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  };
  const css = document.createElement('style');
  css.textContent = LISTA.map((m, i) => `.az${i}{--k:${m.color};--c:${m.centro};--t:${m.letra};background-image:${fondo(i, i === 6 ? 1 : .55)}}.es-pantalla .az${i},.viva .az${i}{background-image:${fondo(i, 1)}}`).join('');
  document.head.append(css);

  /* Una ficha. El tamaño es 1em, así que se le da con font-size en quien la contiene. */
  function ficha({ l, a, b }) {
    if (!l) return `<span class="fi az${a}"></span>`;
    const comodin = l === '*', t = comodin ? '' : Diccionario.letra(l), v = b || comodin ? '' : Juego.VALOR[l];
    return `<span class="fi az${a}${t.length > 1 ? ' doble' : l === 'ñ' ? ' alta' : ''}${b ? ' com' : ''}"><b>${t}</b>${v ? `<small${v > 9 ? ' class="diez"' : ''}>${v}</small>` : ''}</span>`;
  }
  /* Un nombre escrito con azulejos. */
  const nombre = (t, a) => `<span class="nom" role="img" aria-label="${SB.esc(t)}">${[...t.toUpperCase()].map(c => (c === ' ' ? '<span class="hueco"></span>' : `<span class="fi az${a}"><b>${SB.esc(c)}</b></span>`)).join('')}</span>`;
  return { LISTA, ficha, nombre };
})();
