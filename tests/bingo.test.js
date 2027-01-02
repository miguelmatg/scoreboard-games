/* Reglas del bingo: cartones, sorteo, línea y bingo, y lo que se cuenta a cada móvil. */
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../bingo/js/rules.js');
const F = require('../bingo/js/frases.js');

test('cartón: 3 filas de 5, columnas por decenas, ordenadas y sin repetir', () => {
  for (let k = 0; k < 500; k++) {
    const c = R.nuevoCarton();
    assert.equal(c.filas.length, 3);
    c.filas.forEach(f => { assert.equal(f.length, 9); assert.equal(f.filter(x => x != null).length, 5); });
    const nums = R.casillas(c);
    assert.equal(nums.length, 15);
    assert.equal(new Set(nums).size, 15);
    for (let col = 0; col < 9; col++) {
      const v = c.filas.map(f => f[col]).filter(x => x != null);
      assert.ok(v.length >= 1 && v.length <= 3, 'cada columna lleva de 1 a 3');
      v.forEach(n => assert.equal(R.columna(n), col));
      assert.deepEqual(v, [...v].sort((a, b) => a - b));
    }
    assert.match(c.id, /^\d{4}$/);
  }
});

test('azar: entero sin salirse y barajar conserva todo', () => {
  const cuenta = Array(6).fill(0);
  for (let i = 0; i < 6000; i++) cuenta[R.entero(6)]++;
  cuenta.forEach(n => assert.ok(n > 800 && n < 1200, `reparto parejo (${cuenta})`));
  const b = R.barajar(R.NUMEROS);
  assert.deepEqual([...b].sort((x, y) => x - y), R.NUMEROS);
});

function partida() {
  let P = R.nueva();
  P = R.unir(P, 'm-ana', { nombre: ' Ana ', cartones: 2 });
  P = R.unir(P, 'm-lucia', { nombre: 'Lucía', cartones: 1 });
  return P;
}

test('sala y empezar: cada uno recibe los cartones que pide, todos distintos', () => {
  let P = partida();
  assert.equal(P.jugadores['m-ana'].nombre, 'Ana');
  assert.equal(P.jugadores['m-ana'].cartones.length, 0);
  assert.equal(R.conDibujos(P), false);
  P = R.ajustar(P, { modo: 'dibujos' });
  assert.ok(R.conDibujos(P));
  P = R.empezar(P);
  assert.equal(P.fase, 'juego');
  assert.equal(P.bolsa.length, 90);
  assert.equal(P.jugadores['m-ana'].cartones.length, 2);
  assert.equal(P.jugadores['m-lucia'].cartones.length, 1);
  assert.equal(R.ajustar(P, { modo: 'numeros' }).ajustes.modo, 'dibujos', 'el modo no cambia a mitad de partida');
  const ids = Object.values(P.jugadores).flatMap(j => j.cartones.map(c => c.id));
  assert.equal(new Set(ids).size, 3);
  // Vuelve Ana (recarga): conserva sus cartones aunque pida otros.
  const antes = JSON.stringify(P.jugadores['m-ana'].cartones);
  P = R.unir(P, 'm-ana', { nombre: 'Ana', cartones: 3 });
  assert.equal(JSON.stringify(P.jugadores['m-ana'].cartones), antes);
  // Llega alguien a mitad: recibe cartón ya.
  P = R.unir(P, 'm-leo', { nombre: 'Leo' });
  assert.equal(P.jugadores['m-leo'].cartones.length, 1);
  assert.equal(R.unir(P, 'x', { cartones: 9 }).jugadores.x.cartones.length, R.MAX_CARTONES);
});

test('sacar: salen las 90 sin repetir y luego no sale nada', () => {
  let P = R.empezar(partida());
  for (let i = 0; i < 90; i++) P = R.sacar(P);
  assert.deepEqual([...P.sacadas].sort((a, b) => a - b), R.NUMEROS);
  assert.equal(R.sacar(P), P);
});

/* Saca primero las bolas dadas (en ese orden) y luego el resto. */
function conBolas(P, primero) {
  const P2 = R.empezar(P);
  P2.bolsa = [...primero, ...P2.bolsa.filter(n => !primero.includes(n))];
  return P2;
}

test('línea: solo vale con una fila completa, y ganan todos los que la cantan con la misma bola', () => {
  let P = R.empezar(partida());
  const ana = P.jugadores['m-ana'].cartones[1], lucia = P.jugadores['m-lucia'].cartones[0];
  const filaAna = ana.filas[2].filter(x => x != null), filaLucia = lucia.filas[0].filter(x => x != null);
  P.bolsa = [...new Set([...filaAna, ...filaLucia])].concat(R.NUMEROS.filter(n => !filaAna.includes(n) && !filaLucia.includes(n)));
  const sacarHasta = (P, ns) => { while (!ns.every(n => P.sacadas.includes(n))) P = R.sacar(P); return P; };
  assert.equal(R.cantar(P, 'm-ana', 'linea').motivo, 'no-toca', 'sin bolas no se canta');
  P = R.sacar(P);
  assert.equal(R.cantar(P, 'm-ana', 'linea').motivo, 'no-tiene');
  P = sacarHasta(P, filaAna);
  assert.ok(R.puede(P, 'm-ana').linea);
  let res = R.cantar(P, 'm-ana', 'linea');
  assert.ok(res.ok); assert.equal(res.carton, ana.id);
  P = res.P;
  assert.equal(P.fase, 'juego');
  // Lucía también tenía línea con esta misma bola: vale.
  if (filaLucia.every(n => P.sacadas.includes(n))) assert.ok(R.cantar(P, 'm-lucia', 'linea').ok);
  // Con la siguiente bola ya no se canta línea.
  P = R.sacar(P);
  assert.equal(R.cantar(P, 'm-lucia', 'linea').motivo, 'no-toca');
  assert.equal(R.puede(P, 'm-lucia').linea, false);
});

test('bingo: con el cartón entero termina la partida; sin línea activada no se canta línea', () => {
  let P = partida();
  P = R.ajustar(P, { linea: false });
  P = R.empezar(P);
  assert.equal(P.ajustes.linea, false);
  const c = P.jugadores['m-lucia'].cartones[0];
  const nums = R.casillas(c);
  P.bolsa = [...nums, ...R.NUMEROS.filter(n => !nums.includes(n))];
  for (let i = 0; i < 5; i++) P = R.sacar(P);
  assert.equal(R.cantar(P, 'm-lucia', 'linea').motivo, 'no-toca');
  assert.equal(R.cantar(P, 'm-lucia', 'bingo').motivo, 'no-tiene');
  for (let i = 0; i < 10; i++) P = R.sacar(P);
  assert.equal(R.faltan(c, P.sacadas), 0);
  const res = R.cantar(P, 'm-lucia', 'bingo');
  assert.ok(res.ok);
  assert.equal(R.sacar(res.P), res.P, 'con el bingo cantado ya no salen bolas');
  assert.equal(R.cerrarBingo(res.P).fase, 'fin');
  // Otra partida: mismos jugadores, sin cartones, en la sala.
  const O = R.otra(res.P);
  assert.equal(O.fase, 'sala');
  assert.deepEqual(Object.keys(O.jugadores), ['m-ana', 'm-lucia']);
  assert.equal(O.ajustes.linea, false, 'otra partida conserva los ajustes');
});

test('paraMovil: cada móvil solo recibe sus cartones', () => {
  const P = R.empezar(partida());
  const m = R.paraMovil(P, 'm-ana');
  assert.equal(m.yo.cartones.length, 2);
  assert.ok(!JSON.stringify(m).includes(JSON.stringify(P.jugadores['m-lucia'].cartones[0].filas)));
  assert.ok(!('bolsa' in m), 'no se cuenta lo que va a salir');
  assert.deepEqual(m.jugadores, ['Ana', 'Lucía']);
  assert.equal(R.paraMovil(P, 'nadie').yo, null);
});

const pick = ({ id, texto }) => ({ id, texto });
test('frases: 90 bolas con dibujo y la voz en letras', () => {
  assert.equal(F.BOLAS.length, 90);
  F.BOLAS.forEach((b, i) => { assert.equal(b.n, i + 1); assert.ok(b.dibujo && b.icono); });
  assert.equal(new Set(F.BOLAS.map(b => b.icono)).size, 90, 'sin dibujos repetidos');
  assert.equal(F.letras(22), 'veintidós');
  assert.equal(F.letras(45), 'cuarenta y cinco');
  assert.equal(F.letras(90), 'noventa');
  assert.deepEqual(pick(F.voz(22)), { id: 'n22', texto: '¡El veintidós! Dos, dos. Los dos patitos.' });
  assert.deepEqual(pick(F.voz(47)), { id: 'n47', texto: '¡El cuarenta y siete! Cuatro, siete.' });
  assert.deepEqual(pick(F.voz(44)), { id: 'n44', texto: '¡El cuarenta y cuatro! Cuatro, cuatro. Capicúa.' });
  assert.deepEqual(pick(F.voz(90)), { id: 'n90', texto: '¡El noventa! Nueve, cero. El abuelo.' });
  assert.deepEqual(pick(F.voz(22, { dibujos: true })), { id: 'd22', texto: '¡El pato!' });
  assert.deepEqual(pick(F.voz(7)), { id: 'n7', texto: '¡El siete!' });
});

test('coletillas: ids únicos y cada una dice cuándo se usa', () => {
  assert.equal(new Set(F.COLETILLAS.map(c => c.id)).size, F.COLETILLAS.length);
  F.COLETILLAS.forEach(c => assert.ok(['siempre', 'linea', 'bingo'].includes(c.cuando) && c.texto));
  for (const cuando of ['linea', 'bingo']) assert.ok(F.COLETILLAS.filter(c => c.cuando === 'siempre' || c.cuando === cuando).length >= 3);
});

test('revisar: repasa la fila o el cartón al que menos le falta, el mismo que da por bueno cantar', () => {
  let P = R.empezar(partida());
  const c = P.jugadores['m-ana'].cartones[1];
  const fila = c.filas[2].filter(x => x != null);
  // Salen los cinco de la última fila del segundo cartón de Ana, y uno más de su primera fila.
  P = { ...P, sacadas: [...fila, c.filas[0].find(x => x != null)], bolsa: P.bolsa.filter(n => !fila.includes(n)) };
  const r = R.revisar(P, 'm-ana', 'linea');
  assert.equal(r.carton.id, c.id);
  assert.equal(r.fila, 2);
  assert.deepEqual(r.nums, fila);
  const res = R.cantar(P, 'm-ana', 'linea');
  assert.ok(res.ok);
  assert.equal(res.carton, c.id);
  const b = R.revisar(P, 'm-ana', 'bingo');
  assert.equal(b.fila, -1);
  assert.equal(b.nums.length, 15);
  assert.equal(R.revisar(P, 'nadie', 'linea'), null);
});

test('felicitación sin nombres: se puede grabar', () => {
  assert.ok(F.FRASES['bien-linea'].includes('Línea correcta'));
  assert.ok(F.FRASES['bien-bingo'].includes('Bingo correcto'));
});

test('master: el primero que entra, pasa al siguiente si se va y se conserva entre partidas', () => {
  let P = partida();
  assert.equal(P.master, 'm-ana');
  assert.ok(R.esMaster(P, 'm-ana') && !R.esMaster(P, 'm-lucia'));
  assert.equal(R.paraMovil(P, 'm-ana').soyMaster, true);
  assert.equal(R.paraMovil(P, 'm-lucia').master, 'Ana');
  P = R.hacerMaster(P, 'm-lucia');
  assert.equal(P.master, 'm-lucia');
  assert.equal(R.hacerMaster(P, 'nadie').master, 'm-lucia');
  P = R.empezar(P);
  assert.equal(P.master, 'm-lucia');
  assert.equal(R.otra(P).master, 'm-lucia');
  P = R.quitar(P, 'm-lucia');
  assert.equal(P.master, 'm-ana');
  assert.equal(R.quitar(P, 'm-ana').master, null);
});

test('jugadores: el master decide cartones (solo en la sala) y ayuda', () => {
  let P = partida();
  P = R.unir(P, 'm-ana', { nombre: 'Ana', cartones: 3 });
  assert.equal(P.jugadores['m-ana'].pide, 2, 'al volver no cambia los cartones que tenía');
  P = R.ajustarJugador(P, 'm-ana', { pide: 3, ayuda: true });
  assert.equal(P.jugadores['m-ana'].pide, 3);
  assert.equal(R.paraMovil(P, 'm-ana').yo.ayuda, true);
  assert.equal(R.paraMovil(P, 'm-lucia').detalle, null, 'solo el master ve a todos');
  assert.equal(R.paraMovil(P, 'm-ana').detalle.length, 2);
  P = R.empezar(P);
  assert.equal(P.jugadores['m-ana'].cartones.length, 3);
  assert.equal(P.jugadores['m-ana'].ayuda, true, 'la ayuda sigue al empezar');
  P = R.ajustarJugador(P, 'm-ana', { pide: 1, ayuda: false });
  assert.equal(P.jugadores['m-ana'].cartones.length, 3, 'con la partida empezada ya no se cambian');
  assert.equal(P.jugadores['m-ana'].ayuda, false);
});

test('apuesta: se limpia, se fija al empezar y el bote se reparte entre línea y bingo', () => {
  let P = partida();
  assert.equal(R.bote(P), null);
  P = R.ajustar(P, { apuesta: { on: true, nombre: ' chuches ', icono: 'caramelo', precio: '1,5', linea: 40 } });
  assert.deepEqual(P.ajustes.apuesta, { on: true, nombre: 'chuches', icono: 'caramelo', precio: 1.5, linea: 40 });
  assert.equal(R.ajustar(P, { apuesta: { icono: 'nada', precio: -3, linea: 33 } }).ajustes.apuesta.icono, 'caramelo');
  const b = R.bote(P); // Ana 2 cartones, Lucía 1
  assert.deepEqual(b, { total: 4.5, linea: 1.8, bingo: 2.7, pone: { 'm-ana': 3, 'm-lucia': 1.5 } });
  P = R.empezar(P);
  assert.equal(R.ajustar(P, { apuesta: { precio: 9 } }).ajustes.apuesta.precio, 1.5, 'con la partida empezada no se cambia');
  P = { ...P, lineas: [{ disp: 'm-ana' }, { disp: 'm-lucia' }], bingos: [{ disp: 'm-ana' }] };
  assert.equal(R.premio(P, 'linea'), 0.9);
  assert.equal(R.premio(P, 'bingo'), 2.7);
  const sinLinea = R.ajustar(R.otra(P), { linea: false });
  assert.equal(R.bote(sinLinea).bingo, 4.5);
});

test('iconos de la apuesta: los mismos en las reglas y en los dibujos', () => {
  assert.deepEqual(Object.keys(F.ICONOS_APUESTA), R.ICONOS_APUESTA);
});

test('cantar: quien canta dice el cartón y la fila, y solo se comprueba esa', () => {
  let P = R.empezar(partida());
  const ana = P.jugadores['m-ana'].cartones[1];
  const fila = ana.filas[2].filter(x => x != null);
  P.bolsa = [...fila, ...R.NUMEROS.filter(n => !fila.includes(n))];
  for (let i = 0; i < 5; i++) P = R.sacar(P);
  // La fila buena de otro cartón, o otra fila del mismo, no vale.
  assert.equal(R.cantar(P, 'm-ana', 'linea', { carton: ana.id, fila: 0 }).motivo, 'no-tiene');
  const otro = P.jugadores['m-ana'].cartones[0];
  if (!R.tieneLinea(otro, P.sacadas)) assert.equal(R.cantar(P, 'm-ana', 'linea', { carton: otro.id, fila: 2 }).motivo, 'no-tiene');
  // Se repasa justo esa fila.
  const rev = R.revisar(P, 'm-ana', 'linea', { carton: ana.id, fila: 0 });
  assert.equal(rev.carton.id, ana.id); assert.equal(rev.fila, 0);
  const res = R.cantar(P, 'm-ana', 'linea', { carton: ana.id, fila: 2 });
  assert.ok(res.ok); assert.equal(res.carton, ana.id);
  // El bingo, con un cartón que no lo tiene, no vale.
  assert.equal(R.cantar(res.P, 'm-ana', 'bingo', { carton: ana.id }).motivo, 'no-tiene');
});

test('línea: sigue abierta con la misma bola hasta que la pantalla la cierra', () => {
  let P = R.empezar(partida());
  const ana = P.jugadores['m-ana'].cartones[0], fila = ana.filas[0].filter(x => x != null);
  P.bolsa = [...fila, ...R.NUMEROS.filter(n => !fila.includes(n))];
  for (let i = 0; i < 5; i++) P = R.sacar(P);
  P = R.cantar(P, 'm-ana', 'linea', { carton: ana.id, fila: 0 }).P;
  assert.ok(R.lineaAbierta(P), 'durante el margen, otro aún puede cantarla');
  P = R.cerrarLinea(P);
  assert.equal(R.lineaAbierta(P), false);
  assert.equal(R.cantar(P, 'm-lucia', 'linea').motivo, 'no-toca');
  assert.equal(R.paraMovil(P, 'm-lucia').lineaCerrada, true);
  // Sin ninguna línea no se cierra nada.
  assert.equal(R.cerrarLinea(R.empezar(partida())).lineaCerrada, undefined);
});

test('bingo: si dos lo tienen con la misma bola, ganan los dos', () => {
  let P = partida();
  P = R.ajustar(P, { apuesta: { on: true, precio: 1, linea: 0 } });
  P = R.empezar(P);
  while (P.bolsa.length) P = R.sacar(P);
  P = R.cantar(P, 'm-ana', 'bingo').P;
  assert.ok(R.otroBingo(P), 'Lucía también lo tiene');
  const res = R.cantar(P, 'm-lucia', 'bingo');
  assert.ok(res.ok);
  P = R.cerrarBingo(res.P);
  assert.deepEqual(P.bingos.map(x => x.disp), ['m-ana', 'm-lucia']);
  assert.equal(R.premio(P, 'bingo'), R.bote(P).total / 2);
  assert.equal(R.otroBingo(P), false);
  assert.equal(R.cantar(P, 'm-lucia', 'bingo').motivo, 'no-toca', 'cerrado, ya no se canta');
  assert.equal(R.cerrarBingo(R.empezar(partida())).fase, 'juego', 'sin bingo no se cierra nada');
});

/* Una ronda preparada: Ana canta bingo con las 15 primeras bolas y a Lucía le faltan `faltan`. */
function rondaPreparada(P, faltan) {
  const ana = R.casillas(P.jugadores['m-ana'].cartones[0]);
  const c = P.jugadores['m-lucia'].cartones[0], libres = R.NUMEROS.filter(n => !ana.includes(n));
  // Un cartón de Lucía hecho con bolas de Ana y las que le faltan (basta con que sean 15 números).
  const suyas = [...ana.slice(0, 15 - faltan), ...libres.slice(0, faltan)];
  let i = 0;
  c.filas = c.filas.map(f => f.map(n => (n == null ? null : suyas[i++])));
  P.bolsa = [...ana, ...libres];
  P.sacadas = [];
  for (let k = 0; k < 15; k++) P = R.sacar(P);
  return P;
}
const competitiva = (mas = {}) => R.empezar(R.ajustar(partida(), { tipo: 'competitivo', rondas: 3, ...mas }));

test('competitivo: un cartón por persona y solo se elige en la sala', () => {
  let P = R.ajustar(partida(), { tipo: 'competitivo', rondas: 5 });
  assert.equal(R.ajustar(P, { tipo: 'otro', rondas: 4 }).ajustes.tipo, 'competitivo');
  assert.equal(R.ajustar(P, { rondas: 4 }).ajustes.rondas, 5);
  assert.equal(R.paraMovil(P, 'm-ana').yo.pide, 1);
  P = R.empezar(P);
  assert.ok(Object.values(P.jugadores).every(j => j.cartones.length === 1));
  assert.equal(R.ajustar(P, { tipo: 'clasico' }).ajustes.tipo, 'competitivo');
  assert.equal(R.unir(P, 'm-tarde', { nombre: 'Tarde', cartones: 3 }).jugadores['m-tarde'].cartones.length, 1);
  assert.equal(R.empezar(partida()).torneo, undefined, 'el clásico no lleva puntos');
});

test('competitivo: puntos de la ronda (posición de la bola, línea, bingo y casi)', () => {
  const suma = Array.from({ length: 15 }, (_, i) => 90 - i).reduce((a, b) => a + b, 0);
  for (const [faltan, casi] of [[1, 500], [2, 250], [3, 0]]) {
    let P = rondaPreparada(competitiva(), faltan);
    P = R.cantar(P, 'm-ana', 'linea').P;
    P = R.cantar(P, 'm-ana', 'bingo').P;
    const r = R.puntosRonda(P);
    assert.equal(r['m-ana'].numeros, suma);
    assert.equal(r['m-ana'].total, suma + 500 + 1500);
    assert.equal(r['m-ana'].bolas[P.sacadas[0]], 90);
    assert.equal(r['m-lucia'].falta, faltan);
    assert.equal(r['m-lucia'].casi, casi);
    assert.equal(r['m-lucia'].total, r['m-lucia'].numeros + casi);
  }
});

test('competitivo: los puntos no salen hacia los móviles hasta que se cuentan en la pantalla', () => {
  let P = rondaPreparada(competitiva(), 1);
  P = R.cerrarBingo(R.cantar(P, 'm-ana', 'bingo').P);
  assert.equal(P.torneo.rondas.length, 1);
  let m = R.paraMovil(P, 'm-ana').torneo;
  assert.equal(m.visto, false);
  assert.ok(m.tabla.every(x => x.total === 0 && x.ronda === null));
  P = R.marcarVisto(P);
  m = R.paraMovil(P, 'm-lucia').torneo;
  assert.deepEqual(m.tabla.map(x => [x.puesto, x.yo]), [[1, false], [2, true]]);
  assert.ok(m.tabla[0].total > 1500);
});

test('competitivo: las rondas suman, gana quien más tiene y el bote es suyo', () => {
  let P = competitiva({ apuesta: { on: true, precio: 2, linea: 30 } });
  assert.deepEqual([R.bote(P).total, R.bote(P).linea], [4, 0]);
  for (let r = 1; r <= 3; r++) {
    assert.equal(P.torneo.ronda, r);
    P = rondaPreparada(P, 1);
    P = R.cantar(P, 'm-ana', 'bingo').P;
    assert.equal(R.siguienteRonda(P), P, 'hasta cerrar la ronda no hay otra');
    P = R.marcarVisto(R.cerrarBingo(P));
    if (r < 3) { assert.ok(R.quedanRondas(P)); assert.deepEqual(R.campeones(P), []); P = R.siguienteRonda(P); }
  }
  assert.ok(R.torneoAcabado(P));
  assert.equal(R.siguienteRonda(P), P);
  const t = R.clasificacion(P);
  assert.equal(t[0].total, P.torneo.rondas.reduce((a, x) => a + x['m-ana'].total, 0));
  assert.deepEqual(R.campeones(P).map(x => x.disp), ['m-ana']);
  assert.equal(R.premioFinal(P), 4);
  assert.equal(R.premio(P, 'bingo'), null);
  assert.equal(R.otra(P).torneo, undefined);
  assert.equal(R.otra(P).ajustes.tipo, 'competitivo');
  // Empate: mismo puesto y bote a medias.
  P.torneo.rondas.forEach(x => { x['m-lucia'].total = x['m-ana'].total; });
  assert.deepEqual(R.clasificacion(P).map(x => x.puesto), [1, 1]);
  assert.equal(R.premioFinal(P), 2);
});

test('competitivo: cantar en falso resta, salvo con la ayuda o si tenía línea en otra fila', () => {
  let P = rondaPreparada(competitiva(), 1);
  const limpio = R.puntosRonda(P)['m-lucia'];
  let res = R.cantar(P, 'm-lucia', 'bingo');
  assert.deepEqual([res.ok, res.motivo, res.resta], [false, 'no-tiene', 300]);
  P = R.cantar(res.P, 'm-lucia', 'bingo').P;
  const r = R.puntosRonda(P)['m-lucia'];
  assert.equal(r.falso, 300, 'repetir con la misma bola no vuelve a restar');
  assert.equal(r.total, limpio.total - 300);
  // Le falta una sola fila: cantar la mala, teniendo otras buenas, no resta.
  const c = P.jugadores['m-lucia'].cartones[0], mala = [0, 1, 2].find(f => !R.lineas(c, P.sacadas).includes(f));
  res = R.cantar(P, 'm-lucia', 'linea', { carton: c.id, fila: mala });
  assert.equal(res.motivo, 'no-tiene');
  assert.equal(res.resta, undefined);
  // Con la ayuda no se resta, y cantar tarde tampoco.
  P = R.ajustarJugador(P, 'm-lucia', { ayuda: true });
  assert.equal(R.cantar({ ...P, vetos: [] }, 'm-lucia', 'bingo').resta, undefined);
  // Nunca se baja de 0 en la ronda.
  P.falsos['m-lucia'] = 99999;
  assert.equal(R.puntosRonda(P)['m-lucia'].total, 0);
  // La línea en falso, 100; la ronda siguiente empieza limpia y en el clásico no se resta.
  let Q = competitiva();
  Q = R.sacar(Q);
  res = R.cantar(Q, 'm-ana', 'linea');
  assert.equal(res.resta, 100);
  Q = rondaPreparada(res.P, 1);
  Q = R.siguienteRonda(R.cerrarBingo(R.cantar(Q, 'm-ana', 'bingo').P));
  assert.equal(Q.falsos, undefined);
  assert.equal(R.cantar(R.sacar(R.empezar(partida())), 'm-ana', 'bingo').resta, undefined);
});

test('cantar en falso: no se repite esa línea ni el bingo hasta que salga otra bola', () => {
  let P = R.sacar(R.empezar(partida()));
  const [c1, c2] = P.jugadores['m-ana'].cartones;
  const canta = (tipo, x) => { const res = R.cantar(P, 'm-ana', tipo, x); P = res.P; return res.motivo; };
  assert.equal(canta('linea', { carton: c1.id, fila: 0 }), 'no-tiene');
  assert.equal(canta('linea', { carton: c1.id, fila: 0 }), 'espera');
  assert.equal(canta('linea', { carton: c1.id, fila: 1 }), 'no-tiene', 'otra línea sí se puede cantar');
  assert.equal(canta('linea', { carton: c2.id, fila: 0 }), 'no-tiene');
  assert.equal(canta('bingo', { carton: c1.id }), 'no-tiene');
  assert.equal(canta('bingo', { carton: c1.id }), 'espera');
  assert.equal(R.paraMovil(P, 'm-ana').yo.vetos.length, 4);
  assert.deepEqual(R.paraMovil(P, 'm-lucia').yo.vetos, [], 'a los demás no les afecta');
  P = R.sacar(P);
  assert.deepEqual(R.paraMovil(P, 'm-ana').yo.vetos, []);
  assert.equal(canta('bingo', { carton: c1.id }), 'no-tiene');
  assert.equal(P.vetos.length, 1, 'los de bolas anteriores se olvidan');
  // Equivocarse de fila no impide cantar la buena con la misma bola.
  const fila = c1.filas[2].filter(x => x != null);
  P.sacadas = fila; P.vetos = [];
  assert.equal(canta('linea', { carton: c1.id, fila: 0 }), 'no-tiene');
  assert.ok(R.cantar(P, 'm-ana', 'linea', { carton: c1.id, fila: 2 }).ok);
});
