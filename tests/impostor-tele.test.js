const test = require('node:test');
const assert = require('node:assert');
const T = require('../impostor/js/tele.js');
const A = require('../impostor/js/avatar.js');
const E = require('../impostor/js/estado.js');
const ST = require('../impostor/js/stats.js');
const N = require('../impostor/js/red.js');

const esc = s => String(s).replace(/</g, '&lt;');
const TELE = T.crear({ A, E, ST, esc, plural: (n, a, b) => (n === 1 ? a : b), qr: t => `[${t}]`, conectado: () => true });
const partida = (n, ajustes = {}) => {
  const P = E.nueva(['comida']);
  P.jugadores = Array.from({ length: n }, (_, i) => ({ id: `j${i + 1}`, nombre: `Nombre${i + 1}`, avatar: A.azar(), disp: null }));
  Object.assign(P.ajustes, ajustes);
  return E.empezarRonda(P, { fuente: { siguiente: () => ({ categoria: 'comida', palabra: 'Gazpacho', pista: 'Verano' }) } });
};
const avanzar = (P, fase) => {
  P.jugadores.forEach(j => { P = E.visto(P, j.id, 0); });
  while (P.ronda.fase !== fase) P = P.ronda.fase === 'debate' ? E.aVotar(P, 0) : E.hecho(P, 0);
  return P;
};

test('las caras caben en su hueco, de 1 a 12', () => {
  for (const [w, h] of [[164, 68], [116, 70], [64, 74], [90, 84]]) for (let n = 1; n <= (w === 64 ? 10 : 12); n++) { // en el de 64 van los impostores: 10 como mucho
    const { l, col } = T.reparto(n, w, h);
    assert.ok(l > 12, `${n} caras de ${l} en ${w} × ${h}`);
    assert.ok((l + 3) * col <= w + 0.1 && (l * 1.27 + 3) * Math.ceil(n / col) <= h + 0.1);
  }
  assert.strictEqual(T.reparto(7, 164, 68).col, 4); // 4 y 3, no 6 y 1
});

test('un nombre largo se hace más pequeño y uno corto no pasa del máximo', () => {
  assert.strictEqual(+T.letra('Ana', 96, 30), 30);
  assert.ok(+T.letra('Maricarmen', 50, 30) < 11);
  assert.ok(+T.letra('WWWWWW', 50, 30) < +T.letra('AAAAAA', 50, 30));
});

test('la tele no dice la palabra hasta el final', () => {
  const ver = (P, p) => TELE[p](N.publico(P), { animar: false });
  let P = partida(5);
  assert.ok(!ver(P, 'reparto').includes('Gazpacho'));
  P = avanzar(P, 'votacion');
  const imp = P.ronda.impostores[0];
  P.jugadores.forEach(j => { P = E.votar(P, j.id, j.id === imp ? null : imp); });
  P = E.cerrarVotacion(P);
  const rev = ver(P, 'revelacion');
  assert.ok(rev.includes('Impostor<') && !rev.includes('Gazpacho'));
  P = E.seguir(P, 0);
  assert.ok(!ver(P, 'oportunidad').includes('Gazpacho'));
  P = E.acierto(P, false, 0);
  assert.ok(ver(P, 'fin').includes('Gazpacho') && ver(P, 'fin').includes('Ganan los inocentes'));
});

test('en la votación solo se marca quién ha votado', () => {
  let P = avanzar(partida(4), 'votacion');
  P = E.votar(P, 'j1', 'j3');
  const html = TELE.votacion(N.publico(P), {});
  assert.strictEqual(html.match(/tv-cara si/g).length, 1);
  assert.ok(html.includes('1 de 4 ha votado'));
});

test('la clasificación de la tele lleva a todos, con los puntos y la última ronda', () => {
  let P = avanzar(partida(12), 'votacion');
  const imp = P.ronda.impostores[0];
  P.jugadores.forEach(j => { P = E.votar(P, j.id, j.id === imp ? null : imp); });
  P = E.acierto(E.seguir(E.cerrarVotacion(P), 0), false, 0);
  const html = TELE.clasificacion(N.publico(P));
  assert.strictEqual(html.match(/scope="row"/g).length, 12);
  assert.strictEqual(html.match(/<b>3<\/b><small>\+3/g).length, 11);
});

test('si el impostor se va con el resultado en pantalla, se sigue viendo quién era', () => {
  let P = avanzar(partida(5), 'votacion');
  const imp = P.ronda.impostores[0], nombre = P.jugadores.find(j => j.id === imp).nombre;
  P.jugadores.forEach(j => { P = E.votar(P, j.id, j.id === imp ? null : imp); });
  P = E.acierto(E.seguir(E.cerrarVotacion(P), 0), false, 0);
  P = { ...P, jugadores: P.jugadores.filter(j => j.id !== imp) };
  assert.ok(TELE.fin(N.publico(P)).includes(`<b>${nombre}</b>`));
  assert.ok(!TELE.clasificacion(N.publico(P)).includes(nombre));
});
