const test = require('node:test');
const assert = require('node:assert');
const J = require('../garabatos/js/juego.js');
const F = require('../garabatos/js/frases.js');

const azar = () => 0.3, D = { med: { w: 1000, h: 1000 }, pasos: [{ t: 'r', c: 1, x: 1, y: 1 }] }, VACIO = { med: D.med, pasos: [] };
const aqui = () => 0;
/* Ana y Leo comparten el móvil A; Eva va en B y Pau, en C. */
function mesa(ajustes = {}) {
  const P = J.nueva();
  J.unir(P, 'A', [{ nombre: 'Ana' }, { nombre: 'Leo' }]);
  J.unir(P, 'B', [{ nombre: 'Eva' }]);
  J.unir(P, 'C', [{ nombre: 'Pau' }]);
  Object.assign(P.ajustes, ajustes);
  return P;
}
const id = (P, n) => P.jugadores.find(j => j.nombre === n).id;
const nombre = (P, i) => P.jugadores.find(j => j.id === i).nombre;

test('frases: sin repetidas, y no vuelve a salir una hasta que se acaban', () => {
  const todas = Object.values(F.LISTAS).flat();
  assert.equal(new Set(todas.map(x => x.toLowerCase())).size, todas.length);
  assert.ok(Object.values(F.LISTAS).every(l => l.length >= 55));
  assert.ok(todas.every(x => x.length <= 55), 'caben en la pantalla');
  const usadas = [], salen = F.LISTAS.facil.map(() => F.siguiente('facil', usadas));
  assert.equal(new Set(salen).size, F.LISTAS.facil.length);
  assert.ok(F.LISTAS.facil.includes(F.siguiente('facil', usadas)));
  assert.equal(usadas.length, 1);
});

test('unir: dos por móvil como mucho, nombres sin repetir, el primero es el máster', () => {
  const P = J.nueva();
  J.unir(P, 'A', [{ nombre: ' Ana ' }, { nombre: 'Leo' }, { nombre: 'Tres' }]);
  J.unir(P, 'B', [{ nombre: 'ána' }]);
  assert.deepEqual(P.jugadores.map(j => j.nombre), ['Ana', 'Leo', 'ána 2']);
  assert.equal(P.master, 'A');
  assert.equal(J.unir(P, 'B', [{ nombre: '' }]), false);
  J.unir(P, 'A', [{ nombre: 'Anabel' }]); // se cambia el nombre y se va el segundo
  assert.deepEqual(P.jugadores.map(j => j.nombre), ['Anabel', 'ána 2']);
  for (let i = 0; i < 20; i++) J.unir(P, 'x' + i, [{ nombre: 'N' + i }]);
  assert.equal(P.jugadores.length, J.MAX_JUGADORES);
});

test('una ronda entera: turnos del móvil compartido, notas, medias y puntos', () => {
  const P = mesa({ rondas: 1 });
  assert.ok(J.empezar(P, 0, azar));
  let v = J.vista(P, 'A', 0);
  assert.equal(v.fase, 'dibujar');
  assert.equal(nombre(P, v.turno.j), 'Ana');
  assert.equal(v.turno.quedan, 64000);
  assert.equal(J.entregar(P, 'A', id(P, 'Leo'), D, 10), false); // aún no le toca
  assert.ok(J.entregar(P, 'A', id(P, 'Ana'), D, 10000));
  v = J.vista(P, 'A', 10000);
  assert.equal(v.turno.estado, 'pasar');
  assert.equal(nombre(P, v.turno.j), 'Leo');
  assert.ok(J.listo(P, 'A', 15000));
  assert.equal(J.vista(P, 'A', 15000).turno.quedan, 60000); // tiempo completo para él
  J.entregar(P, 'B', id(P, 'Eva'), D, 20000);
  J.entregar(P, 'C', id(P, 'Pau'), VACIO, 20000);
  assert.equal(P.fase, 'dibujar');
  J.entregar(P, 'A', id(P, 'Leo'), D, 30000);
  assert.equal(P.fase, 'notas');
  assert.equal(P.ronda.galeria.length, 3); // el de Pau estaba en blanco
  const puestas = { Ana: 5, Leo: 3, Eva: 1 };
  for (let g = 0; g < 3; g++) {
    const autor = nombre(P, P.ronda.galeria[g]);
    assert.equal('resultado' in J.vista(P, 'B', 30000), false); // no se dice de quién es
    for (const d of ['A', 'B', 'C']) {
      const vd = J.vista(P, d, 30000);
      assert.equal(vd.puedo.includes(P.ronda.galeria[g]), false);
      J.puntuar(P, d, g, Object.fromEntries([...vd.puedo, P.ronda.galeria[g]].map(i => [i, puestas[autor]])), 30000);
    }
  }
  assert.equal(P.fase, 'resultado');
  assert.deepEqual(P.ronda.resultado.map(x => [nombre(P, x.j), x.nota]), [['Ana', 5], ['Leo', 3], ['Eva', 1], ['Pau', 0]]);
  assert.equal(Object.keys(P.ronda.notas[id(P, 'Ana')]).length, 3); // la suya no cuenta
  assert.ok(J.siguiente(P, 40000));
  assert.equal(P.fase, 'fin');
  assert.equal(J.dibujos(P).lista[0].nota, 5);
  assert.ok(J.aLaSala(P));
  assert.equal(P.jugadores.length, 4);
});

test('el tiempo se acaba: se espera el dibujo un poco y luego se sigue; la ayuda da el doble', () => {
  const P = mesa({ tiempo: 30 });
  J.ayudar(P, id(P, 'Eva'), true);
  J.empezar(P, 0, azar);
  assert.equal(J.vista(P, 'B', 0).turno.quedan, 64000);
  assert.equal(J.avanzar(P, 34000 + J.T.margen, aqui), false);
  assert.ok(J.avanzar(P, 34001 + J.T.margen, aqui));
  assert.equal(P.ronda.turnos.C.estado, 'hecho');
  assert.equal(P.ronda.turnos.A.estado, 'pasar');
  assert.ok(J.avanzar(P, 42001 + J.T.pasar + 1, aqui)); // nadie pulsa: empieza solo
  assert.equal(P.ronda.turnos.A.estado, 'dibujando');
});

test('a quien se va se le espera un minuto y se salta; al votar, menos', () => {
  const P = mesa({ tiempo: 0 });
  J.empezar(P, 0, azar);
  J.entregar(P, 'B', id(P, 'Eva'), D, 1000);
  J.entregar(P, 'C', id(P, 'Pau'), D, 1000);
  const sinA = ms => d => (d === 'A' ? ms : 0);
  assert.equal(J.avanzar(P, 1e6, sinA(59000)), false);
  assert.ok(J.avanzar(P, 1e6, sinA(60001)));
  assert.equal(P.fase, 'notas');
  for (const d of ['B', 'C']) J.puntuar(P, d, 0, Object.fromEntries(J.vista(P, d, 0).puedo.map(i => [i, 4])), 1e6);
  assert.equal(P.ronda.g, 0);
  assert.ok(J.avanzar(P, 1e6 + 1, sinA(70000)));
  assert.equal(P.ronda.g, 1);
});

test('quien llega a media partida mira y entra en la ronda siguiente', () => {
  const P = mesa({ rondas: 2 });
  J.empezar(P, 0, azar);
  J.unir(P, 'D', [{ nombre: 'Tarde' }]);
  assert.equal(J.vista(P, 'D', 0).turno, undefined);
  J.cerrar(P, 1000, azar);
  for (const [d, n] of [['A', 'Ana'], ['B', 'Eva'], ['C', 'Pau']]) J.entregar(P, d, id(P, n), D, 1000, azar);
  assert.equal(P.fase, 'notas');
  assert.deepEqual(J.vista(P, 'D', 0).puedo, []);
  while (P.fase === 'notas') J.cerrar(P, 2000);
  assert.equal(P.ronda.resultado.some(x => nombre(P, x.j) === 'Tarde'), false);
  J.siguiente(P, 3000, azar);
  assert.equal(P.ronda.n, 2);
  assert.ok(J.vista(P, 'D', 3000).turno);
});

test('quitar a alguien no para la ronda, y el máster pasa a otro', () => {
  const P = mesa();
  J.empezar(P, 0, azar);
  J.entregar(P, 'B', id(P, 'Eva'), D, 1, azar);
  J.entregar(P, 'C', id(P, 'Pau'), D, 1, azar);
  J.quitar(P, 'A', 2);
  assert.equal(P.fase, 'notas');
  assert.equal(P.master, 'B');
  J.quitar(P, 'C', 3); // el autor de uno de los dibujos
  while (P.fase === 'notas') J.cerrar(P, 4);
  assert.deepEqual(J.vista(P, 'B', 4).resultado.map(x => nombre(P, x.j)), ['Eva']);
});

test('ajustes: solo valores de la lista y solo en la sala; empate en la clasificación', () => {
  const P = mesa();
  assert.ok(J.ajustar(P, 'tiempo', 90));
  assert.equal(J.ajustar(P, 'tiempo', 7), false);
  assert.equal(J.ajustar(P, 'constructor', 1), false);
  P.puntos = { [id(P, 'Ana')]: 4, [id(P, 'Eva')]: 4.04, [id(P, 'Pau')]: 2 };
  assert.deepEqual(J.clasificacion(P).map(x => x.puesto), [1, 1, 3]);
  J.empezar(P, 0, azar);
  assert.equal(J.ajustar(P, 'tiempo', 30), false);
  const Q = J.nueva(); J.unir(Q, 'A', [{ nombre: 'Sola' }]);
  assert.equal(J.empezar(Q, 0), false);
});
