const test = require('node:test');
const assert = require('node:assert');
require('../alicatado/js/diccionario-datos.js');
const D = require('../alicatado/js/diccionario.js');
const J = require('../alicatado/js/juego.js');

const azar = () => 0.3, si = () => true;
const casilla = (f, c) => f * 15 + c;
/* Pone una palabra desde (f, c); paso 1 en horizontal y 15 en vertical. */
const linea = (p, f, c, paso = 1) => [...p].map((l, k) => ({ i: casilla(f, c) + k * paso, l }));
const vacio = () => Array(225).fill(null);
function con(...lineas) { const t = vacio(); lineas.flat().forEach(f => { t[f.i] = { l: f.l, a: 0 }; }); return t; }
/* Ana (A) y Leo (B); empieza Ana. */
function mesa(n = 2) {
  const P = J.nueva();
  ['Ana', 'Leo', 'Eva', 'Pau'].slice(0, n).forEach((nombre, i) => J.unir(P, 'ABCD'[i], { nombre, a: i }));
  J.empezar(P, azar);
  P.turno = P.jugadores[0].id;
  return P;
}
const atril = (P, disp, l) => { P.atriles[P.jugadores.find(j => j.disp === disp).id] = [...l]; };
const puntos = P => P.jugadores.map(j => j.puntos);

test('diccionario: CH, LL y RR son una ficha y las tildes no cuentan', () => {
  assert.equal(D.fichas('Lluvia'), 'Luvia');
  assert.equal(D.fichas('CHURRO'), 'CuRo');
  assert.equal(D.fichas('pingüino'), 'pinguino');
  assert.equal(D.fichas('año'), 'año');
  assert.equal(D.fichas('kiwi'), '');
  assert.equal(D.escribir('CuRo'), 'CHURRO');
});
test('diccionario: tiene palabras corrientes, plurales, verbos y las añadidas', () => {
  for (const p of ['casa', 'árboles', 'niño', 'churro', 'lluvia', 'pingüino', 'cantábamos', 'comiéramos', 'gatito', 'buenísimo', 'bici']) assert.ok(D.vale(D.fichas(p)), p);
  for (const p of ['', 'a', 'xqz', 'casaz', 'perroo']) assert.ok(!D.vale(D.fichas(p)), p);
  assert.ok(!D.vale('churro'), 'la C y la H sueltas no hacen la CH');
});

test('fichas y tablero: 100 fichas y los premios de siempre', () => {
  assert.equal(J.FICHAS.reduce((s, f) => s + f[1], 0), 100);
  const n = {};
  Object.values(J.PREMIOS).forEach(p => { n[p] = (n[p] || 0) + 1; });
  assert.deepEqual(n, { '3P': 8, '2P': 17, '3L': 12, '2L': 24 });
  assert.equal(J.PREMIOS[J.CENTRO], '2P');
  assert.ok(J.FICHAS.every(([l]) => l === '*' || D.LETRAS.includes(l)));
});

test('jugada: dónde se puede poner', () => {
  const error = (t, p) => J.analizar(t, p).error, t = con(linea('casa', 7, 5));
  assert.equal(error(vacio(), []), 'vacia');
  assert.equal(error(vacio(), linea('casa', 0, 0)), 'centro');
  assert.equal(error(vacio(), linea('a', 7, 7)), 'corta');
  assert.equal(error(t, [{ i: casilla(6, 5), l: 'a' }, { i: casilla(8, 6), l: 'a' }]), 'linea');
  assert.equal(error(t, [{ i: casilla(6, 5), l: 'a' }, { i: casilla(6, 7), l: 'a' }]), 'huecos');
  assert.equal(error(t, linea('sol', 0, 0)), 'suelta');
  assert.equal(error(t, [{ i: casilla(7, 9), l: 's' }]), undefined);
});
test('jugada: el final de una fila no se une al principio de la siguiente', () => {
  const t = con(linea('sol', 7, 7), linea('al', 3, 13));
  assert.equal(J.analizar(t, [{ i: casilla(4, 0), l: 'a' }]).error, 'suelta');
});
test('puntos: la primera palabra cuenta doble por el centro', () => {
  const a = J.analizar(vacio(), linea('casa', 7, 5));
  assert.equal(a.palabras[0].p, 'casa');
  assert.equal(a.puntos, (3 + 1 + 1 + 1) * 2);
});
test('puntos: premios solo la primera vez, cruces y comodín a cero', () => {
  const t = con(linea('casa', 7, 5));
  // CASAS y SOL a la vez: la S está en (7,9)
  const a = J.analizar(t, linea('sol', 7, 9, 15));
  assert.deepEqual(a.palabras.map(x => [x.p, x.puntos]), [['sol', 3 + (J.PREMIOS[casilla(9, 9)] === '3L' ? 2 : 0)], ['casas', 7]]);
  const b = J.analizar(t, [{ i: casilla(7, 9), l: 's', b: true }]);
  assert.equal(b.puntos, 6);
});
test('puntos: usar las siete fichas suma 50', () => {
  const a = J.analizar(vacio(), linea('caminos', 7, 4));
  assert.equal(a.premio, 50);
  // La C cae en (7,4) y la S en (7,10), sin premio; el centro dobla.
  assert.equal(a.puntos, (3 + 1 + 3 + 1 + 1 + 1 + 1) * 2 + 50);
});

test('partida: cada uno roba siete y nadie ve las fichas de otro', () => {
  const P = mesa(3), v = J.vista(P, 'B'), tele = J.vista(P, null);
  assert.equal(P.bolsa.length, 100 - 21);
  assert.equal(v.atril.length, 7);
  assert.equal(tele.atril.length, 0);
  assert.ok(!JSON.stringify(tele).includes('atriles'));
  assert.ok(!('bolsa' in v && Array.isArray(v.bolsa)));
});
test('partida: una palabra buena se fija, suma, roba y pasa el turno', () => {
  const P = mesa();
  atril(P, 'A', 'casaeio');
  const antes = P.bolsa.length;
  assert.ok(J.jugar(P, 'A', linea('casa', 7, 5)));
  assert.deepEqual(puntos(P), [12, 0]);
  assert.equal(P.turno, P.jugadores[1].id);
  assert.equal(P.atriles[P.jugadores[0].id].length, 7);
  assert.equal(P.bolsa.length, antes - 4);
  assert.equal(P.tablero[casilla(7, 5)].l, 'c');
  assert.deepEqual(P.mesa, []);
});
test('partida: una palabra que no existe avisa y no quita el turno; el máster puede aceptarla', () => {
  const P = mesa(), p = linea('casi', 7, 5).map((f, k) => (k === 3 ? { ...f, l: 'z' } : f));
  atril(P, 'A', 'caszeio');
  assert.ok(J.jugar(P, 'A', p));
  assert.deepEqual(P.rechazo.malas, ['casz']);
  assert.equal(P.turno, P.jugadores[0].id);
  assert.equal(P.tablero[casilla(7, 5)], null);
  J.aceptar(P);
  assert.ok(J.jugar(P, 'A', p));
  assert.ok(P.tablero[casilla(7, 5)]);
});
test('partida: no se juega fuera de turno, ni con fichas ajenas, ni encima de otra', () => {
  const P = mesa();
  atril(P, 'A', 'casaeio'); atril(P, 'B', 'casaeio');
  assert.equal(J.jugar(P, 'B', linea('casa', 7, 5), si), false);
  assert.equal(J.jugar(P, 'A', linea('sol', 7, 5), si), false);
  J.jugar(P, 'A', linea('casa', 7, 5));
  assert.equal(J.jugar(P, 'B', linea('casa', 7, 5), si), false);
  J.colocar(P, 'B', [...linea('ca', 7, 5), ...linea('as', 8, 5)]);
  assert.equal(P.mesa.length, 2, 'lo que cae encima de otra ficha no se enseña');
});
test('partida: el comodín se queda con la letra elegida y vale cero', () => {
  const P = mesa();
  atril(P, 'A', 'cas*eio');
  assert.ok(J.jugar(P, 'A', [...linea('cas', 7, 5), { i: casilla(7, 8), l: 'a', b: true }]));
  assert.deepEqual(P.tablero[casilla(7, 8)], { l: 'a', a: 0, b: true });
  assert.equal(puntos(P)[0], 10);
});
test('partida: cambiar fichas gasta el turno y no toca las que devuelve', () => {
  const P = mesa();
  atril(P, 'A', 'xxxaeio'); P.bolsa = [...'llllll'];
  assert.equal(J.cambiar(P, 'A', [...'zz'], azar), false);
  assert.ok(J.cambiar(P, 'A', [...'xxx'], azar));
  assert.deepEqual(P.atriles[P.jugadores[0].id].sort(), [...'aeiolll'].sort());
  assert.equal(P.bolsa.length, 6);
  assert.equal(P.turno, P.jugadores[1].id);
  P.bolsa = ['a'];
  atril(P, 'B', 'xxxaeio');
  assert.equal(J.cambiar(P, 'B', [...'xx'], azar), false, 'no se cambian más de las que quedan');
});
test('final: quien se queda sin fichas suma lo que les queda a los demás', () => {
  const P = mesa(3);
  P.bolsa = [];
  atril(P, 'A', 'casa'); atril(P, 'B', 'z*'); atril(P, 'C', 'ea');
  J.jugar(P, 'A', linea('casa', 7, 5));
  assert.equal(P.fase, 'fin');
  assert.deepEqual(puntos(P), [12 + 12, -10, -2]);
  assert.deepEqual(J.vista(P, null).tabla.map(t => t.puesto), [1, 2, 3]);
});
test('final: si todos pasan dos veces seguidas, cada uno resta lo suyo', () => {
  const P = mesa();
  atril(P, 'A', 'z'); atril(P, 'B', 'a');
  for (let i = 0; i < 3; i++) J.pasar(P);
  assert.equal(P.fase, 'jugar');
  J.pasar(P);
  assert.equal(P.fase, 'fin');
  assert.deepEqual(puntos(P), [-10, -1]);
});
test('sala: seis como mucho, cada uno con su azulejo y sin nombres repetidos', () => {
  const P = J.nueva();
  J.unir(P, 'A', { nombre: 'Ana', a: 3 });
  J.unir(P, 'B', { nombre: 'ana', a: 3 });
  J.unir(P, 'C', { nombre: 'Eva' }); J.unir(P, 'D', { nombre: 'Pau' });
  J.unir(P, 'E', { nombre: 'Leo' }); J.unir(P, 'F', { nombre: 'Sol' });
  assert.equal(J.unir(P, 'G', { nombre: 'Mar' }), false);
  assert.equal(new Set(P.jugadores.map(j => j.a)).size, 6);
  assert.equal(new Set(P.jugadores.map(j => j.nombre.toLowerCase())).size, 6);
  assert.equal(P.master, 'A');
});
test('azulejos: uno para cada uno y, al entrar, del primero que lo toca', () => {
  const P = J.nueva();
  assert.ok(J.reservar(P, 'A', 3, 'Ana'));
  assert.equal(J.reservar(P, 'B', 3, 'Leo'), false);
  assert.deepEqual(J.vista(P, 'B').reservas, [{ a: 3, nombre: 'Ana', mia: false }]);
  J.unir(P, 'B', { nombre: 'Leo', a: 3 });
  assert.notEqual(P.jugadores[0].a, 3, 'tampoco entrando antes que quien lo reservó');
  assert.ok(J.reservar(P, 'A', 4, 'Ana'));
  assert.ok(J.reservar(P, 'C', 3, 'Eva'), 'al cambiar de idea, el primero queda libre');
  J.unir(P, 'A', { nombre: 'Ana', a: 4 });
  assert.equal(J.reservar(P, 'C', 4, 'Eva'), false);
  J.soltar(P, 'C');
  assert.ok(J.reservar(P, 'D', 3, 'Pau'));
});
test('quitar a quien tiene el turno: sus fichas vuelven a la bolsa y sigue el siguiente', () => {
  const P = mesa(3), total = () => P.bolsa.length + Object.values(P.atriles).flat().length;
  J.quitar(P, 'A', azar);
  assert.equal(total(), 100);
  assert.equal(P.turno, P.jugadores[0].id);
  assert.equal(P.master, 'B');
  J.quitar(P, 'B', azar);
  assert.equal(P.fase, 'fin');
});

test('música: están todas las canciones y nunca salen seguidas dos versiones de la misma', () => {
  const M = require('../alicatado/js/musica.js'), fs = require('node:fs'), path = require('node:path');
  const archivos = fs.readdirSync(path.join(__dirname, '../alicatado/musica')).sort();
  assert.deepEqual(M.CANCIONES.map(c => c.archivo + '.mp3').sort(), archivos);
  for (let n = 0; n < 300; n++) {
    const ultima = n % 12, l = M.barajar(ultima);
    assert.deepEqual([...l].sort((a, b) => a - b), M.CANCIONES.map((_, i) => i));
    [ultima, ...l].forEach((c, i, t) => { if (i) assert.notEqual(M.CANCIONES[c].titulo, M.CANCIONES[t[i - 1]].titulo); });
  }
});
