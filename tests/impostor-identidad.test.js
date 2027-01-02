/* Los puntos siguen al jugador: cambios de nombre, reconexiones, salidas y gente nueva. */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../impostor/js/estado.js');
const N = require('../impostor/js/red.js');
const ST = require('../impostor/js/stats.js');

const av = { cara: 'redonda' }, U = { ana: 'fanaanaana1', bea: 'fbeabeabea1', cai: 'fcaicaicai1', nueva: 'fnuevanueva' };
const ficha = (k, u, nombre) => [{ k, u, nombre, avatar: av }];
const fuente = { siguiente: () => ({ categoria: 'x', palabra: 'Sol', pista: 'Luz' }) };
const entra = (P, disp, l, o) => N.unir(P, disp, l, o).P;
const idDe = (P, u) => P.jugadores.find(j => j.u === u)?.id;
const mesa = () => entra(entra(entra(E.nueva(['x']), 'dA', ficha('1', U.ana, 'Ana')), 'dB', ficha('1', U.bea, 'Bea')), 'dC', ficha('1', U.cai, 'Cai'));
/* Una ronda en la que todos votan al impostor y falla la palabra. */
function jugar(P) {
  P = E.empezarRonda(P, { fuente });
  P.jugadores.forEach(j => { P = E.visto(P, j.id, 0); });
  while (P.ronda.fase !== 'votacion') P = P.ronda.fase === 'debate' ? E.aVotar(P, 0) : E.hecho(P, 0);
  const imp = P.ronda.impostores[0];
  P.jugadores.forEach(j => { P = E.votar(P, j.id, j.id === imp ? null : imp); });
  return E.acierto(E.seguir(E.cerrarVotacion(P), 0), false, 0);
}
const puntos = P => Object.fromEntries(ST.clasificar(P.historial, P.jugadores).map(j => [j.id, j.puntos]));

test('cambiar de nombre no quita los puntos', () => {
  let P = jugar(jugar(mesa()));
  const antes = puntos(P);
  P = entra(P, 'dA', ficha('1', U.ana, 'Anita'));
  assert.deepEqual(puntos(P), antes);
  assert.ok(Object.values(antes).some(x => x > 0));
});

test('quien sale y vuelve recupera su sitio y sus puntos, aunque cambie de sesión y de nombre', () => {
  let P = jugar(jugar(mesa()));
  const antes = puntos(P), a = idDe(P, U.ana);
  P = N.quitarDispositivo(P, 'dA');
  assert.equal(P.jugadores.length, 2);
  P = entra(P, 'dOtra', ficha('3', U.ana, 'Anabel'));
  assert.equal(idDe(P, U.ana), a);
  assert.deepEqual(puntos(P), antes);
});

test('quien vuelve sin su ficha los recupera por el nombre; si ese nombre sigue en la mesa, no', () => {
  let P = jugar(mesa());
  const a = idDe(P, U.ana);
  P = entra(N.quitarDispositivo(P, 'dA'), 'dNuevo', ficha('1', U.nueva, 'ana'));
  assert.equal(idDe(P, U.nueva), a);
  P = entra(P, 'dD', ficha('1', 'fotraotra12', 'Bea'));
  assert.equal(P.jugadores.find(j => j.disp === 'dD').nombre, 'Bea 2');
  assert.equal(puntos(P)[idDe(P, 'fotraotra12')], 0);
});

test('una persona nueva nunca hereda el id ni los puntos de quien se fue', () => {
  let P = jugar(mesa());
  const c = idDe(P, U.cai);
  P = entra(N.quitarDispositivo(P, 'dC'), 'dN', ficha('1', U.nueva, 'Dani'));
  assert.notEqual(idDe(P, U.nueva), c);
  assert.equal(puntos(P)[idDe(P, U.nueva)], 0);
  // También en el mismo móvil: se quita una ficha y se hace otra con el mismo número.
  const b = idDe(P, U.bea);
  P = entra(P, 'dB', ficha('1', 'feva1eva1eva', 'Eva'));
  assert.notEqual(P.jugadores.find(j => j.disp === 'dB').id, b);
});

test('a mitad de ronda se vuelve desde otra sesión, pero no se le quita el sitio a quien sigue conectado', () => {
  const P = E.empezarRonda(mesa(), { fuente }), a = idDe(P, U.ana);
  const res = N.unir(P, 'dOtra', ficha('1', U.ana, 'Ana'));
  assert.equal(res.espera, false);
  assert.deepEqual(res.tuyos, { 1: a });
  assert.deepEqual(Object.keys(N.papeles(res.P, 'dOtra').jugadores), [a]);
  const no = N.unir(P, 'dOtra', ficha('1', U.ana, 'Ana'), { conectado: d => d === 'dA' });
  assert.equal(no.P, P);
  assert.equal(no.espera, true);
  const entre = N.unir(mesa(), 'dOtra', ficha('1', U.ana, 'Ana'), { conectado: d => d === 'dA' }).P;
  assert.deepEqual(entre.jugadores.map(j => j.nombre), ['Ana', 'Bea', 'Cai', 'Ana 2']);
  assert.equal(entre.jugadores.filter(j => j.u === U.ana).length, 1);
});

test('partidas de antes, sin identificador: lo toman al volver y siguen siendo los mismos', () => {
  let P = entra(E.nueva(['x']), 'dA', [{ k: '1', nombre: 'Ana', avatar: av }]);
  const a = P.jugadores[0].id;
  P = entra(P, 'dA', ficha('1', U.ana, 'Ana'));
  assert.equal(idDe(P, U.ana), a);
});

test('el identificador no se cuenta a los demás', () => {
  assert.ok(!JSON.stringify(N.publico(jugar(mesa()))).includes(U.ana));
});
