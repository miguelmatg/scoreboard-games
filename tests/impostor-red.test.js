/* Partida del Impostor entre varios móviles: secretos, papeles y lo que se acepta de cada móvil. */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../impostor/js/estado.js');
const N = require('../impostor/js/red.js');
const W = require('../impostor/js/words.js');
const F = require('../impostor/js/fuente-palabras.js');

const fuente = F.crear(W);
const av = { cara: 'redonda' };
let semillaN = 7;
const azar = () => { semillaN = (semillaN * 16807) % 2147483647; return semillaN / 2147483647; };

/* Ana y Luis en el móvil del anfitrión; Sara en el suyo (m-sara); Iker y Leo comparten m-iker. */
function partida() {
  let P = E.nueva(Object.keys(W.categorias));
  for (const nombre of ['Ana', 'Luis']) P.jugadores.push({ id: E.nuevoId(P), nombre, avatar: av });
  P = N.unir(P, 'm-sara', [{ k: '1', nombre: 'Sara', avatar: av }]).P;
  P = N.unir(P, 'm-iker', [{ k: '1', nombre: 'Iker', avatar: av }, { k: '2', nombre: 'Leo', avatar: av }]).P;
  return P;
}
const id = (P, nombre) => P.jugadores.find(j => j.nombre === nombre).id;

test('unir: cada móvil trae sus jugadores y se reconocen al volver', () => {
  let P = partida();
  assert.deepEqual(P.jugadores.map(j => [j.nombre, j.disp ?? null, j.k ?? null]), [
    ['Ana', null, null], ['Luis', null, null], ['Sara', 'm-sara', '1'], ['Iker', 'm-iker', '1'], ['Leo', 'm-iker', '2'],
  ]);
  // Vuelve el móvil de Iker: mismos ids, cambia un nombre y se va Leo.
  const antes = id(P, 'Iker');
  const res = N.unir(P, 'm-iker', [{ k: '1', nombre: 'Iker G', avatar: av }]);
  assert.deepEqual(res.tuyos, { 1: antes });
  assert.equal(res.P.jugadores.length, 4);
  assert.equal(res.P.jugadores.find(j => j.id === antes).nombre, 'Iker G');
});

test('unir: nombres repetidos, datos raros y máximo de jugadores', () => {
  let P = partida();
  P = N.unir(P, 'm-otra', [{ k: '1', nombre: 'ana', avatar: av }, { k: '1', nombre: 'Dup', avatar: av }, { k: '', nombre: 'X', avatar: av }, { k: '3', nombre: '  ', avatar: av }, { k: '4', nombre: 'Sin', avatar: null }]).P;
  assert.deepEqual(P.jugadores.filter(j => j.disp === 'm-otra').map(j => j.nombre), ['ana 2']);
  const doce = Array.from({ length: 8 }, (_, i) => ({ k: String(i), nombre: `J${i}`, avatar: av }));
  const res = N.unir(P, 'm-lleno', doce);
  assert.equal(res.lleno, true);
  assert.equal(res.P, P);
  assert.equal(N.unir(P, 'm-lleno', doce.slice(0, 6)).P.jugadores.length, 12);
});

test('unir con la ronda en marcha: no se toca la partida y los nuevos esperan', () => {
  let P = E.empezarRonda(partida(), { fuente, azar });
  const res = N.unir(P, 'm-iker', [{ k: '1', nombre: 'Iker', avatar: av }, { k: '2', nombre: 'Leo', avatar: av }, { k: '3', nombre: 'Nuevo', avatar: av }]);
  assert.equal(res.P, P);
  assert.equal(res.espera, true);
  assert.deepEqual(Object.keys(res.tuyos), ['1', '2']);
  assert.equal(N.unir(P, 'm-sara', [{ k: '1', nombre: 'Sara', avatar: av }]).espera, false);
  assert.equal(N.quitarDispositivo(P, 'm-sara'), P);
  assert.equal(N.quitarDispositivo(E.nueva([]), 'x').jugadores.length, 0);
});

test('publico: no cuenta la palabra, los impostores ni los votos hasta el final', () => {
  let P = partida();
  P.ajustes.seguir = false; // un solo acusado y se acaba
  P = E.empezarRonda(P, { fuente, azar });
  const txt = JSON.stringify(N.publico(P));
  assert.ok(!txt.includes(JSON.stringify(P.ronda.palabra)));
  assert.ok(!txt.includes(JSON.stringify(P.ronda.pista)));
  const pub = N.publico(P);
  assert.deepEqual(pub.ronda.impostores, []);
  assert.equal(pub.ronda.categoria, null);
  for (const j of P.jugadores) P = E.visto(P, j.id, 0);
  while (P.ronda.fase === 'palabras') P = E.hecho(P, 0);
  P = E.aVotar(P, 0);
  P = E.votar(P, id(P, 'Ana'), id(P, 'Sara'));
  assert.deepEqual(N.publico(P).ronda.votos, { [id(P, 'Ana')]: true });
  assert.equal(E.siguienteVotante(N.publico(P)), E.siguienteVotante(P));
  let v;
  while ((v = E.siguienteVotante(P))) P = E.votar(P, v, null);
  P = E.cerrarVotacion(P);
  while (P.ronda.fase !== 'fin') P = P.ronda.fase === 'oportunidad' ? E.acierto(P, false, 0) : P.ronda.fase === 'revelacion' ? E.seguir(P, 0, azar) : P;
  const fin = N.publico(P).ronda;
  assert.equal(fin.palabra, P.ronda.palabra);
  assert.deepEqual(fin.impostores, P.ronda.impostores);
});

test('papeles: cada móvil recibe solo los de sus jugadores', () => {
  const P = E.empezarRonda(partida(), { fuente, azar });
  const pa = N.papeles(P, 'm-iker');
  assert.deepEqual(Object.keys(pa.jugadores).sort(), [id(P, 'Iker'), id(P, 'Leo')].sort());
  for (const [jid, p] of Object.entries(pa.jugadores)) {
    if (P.ronda.impostores.includes(jid)) { assert.equal(p.impostor, true); assert.equal(p.palabra, undefined); assert.equal(p.categoria, P.ronda.categoria); }
    else assert.deepEqual(p, { impostor: false, categoria: P.ronda.categoria, palabra: P.ronda.palabra });
  }
  const sinPista = { ...P, ajustes: { ...P.ajustes, pista: false } };
  const imp = P.ronda.impostores[0];
  assert.equal(N.papelDe(sinPista, imp).pista, null);
  assert.equal(N.papeles(E.nueva([]), 'x'), null);
});

test('aplicar: solo lo que toca y de jugadores de ese móvil', () => {
  let P = E.empezarRonda(partida(), { fuente, azar });
  const sara = id(P, 'Sara'), ana = id(P, 'Ana');
  assert.equal(N.aplicar(P, 'm-iker', { t: 'visto', jugador: sara }, 0), P); // Sara no es de ese móvil
  assert.equal(N.aplicar(P, 'm-sara', { t: 'hecho', jugador: sara }, 0), P); // no es la fase
  P = N.aplicar(P, 'm-sara', { t: 'visto', jugador: sara }, 0);
  assert.deepEqual(P.ronda.vistos, [sara]);
  for (const j of P.jugadores) if (!j.disp) P = E.visto(P, j.id, 0);
  for (const j of P.jugadores) if (j.disp) P = N.aplicar(P, j.disp, { t: 'visto', jugador: j.id }, 0);
  assert.equal(P.ronda.fase, 'palabras');
  // Hecho solo en su turno.
  const turno = P.ronda.orden[P.ronda.turno], dueno = P.jugadores.find(j => j.id === turno).disp;
  const otro = P.jugadores.find(j => j.disp && j.id !== turno);
  assert.equal(N.aplicar(P, otro.disp, { t: 'hecho', jugador: otro.id }, 0), P);
  if (dueno) assert.equal(N.aplicar(P, dueno, { t: 'hecho', jugador: turno }, 0).ronda.turno, 1);
  while (P.ronda.fase === 'palabras') P = E.hecho(P, 0);
  P = E.aVotar(P, 0);
  P = N.aplicar(P, 'm-sara', { t: 'voto', jugador: sara, a: ana }, 0);
  assert.equal(P.ronda.votos[sara], ana);
  assert.equal(N.aplicar(P, 'm-sara', { t: 'voto', jugador: sara, a: null }, 0), P); // ya votó
  assert.equal(N.aplicar(P, 'm-iker', { t: 'voto', jugador: id(P, 'Iker'), a: 42 }, 0), P);
  assert.equal(N.aplicar(P, 'm-iker', null, 0), P);
});

test('papel sin categoría para el impostor y adivinar desde su móvil', () => {
  let P = partida();
  P.ajustes = { ...P.ajustes, categoria: false, adivinar: 'siempre' };
  P = E.empezarRonda(P, { fuente, azar });
  const imp = P.ronda.impostores[0];
  assert.equal(N.papelDe(P, imp).categoria, null);
  const ino = P.jugadores.find(j => !P.ronda.impostores.includes(j.id));
  assert.equal(N.papelDe(P, ino.id).categoria, P.ronda.categoria);
  for (const j of P.jugadores) P = E.visto(P, j.id, 0);
  const remoto = P.jugadores.find(j => j.disp);
  const otro = P.jugadores.find(j => j.disp && j.disp !== remoto.disp);
  assert.equal(N.aplicar(P, otro.disp, { t: 'adivina', jugador: remoto.id }, 0), P);
  assert.notEqual(N.aplicar(P, remoto.disp, { t: 'adivina', jugador: remoto.id }, 0).ronda.fase, 'palabras');
});

test('claveHistorial: cambia al acabar una ronda o vaciar la partida, no con cada jugada', () => {
  const P = E.empezarRonda(partida(), { fuente, azar }), antes = N.claveHistorial(P);
  const jugada = E.visto(P, P.jugadores[0].id, 0);
  assert.notEqual(jugada, P);
  assert.equal(N.claveHistorial(jugada), antes);
  const con = h => N.claveHistorial({ historial: h });
  assert.notEqual(con([{ palabra: 'sol' }]), con([]));
  assert.notEqual(con([{ palabra: 'sol' }]), con([{ palabra: 'mar' }]));
  assert.notEqual(con([{ palabra: 'sol' }, { palabra: 'sol' }]), con([{ palabra: 'sol' }]));
});
