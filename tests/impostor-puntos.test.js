const test = require('node:test');
const assert = require('node:assert/strict');
const ST = require('../impostor/js/stats.js');
const E = require('../impostor/js/estado.js');

const J = ['a', 'b', 'c', 'd'].map(id => ({ id, nombre: id.toUpperCase() }));
const voto = (votos, acusado) => {
  const conteo = {};
  Object.values(votos).forEach(x => { if (x) conteo[x] = (conteo[x] || 0) + 1; });
  return { votos, conteo, acusado };
};
const ronda = (o) => ({ jugadores: J, impostores: ['a'], ganador: 'inocentes', acusaciones: [], acerto: null, ...o });

test('puntos: pillan al impostor', () => {
  const r = ronda({ acusaciones: [voto({ a: 'b', b: 'a', c: 'a', d: 'b' }, null), voto({ a: 'b', b: 'a', c: 'a', d: 'a' }, 'a')] });
  // a aguanta la primera (con votos); b y c aciertan dos veces y d una; los tres ganan.
  assert.deepEqual(ST.puntos(r), { a: 1, b: 5, c: 5, d: 3 });
});
test('puntos: el impostor gana sin que nadie le vote', () => {
  const r = ronda({ ganador: 'impostores', acusaciones: [voto({ a: 'b', b: 'c', c: 'b', d: 'b' }, 'b')] });
  assert.deepEqual(ST.puntos(r), { a: 5, b: 0, c: 0, d: 0 });
});
test('puntos: le pillan pero adivina la palabra; quien le votó conserva su acierto', () => {
  const r = ronda({ ganador: 'impostores', acerto: 'a', acusaciones: [voto({ a: null, b: 'a', c: 'a', d: null }, 'a')] });
  assert.deepEqual(ST.puntos(r), { a: 3, b: 2, c: 2, d: 0 });
});
test('puntos: descubrirse para adivinar no cuenta como votación', () => {
  const r = ronda({ acusaciones: [{ votos: {}, conteo: {}, acusado: 'a', adivina: true }] });
  assert.deepEqual(ST.puntos(r), { a: 0, b: 1, c: 1, d: 1 });
});
test('puntos: un impostor ya fuera de la rueda no suma en las votaciones siguientes', () => {
  const r = ronda({ impostores: ['a', 'b'], acusaciones: [voto({ a: null, b: null, c: 'a', d: 'a' }, 'a'), voto({ b: 'c', c: 'b', d: 'b' }, 'b')] });
  assert.deepEqual(ST.puntos(r), { a: 0, b: 2, c: 5, d: 5 });
});
test('clasificar: suma las rondas, empata puestos y quien acaba de llegar va con 0', () => {
  const r = ronda({ acusaciones: [voto({ a: 'b', b: 'a', c: 'a', d: 'a' }, 'a')] });
  const l = ST.clasificar([r, r], [...J, { id: 'z', nombre: 'Zoe' }]);
  assert.deepEqual(l.map(j => [j.nombre, j.puesto, j.puntos, j.ultima]), [['B', 1, 6, 3], ['C', 1, 6, 3], ['D', 1, 6, 3], ['A', 4, 0, 0], ['Zoe', 4, 0, 0]]);
  assert.equal(l[3].impostor, 2);
});
test('competitivo: activado salvo que se quite, también en partidas guardadas antes', () => {
  const P = E.nueva(['x']);
  assert.ok(E.competitivo(P));
  delete P.ajustes.competitivo; assert.ok(E.competitivo(P));
  P.ajustes.competitivo = false; assert.ok(!E.competitivo(P));
});
