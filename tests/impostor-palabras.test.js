const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../impostor/js/words.js');
const F = require('../impostor/js/fuente-palabras.js');

const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const todas = Object.entries(W.categorias).flatMap(([id, c]) => c.palabras.map(p => ({ id, ...p })));

test('las 9 categorías, todas con al menos 100 palabras', () => {
  assert.deepEqual(Object.keys(W.categorias), ['comida', 'animales', 'lugares', 'profesiones', 'casa', 'deportes', 'transporte', 'peliculas', 'famosos']);
  for (const [id, c] of Object.entries(W.categorias)) assert.ok(c.palabras.length >= 100, `${id}: ${c.palabras.length}`);
});

test('sin palabras repetidas (tampoco entre categorías ni por tildes)', () => {
  const vistas = new Map();
  for (const p of todas) {
    const k = norm(p.palabra);
    assert.ok(!vistas.has(k), `«${p.palabra}» está en ${vistas.get(k)} y en ${p.id}`);
    vistas.set(k, p.id);
  }
});

test('cada palabra tiene pista, distinta y sin contenerse una en otra', () => {
  for (const { palabra, pista } of todas) {
    assert.ok(palabra && pista, `${palabra} | ${pista}`);
    const a = norm(palabra), b = norm(pista);
    assert.ok(!a.includes(b) && !b.includes(a), `${palabra} | ${pista}`);
  }
});

test('fuente: no repite hasta agotar y luego empieza de nuevo', () => {
  const f = F.crear(W), usadas = [], n = W.categorias.deportes.palabras.length;
  for (let i = 0; i < n; i++) {
    const r = f.siguiente(['deportes'], usadas);
    assert.equal(r.categoria, 'deportes');
    assert.ok(!usadas.includes(r.palabra));
    assert.equal(r.reinicio, false);
    usadas.push(r.palabra);
  }
  assert.equal(f.siguiente(['deportes'], usadas).reinicio, true);
});

test('fuente: solo usa las categorías activadas y salta las agotadas', () => {
  const f = F.crear(W), usadas = W.categorias.comida.palabras.map(p => p.palabra);
  for (let i = 0; i < 50; i++) assert.equal(f.siguiente(['comida', 'animales'], usadas).categoria, 'animales');
  assert.throws(() => f.siguiente([], []));
  assert.equal(f.nombre('casa'), 'Objetos de casa');
});
