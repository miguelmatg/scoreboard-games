const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../impostor/js/estado.js');
const S = require('../impostor/js/stats.js');
const W = require('../impostor/js/words.js');
const F = require('../impostor/js/fuente-palabras.js');

const semilla = s => () => {
  s |= 0; s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const fuente = F.crear(W);

function partida(nombres, ajustes = {}) {
  let P = E.nueva(Object.keys(W.categorias));
  for (const nombre of nombres) P.jugadores.push({ id: E.nuevoId(P), nombre, avatar: null });
  P.ajustes = { ...P.ajustes, ...ajustes };
  return P;
}
/* Reparto y vueltas de palabras completos hasta el debate. */
function hastaDebate(P, ahora = 0) {
  for (const j of P.jugadores) P = E.visto(P, j.id, ahora);
  assert.equal(P.ronda.fase, 'palabras');
  while (P.ronda.fase === 'palabras') P = E.hecho(P, ahora);
  assert.equal(P.ronda.fase, 'debate');
  return P;
}
/* Todos votan a `a` (y `a` vota a otro cualquiera). */
function votarA(P, a) {
  P = E.aVotar(P, 0);
  let v;
  while ((v = E.siguienteVotante(P))) P = E.votar(P, v, v === a ? E.vivos(P).find(x => x !== a) : a);
  return E.cerrarVotacion(P);
}

test('ronda completa con un impostor: le pillan y ganan los inocentes', () => {
  let P = partida(['Ana', 'Luis', 'Sara', 'Iker'], { adivinar: 'nunca' });
  P = E.empezarRonda(P, { fuente, azar: semilla(1) });
  assert.equal(P.ronda.fase, 'reparto');
  assert.equal(P.ronda.impostores.length, 1);
  assert.ok(!P.ronda.impostores.includes(P.ronda.orden[0]));
  P = hastaDebate(P);
  P = votarA(P, P.ronda.impostores[0]);
  assert.equal(P.ronda.fase, 'revelacion');
  assert.equal(E.ultima(P.ronda).eraImpostor, true);
  P = E.seguir(P, 0);
  assert.equal(P.ronda.fase, 'fin');
  assert.equal(P.ronda.ganador, 'inocentes');
  assert.equal(P.historial.length, 1);
  assert.equal(E.enCurso(P), false);
});

test('vueltas: con 2 vueltas cada jugador habla dos veces antes del debate', () => {
  let P = partida(['A', 'B', 'C'], { vueltas: 2 });
  P = E.empezarRonda(P, { fuente, azar: semilla(2) });
  for (const j of P.jugadores) P = E.visto(P, j.id, 0);
  let turnos = 0;
  while (P.ronda.fase === 'palabras') { P = E.hecho(P, 0); turnos++; }
  assert.equal(turnos, 6);
});

test('temporizadores: finFase según los ajustes, y null si no hay límite', () => {
  let P = partida(['A', 'B', 'C'], { tiempoPalabra: 30, tiempoDebate: 0 });
  P = E.empezarRonda(P, { fuente, azar: semilla(3) });
  for (const j of P.jugadores) P = E.visto(P, j.id, 1000);
  assert.equal(P.ronda.finFase, 31000);
  while (P.ronda.fase === 'palabras') P = E.hecho(P, 5000);
  assert.equal(P.ronda.finFase, null);
});

test('empate en la votación: gana el impostor', () => {
  let P = partida(['A', 'B', 'C', 'D']);
  P = E.empezarRonda(P, { fuente, azar: semilla(4) });
  P = hastaDebate(P);
  P = E.aVotar(P, 0);
  const [a, b, c, d] = E.vivos(P);
  P = E.votar(P, a, b); P = E.votar(P, b, a); P = E.votar(P, c, a); P = E.votar(P, d, b);
  P = E.cerrarVotacion(P);
  assert.equal(E.ultima(P.ronda).empate, true);
  assert.equal(E.seguir(P, 0).ronda.ganador, 'impostores');
});

test('votos no válidos se ignoran y quien no vota se abstiene', () => {
  let P = partida(['A', 'B', 'C']);
  P = E.empezarRonda(P, { fuente, azar: semilla(5) });
  P = E.aVotar(hastaDebate(P), 0);
  const [a, b] = E.vivos(P);
  assert.equal(E.votar(P, a, a), P);
  P = E.votar(P, a, b);
  assert.equal(E.votar(P, a, 'j3'), P);
  P = E.cerrarVotacion(P);
  assert.equal(E.ultima(P.ronda).votos.j3, null);
});

test('última oportunidad: si acierta, gana el impostor y cuenta en estadísticas', () => {
  let P = partida(['Ana', 'Luis', 'Sara', 'Iker'], { adivinar: 'pillado' });
  P = E.empezarRonda(P, { fuente, azar: semilla(6) });
  const imp = P.ronda.impostores[0];
  P = votarA(hastaDebate(P), imp);
  P = E.seguir(P, 0);
  assert.equal(P.ronda.fase, 'oportunidad');
  P = E.acierto(P, true, 0);
  assert.equal(P.ronda.ganador, 'impostores');
  const st = S.calcular(P.historial);
  const nombre = P.jugadores.find(j => j.id === imp).nombre;
  assert.deepEqual(st.rankings.palabrasAcertadas.map(j => j.nombre), [nombre]);
  assert.equal(st.rankings.ganaImpostor[0].nombre, nombre);
});

test('dos impostores por eliminación: se juega hasta que caen los dos', () => {
  let P = partida(['A', 'B', 'C', 'D', 'E', 'F'], { impostores: 2, adivinar: 'nunca' });
  P = E.empezarRonda(P, { fuente, azar: semilla(7) });
  const [i1, i2] = P.ronda.impostores;
  P = votarA(hastaDebate(P), i1);
  assert.equal(E.ultima(P.ronda).resultado, 'sigue');
  P = E.seguir(P, 0);
  assert.equal(P.ronda.fase, 'palabras');
  assert.ok(!P.ronda.orden.includes(i1));
  // Empieza cualquiera de los que siguen, impostores incluidos (ver ordenTurnos).
  assert.equal(P.ronda.orden.length, 5);
  while (P.ronda.fase === 'palabras') P = E.hecho(P, 0);
  P = votarA(P, i2);
  P = E.seguir(P, 0);
  assert.equal(P.ronda.ganador, 'inocentes');
  assert.equal(P.historial[0].acusaciones.length, 2);
});

test('dos impostores: si se elimina a inocentes hasta igualar, ganan los impostores', () => {
  let P = partida(['A', 'B', 'C', 'D', 'E'], { impostores: 2, adivinar: 'nunca' });
  P = E.empezarRonda(P, { fuente, azar: semilla(8) });
  const inocente = P.jugadores.map(j => j.id).find(id => !P.ronda.impostores.includes(id));
  P = votarA(hastaDebate(P), inocente);
  assert.equal(E.seguir(P, 0).ronda.ganador, 'impostores');
});

test('rondas seguidas: no se repite la palabra y los números de ronda suben', () => {
  let P = partida(['A', 'B', 'C']), palabras = new Set();
  for (let i = 0; i < 5; i++) {
    P = E.empezarRonda(P, { fuente, azar: semilla(20 + i) });
    assert.equal(P.ronda.n, i + 1);
    palabras.add(P.ronda.palabra);
    P = votarA(hastaDebate(P), P.ronda.impostores[0]);
    P = E.seguir(P, 0);
    if (P.ronda.fase === 'oportunidad') P = E.acierto(P, false, 0);
  }
  assert.equal(palabras.size, 5);
  const st = S.calcular(P.historial);
  assert.equal(st.rondas, 5);
  assert.equal(st.inocentes, 5);
  assert.equal(st.rankings.impostor.reduce((n, j) => n + j.impostor, 0), 5);
});

test('estadísticas: juntan por nombre y ordenan de más a menos', () => {
  const r = (imp, ganador, votos = {}) => ({ jugadores: [{ id: 'j1', nombre: 'Ana' }, { id: 'j2', nombre: 'Luis' }, { id: 'j3', nombre: 'Sara' }], impostores: [imp], acusaciones: [{ votos }], ganador, acerto: null });
  const st = S.calcular([
    r('j1', 'impostores'), r('j1', 'inocentes', { j2: 'j1', j3: 'j1' }), r('j2', 'impostores', { j1: 'j3' }),
    { ...r('j3', 'inocentes', { x: 'j3' }), jugadores: [{ id: 'x', nombre: 'ana' }, { id: 'j2', nombre: 'Luis' }, { id: 'j3', nombre: 'Sara' }] },
  ]);
  assert.equal(st.impostores, 2);
  assert.equal(st.inocentes, 2);
  assert.deepEqual(st.rankings.impostor.map(j => [j.nombre, j.impostor]), [['Ana', 2], ['Luis', 1], ['Sara', 1]]);
  assert.deepEqual(st.rankings.ganaImpostor.map(j => j.nombre), ['Ana', 'Luis']);
  assert.deepEqual(st.rankings.ganaInocente.map(j => [j.nombre, j.ganaInocente]), [['Luis', 2], ['Ana', 1], ['Sara', 1]]);
  assert.deepEqual(st.rankings.votosAcertados.map(j => [j.nombre, j.votosAcertados]), [['Ana', 1], ['Luis', 1], ['Sara', 1]]);
});

test('seguir: si acusáis a un inocente sale de la rueda y se sigue con la misma palabra', () => {
  let P = partida(['A', 'B', 'C', 'D', 'E'], { adivinar: 'nunca' });
  P = E.empezarRonda(P, { fuente, azar: semilla(30) });
  const palabra = P.ronda.palabra, imp = P.ronda.impostores[0];
  const inocentes = P.jugadores.map(j => j.id).filter(id => id !== imp);
  P = votarA(hastaDebate(P), inocentes[0]);
  assert.equal(E.ultima(P.ronda).resultado, 'sigue');
  P = E.seguir(P, 0);
  assert.equal(P.ronda.fase, 'palabras');
  assert.equal(P.ronda.palabra, palabra);
  assert.ok(!P.ronda.orden.includes(inocentes[0]));
  while (P.ronda.fase === 'palabras') P = E.hecho(P, 0);
  P = votarA(P, inocentes[1]); // quedan 3: 1 impostor y 2 inocentes, sigue
  P = E.seguir(P, 0);
  while (P.ronda.fase === 'palabras') P = E.hecho(P, 0);
  P = votarA(P, inocentes[2]); // 1 contra 1: gana el impostor
  assert.equal(E.seguir(P, 0).ronda.ganador, 'impostores');
  // Sin seguir, el primer inocente acusado da la victoria al impostor.
  let Q = partida(['A', 'B', 'C', 'D', 'E'], { adivinar: 'nunca', seguir: false });
  Q = E.empezarRonda(Q, { fuente, azar: semilla(30) });
  Q = votarA(hastaDebate(Q), inocentes[0]);
  assert.equal(E.seguir(Q, 0).ronda.ganador, 'impostores');
});

test('adivinar en su turno o en cualquier momento; si falla, pierde', () => {
  let P = partida(['A', 'B', 'C', 'D'], { adivinar: 'turno' });
  P = E.empezarRonda(P, { fuente, azar: semilla(31) });
  const imp = P.ronda.impostores[0];
  for (const j of P.jugadores) P = E.visto(P, j.id, 0);
  if (P.ronda.orden[0] !== imp) assert.equal(E.puedeAdivinar(P, imp), false); // aún no es su turno
  while (P.ronda.orden[P.ronda.turno] !== imp) P = E.hecho(P, 0);
  assert.equal(E.puedeAdivinar(P, imp), true);
  P = E.adivina(P, imp, 0);
  assert.equal(P.ronda.fase, 'oportunidad');
  assert.equal(E.ultima(P.ronda).adivina, true);
  assert.equal(E.acierto(P, true, 0).ronda.ganador, 'impostores');
  assert.equal(E.acierto(P, false, 0).ronda.ganador, 'inocentes');

  let Q = partida(['A', 'B', 'C', 'D'], { adivinar: 'siempre' });
  Q = E.empezarRonda(Q, { fuente, azar: semilla(32) });
  Q = hastaDebate(Q);
  const ino = Q.jugadores.map(j => j.id).find(id => !Q.ronda.impostores.includes(id));
  Q = E.adivina(Q, ino, 0); // un inocente que dice serlo: sale de la rueda
  assert.equal(Q.ronda.fase, 'revelacion');
  assert.equal(E.ultima(Q.ronda).eraImpostor, false);
  assert.equal(E.seguir(Q, 0).ronda.fase, 'palabras');

  let N = partida(['A', 'B', 'C'], { adivinar: 'pillado' });
  N = hastaDebate(E.empezarRonda(N, { fuente, azar: semilla(33) }));
  assert.equal(E.puedeAdivinar(N, N.ronda.impostores[0]), false);
  assert.equal(E.adivina(N, N.ronda.impostores[0], 0), N);
});

test('partidas guardadas con ultimaOportunidad: se respetan', () => {
  assert.equal(E.cuando({ ultimaOportunidad: false }), 'nunca');
  assert.equal(E.cuando({ ultimaOportunidad: true }), 'pillado');
  assert.equal(E.cuando({ adivinar: 'siempre', ultimaOportunidad: false }), 'siempre');
});

test('sentido: al revés, los turnos siguen la mesa en el otro sentido', () => {
  const nombres = ['Ana', 'Luis', 'Sara', 'Iker', 'Eva'];
  for (let s = 1; s < 6; s++) {
    const a = E.empezarRonda(partida(nombres), { fuente, azar: semilla(s) }).ronda.orden;
    const b = E.empezarRonda(partida(nombres, { sentido: -1 }), { fuente, azar: semilla(s) }).ronda.orden;
    const sig = (o, i) => o[(i + 1) % o.length];
    // En un sentido, después de jX va jX+1; en el otro, jX-1.
    const ids = partida(nombres).jugadores.map(j => j.id);
    for (let i = 0; i < a.length; i++) assert.equal(ids.indexOf(sig(a, i)), (ids.indexOf(a[i]) + 1) % 5);
    for (let i = 0; i < b.length; i++) assert.equal(ids.indexOf(sig(b, i)), (ids.indexOf(b[i]) + 4) % 5);
  }
});

test('sin turnos: un solo «hecho» pasa al debate y no hay reloj de palabra', () => {
  let P = partida(['Ana', 'Luis', 'Sara', 'Iker'], { turnos: false, vueltas: 2, tiempoPalabra: 30, adivinar: 'turno' });
  P = E.empezarRonda(P, { fuente, azar: semilla(3) });
  for (const j of P.jugadores) P = E.visto(P, j.id, 0);
  assert.equal(P.ronda.fase, 'palabras');
  assert.equal(P.ronda.finFase, null);
  // Con «en su turno» y sin turnos, cualquiera puede descubrirse mientras se dicen las palabras.
  assert.ok(P.jugadores.every(j => E.puedeAdivinar(P, j.id)));
  P = E.hecho(P, 0);
  assert.equal(P.ronda.fase, 'debate');
});
