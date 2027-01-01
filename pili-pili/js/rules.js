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
    { id: 'sin0', n: 'Prohibido el 0', s: 'Nadie puede apostar 0', t: 'En esta ronda nadie puede apostar 0 bazas.', ban: 0 },
    { id: 'sin1', n: 'Prohibido el 1', s: 'Nadie puede apostar 1', t: 'En esta ronda nadie puede apostar 1 baza.', ban: 1 },
    { id: 'nocopiar', n: 'No copiar', s: 'No repetir la apuesta anterior', t: 'Nadie puede apostar lo mismo que el jugador que acaba de apostar antes que él.' },
    { id: 'azar', n: 'Carta al azar', s: 'Una baza más', t: 'Después de apostar, cada uno roba una carta al azar: se juega una baza más de las cartas repartidas.', extraTricks: 1 },
    { id: 'intercambio', n: 'Intercambio', s: 'Quien gana baza cambia una carta', t: 'Cada vez que alguien gana una baza, intercambia una carta con el jugador que elija; cada uno escoge la que da.' },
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

  /* Primera y última baza según lo apuntado (la última, solo con la ronda completa). */
  function ends(r) {
    r.first = r.log.length ? r.log[0].w : null;
    r.last = r.log.length && r.log.length === tricks(r) ? r.log[r.log.length - 1].w : null;
  }
  /* Apunta una baza a i. Con todas las bazas ya jugadas no apunta nada y devuelve false. */
  function addTrick(r, i) {
    if (r.log.length >= tricks(r)) return false;
    const cu = r.mission === 'malditos' && !!r.curse;
    r.log.push({ w: i, cu });
    r.t[i]++;
    if (cu) r.cursed[i]++;
    r.curse = false;
    ends(r);
    return true;
  }
  /* Quita la última baza apuntada; false si no había ninguna. */
  function undoTrick(r) {
    const l = r.log.pop();
    if (!l) return false;
    r.t[l.w]--;
    if (l.cu) r.cursed[l.w]--;
    ends(r);
    return true;
  }
  /* Tras volver atrás y cambiar las cartas o la misión: quita las bazas que ya no caben. */
  function fitLog(r) {
    while (r.log.length > tricks(r)) undoTrick(r);
    ends(r);
  }

  /* Total acumulado tras varias rondas. Nadie baja de 0 chilis. */
  function totals(rounds, n) {
    const t = Array(n).fill(0);
    for (const r of rounds) t.forEach((v, i) => (t[i] = Math.max(0, v + roundPoints(r, i))));
    return t;
  }
  const isOver = (rounds, n, limit) => rounds.length > 0 && totals(rounds, n).some(v => v >= limit);

  /* Bazas que se juegan en la ronda: las cartas repartidas más las que añada la misión. */
  const tricks = r => r.cards + (MISSION[r.mission]?.extraTricks || 0);

  /*
   * Apuestas prohibidas para i, como { valor: motivo }:
   * - el último en apostar no puede hacer que la suma sea igual a las cartas;
   * - «Prohibido el 0 / el 1» prohíbe ese número a todos;
   * - «No copiar» prohíbe repetir la apuesta del jugador anterior.
   * Si las misiones dejaran a alguien sin ninguna apuesta posible, se ignoran.
   */
  function bannedBets(r, ord, i) {
    const out = {}, pos = ord.indexOf(i), m = MISSION[r.mission];
    if (m && m.ban != null) out[m.ban] = `misión: prohibido el ${m.ban}`;
    if (r.mission === 'nocopiar' && pos > 0 && r.b[ord[pos - 1]] != null) out[r.b[ord[pos - 1]]] = 'misión: no copiar la apuesta anterior';
    const rest = ord.slice(0, -1);
    let sumBan = null;
    if (pos === ord.length - 1 && rest.every(j => r.b[j] != null)) {
      const f = r.cards - rest.reduce((s, j) => s + r.b[j], 0);
      if (f >= 0) sumBan = f;
    }
    if (sumBan != null) out[sumBan] = `la suma daría ${r.cards}`;
    const max = tricks(r);
    for (let v = 0; v <= max; v++) if (!(v in out)) return out;
    return sumBan != null ? { [sumBan]: `la suma daría ${r.cards}` } : {};
  }

  return { MISSIONS, MISSION, order, tricks, addTrick, undoTrick, fitLog, own, roundPoints, totals, isOver, bannedBets };
})();

if (typeof module !== 'undefined') module.exports = PiliRules;
