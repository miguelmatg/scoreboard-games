const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../impostor/js/rules.js');

/* Generador pseudoaleatorio con semilla (mulberry32) para que los tests sean repetibles. */
const semilla = s => () => {
  s |= 0; s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const J = ['a', 'b', 'c', 'd', 'e'];

test('repartir: elige el número pedido, sin repetir y de entre los jugadores', () => {
  const azar = semilla(1);
  for (let n = 1; n <= 3; n++) {
    const imp = R.repartir(J, n, azar);
    assert.equal(imp.length, n);
    assert.equal(new Set(imp).size, n);
    imp.forEach(id => assert.ok(J.includes(id)));
  }
});

test('repartir: es uniforme (cada jugador sale impostor ~1/n de las veces)', () => {
  const azar = semilla(7), veces = Object.fromEntries(J.map(id => [id, 0])), N = 20000;
  for (let i = 0; i < N; i++) veces[R.repartir(J, 1, azar)[0]]++;
  for (const id of J) assert.ok(Math.abs(veces[id] / N - 1 / J.length) < 0.015, `${id}: ${veces[id]}`);
});

test('repartir: con 2 impostores, todas las parejas igual de probables', () => {
  const azar = semilla(3), parejas = {}, N = 30000;
  for (let i = 0; i < N; i++) { const k = R.repartir(J, 2, azar).sort().join(''); parejas[k] = (parejas[k] || 0) + 1; }
  assert.equal(Object.keys(parejas).length, 10);
  for (const k in parejas) assert.ok(Math.abs(parejas[k] / N - 0.1) < 0.015, `${k}: ${parejas[k]}`);
});

test('repartir: mínimo 3 jugadores e impostores entre 1 y jugadores − 2', () => {
  assert.throws(() => R.repartir(['a', 'b'], 1));
  assert.throws(() => R.repartir(J, 0));
  assert.throws(() => R.repartir(J, 4));
  assert.equal(R.maxImpostores(3), 1);
  assert.equal(R.maxImpostores(8), 6);
  assert.deepEqual(R.repartir(['a', 'b', 'c'], 1, () => 0.99), ['c']);
});

test('ordenTurnos: empieza cualquiera y sigue la mesa', () => {
  const azar = semilla(5);
  for (let i = 0; i < 500; i++) {
    const imp = R.repartir(J, 2, azar), o = R.ordenTurnos(J, imp, [], azar);
    assert.equal(o.length, J.length);
    const k = J.indexOf(o[0]);
    assert.deepEqual(o, J.slice(k).concat(J.slice(0, k)));
  }
});

test('ordenTurnos: se salta a los eliminados', () => {
  const o = R.ordenTurnos(J, ['c'], ['b', 'e'], () => 0);
  assert.deepEqual(o, ['a', 'c', 'd']);
  const o2 = R.ordenTurnos(J, ['a'], ['b'], () => 0.99);
  assert.deepEqual(o2, ['e', 'a', 'c', 'd']);
});

test('ordenTurnos: el que empieza sale al azar entre todos, impostores incluidos', () => {
  const azar = semilla(11), veces = {};
  for (let i = 0; i < 10000; i++) { const p = R.ordenTurnos(J, ['a', 'b'], [], azar)[0]; veces[p] = (veces[p] || 0) + 1; }
  assert.deepEqual(Object.keys(veces).sort(), J.slice().sort());
  for (const k in veces) assert.ok(Math.abs(veces[k] / 10000 - 1 / J.length) < 0.02);
});

test('azarSeguro: números en [0, 1) y reparto uniforme del impostor', () => {
  const veces = {};
  for (let i = 0; i < 20000; i++) {
    const x = R.azarSeguro();
    assert.ok(x >= 0 && x < 1);
    const imp = R.repartir(J, 1)[0]; veces[imp] = (veces[imp] || 0) + 1;
  }
  for (const k of J) assert.ok(Math.abs(veces[k] / 20000 - 1 / J.length) < 0.02, `${k}: ${veces[k]}`);
});

test('votoValido: no a sí mismo, ni a eliminados, ni si el votante está eliminado; abstenerse vale', () => {
  const vivos = ['a', 'b', 'c'];
  assert.ok(R.votoValido('a', 'b', vivos));
  assert.ok(R.votoValido('a', null, vivos));
  assert.ok(!R.votoValido('a', 'a', vivos));
  assert.ok(!R.votoValido('a', 'd', vivos));
  assert.ok(!R.votoValido('d', 'a', vivos));
});

test('recuento: el más votado queda acusado', () => {
  assert.deepEqual(R.recuento({ a: 'c', b: 'c', c: 'a', d: null }), { conteo: { c: 2, a: 1 }, acusado: 'c', empate: false });
});

test('recuento: empate en el primer puesto y nadie votado cuentan como empate', () => {
  assert.equal(R.recuento({ a: 'c', b: 'd', c: 'a', d: 'c', e: 'd' }).empate, true);
  assert.equal(R.recuento({ a: null, b: null }).empate, true);
  assert.equal(R.recuento({}).acusado, null);
});

const base = { jugadores: J, impostores: ['c'], eliminados: [], ultimaOportunidad: false };

test('un impostor: pillado → ganan los inocentes; inocente o empate → gana el impostor', () => {
  assert.equal(R.resolver({ ...base, acusado: 'c', empate: false }).resultado, 'inocentes');
  assert.equal(R.resolver({ ...base, acusado: 'a', empate: false }).resultado, 'impostores');
  assert.equal(R.resolver({ ...base, acusado: null, empate: true }).resultado, 'impostores');
});

test('última oportunidad: pillado pide la oportunidad; si acierta gana, si falla pierde', () => {
  const r = { ...base, ultimaOportunidad: true, acusado: 'c', empate: false };
  assert.deepEqual(R.resolver(r), { resultado: 'oportunidad', eliminados: ['c'] });
  assert.equal(R.resolver({ ...r, acerto: true }).resultado, 'impostores');
  assert.equal(R.resolver({ ...r, acerto: false }).resultado, 'inocentes');
  // Si acusan a un inocente no hay oportunidad que jugar.
  assert.equal(R.resolver({ ...r, acusado: 'a' }).resultado, 'impostores');
});

test('3 jugadores: funciona igual con un impostor', () => {
  const r = { jugadores: ['a', 'b', 'c'], impostores: ['b'], eliminados: [], ultimaOportunidad: false };
  assert.equal(R.resolver({ ...r, acusado: 'b' }).resultado, 'inocentes');
  assert.equal(R.resolver({ ...r, acusado: 'a' }).resultado, 'impostores');
});

const dos = { jugadores: ['a', 'b', 'c', 'd', 'e', 'f'], impostores: ['a', 'b'], eliminados: [], ultimaOportunidad: false };

test('varios impostores: se elimina al acusado y se sigue', () => {
  assert.deepEqual(R.resolver({ ...dos, acusado: 'a' }), { resultado: 'sigue', eliminados: ['a'] });
  assert.deepEqual(R.resolver({ ...dos, acusado: 'c' }), { resultado: 'sigue', eliminados: ['c'] });
});

test('varios impostores: caen todos → ganan los inocentes', () => {
  assert.equal(R.resolver({ ...dos, eliminados: ['a'], acusado: 'b' }).resultado, 'inocentes');
});

test('varios impostores: impostores = inocentes → ganan los impostores', () => {
  // Con e fuera, al caer f quedan a y b (impostores) contra c y d.
  assert.equal(R.resolver({ ...dos, eliminados: ['e'], acusado: 'f' }).resultado, 'impostores');
  // Al caer f sin más eliminados quedan 2 impostores contra 3 inocentes.
  assert.equal(R.resolver({ ...dos, acusado: 'f' }).resultado, 'sigue');
});

test('varios impostores: un empate da la victoria a los impostores', () => {
  assert.equal(R.resolver({ ...dos, eliminados: ['a'], acusado: null, empate: true }).resultado, 'impostores');
});

test('varios impostores: la última oportunidad se juega al eliminar a cada impostor', () => {
  const r = { ...dos, ultimaOportunidad: true, acusado: 'a' };
  assert.equal(R.resolver(r).resultado, 'oportunidad');
  assert.equal(R.resolver({ ...r, acerto: true }).resultado, 'impostores');
  assert.equal(R.resolver({ ...r, acerto: false }).resultado, 'sigue');
  assert.equal(R.resolver({ ...r, eliminados: ['a'], acusado: 'b', acerto: false }).resultado, 'inocentes');
});
