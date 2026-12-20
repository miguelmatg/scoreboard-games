const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../impostor/js/avatar.js');

/* Todas las combinaciones de las piezas que dependen unas de otras (cara × pelo × extra, cara × barba,
   cuerpo × prenda…) tienen que existir en el kit. */
const C = A.CAT;
const base = { cara: 'redonda', piel: 0, ojos: 'normales', boca: 'picara', pelo: 'corto', colorPelo: 0, barba: 'ninguna', extra: 'nada', cuerpo: 'normal', altura: 'media', ropa: 'lisa', colorRopa: 0, pantalon: 0 };

test('existen todas las piezas para cada combinación', () => {
  const faltan = new Set();
  for (const cara of C.cara) for (const pelo of C.pelo) for (const extra of C.extra) for (const barba of C.barba)
    A.rutas({ ...base, cara, pelo, extra, barba }).forEach(r => A.existe(r) || faltan.add(r));
  for (const cuerpo of C.cuerpo) for (const ropa of C.ropa) for (const altura of C.altura) for (const ojos of C.ojos) for (const boca of C.boca)
    A.rutas({ ...base, cuerpo, ropa, altura, ojos, boca }).forEach(r => A.existe(r) || faltan.add(r));
  assert.deepEqual([...faltan], []);
});

test('busto y cuerpo entero salen como SVG, con los colores elegidos y sin los de origen', () => {
  const a = { ...base, piel: 5, colorPelo: 7, colorRopa: 6, pantalon: 3 };
  for (const svg of [A.cabeza(a), A.figura(a, { num: 427 })]) {
    assert.match(svg, /^<svg viewBox="0 0 200 (200|470)"/);
    assert.ok(svg.includes(A.PIEL[5][0]) && svg.includes(A.ROPA_C[6]));
    for (const origen of ['#e4a77b', '#3266c9', '#344665']) assert.ok(!svg.toLowerCase().includes(origen), origen);
  }
});

test('cada avatar lleva id propios, para poder poner varios en la misma página', () => {
  const r = A.rueda([{ a: { ...base, ropa: 'rayas' }, num: 1 }, { a: { ...base, ropa: 'rayas' }, num: 2 }]);
  const ids = [...r.matchAll(/id="([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(ids).size, ids.length);
});

test('la palabra de la placa se escapa', () => {
  assert.ok(!A.figura(base, { palabra: '<b>x</b>' }).includes('<b>'));
});

test('azar y valido', () => {
  for (let i = 0; i < 200; i++) assert.ok(A.valido(A.azar()));
  assert.ok(!A.valido({ ...base, pelo: 'tupé' }));
});
