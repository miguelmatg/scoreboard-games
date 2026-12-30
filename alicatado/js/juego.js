/*
 * La partida de Alicatado, sin interfaz ni red (se prueba con `npm test`). Global: Juego.
 *
 * La guarda y la cambia solo el aparato que abre la sala (la tele, o un móvil si no hay tele). Las
 * funciones cambian la partida P que reciben. `azar` es una función como Math.random.
 *
 * El tablero es una lista de 225 casillas, por filas: null o { l, a, b }, con la letra (ver
 * diccionario.js: CH, LL y RR son una ficha), el azulejo de quien la puso y b si es un comodín.
 * Una jugada es una lista de { i, l, b }: casilla, letra y si se pone con un comodín.
 * En los atriles y en la bolsa el comodín es '*'.
 *
 * Fases: sala → jugar → fin → sala
 */
const Juego = (() => {
  const D = typeof Diccionario !== 'undefined' ? Diccionario : require('./diccionario.js');
  const N = 15, CENTRO = 112, ATRIL = 7, MAX_JUGADORES = 4, MIN_JUGADORES = 2, AZULEJOS = 8, PREMIO = 50;

  /* [letra, cuántas hay, cuánto vale] */
  const FICHAS = [['*', 2, 0], ['a', 12, 1], ['e', 12, 1], ['o', 9, 1], ['i', 6, 1], ['s', 6, 1], ['n', 5, 1], ['r', 5, 1], ['u', 5, 1], ['l', 4, 1], ['t', 4, 1],
    ['d', 5, 2], ['g', 2, 2], ['c', 4, 3], ['b', 2, 3], ['m', 2, 3], ['p', 2, 3], ['h', 2, 4], ['f', 1, 4], ['v', 1, 4], ['y', 1, 4],
    ['C', 1, 5], ['q', 1, 5], ['j', 1, 8], ['L', 1, 8], ['ñ', 1, 8], ['R', 1, 8], ['x', 1, 8], ['z', 1, 10]];
  const VALOR = Object.fromEntries(FICHAS.map(([l, , v]) => [l, v]));
  const vale = f => (f.b ? 0 : VALOR[f.l]);

  /* Casillas con premio: '3P' y '2P' multiplican la palabra; '3L' y '2L', la letra. */
  const PREMIOS = {};
  for (const [tipo, l] of [['3P', [[0, 0], [0, 7]]], ['2P', [[1, 1], [2, 2], [3, 3], [4, 4], [7, 7]]], ['3L', [[1, 5], [5, 5]]], ['2L', [[0, 3], [2, 6], [3, 7], [6, 6]]]]) {
    for (const [r, c] of l) for (const [a, b] of [[r, c], [c, r]]) for (const x of [a, 14 - a]) for (const y of [b, 14 - b]) PREMIOS[x * N + y] = tipo;
  }

  const entero = (n, azar) => Math.floor(azar() * n);
  function barajar(l, azar) {
    for (let i = l.length - 1; i > 0; i--) { const j = entero(i + 1, azar); [l[i], l[j]] = [l[j], l[i]]; }
    return l;
  }
  const bolsaNueva = azar => barajar(FICHAS.flatMap(([l, n]) => Array(n).fill(l)), azar);

  const nueva = () => ({ v: 1, id: 0, partida: 0, fase: 'sala', jugadores: [], reservas: {}, master: null, tablero: Array(N * N).fill(null), mesa: [], bolsa: [], atriles: {}, turno: null, n: 0, pases: 0, ultima: null, rechazo: null, familia: [], final: null });

  /* ---------- Quién juega ---------- */
  const de = (P, disp) => P.jugadores.find(j => j.disp === disp);
  const jugador = (P, id) => P.jugadores.find(j => j.id === id);
  const limpiarNombre = v => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, 12);
  const clave = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function nombreLibre(nombre, otros) {
    const usados = new Set(otros.map(j => clave(j.nombre)));
    let n = nombre;
    for (let i = 2; usados.has(clave(n)); i++) n = `${nombre.slice(0, 10)} ${i}`;
    return n;
  }
  /* Un azulejo es de uno solo: del que ya juega con él o del primero que lo ha tocado al entrar. */
  const libre = (P, disp, a) => Number.isInteger(a) && a >= 0 && a < AZULEJOS && !P.jugadores.some(j => j.disp !== disp && j.a === a) && !Object.entries(P.reservas).some(([d, r]) => d !== disp && r.a === a);
  function reservar(P, disp, a, nombre) {
    if (P.fase !== 'sala' || (!de(P, disp) && P.jugadores.length >= MAX_JUGADORES) || !libre(P, disp, a)) return false;
    P.reservas[disp] = { a, nombre: limpiarNombre(nombre) };
    return true;
  }
  const soltar = (P, disp) => delete P.reservas[disp];
  /* Entra o vuelve un móvil. Nombre y azulejo solo cambian en la sala; si el azulejo ya es de otro,
     se queda con el suyo o le toca el primero libre. */
  function unir(P, disp, h) {
    const nombre = limpiarNombre(h?.nombre), j = de(P, disp), otros = P.jugadores.filter(x => x !== j);
    if (!nombre || P.fase !== 'sala' || (!j && otros.length >= MAX_JUGADORES)) return false;
    const a = [h.a, j?.a, ...Array(AZULEJOS).keys()].find(x => libre(P, disp, x));
    if (a == null) return false;
    soltar(P, disp);
    if (j) Object.assign(j, { nombre: nombreLibre(nombre, otros), a });
    else P.jugadores.push({ id: 'j' + ++P.id, disp, nombre: nombreLibre(nombre, otros), a, puntos: 0 });
    P.master ??= disp;
    return true;
  }
  function hacerMaster(P, disp) {
    if (!de(P, disp) || P.master === disp) return false;
    P.master = disp;
    return true;
  }
  /* A media partida sus fichas vuelven a la bolsa y lo que ha puesto se queda. */
  function quitar(P, disp, azar = Math.random) {
    const j = de(P, disp);
    if (!j) return false;
    const i = P.jugadores.indexOf(j);
    P.jugadores.splice(i, 1);
    if (P.master === disp) P.master = P.jugadores[0]?.disp ?? null;
    if (P.fase === 'jugar') {
      P.bolsa.push(...P.atriles[j.id]);
      barajar(P.bolsa, azar);
      delete P.atriles[j.id];
      if (P.jugadores.length < MIN_JUGADORES) acabar(P, null);
      else if (P.turno === j.id) darTurno(P, P.jugadores[i % P.jugadores.length]);
    }
    return true;
  }
  function vaciar(P) { P.jugadores = []; P.reservas = {}; P.master = null; aLaSala(P); }

  /* ---------- Turnos ---------- */
  function darTurno(P, j) { P.turno = j.id; P.n++; P.mesa = []; P.rechazo = null; }
  const pasarTurno = P => darTurno(P, P.jugadores[(P.jugadores.findIndex(j => j.id === P.turno) + 1) % P.jugadores.length]);
  const robar = (P, id) => { const a = P.atriles[id]; while (a.length < ATRIL && P.bolsa.length) a.push(P.bolsa.pop()); };

  function empezar(P, azar = Math.random) {
    if (P.fase !== 'sala' || P.jugadores.length < MIN_JUGADORES) return false;
    Object.assign(P, { fase: 'jugar', reservas: {}, partida: P.partida + 1, tablero: Array(N * N).fill(null), bolsa: bolsaNueva(azar), atriles: {}, n: 0, pases: 0, ultima: null, familia: [], final: null });
    P.jugadores.forEach(j => { j.puntos = 0; P.atriles[j.id] = []; robar(P, j.id); });
    darTurno(P, P.jugadores[entero(P.jugadores.length, azar)]);
    return true;
  }
  function aLaSala(P) {
    Object.assign(P, { fase: 'sala', tablero: Array(N * N).fill(null), mesa: [], bolsa: [], atriles: {}, turno: null, ultima: null, rechazo: null, final: null });
    P.jugadores.forEach(j => { j.puntos = 0; });
    return true;
  }
  /* sale: quien se ha quedado sin fichas, si alguien lo ha hecho. */
  function acabar(P, sale) {
    const resta = {};
    for (const j of P.jugadores) { resta[j.id] = P.atriles[j.id].reduce((s, l) => s + VALOR[l], 0); j.puntos -= resta[j.id]; }
    const suma = Object.values(resta).reduce((a, b) => a + b, 0);
    if (sale) jugador(P, sale).puntos += suma;
    Object.assign(P, { fase: 'fin', turno: null, mesa: [], rechazo: null, final: { sale, suma, resta } });
    return true;
  }

  /* ---------- La jugada ---------- */
  const casillaVale = i => Number.isInteger(i) && i >= 0 && i < N * N;
  /*
   * Mira una jugada sobre el tablero, sin diccionario.
   * Devuelve { error } ('vacia' | 'linea' | 'huecos' | 'centro' | 'suelta' | 'corta') o
   * { palabras: [{ p, celdas, puntos }], puntos, premio }. La primera palabra es la principal.
   */
  function analizar(tablero, puestas) {
    if (!puestas.length) return { error: 'vacia' };
    const nuevas = new Map(puestas.map(f => [f.i, f])), en = i => nuevas.get(i) || tablero[i];
    const filas = new Set(puestas.map(f => Math.floor(f.i / N))), cols = new Set(puestas.map(f => f.i % N));
    if (filas.size > 1 && cols.size > 1) return { error: 'linea' };
    /* Casillas seguidas con ficha que pasan por i, en horizontal (1) o en vertical (N). */
    const tira = (i, paso) => {
      const cabe = k => (paso === 1 ? Math.floor(k / N) === Math.floor(i / N) : k >= 0 && k < N * N);
      let a = i;
      while (cabe(a - paso) && en(a - paso)) a -= paso;
      const r = [];
      for (; cabe(a) && en(a); a += paso) r.push(a);
      return r;
    };
    let paso = filas.size > 1 ? N : 1;
    if (puestas.length === 1 && tira(puestas[0].i, 1).length < 2) paso = N;
    const principal = tira(puestas[0].i, paso);
    if (puestas.some(f => !principal.includes(f.i))) return { error: 'huecos' };
    const primera = !tablero.some(Boolean);
    if (primera && !nuevas.has(CENTRO)) return { error: 'centro' };
    if (primera && principal.length < 2) return { error: 'corta' };
    const tiras = [principal, ...puestas.map(f => tira(f.i, paso === 1 ? N : 1))].filter(t => t.length > 1);
    if (!primera && !tiras.some(t => t.some(i => !nuevas.has(i)))) return { error: 'suelta' };
    const palabras = tiras.map(celdas => {
      let suma = 0, por = 1;
      for (const i of celdas) {
        const premio = nuevas.has(i) ? PREMIOS[i] : '', n = +(premio || '1')[0];
        suma += vale(en(i)) * (premio?.[1] === 'L' ? n : 1);
        if (premio?.[1] === 'P') por *= n;
      }
      return { p: celdas.map(i => en(i).l).join(''), celdas, puntos: suma * por };
    });
    const premio = puestas.length === ATRIL ? PREMIO : 0;
    return { palabras, premio, puntos: palabras.reduce((s, x) => s + x.puntos, premio) };
  }

  /* Deja solo lo que se puede poner con ese atril en casillas libres. */
  function limpiarJugada(P, id, lista) {
    const quedan = P.atriles[id].slice(), vistas = new Set(), r = [];
    for (const f of Array.isArray(lista) ? lista.slice(0, ATRIL) : []) {
      const b = !!f?.b, l = String(f?.l ?? ''), k = quedan.indexOf(b ? '*' : l);
      if (k < 0 || l.length !== 1 || !D.LETRAS.includes(l) || !casillaVale(f.i) || P.tablero[f.i] || vistas.has(f.i)) continue;
      quedan.splice(k, 1); vistas.add(f.i);
      r.push(b ? { i: f.i, l, b } : { i: f.i, l });
    }
    return { puestas: r, quedan };
  }
  const suTurno = (P, disp) => { const j = de(P, disp); return P.fase === 'jugar' && j && P.turno === j.id ? j : null; };

  /* Lo que va colocando quien juega, para que lo vean los demás. */
  function colocar(P, disp, lista) {
    const j = suTurno(P, disp);
    if (!j) return false;
    P.mesa = limpiarJugada(P, j.id, lista).puestas;
    P.rechazo = null;
    return true;
  }
  /* Juega. Si una palabra no está en el diccionario, queda en P.rechazo y sigue siendo su turno. */
  function jugar(P, disp, lista, enDiccionario = D.vale) {
    const j = suTurno(P, disp);
    if (!j) return false;
    const { puestas, quedan } = limpiarJugada(P, j.id, lista);
    if (puestas.length !== lista.length) return false;
    const a = analizar(P.tablero, puestas);
    if (a.error) return false;
    P.mesa = puestas;
    const malas = [...new Set(a.palabras.map(x => x.p))].filter(p => !P.familia.includes(p) && !enDiccionario(p));
    if (malas.length) { P.rechazo = { n: (P.rechazo?.n || 0) + 1, malas }; return true; }
    puestas.forEach(f => { P.tablero[f.i] = f.b ? { l: f.l, a: j.a, b: true } : { l: f.l, a: j.a }; });
    P.atriles[j.id] = quedan;
    robar(P, j.id);
    j.puntos += a.puntos;
    P.pases = 0;
    P.ultima = { j: j.id, nombre: j.nombre, t: 'juega', palabras: a.palabras.map(x => x.p), celdas: a.palabras[0].celdas, puntos: a.puntos, premio: a.premio };
    if (!P.atriles[j.id].length) return acabar(P, j.id);
    pasarTurno(P);
    return true;
  }
  /* El máster da por buena la palabra rechazada, solo en esta partida. */
  function aceptar(P) {
    if (!P.rechazo) return false;
    P.familia.push(...P.rechazo.malas);
    P.rechazo = null;
    return true;
  }
  function cambiar(P, disp, letras, azar = Math.random) {
    const j = suTurno(P, disp);
    if (!j || !Array.isArray(letras) || !letras.length || letras.length > P.bolsa.length) return false;
    const quedan = P.atriles[j.id].slice();
    for (const l of letras) { const k = quedan.indexOf(l); if (k < 0) return false; quedan.splice(k, 1); }
    P.atriles[j.id] = quedan;
    robar(P, j.id); // primero roba y luego devuelve: no le pueden tocar las mismas
    P.bolsa.push(...letras);
    barajar(P.bolsa, azar);
    P.pases = 0;
    P.ultima = { j: j.id, nombre: j.nombre, t: 'cambia', cuantas: letras.length };
    pasarTurno(P);
    return true;
  }
  /* Acaba la partida cuando todos pasan dos veces seguidas. */
  function pasar(P) {
    const j = P.fase === 'jugar' && jugador(P, P.turno);
    if (!j) return false;
    P.pases++;
    P.ultima = { j: j.id, nombre: j.nombre, t: 'pasa' };
    if (P.pases >= P.jugadores.length * 2) return acabar(P, null);
    pasarTurno(P);
    return true;
  }

  /* Clasificación, con los empates en el mismo puesto. */
  const tabla = P => P.jugadores.slice().sort((x, y) => y.puntos - x.puntos).map((j, _, l) => ({ j: j.id, puntos: j.puntos, puesto: l.findIndex(x => x.puntos === j.puntos) + 1 }));

  /* Lo que puede saber ese aparato: nunca las fichas de otro ni las de la bolsa. */
  function vista(P, disp) {
    const yo = de(P, disp);
    return {
      fase: P.fase, clave: `${P.partida}-${P.n}`, partida: P.partida, n: P.n, turno: P.turno, soyMaster: !!disp && P.master === disp,
      jugadores: P.jugadores.map(j => ({ id: j.id, disp: j.disp, nombre: j.nombre, a: j.a, puntos: j.puntos, fichas: P.atriles[j.id]?.length ?? 0 })), master: P.master,
      reservas: Object.entries(P.reservas).map(([d, r]) => ({ ...r, mia: d === disp })),
      yo: yo?.id ?? null, atril: yo ? P.atriles[yo.id] || [] : [], bolsa: P.bolsa.length,
      tablero: P.tablero, mesa: P.mesa, ultima: P.ultima, rechazo: P.rechazo, final: P.final, tabla: P.fase === 'fin' ? tabla(P) : null,
    };
  }

  return { N, CENTRO, ATRIL, MAX_JUGADORES, MIN_JUGADORES, AZULEJOS, FICHAS, VALOR, PREMIOS, vale, nueva, limpiarNombre, reservar, soltar, unir, hacerMaster, quitar, vaciar, empezar, aLaSala, acabar, analizar, colocar, jugar, aceptar, cambiar, pasar, tabla, vista };
})();

if (typeof module !== 'undefined') module.exports = Juego;
