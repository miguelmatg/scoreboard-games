/*
 * El diccionario del juego. Global: Diccionario.
 *
 * Dentro del juego una palabra es una cadena con un carácter por ficha, sin tildes y en minúscula:
 * CH, LL y RR son una sola ficha y se escriben C, L y R en mayúscula («lluvia» es «Luvia»). No hay
 * K ni W, porque el juego no las tiene.
 *
 * Los datos (diccionario-datos.js) son un grafo de números de 32 bits, uno por enlace:
 *   bits 0-4 letra (posición en LETRAS) · bit 5 aquí acaba una palabra · bit 6 último enlace del
 *   nodo · bits 7-31 dónde empieza el nodo siguiente (0 si no sigue). El nodo inicial está en el 1.
 */
const Diccionario = (() => {
  const LETRAS = 'abcdefghijlmnñopqrstuvxyzCLR';
  const DOBLES = { ch: 'C', ll: 'L', rr: 'R' }, NOMBRES = { C: 'CH', L: 'LL', R: 'RR' };

  /* «Lluvia» → 'Luvia'. Devuelve '' si lleva algo que no hay en las fichas. */
  function fichas(palabra) {
    const p = String(palabra ?? '').toLowerCase().replace(/ñ/g, '\u0001').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\u0001/g, 'ñ')
      .replace(/ch|ll|rr/g, d => DOBLES[d]);
    return [...p].every(c => LETRAS.includes(c)) ? p : '';
  }
  const letra = c => NOMBRES[c] || String(c).toUpperCase();
  const escribir = p => [...p].map(letra).join('');

  let G = null;
  function grafo() {
    if (G) return G;
    const b = atob(globalThis.DICCIONARIO_DATOS), n = b.length / 4;
    G = new Uint32Array(n);
    for (let i = 0, k = 0; i < n; i++, k += 4) G[i] = b.charCodeAt(k) + b.charCodeAt(k + 1) * 256 + b.charCodeAt(k + 2) * 65536 + b.charCodeAt(k + 3) * 16777216;
    return G;
  }
  /* ¿Está la palabra? (en fichas) */
  function vale(p) {
    const g = grafo();
    let i = 1, fin = false;
    for (const c of p) {
      const n = LETRAS.indexOf(c);
      if (n < 0 || !i) return false;
      while ((g[i] & 31) !== n) { if (g[i] & 64) return false; i++; }
      fin = !!(g[i] & 32);
      i = g[i] >>> 7;
    }
    return fin;
  }
  return { LETRAS, fichas, letra, escribir, vale };
})();

if (typeof module !== 'undefined') module.exports = Diccionario;
