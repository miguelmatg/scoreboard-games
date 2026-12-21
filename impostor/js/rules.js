/*
 * Reglas del Impostor, sin nada de interfaz, para poder probarlas con `npm test`.
 * Los jugadores se manejan por id; el orden de la lista es el orden de la mesa.
 * `azar` es una función que da un número en [0, 1), como Math.random. Por defecto es `azarSeguro`, de
 * aquí, que usa el generador criptográfico del navegador; los tests inyectan uno con semilla.
 */
const ImpostorRules = (() => {
  const MIN_JUGADORES = 3;
  const maxImpostores = n => Math.max(1, n - 2);

  /* Azar de verdad: crypto.getRandomValues (el mismo generador que usan las claves del navegador)
     en vez de Math.random. Junta 53 bits en un número de [0, 1), así que al multiplicar por el
     número de jugadores no queda sesgo apreciable (menos de una parte en mil billones). */
  function azarSeguro() {
    const c = globalThis.crypto;
    if (!c?.getRandomValues) return Math.random();
    const a = c.getRandomValues(new Uint32Array(2));
    return (a[0] * 2 ** 21 + (a[1] >>> 11)) / 2 ** 53;
  }

  /* Índice al azar entre 0 y n − 1. */
  const al = (n, azar) => Math.min(n - 1, Math.floor(azar() * n));

  /* Elige `n` impostores al azar y de forma uniforme (Fisher-Yates parcial). */
  function repartir(ids, n, azar = azarSeguro) {
    if (ids.length < MIN_JUGADORES) throw new Error('Hacen falta al menos 3 jugadores');
    if (n < 1 || n > maxImpostores(ids.length)) throw new Error('Número de impostores no válido');
    const l = ids.slice();
    for (let i = 0; i < n; i++) {
      const j = i + al(l.length - i, azar);
      [l[i], l[j]] = [l[j], l[i]];
    }
    return l.slice(0, n);
  }

  /* Orden de turnos de una vuelta: empieza cualquiera de los que siguen en juego, al azar
     (impostores incluidos), y se sigue el orden de la mesa saltándose a los eliminados. */
  function ordenTurnos(ids, impostores, eliminados = [], azar = azarSeguro) {
    const vivos = ids.filter(id => !eliminados.includes(id));
    const primero = vivos[al(vivos.length, azar)];
    const k = vivos.indexOf(primero);
    return vivos.slice(k).concat(vivos.slice(0, k));
  }

  /* Un voto es válido si el votante sigue en juego, no se vota a sí mismo y vota a alguien en juego.
     `a` null es abstenerse («Paso»), que siempre vale. */
  const votoValido = (votante, a, vivos) =>
    vivos.includes(votante) && (a === null || (a !== votante && vivos.includes(a)));

  /* Recuento: { conteo, acusado, empate }. Empate en el primer puesto o nadie votado: acusado null. */
  function recuento(votos) {
    const conteo = {};
    for (const a of Object.values(votos)) if (a != null) conteo[a] = (conteo[a] || 0) + 1;
    const max = Math.max(0, ...Object.values(conteo));
    const top = Object.keys(conteo).filter(k => conteo[k] === max);
    if (max === 0) return { conteo, acusado: null, empate: true };
    if (top.length > 1) return { conteo, acusado: null, empate: true };
    return { conteo, acusado: top[0], empate: false };
  }

  /*
   * Qué pasa tras una votación.
   *   r: { jugadores, impostores, eliminados (antes de esta votación), acusado, empate,
   *        ultimaOportunidad (ajuste), acerto (null si aún no se ha jugado la última oportunidad),
   *        seguir (ajuste: si acusan a un inocente, sale de la rueda y se sigue con la misma palabra;
   *        si no, con un solo impostor gana él) }
   * Devuelve { resultado, eliminados }:
   *   'impostores' | 'inocentes'  fin de la ronda
   *   'oportunidad'               pillado un impostor: falta saber si acierta la palabra
   *   'sigue'                     otra vuelta con los que quedan y la misma palabra
   */
  function resolver(r) {
    const { jugadores, impostores, acusado, empate, ultimaOportunidad = true, acerto = null, seguir = false } = r;
    const antes = r.eliminados || [];
    if (empate || acusado == null) return { resultado: 'impostores', eliminados: antes };
    const eliminados = antes.concat(acusado);
    const eraImpostor = impostores.includes(acusado);
    if (eraImpostor && ultimaOportunidad && acerto === null) return { resultado: 'oportunidad', eliminados };
    if (eraImpostor && acerto === true) return { resultado: 'impostores', eliminados };
    if (impostores.length === 1 && !seguir) return { resultado: eraImpostor ? 'inocentes' : 'impostores', eliminados };
    const vivos = jugadores.filter(id => !eliminados.includes(id));
    const impVivos = vivos.filter(id => impostores.includes(id)).length;
    if (impVivos === 0) return { resultado: 'inocentes', eliminados };
    if (impVivos >= vivos.length - impVivos) return { resultado: 'impostores', eliminados };
    return { resultado: 'sigue', eliminados };
  }

  return { MIN_JUGADORES, azarSeguro, maxImpostores, repartir, ordenTurnos, votoValido, recuento, resolver };
})();

if (typeof module !== 'undefined') module.exports = ImpostorRules;
