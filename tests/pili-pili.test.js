const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../pili-pili/js/rules.js');

// Ronda de 3 jugadores con valores por defecto; se sobrescribe lo que haga falta.
const round = over => ({ mission: null, cards: 5, starter: 0, b: [1, 2, 1], t: [1, 2, 2], a: [0, 0, 0], cursed: [0, 0, 0], pair: [null, null, null], first: null, last: null, ...over });

test('sin misión: chilis = diferencia entre apuesta y bazas', () => {
  const r = round({ b: [1, 3, 0], t: [1, 1, 3] });
  assert.deepEqual([0, 1, 2].map(i => R.roundPoints(r, i)), [0, 2, 3]);
});

test('el ajuste a mano se suma', () => {
  assert.equal(R.roundPoints(round({ a: [2, 0, 0] }), 0), 2);
});

test('Descarte de pilis: acertar quita lo apostado', () => {
  const r = round({ mission: 'descarte' });
  assert.deepEqual([0, 1, 2].map(i => R.roundPoints(r, i)), [-1, -2, 1]);
});

test('Primera y última: +1 por cada una', () => {
  const r = round({ mission: 'primera', first: 2, last: 2 });
  assert.equal(R.roundPoints(r, 2), 3);
  assert.equal(R.roundPoints(r, 0), 0);
});

test('Números malditos: +1 por baza maldita', () => {
  assert.equal(R.roundPoints(round({ mission: 'malditos', cursed: [2, 0, 0] }), 0), 2);
});

test('Pareja: suma los chilis del elegido, pero nunca resta', () => {
  const r = round({ mission: 'pareja', pair: [2, 0, 1] });
  assert.equal(R.roundPoints(r, 0), 0 + 1);
  assert.equal(R.roundPoints(r, 1), 0 + 0);
  assert.equal(R.roundPoints(r, 2), 1 + 0);
});

test('el total no baja de 0 y la partida acaba al llegar al límite', () => {
  const rounds = [round({ mission: 'descarte' }), round({ b: [0, 0, 0], t: [5, 0, 0] })];
  assert.deepEqual(R.totals(rounds, 3), [5, 0, 1]);
  assert.equal(R.isOver(rounds, 3, 5), true);
  assert.equal(R.isOver(rounds, 3, 6), false);
  assert.equal(R.isOver([], 3, 5), false);
});

test('orden de juego en los dos sentidos', () => {
  assert.deepEqual(R.order(1, 1, 4), [1, 2, 3, 0]);
  assert.deepEqual(R.order(1, -1, 4), [1, 0, 3, 2]);
});

test('el último no puede hacer que las apuestas sumen las cartas', () => {
  const ord = R.order(0, 1, 3);
  const r = round({ cards: 5, b: [2, 1, null] });
  assert.deepEqual(Object.keys(R.bannedBets(r, ord, 2)), ['2']);
  assert.deepEqual(R.bannedBets(r, ord, 1), {});
  assert.deepEqual(R.bannedBets(round({ cards: 3, b: [2, 3, null] }), ord, 2), {});
});

test('las misiones con cuenta atrás no cambian la puntuación y traen su temporizador', () => {
  for (const id of ['tres', 'ciegas']) {
    const r = round({ mission: id, b: [1, 3, 0], t: [1, 1, 3] });
    assert.deepEqual([0, 1, 2].map(i => R.roundPoints(r, i)), [0, 2, 3]);
    assert.equal(R.MISSION[id].timer.seconds, 3);
  }
});

test('Números malditos se acumula: +1 por cada baza maldita ganada en la ronda', () => {
  assert.equal(R.roundPoints(round({ mission: 'malditos', b: [2, 2, 1], t: [5, 0, 0], cursed: [5, 0, 0] }), 0), 3 + 5);
});

test('Prohibido el 0 / el 1: nadie puede apostar ese número', () => {
  const ord = R.order(0, 1, 3);
  assert.ok(0 in R.bannedBets(round({ mission: 'sin0', b: [null, null, null] }), ord, 0));
  assert.ok(1 in R.bannedBets(round({ mission: 'sin1', b: [null, null, null] }), ord, 1));
  assert.ok(!(0 in R.bannedBets(round({ mission: 'sin1', b: [null, null, null] }), ord, 1)));
});

test('No copiar: no se puede repetir la apuesta del jugador anterior', () => {
  const ord = R.order(1, 1, 3); // 1, 2, 0
  const r = round({ mission: 'nocopiar', b: [null, 2, null] });
  assert.deepEqual(Object.keys(R.bannedBets(r, ord, 2)), ['2']);
  assert.deepEqual(R.bannedBets(r, ord, 1), {});
});

test('si las misiones dejan a alguien sin apuesta posible, solo cuenta la regla de la suma', () => {
  const ord = R.order(0, 1, 2);
  // 1 carta, prohibido el 0, y al último la suma le prohíbe el 1 → se ignora la misión.
  const r = round({ mission: 'sin0', cards: 1, b: [0, null], t: [0, 0], a: [0, 0], cursed: [0, 0], pair: [null, null] });
  assert.deepEqual(Object.keys(R.bannedBets(r, ord, 1)), ['1']);
});

test('Carta al azar: se juega una baza más', () => {
  assert.equal(R.tricks(round({ mission: 'azar', cards: 5 })), 6);
  assert.equal(R.tricks(round({ cards: 5 })), 5);
});

const nueva = over => round({ cards: 3, t: [0, 0, 0], log: [], curse: false, ...over });

test('no se apuntan más bazas que cartas, aunque se siga tocando', () => {
  const r = nueva();
  for (let k = 0; k < 9; k++) assert.equal(R.addTrick(r, k % 2), k < 3);
  assert.deepEqual(r.t, [2, 1, 0]);
  assert.deepEqual([r.log.length, r.first, r.last], [3, 0, 0]);
});

test('deshacer una baza quita también la maldita y la última', () => {
  const r = nueva({ mission: 'malditos', cards: 2, curse: true });
  R.addTrick(r, 1); R.addTrick(r, 2);
  assert.deepEqual([r.cursed, r.last], [[0, 1, 0], 2]);
  R.undoTrick(r);
  assert.deepEqual([r.t, r.cursed, r.first, r.last], [[0, 1, 0], [0, 1, 0], 1, null]);
  R.undoTrick(r);
  assert.deepEqual([r.t, r.cursed, r.first, R.undoTrick(r)], [[0, 0, 0], [0, 0, 0], null, false]);
});

test('si se vuelve atrás y se bajan las cartas, sobran las últimas bazas', () => {
  const r = nueva();
  [0, 1, 2].forEach(i => R.addTrick(r, i));
  r.cards = 2; R.fitLog(r);
  assert.deepEqual([r.t, r.first, r.last], [[1, 1, 0], 0, 1]);
  r.cards = 3; R.fitLog(r);
  assert.equal(r.last, null);
});
