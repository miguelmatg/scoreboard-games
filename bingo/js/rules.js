/*
 * Reglas del bingo, sin interfaz ni red (se prueban con `npm test`). Global: BingoRules.
 *
 * 90 bolas y cartón español de 3 filas y 9 columnas con 15 números (5 por fila). La columna 1
 * lleva del 1 al 9, la 2 del 10 al 19… y la última del 80 al 90. Se canta línea (una fila entera)
 * y bingo (el cartón entero).
 *
 * Cada partida se juega con números o con dibujos (`ajustes.modo`), nunca mezclados: el cartón y
 * las reglas son los mismos, solo cambia cómo se pinta y se canta cada número (el 22 es siempre
 * el pato, ver js/frases.js). Con dibujos no se enseña ningún número.
 *
 * Todo el azar (orden de las bolas y cartones) sale de crypto.getRandomValues: cada partida es
 * independiente y ninguna bola ni cartón tiene más probabilidad que otro.
 *
 * La partida (P) la guarda la pantalla, que es quien manda:
 *   { v, fase: 'sala'|'juego'|'fin', bolsa: [bolas que faltan, en orden], sacadas: [...],
 *     jugadores: { [disp]: { nombre, pide, ayuda, cartones: [{ id, filas }] } },
 *     lineas: [{ disp, carton, bola }], bingos: [...], lineaCerrada, ajustes: { modo, ritmo, linea },
 *     master: disp | null }
 * Tras la primera línea buena, la pantalla deja unos segundos por si otro la tiene con la misma bola
 * (los reglamentos hablan de «un tiempo prudencial») y luego la cierra para todos (`cerrarLinea`).
 * El master es un jugador más que además puede llevar la partida desde su móvil (ajustes, empezar,
 * pausar…), para que nadie tenga que tocar la tele. Es el primero que entra; la pantalla lo cambia.
 * El master (o la pantalla) decide los cartones de cada uno y a quién se le da la ayuda.
 *
 * Apuesta (`ajustes.apuesta`): { on, nombre ('euros', 'chuches'…), icono, precio (por cartón),
 * linea (% del bote para la línea; el resto, para el bingo) }. Si ganan varios, se reparte.
 * `bola` en lineas y bingos es cuántas bolas habían salido: si dos cantan con la misma, ganan los dos.
 */
const BingoRules = (() => {
  const MODOS = ['numeros', 'dibujos'];
  const MAX_CARTONES = 3;
  const RITMOS = [4, 6, 8, 11, 15]; // segundos que tarda el gancho en sacar y abrir cada bola

  /* ---------- Azar ---------- */
  /* Entero uniforme en [0, n), sin sesgo (se descartan los valores de la cola). */
  function entero(n) {
    if (!(n >= 1)) return 0;
    const c = globalThis.crypto;
    if (!c?.getRandomValues) return Math.floor(Math.random() * n);
    const max = Math.floor(2 ** 32 / n) * n, u = new Uint32Array(1);
    do c.getRandomValues(u); while (u[0] >= max);
    return u[0] % n;
  }
  /* Fisher-Yates: una copia barajada. */
  function barajar(lista) {
    const a = [...lista];
    for (let i = a.length - 1; i > 0; i--) { const j = entero(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const idCarton = () => String(1000 + entero(9000));

  /* ---------- Bolas ---------- */
  const NUMEROS = Array.from({ length: 90 }, (_, i) => i + 1);
  const columna = n => Math.min(8, Math.floor(n / 10)); // 1-9 → 0, 10-19 → 1… 80-90 → 8

  /* ---------- Cartones ---------- */
  /* Cartón clásico: 9 columnas con 1 a 3 números cada una (15 en total), 5 por fila, y cada
     columna ordenada de arriba abajo. Se reparte al azar y se repite hasta que las filas cuadran. */
  function nuevoCarton() {
    for (;;) {
      const cuenta = Array(9).fill(1);
      for (let extra = 6; extra > 0;) { const c = entero(9); if (cuenta[c] < 3) { cuenta[c]++; extra--; } }
      const filas = [Array(9).fill(null), Array(9).fill(null), Array(9).fill(null)];
      const porFila = [0, 0, 0];
      // Primero las columnas de 3 (van en todas las filas), luego las de 2 y 1 donde haya sitio.
      const orden = [...Array(9).keys()].sort((a, b) => cuenta[b] - cuenta[a] || entero(3) - 1);
      let ok = true;
      for (const c of orden) {
        const libres = barajar([0, 1, 2]).sort((a, b) => porFila[a] - porFila[b]).filter(f => porFila[f] < 5);
        if (libres.length < cuenta[c]) { ok = false; break; }
        const elegidas = libres.slice(0, cuenta[c]).sort();
        const desde = c === 0 ? 1 : c * 10, hasta = c === 8 ? 90 : c * 10 + 9;
        const nums = barajar(Array.from({ length: hasta - desde + 1 }, (_, i) => desde + i)).slice(0, cuenta[c]).sort((a, b) => a - b);
        elegidas.forEach((f, i) => { filas[f][c] = nums[i]; porFila[f]++; });
      }
      if (ok && porFila.every(n => n === 5)) return { id: idCarton(), filas };
    }
  }
  const casillas = carton => carton.filas.flat().filter(x => x != null);

  /* Filas completas con las bolas que han salido (índices). */
  function lineas(carton, sacadas) {
    const s = new Set(sacadas);
    return carton.filas.map((f, i) => (f.filter(x => x != null).every(x => s.has(x)) ? i : -1)).filter(i => i >= 0);
  }
  const tieneLinea = (carton, sacadas) => lineas(carton, sacadas).length > 0;
  const tieneBingo = (carton, sacadas) => { const s = new Set(sacadas); return casillas(carton).every(x => s.has(x)); };
  /* Cuántas le faltan para el bingo. */
  const faltan = (carton, sacadas) => { const s = new Set(sacadas); return casillas(carton).filter(x => !s.has(x)).length; };

  /* ---------- Partida ---------- */
  const copia = x => JSON.parse(JSON.stringify(x));
  const ICONOS_APUESTA = ['moneda', 'bolsa', 'billete', 'caramelo', 'piruleta', 'chocolate', 'galleta', 'estrella'];
  const REPARTOS = [0, 20, 30, 40, 50]; // % del bote para la línea
  const APUESTA0 = { on: false, nombre: 'euros', icono: 'moneda', precio: 1, linea: 30 };
  const AJUSTES0 = { modo: 'numeros', ritmo: 8, linea: true, apuesta: APUESTA0 };

  function nueva({ ajustes, jugadores, master = null } = {}) {
    const a = { ...AJUSTES0, ...ajustes };
    a.apuesta = limpiarApuesta(a.apuesta);
    const P = { v: 1, fase: 'sala', bolsa: [], sacadas: [], jugadores: {}, lineas: [], bingos: [], ajustes: a, master: null };
    for (const [disp, j] of Object.entries(jugadores || {})) P.jugadores[disp] = { nombre: j.nombre, pide: j.pide, ayuda: !!j.ayuda, cartones: [] };
    P.master = master && P.jugadores[master] ? master : null;
    return P;
  }
  const limpiarNombre = n => String(n ?? '').replace(/\s+/g, ' ').trim().slice(0, 20) || 'Jugador';
  /* La apuesta, siempre con valores que valen (llega de un móvil). */
  function limpiarApuesta(x = {}, base = APUESTA0) {
    const a = { ...base, ...x };
    const precio = Math.round(Number(String(a.precio).replace(',', '.')) * 100) / 100;
    return {
      on: !!a.on,
      nombre: String(a.nombre ?? '').replace(/\s+/g, ' ').trim().slice(0, 16) || base.nombre,
      icono: ICONOS_APUESTA.includes(a.icono) ? a.icono : base.icono,
      precio: Number.isFinite(precio) && precio >= 0 ? Math.min(precio, 1000) : base.precio,
      linea: REPARTOS.includes(+a.linea) ? +a.linea : base.linea,
    };
  }
  const cuantos = pide => Math.max(1, Math.min(MAX_CARTONES, Math.round(+pide) || 1));

  /* Entra (o vuelve) un móvil. En la sala solo se apunta; con la partida empezada recibe ya sus
     cartones. Si vuelve, conserva los suyos (puede cambiar de nombre, no de cartones). */
  function unir(P, disp, { nombre, cartones: pide } = {}) {
    const P2 = copia(P);
    const nuevo = !P2.jugadores[disp];
    const j = (P2.jugadores[disp] ||= { cartones: [], ayuda: false });
    j.nombre = limpiarNombre(nombre);
    // Los cartones los pide al entrar; luego los decide el master.
    if (nuevo || !j.pide) j.pide = cuantos(pide);
    if (P2.fase !== 'sala' && !j.cartones.length) j.cartones = repartir(P2, j.pide);
    if (!P2.master || !P2.jugadores[P2.master]) P2.master = disp;
    return P2;
  }
  /* Si se va el master, pasa al siguiente que entró. */
  function quitar(P, disp) {
    const P2 = copia(P);
    delete P2.jugadores[disp];
    if (P2.master === disp || !P2.jugadores[P2.master]) P2.master = Object.keys(P2.jugadores)[0] ?? null;
    return P2;
  }
  /* El master (o la pantalla) cambia a un jugador: cuántos cartones (solo antes de empezar) y si
     tiene la ayuda (cuando sea). */
  function ajustarJugador(P, disp, { pide, ayuda } = {}) {
    if (!P.jugadores[disp]) return P;
    const P2 = copia(P), j = P2.jugadores[disp];
    if (pide != null && P2.fase === 'sala') j.pide = cuantos(pide);
    if (ayuda != null) j.ayuda = !!ayuda;
    return P2;
  }
  const hacerMaster = (P, disp) => (P.jugadores[disp] ? { ...copia(P), master: disp } : P);
  const esMaster = (P, disp) => !!disp && P.master === disp;
  /* Cartones nuevos que no repiten ninguno de la partida. */
  function repartir(P, n) {
    const usados = new Set(Object.values(P.jugadores).flatMap(j => j.cartones.map(c => JSON.stringify(c.filas))));
    const ids = new Set(Object.values(P.jugadores).flatMap(j => j.cartones.map(c => c.id)));
    const out = [];
    while (out.length < n) {
      const c = nuevoCarton(), k = JSON.stringify(c.filas);
      if (usados.has(k)) continue;
      while (ids.has(c.id)) c.id = idCarton();
      usados.add(k); ids.add(c.id); out.push(c);
    }
    return out;
  }

  /* Empieza: bolsa barajada y cartones para todos. */
  function empezar(P) {
    const P2 = nueva({ ajustes: P.ajustes, jugadores: P.jugadores, master: P.master });
    P2.fase = 'juego';
    P2.bolsa = barajar(NUMEROS);
    for (const j of Object.values(P2.jugadores)) j.cartones = repartir(P2, cuantos(j.pide));
    return P2;
  }
  /* Vuelve a la sala con los mismos jugadores (para otra partida). */
  const otra = P => nueva({ ajustes: P.ajustes, jugadores: P.jugadores, master: P.master });
  /* El modo solo se cambia en la sala, antes de empezar. */
  const ajustar = (P, cambios) => {
    const a = { ...P.ajustes, ...cambios };
    if (!MODOS.includes(a.modo) || (P.fase !== 'sala' && a.modo !== P.ajustes.modo)) a.modo = P.ajustes.modo;
    if (!RITMOS.includes(+a.ritmo)) a.ritmo = P.ajustes.ritmo;
    a.linea = P.fase === 'sala' ? !!a.linea : P.ajustes.linea;
    // La apuesta solo se toca antes de empezar.
    a.apuesta = P.fase === 'sala' ? limpiarApuesta(cambios.apuesta, limpiarApuesta(P.ajustes.apuesta)) : P.ajustes.apuesta;
    return { ...copia(P), ajustes: a };
  };
  const conDibujos = P => P.ajustes.modo === 'dibujos';

  /* Saca la siguiente bola. */
  function sacar(P) {
    if (P.fase !== 'juego' || !P.bolsa.length) return P;
    const P2 = copia(P);
    P2.sacadas.push(P2.bolsa.shift());
    return P2;
  }
  const actual = P => P.sacadas[P.sacadas.length - 1] ?? null;
  const lineaCantada = P => P.lineas.length > 0 && (!!P.lineaCerrada || P.lineas[0].bola < P.sacadas.length);
  const cerrarLinea = P => (P.lineas.length ? { ...copia(P), lineaCerrada: true } : P);
  const lineaAbierta = P => P.fase === 'juego' && P.ajustes.linea && !lineaCantada(P) && !P.bingos.length;

  /*
   * Alguien canta línea o bingo. Devuelve { P, ok, carton, motivo }:
   *   ok       true si es buena (ya queda apuntada)
   *   motivo   si no vale: 'no-toca' (no se juega o ya se cantó), 'no-tiene' (le falta algo)
   * Quien canta dice qué cartón (y, en la línea, qué fila): solo se comprueba eso. Sin decirlo, vale
   * con cualquiera de sus cartones. Si dos lo cantan con la misma bola, ganan los dos.
   */
  function cantar(P, disp, tipo, { carton = null, fila = null } = {}) {
    const j = P.jugadores[disp];
    if (!j || P.fase !== 'juego' || !P.sacadas.length) return { P, ok: false, motivo: 'no-toca' };
    const n = P.sacadas.length;
    const lista = tipo === 'bingo' ? P.bingos : P.lineas;
    if (tipo === 'linea' && !lineaAbierta(P)) return { P, ok: false, motivo: 'no-toca' };
    if (tipo === 'bingo' && P.bingos.length && P.bingos[0].bola < n) return { P, ok: false, motivo: 'no-toca' };
    if (lista.some(x => x.disp === disp)) return { P, ok: true, carton: lista.find(x => x.disp === disp).carton, repetido: true };
    const s = new Set(P.sacadas);
    const prueba = tipo === 'bingo' ? (c => tieneBingo(c, P.sacadas))
      : fila != null ? (c => (c.filas[fila] || []).filter(x => x != null).every(x => s.has(x)) && fila >= 0 && fila < 3)
        : (c => tieneLinea(c, P.sacadas));
    const c = j.cartones.filter(c => carton == null || c.id === carton).find(prueba);
    if (!c) return { P, ok: false, motivo: 'no-tiene' };
    const P2 = copia(P);
    (tipo === 'bingo' ? P2.bingos : P2.lineas).push({ disp, carton: c.id, bola: n });
    if (tipo === 'bingo') P2.fase = 'fin';
    return { P: P2, ok: true, carton: c.id };
  }

  /*
   * Lo que se repasa, número a número, cuando alguien canta: el cartón y la fila (línea) o el
   * cartón entero (bingo) al que menos le falta, en orden de lectura. Si es bueno, es el mismo que
   * apunta `cantar`. Si quien canta ha dicho cartón y fila, se repasa esa.
   * Devuelve { carton, fila (-1 en bingo), nums } o null si no tiene cartones.
   */
  function revisar(P, disp, tipo, { carton = null, fila = null } = {}) {
    const j = P.jugadores[disp];
    const suyos = (j?.cartones || []).filter(c => carton == null || c.id === carton);
    if (!suyos.length) return null;
    const s = new Set(P.sacadas);
    const opciones = suyos.flatMap(c => (tipo === 'bingo'
      ? [{ carton: c, fila: -1, nums: casillas(c) }]
      : c.filas.map((f, i) => ({ carton: c, fila: i, nums: f.filter(x => x != null) })).filter(o => fila == null || o.fila === fila)));
    if (!opciones.length) return null;
    const falta = o => o.nums.filter(x => !s.has(x)).length;
    return opciones.reduce((a, b) => (falta(b) < falta(a) ? b : a));
  }

  /* ---------- Apuesta ---------- */
  const cartonesDe = (P, j) => (P.fase === 'sala' ? cuantos(j.pide) : j.cartones.length);
  /* Lo que pone cada uno y el bote. */
  function bote(P) {
    const a = P.ajustes.apuesta;
    if (!a?.on) return null;
    const pone = {};
    let total = 0;
    for (const [d, j] of Object.entries(P.jugadores)) { pone[d] = Math.round(cartonesDe(P, j) * a.precio * 100) / 100; total += pone[d]; }
    total = Math.round(total * 100) / 100;
    const linea = P.ajustes.linea ? Math.round(total * a.linea) / 100 : 0;
    return { total, linea, bingo: Math.round((total - linea) * 100) / 100, pone };
  }
  /* Lo que se lleva cada ganador de línea o bingo (repartido si son varios). */
  function premio(P, tipo) {
    const b = bote(P), n = (tipo === 'bingo' ? P.bingos : P.lineas).length;
    if (!b || !n) return null;
    return Math.floor((b[tipo] / n) * 100) / 100;
  }

  /* Quién podría cantar ya y no lo ha hecho (para avisar a quien juega con dibujos). */
  const puede = (P, disp) => {
    const j = P.jugadores[disp];
    if (!j || P.fase !== 'juego') return { linea: false, bingo: false };
    return {
      linea: lineaAbierta(P) && j.cartones.some(c => tieneLinea(c, P.sacadas)),
      bingo: j.cartones.some(c => tieneBingo(c, P.sacadas)),
    };
  };

  /* Lo que se cuenta a cada móvil: lo público y sus cartones. */
  function paraMovil(P, disp) {
    const j = P.jugadores[disp];
    return {
      v: 1, fase: P.fase, sacadas: P.sacadas, total: NUMEROS.length, ajustes: P.ajustes, lineaCerrada: !!P.lineaCerrada,
      lineas: P.lineas.map(x => ({ ...x, nombre: P.jugadores[x.disp]?.nombre ?? '?' })),
      bingos: P.bingos.map(x => ({ ...x, nombre: P.jugadores[x.disp]?.nombre ?? '?' })),
      jugadores: Object.values(P.jugadores).map(x => x.nombre),
      master: P.jugadores[P.master]?.nombre ?? null, soyMaster: esMaster(P, disp),
      yo: j ? { nombre: j.nombre, pide: j.pide, ayuda: !!j.ayuda, cartones: j.cartones } : null,
      bote: bote(P), premio: { linea: premio(P, 'linea'), bingo: premio(P, 'bingo') },
      // El master ve a todos para poder repartir cartones y ayudas.
      detalle: esMaster(P, disp) ? Object.entries(P.jugadores).map(([d, x]) => ({ d, nombre: x.nombre, pide: x.pide, ayuda: !!x.ayuda, cartones: cartonesDe(P, x) })) : null,
    };
  }

  return {
    MODOS, MAX_CARTONES, RITMOS, NUMEROS, ICONOS_APUESTA, REPARTOS, limpiarApuesta, bote, premio, ajustarJugador, entero, barajar, columna,
    nuevoCarton, casillas, lineas, tieneLinea, tieneBingo, faltan,
    nueva, unir, quitar, hacerMaster, esMaster, empezar, otra, ajustar, conDibujos, sacar, actual, cantar, revisar, puede, cerrarLinea,
    lineaAbierta, lineaCantada, paraMovil, limpiarNombre,
  };
})();

if (typeof module !== 'undefined') module.exports = BingoRules;
