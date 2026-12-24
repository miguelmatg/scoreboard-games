const test = require('node:test');
const assert = require('node:assert');
const L = require('../garabatos/js/lienzo.js');
const Envio = require('../garabatos/js/envio.js');

test('limpiar deja pasar lo bueno, recorta lo que se sale y descarta lo que no vale', () => {
  assert.deepEqual(L.limpiar({ t: 'l', c: 2, g: 1, p: [10.4, 20.6, 5000, -5000], x: 1 }), { t: 'l', c: 2, g: 1, p: [10, 21, L.ANCHO + 100, -100] });
  assert.deepEqual(L.limpiar({ t: 'r', c: 0, x: -5, y: 9999 }), { t: 'r', c: 0, x: 0, y: L.ALTO - 1 });
  for (const mal of [null, {}, { t: 'l', c: 99, g: 1, p: [1, 1] }, { t: 'l', c: 0, g: 9, p: [1, 1] }, { t: 'l', c: 0, g: 0, p: [] }, { t: 'l', c: 0, g: 0, p: ['a', 1] }, { t: 'r', c: 0, x: NaN, y: 1 }]) assert.equal(L.limpiar(mal), null);
  assert.equal(L.limpiarTodo([{ t: 'r', c: 0, x: 1, y: 1 }, null]).length, 1);
  assert.deepEqual(L.limpiarTodo('x'), []);
});

test('rellenar se para en los trazos y no sale por las diagonales', () => {
  const N = 9, px = new Uint8ClampedArray(N * N * 4).fill(255);
  const en = (x, y) => [...px.slice((y * N + x) * 4, (y * N + x) * 4 + 3)];
  const negro = (x, y) => px.set([0, 0, 0], (y * N + x) * 4);
  for (let i = 0; i < 5; i++) { negro(2 + i, 2); negro(2 + i, 6); negro(2, 2 + i); negro(6, 2 + i); }
  assert.equal(L.rellenar(px, N, N, 4, 4, [200, 0, 0]), true);
  assert.deepEqual(en(3, 3), [200, 0, 0]);
  assert.deepEqual(en(5, 5), [200, 0, 0]);
  assert.deepEqual(en(0, 0), [255, 255, 255]);
  assert.deepEqual(en(7, 4), [255, 255, 255]);
  assert.equal(L.rellenar(px, N, N, 4, 4, [200, 0, 0]), false); // ya es de ese color
});

/* Dibujo de mentira: guarda los pasos como el de verdad, sin canvas. */
function falso() {
  let pasos = [], vivo = null;
  return {
    pasos: () => pasos, vivo: () => vivo,
    anadir(o) { pasos.push(o); }, empezar(o) { vivo = { ...o, p: o.p.slice() }; }, seguir(p) { vivo.p.push(...p); },
    terminar() { pasos.push(vivo); vivo = null; }, cortar(n) { vivo = null; pasos.length = n; }, poner(l) { pasos = l.slice(); vivo = null; },
  };
}
const vaciar = r => { let n = 0; while (r.fotograma()) assert.ok(++n < 1000); return n; };

test('el receptor acaba con el mismo dibujo y reparte los puntos en varios fotogramas', () => {
  const d = falso(), r = Envio.receptor(d);
  const p = Array.from({ length: 80 }, (_, i) => i * 3);
  assert.ok(r.recibir({ t: 'entero', pasos: [{ t: 'r', c: 3, x: 5, y: 5 }] }));
  assert.ok(r.recibir({ t: 'trazo', i: 1, c: 0, g: 1, p: [1, 1] }));
  assert.ok(r.recibir({ t: 'sigue', i: 1, p }));
  assert.ok(r.recibir({ t: 'fin', i: 1 }));
  assert.ok(r.recibir({ t: 'relleno', i: 2, c: 4, x: 9, y: 9 }));
  assert.ok(vaciar(r) > 3);
  assert.deepEqual(d.pasos(), [{ t: 'r', c: 3, x: 5, y: 5 }, { t: 'l', c: 0, g: 1, p: [1, 1, ...p] }, { t: 'r', c: 4, x: 9, y: 9 }]);
  assert.ok(r.recibir({ t: 'quita', n: 1 }));
  vaciar(r);
  assert.equal(d.pasos().length, 1);
});

test('si se ha perdido algo, el receptor lo dice; con el entero se pone al día', () => {
  const d = falso(), r = Envio.receptor(d);
  assert.equal(r.recibir({ t: 'sigue', i: 0, p: [1, 1] }), false);
  assert.equal(r.recibir({ t: 'trazo', i: 4, c: 0, g: 1, p: [1, 1] }), false);
  assert.equal(r.recibir({ t: 'quita', n: 3 }), false);
  assert.ok(r.recibir({ t: 'entero', pasos: [], vivo: { t: 'l', c: 0, g: 1, p: [1, 1, 5, 5] } }));
  assert.ok(r.recibir({ t: 'sigue', i: 0, p: [9, 9] }));
  assert.ok(r.recibir({ t: 'fin', i: 0 }));
  vaciar(r);
  assert.deepEqual(d.pasos(), [{ t: 'l', c: 0, g: 1, p: [1, 1, 5, 5, 9, 9] }]);
});

test('la repetición termina con el dibujo completo y va creciendo', () => {
  const pasos = [{ t: 'l', c: 0, g: 1, p: Array.from({ length: 60 }, (_, i) => i) }, { t: 'r', c: 2, x: 3, y: 3 }, { t: 'l', c: 1, g: 0, p: [4, 4] }];
  const d = falso(), avanza = Envio.repeticion(d, pasos, 1000);
  assert.equal(avanza(200), false);
  assert.ok(d.vivo().p.length > 2 && d.vivo().p.length < 60);
  assert.equal(avanza(700), false);
  assert.equal(avanza(1000), true);
  assert.deepEqual(d.pasos(), pasos);
});
