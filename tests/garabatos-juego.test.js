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

/* ---------- Teléfono roto ---------- */
const toca = P => { const id = P.ronda.orden[P.ronda.i], j = P.jugadores.find(x => x.id === id); return { id, disp: j.disp }; };
function jugarTurno(P, m, ahora = 0) { const { id, disp } = toca(P); assert.ok(J.listo(P, disp, ahora)); assert.ok(J.entregar(P, disp, id, m, ahora)); return id; }

test('teléfono roto: dibujar, adivinar, dibujar… y nadie más ve nada', () => {
  const P = mesa({ modo: 'telefono', rondas: 2 });
  assert.ok(J.empezar(P, 0, azar));
  assert.equal(P.fase, 'cadena');
  const frase = P.ronda.frase, orden = P.ronda.orden.slice(), uno = toca(P);
  assert.equal(J.vista(P, uno.disp, 0).frase, undefined); // hasta que toca «Empezar»
  assert.equal(J.listo(P, P.jugadores.find(j => j.disp !== uno.disp).disp, 0), false);
  J.listo(P, uno.disp, 0);
  assert.equal(J.vista(P, uno.disp, 0).frase, frase);
  assert.equal(J.vista(P, uno.disp, 0).turno.quedan, 60000);
  for (const d of [null, 'A', 'B', 'C'].filter(d => d !== uno.disp)) { assert.ok(!JSON.stringify(J.vista(P, d, 0)).includes(frase)); assert.equal(J.dibujos(P, d), null); }
  assert.ok(J.entregar(P, uno.disp, uno.id, D, 1000));
  const dos = toca(P);
  assert.equal(J.dibujos(P, dos.disp), null);
  J.listo(P, dos.disp, 2000);
  let v = J.vista(P, dos.disp, 2000);
  assert.equal(v.turno.estado, 'adivinando');
  assert.equal(v.turno.quedan, 30000);
  assert.ok(!JSON.stringify(v).includes(frase));
  assert.deepEqual(J.dibujos(P, dos.disp).lista[0].pasos, D.pasos);
  J.entregar(P, dos.disp, dos.id, { texto: '  un   PATO ' }, 3000);
  const tres = toca(P); J.listo(P, tres.disp, 3000);
  assert.equal(J.vista(P, tres.disp, 3000).frase, 'un PATO');
  J.entregar(P, tres.disp, tres.id, D, 4000);
  jugarTurno(P, { texto: frase.toUpperCase() + '!' }, 5000);
  assert.equal(P.fase, 'final');
  v = J.vista(P, null, 5000);
  assert.deepEqual([v.ver, v.cadena.length, v.frase, v.todo], [0, 0, frase, false]);
  for (let t = 5000; t < 40000; t += 1000) J.avanzar(P, t, aqui);
  v = J.vista(P, null, 40000);
  assert.deepEqual([v.todo, v.entera, v.cadena.map(x => x.t).join('')], [true, true, 'dfdf']);
  assert.equal(J.dibujos(P).lista.length, 2);
  assert.ok(J.siguiente(P, 40000, azar));
  assert.equal(P.ronda.orden[0], orden[1]); // empieza otro
  assert.equal(P.ronda.orden[3], orden[0]);
});

test('teléfono roto: en blanco o ausente se salta y el siguiente recibe lo mismo', () => {
  const P = mesa({ modo: 'telefono', rondas: 1, tiempo: 30 });
  J.empezar(P, 0, azar);
  const frase = P.ronda.frase;
  jugarTurno(P, VACIO); // en blanco
  const dos = toca(P); J.listo(P, dos.disp, 0);
  assert.equal(J.vista(P, dos.disp, 0).frase, frase);
  J.entregar(P, dos.disp, dos.id, D, 0);
  J.avanzar(P, 1000, () => 61000); // el tercero no está
  assert.equal(P.ronda.saltados.length, 2);
  const cuatro = toca(P);
  assert.equal(J.vista(P, cuatro.disp, 1000).turno.t, 'f');
  J.avanzar(P, 31001, aqui); // no toca «Empezar»: empieza solo
  assert.equal(P.ronda.estado, 'jugando');
  J.avanzar(P, 31001 + 30000 + J.T.margen + 1, aqui);
  assert.equal(P.fase, 'final');
  while (!J.vista(P, null, 0).todo) J.siguiente(P, 0);
  assert.equal(J.vista(P, null, 0).entera, false);
  J.siguiente(P, 0);
  assert.equal(P.fase, 'sala');
});

test('teléfono roto: mínimo tres, saltar turno y quitar a quien le toca', () => {
  const P = J.nueva();
  J.unir(P, 'A', [{ nombre: 'Ana' }]); J.unir(P, 'B', [{ nombre: 'Eva' }]);
  J.ajustar(P, 'modo', 'telefono');
  assert.equal(J.empezar(P, 0, azar), false);
  J.unir(P, 'C', [{ nombre: 'Pau' }]); J.unir(P, 'E', [{ nombre: 'Leo' }]);
  J.empezar(P, 0, azar);
  J.quitar(P, toca(P).disp, 0);
  assert.equal(P.ronda.i, 1);
  J.cerrar(P, 0); // sin empezar: se salta ya
  assert.equal(P.ronda.i, 2);
  J.listo(P, toca(P).disp, 0);
  J.cerrar(P, 1);
  assert.equal(P.ronda.i, 2); // se espera lo que tenga
  J.avanzar(P, J.T.margen + 2, () => 5000);
  assert.equal(P.ronda.i, 3);
  jugarTurno(P, VACIO, 9000);
  assert.equal(P.fase, 'final');
  assert.equal(J.vista(P, null, 0).todo, true); // nadie ha hecho nada
});

test('vaciar: fuera todos en cualquier fase, y se puede volver a empezar con otros', () => {
  for (const modo of ['clasico', 'telefono', 'libre']) {
    const P = mesa({ modo, rondas: 2 });
    J.empezar(P, 0, azar);
    assert.notEqual(P.fase, 'sala');
    J.vaciar(P);
    assert.deepEqual([P.fase, P.jugadores, P.master, P.ronda], ['sala', [], null, null]);
    assert.equal(P.ajustes.modo, modo);
    assert.equal(J.vista(P, null, 0).jugadores.length, 0);
    J.unir(P, 'Z', [{ nombre: 'Noa' }, { nombre: 'Iván' }]);
    J.unir(P, 'A', [{ nombre: 'Ana' }]);
    assert.equal(P.master, 'Z');
    assert.ok(J.empezar(P, 0, azar));
  }
});

/* ---------- Teléfono por equipos ---------- */
function equipos(n, tamanos, ajustes = {}) {
  const P = J.nueva();
  J.ajustar(P, 'modo', 'equipos'); J.ajustar(P, 'equipos', n);
  Object.entries(ajustes).forEach(([k, v]) => J.ajustar(P, k, v));
  tamanos.forEach((t, eq) => { for (let i = 0; i < t; i++) { J.unir(P, `${eq}${i}`, [{ nombre: `J${eq}${i}` }]); J.cambiarEquipo(P, `${eq}${i}`, eq); } });
  return P;
}
const turnoDe = (P, k) => { const c = P.ronda.equipos[k]; return { c, id: c.orden[c.i], disp: P.jugadores.find(j => j.id === c.orden[c.i])?.disp }; };
/* Hace el turno del equipo k; m puede ser lo que se entrega o una función del turno. */
function pasa(P, k, palabra, ahora = 0) {
  const { c, id, disp } = turnoDe(P, k), t = c.t;
  J.listo(P, disp, ahora);
  if (t === 'c') { assert.equal(J.vista(P, disp, ahora).turno.estado, 'mirando'); J.listo(P, disp, ahora); }
  assert.ok(J.entregar(P, disp, id, t === 'f' ? { texto: palabra } : D, ahora));
  return t;
}

test('palabras por equipos: la lista se filtra y solo vale lo que está en ella', () => {
  assert.equal(new Set(F.PALABRAS.map(F.pelada)).size, F.PALABRAS.length);
  assert.deepEqual(F.buscar('montan'), ['Montaña', 'Montaña rusa']);
  assert.deepEqual(F.buscar('la jir'), ['Jirafa']);
  assert.deepEqual(F.buscar('nieve'), ['Muñeco de nieve']);
  assert.deepEqual([F.buscar(''), F.buscar('xyz')], [[], []]);
  assert.deepEqual([F.exacta(' un AVION '), F.exacta('avio'), F.exacta('')], ['Avión', '', '']);
});

test('por equipos: todos la misma palabra, a la vez, y el último siempre adivina', () => {
  for (const [n, pasos] of [[2, 'df'], [3, 'dcf'], [4, 'dfdf'], [5, 'dcfdf'], [6, 'dfdfdf']]) {
    const P = equipos(2, [n, 2]);
    assert.ok(J.empezar(P, 0, azar));
    assert.equal(P.fase, 'equipos');
    const w = P.ronda.frase, a = turnoDe(P, 0), b = turnoDe(P, 1);
    for (const x of [a, b]) { J.listo(P, x.disp, 0); assert.equal(J.vista(P, x.disp, 0).frase, w); }
    assert.ok(!JSON.stringify(J.vista(P, null, 0)).includes(`"${w}"`));
    let hecho = '';
    while (!P.ronda.equipos[0].hecha) hecho += pasa(P, 0, w);
    assert.equal(hecho, pasos);
    assert.equal(P.fase, 'equipos'); // falta el otro equipo
    pasa(P, 1, w); pasa(P, 1, F.PALABRAS.find(x => x !== w));
    assert.equal(P.fase, 'comparar');
    while (!J.vista(P, null, 0).todo) { assert.equal(J.vista(P, null, 0).tabla, undefined); J.siguiente(P, 0); }
    const v = J.vista(P, null, 0);
    assert.deepEqual(v.equipos.map(e => e.bien), [true, false]);
    assert.deepEqual(v.tabla, [{ eq: 0, puntos: 1, puesto: 1 }, { eq: 1, puntos: 0, puesto: 2 }]);
    assert.equal(J.dibujos(P).lista.length, v.equipos.flatMap(e => e.cadena).filter(x => x.t === 'd').length);
  }
});

test('por equipos: quien copia mira unos segundos y luego ya no ve el dibujo', () => {
  const P = equipos(2, [3, 2]);
  J.empezar(P, 0, azar);
  pasa(P, 0);
  const { id, disp } = turnoDe(P, 0);
  assert.equal(J.dibujos(P, disp), null);
  J.listo(P, disp, 1000);
  assert.equal(J.dibujos(P, disp).lista.length, 1);
  assert.equal(J.entregar(P, disp, id, D, 1000), false); // aún está mirando
  J.avanzar(P, 1000 + J.T.mirar + 1, aqui);
  const v = J.vista(P, disp, 1000 + J.T.mirar + 1);
  assert.deepEqual([v.turno.estado, v.turno.quedan, v.frase, J.dibujos(P, disp)], ['dibujando', 60000, undefined, null]);
});

test('por equipos: si alguien falta, la cadena se rehace y una respuesta inventada no cuenta', () => {
  const P = equipos(2, [4, 2]);
  J.empezar(P, 0, azar);
  const w = P.ronda.frase;
  pasa(P, 0);
  J.cerrar(P, 0, azar, 0); // se salta a quien iba a adivinar
  assert.equal(turnoDe(P, 0).c.t, 'c');
  pasa(P, 0);
  assert.equal(pasa(P, 0, w), 'f');
  pasa(P, 1);
  J.quitar(P, turnoDe(P, 1).disp, 0); // el último del otro se va
  assert.equal(P.fase, 'comparar');
  while (!J.vista(P, null, 0).todo) J.siguiente(P, 0);
  assert.deepEqual(J.vista(P, null, 0).equipos.map(e => [e.bien, e.cadena.length]), [[true, 3], [false, 1]]);
  J.siguiente(P, 0); // ya no hay dos equipos de dos
  assert.equal(P.fase, 'fin');
  assert.equal(J.vista(P, null, 0).tabla[0].eq, 0);
  J.siguiente(P, 0); J.aLaSala(P);
  assert.equal(P.fase, 'sala');

  const Q = equipos(2, [2, 2]);
  J.empezar(Q, 0, azar);
  pasa(Q, 0);
  pasa(Q, 0, 'algo que no está');
  assert.deepEqual([Q.ronda.equipos[0].hecha, Q.ronda.equipos[0].saltados.length], [true, 1]);
});

test('por equipos: reparto igualado, el móvil compartido va junto y cada ronda empieza otro', () => {
  const P = J.nueva();
  J.ajustar(P, 'modo', 'equipos');
  J.unir(P, 'A', [{ nombre: 'Ana' }, { nombre: 'Leo' }]);
  J.unir(P, 'B', [{ nombre: 'Eva' }]);
  assert.equal(J.empezar(P, 0, azar), false); // tres para dos equipos
  assert.deepEqual(J.vista(P, null, 0).cortos, [1]);
  J.unir(P, 'C', [{ nombre: 'Pau' }]);
  const eqs = () => P.jugadores.map(j => j.eq).join('');
  assert.equal(eqs(), '0011');
  J.cambiarEquipo(P, 'B', 0);
  assert.equal(eqs(), '0001');
  for (let i = 0; i < 20; i++) { J.repartir(P, Math.random); assert.ok(['0011', '1100'].includes(eqs()), eqs()); assert.deepEqual(P.jugadores.map(j => j.nombre), ['Ana', 'Leo', 'Eva', 'Pau']); }
  J.ajustar(P, 'rondas', 2);
  assert.ok(J.empezar(P, 0, azar));
  assert.equal(J.cambiarEquipo(P, 'B', 0), false);
  const empieza = P.ronda.equipos.map(c => c.orden[0]);
  for (const k of [0, 1]) { pasa(P, k); pasa(P, k, P.ronda.frase); }
  J.unir(P, 'D', [{ nombre: 'Noa' }]); // llega tarde: entra en la siguiente
  while (P.fase === 'comparar') J.siguiente(P, 0, azar);
  assert.equal(P.ronda.n, 2);
  assert.ok(P.ronda.equipos.every((c, k) => c.orden[0] !== empieza[k]));
  assert.equal(P.ronda.equipos.flatMap(c => c.orden).length, 5);
});

test('una partida guardada por la versión anterior sigue', () => {
  const P = mesa({ modo: 'telefono' });
  J.empezar(P, 0, azar);
  delete P.ajustes.equipos; delete P.ronda.t; P.jugadores.forEach(j => delete j.eq);
  J.recuperar(P);
  jugarTurno(P, D);
  assert.equal(J.vista(P, null, 0).toca.t, 'f');
});
