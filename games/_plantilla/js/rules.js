/*
 * Reglas y puntuación del juego, sin nada de interfaz, para poder probarlas con `npm test`.
 * Cambia JuegoRules por un nombre propio (p. ej. ImpostorRules).
 */
const JuegoRules = (() => {
  const totals = (rounds, n) => {
    const t = Array(n).fill(0);
    for (const r of rounds) r.points.forEach((p, i) => (t[i] += p));
    return t;
  };
  return { totals };
})();

if (typeof module !== 'undefined') module.exports = JuegoRules;
