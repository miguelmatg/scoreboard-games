/*
 * Reglas y puntuación de Pili Pili, sin nada de interfaz.
 * Se carga en la página como script clásico (global PiliRules) y en los tests con require().
 *
 * Una ronda guarda, por jugador i:
 *   b[i] apuesta · t[i] bazas ganadas · a[i] ajuste a mano · cursed[i] bazas con número maldito
 *   pair[i] jugador elegido en «Pareja»
 * y además mission, cards, starter, first y last (quién ganó la primera y la última baza).
 */
const PiliRules = (() => {
  const mod = (a, b) => ((a % b) + b) % b;

  /*
   * Cartas de misión que el marcador conoce: las que cambian la cuenta de chilis
   * y las que se juegan con cuenta atrás (timer). El resto se juega como «Otra carta».
   */
  const MISSIONS = [
    { id: 'descarte', n: 'Descarte de pilis', s: 'Acertar quita chilis', t: 'Quien acierte su apuesta se quita tantos chilis como haya apostado.' },
    { id: 'primera', n: 'Primera y última', s: '+1 por la 1ª y la última baza', t: 'Quien gane la primera baza o la última se lleva 1 chili por cada una.' },
    { id: 'malditos', n: 'Números malditos', s: '+1 por baza maldita', t: 'Quien gane una baza con alguno de los números de la carta se lleva 1 chili por cada una.' },
    { id: 'pareja', n: 'Pareja', s: 'Sumas los chilis de otro', t: 'Tras apostar, cada uno elige a otro jugador. Al final se lleva sus chilis más los de ese jugador.' },
    { id: 'tres', n: '3 segundos', s: 'Cuenta atrás para mirar la mano', t: 'Solo hay 3 segundos para mirar la mano antes de apostar.',
      timer: { seconds: 3, ready: 'Coged las cartas…', go: '¡Mirad la mano!', end: '¡Tiempo!', endSub: 'Dejad las cartas y a apostar' } },
    { id: 'ciegas', n: 'A ciegas', s: 'Cuenta atrás para memorizar', t: '3 segundos para memorizar la mano. Luego, cartas boca abajo: se apuesta y se juega sin verlas.',
      timer: { seconds: 3, ready: 'Coged las cartas…', go: '¡Memorizad!', end: '¡Tiempo!', endSub: 'Cartas boca abajo' } },
  ];
  const MISSION = Object.fromEntries(MISSIONS.map(m => [m.id, m]));

  /* Orden de juego de la ronda: empieza starter y sigue en el sentido dir (1 o -1). */
  const order = (starter, dir, n) => Array.from({ length: n }, (_, k) => mod(starter + k * dir, n));

  /* Chilis que se lleva el jugador i por su propia ronda (sin contar «Pareja»). */
  function own(r, i) {
    const b = r.b[i] ?? 0, diff = Math.abs(b - r.t[i]);
    let p = diff + r.a[i];
    if (r.mission === 'descarte' && diff === 0) p -= b;
    if (r.mission === 'primera') { if (r.first === i) p++; if (r.last === i) p++; }
    if (r.mission === 'malditos') p += r.cursed[i];
    return p;
  }

  /* Chilis de la ronda para i, sumando los del jugador elegido en «Pareja» (nunca resta). */
  const roundPoints = (r, i) => own(r, i) + (r.mission === 'pareja' && r.pair[i] != null && r.pair[i] !== i ? Math.max(0, own(r, r.pair[i])) : 0);

  /* Total acumulado tras varias rondas. Nadie baja de 0 chilis. */
  function totals(rounds, n) {
    const t = Array(n).fill(0);
    for (const r of rounds) t.forEach((v, i) => (t[i] = Math.max(0, v + roundPoints(r, i))));
    return t;
  }
  const isOver = (rounds, n, limit) => rounds.length > 0 && totals(rounds, n).some(v => v >= limit);

  /* Apuestas prohibidas para i: el último en apostar no puede hacer que la suma sea igual a las cartas. */
  function bannedBets(r, ord, i) {
    const out = {};
    const rest = ord.slice(0, -1);
    if (ord.indexOf(i) === ord.length - 1 && rest.every(j => r.b[j] != null)) {
      const f = r.cards - rest.reduce((s, j) => s + r.b[j], 0);
      if (f >= 0) out[f] = `la suma daría ${r.cards}`;
    }
    return out;
  }

  return { MISSIONS, MISSION, order, own, roundPoints, totals, isOver, bannedBets };
})();

if (typeof module !== 'undefined') module.exports = PiliRules;
