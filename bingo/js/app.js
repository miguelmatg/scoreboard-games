/*
 * Interfaz del bingo. Cada pestaña es una de estas:
 *   pantalla  el bombo (tele, ordenador o tablet). Crea la partida (con números o con dibujos),
 *             enseña el QR, saca las bolas con el gancho de feria (js/gancho.js), las canta con voz,
 *             las deja en su hueco del tablero y comprueba las líneas y los bingos número a número.
 *             Es quien manda y la guarda.
 *   movil     un jugador con su cartón (o varios). Se une con el QR o el código, marca y canta.
 *             Marca él siempre (si se le pasa una, se aguanta). Con la ayuda, que el master da a
 *             cada jugador, se le señalan en el cartón las que han salido y aún no ha marcado, y el botón de
 *             cantar brilla cuando ya puede. Vale con números y con dibujos.
 *   inicio    aún no se ha elegido.
 * Lo que es cada pestaña va en sessionStorage (dos pestañas del mismo navegador no se pisan).
 *
 * Depende de assets/js/core.js (SB), exit.js, countdown.js, sala.js, escaner.js,
 * vendor/peerjs y vendor/qrcode-generator, y de js/frases.js, rules.js, sonido.js, dibujar.js y gancho.js.
 *
 * Guardado local:
 *   bingo-v1          la pantalla: { codigo, P (BingoRules), pausa }
 *   bingo-movil-v1    el móvil: { codigo, activo, marcas: { [idCarton]: [números] } }
 *   bingo-perfil      el jugador: { nombre, cartones }
 *   bingo-dispositivo id fijo del móvil, para que la pantalla lo reconozca al volver
 *
 * Mensajes (dentro de la sala):
 *   móvil → pantalla   hola { nombre, cartones } · cantar { tipo: 'linea' | 'bingo', carton, fila }
 *                      mando { a: 'empezar'|'pausa'|'seguir'|'sacarYa'|'otra'|'terminar'|'ajuste'|'apuesta'|'jugador'|'quitar'|
 *                             'echar'|'master'|'probarVoz', k, v, d }  (solo el master: la pantalla no tiene mandos)
 *   pantalla → móvil   estado (BingoRules.paraMovil + codigo, canto, pausa, plazo) · resultado { tipo, ok, motivo }
 *                      anuncio { tipo, ok, nombres }
 */
{
const { $, esc, toast } = SB;
const R = BingoRules, F = BingoFrases, S = Sonido, D = Dibujar;
const STORE = SB.store('bingo-v1'), MSTORE = SB.store('bingo-movil-v1'), PERFIL = SB.store('bingo-perfil'), DSTORE = SB.store('bingo-dispositivo');
const PREFIJO = 'scoreboard-bingo-';
const idSala = codigo => PREFIJO + codigo;
const espera = ms => new Promise(ok => setTimeout(ok, ms));

const PESTANA = {
  leer: k => { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
  poner: (k, v) => { try { if (v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { /* sin almacenamiento */ } },
};

/* ---------- Qué es esta pestaña ---------- */
const params = new URLSearchParams(location.search);
const salaUrl = Sala.limpiarCodigo(params.get('sala'));
const base = location.href.split(/[?#]/)[0];
if (salaUrl) history.replaceState(null, '', base);

let PANT = STORE.load();
if (!PANT || PANT.P?.v !== 1) PANT = null;
else if (PANT.P.master === undefined) PANT.P.master = Object.keys(PANT.P.jugadores)[0] ?? null;
let M = MSTORE.load() || {};
let PF = { nombre: '', cartones: 1, ...PERFIL.load() };
delete PF.auto; delete PF.ayuda; // la ayuda ahora la da el master a cada uno

let MODO = PESTANA.leer('bingo-modo');
if (salaUrl) {
  if (M.codigo !== salaUrl) M = { codigo: salaUrl, marcas: {} };
  M.activo = true; MSTORE.save(M);
  MODO = 'movil';
} else if (!['pantalla', 'movil', 'inicio'].includes(MODO)) MODO = M.activo && Sala.limpiarCodigo(M.codigo) ? 'movil' : 'inicio';
if (MODO === 'movil' && !Sala.limpiarCodigo(M.codigo)) MODO = 'inicio';
PESTANA.poner('bingo-modo', MODO);
document.body.classList.add('es-' + MODO);

let DISP = DSTORE.load();
if (typeof DISP !== 'string' || !DISP) { DISP = 'd' + R.entero(2 ** 31).toString(36) + R.entero(2 ** 31).toString(36); DSTORE.save(DISP); }

/* Lo que solo es de la pantalla y no se guarda. */
let V = {};
const syncExit = SB.exitToMenu({
  slug: 'bingo',
  inProgress: () => MODO === 'pantalla' && PANT?.P.fase === 'juego',
  status: () => `Bola ${PANT?.P.sacadas.length ?? 0} de 90`,
});

/* El QR se calcula una vez por código: generarlo cuesta, y la pantalla se repinta con cada bola. */
const qrHechos = new Map();
const qr = texto => {
  if (!qrHechos.has(texto)) { const q = qrcode(0, 'M'); q.addData(texto); q.make(); qrHechos.set(texto, q.createSvgTag({ cellSize: 4, margin: 2, scalable: true, alt: 'Código QR para unirse' })); }
  return qrHechos.get(texto);
};
const enlace = codigo => `${base}?sala=${codigo}`;
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const mayus = s => s.charAt(0).toUpperCase() + s.slice(1);
const ico = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICO = {
  cartones: ico('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M3 14h18M9 5v14M15 5v14"/>'),
  pausa: ico('<path d="M8 5v14M16 5v14"/>'),
  seguir: ico('<path d="M7 4l13 8-13 8z"/>'),
  sacar: ico('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  voz: ico('<path d="M4 9v6h4l5 4V5L8 9Z"/><path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/>'),
  corona: ico('<path d="M3 18h18M4 16 3 7l5 4 4-7 4 7 5-4-1 9z"/>'),
  qr: ico('<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2"/>'),
};

/* ======================================================================
   Pantalla: el bombo
   ====================================================================== */
const PAN = (() => {
  let sala = null, estado = '', turno = null, ocupado = false, procesando = false;
  const cantos = []; // { disp, tipo, carton, fila } por orden de llegada
  /* Tras la primera línea buena: hasta cuándo (Date.now()) se puede cantar otra con la misma bola.
     Los reglamentos de bingo piden «un tiempo prudencial» sin dar cifra: aquí son 10 s. */
  const PLAZO_LINEA = 10000;
  let plazoLinea = 0;

  function arrancar() {
    if (!PANT) PANT = { codigo: Sala.nuevoCodigo(), P: R.nueva(), pausa: true };
    PANT.pausa = true; // al recargar, quieto hasta que alguien toque «Seguir»
    guardar();
    abrirSala();
    S.alActivar(() => pintar());
    S.musica(PANT.P.fase === 'juego' ? 'juego' : PANT.P.fase === 'fin' ? 'fin' : 'sala');
    pintar();
  }
  function guardar() { STORE.save(PANT); syncExit(); }
  const P = () => PANT.P;
  function poner(P2) { PANT.P = P2; guardar(); difundir(); }

  function abrirSala() {
    sala?.cerrar();
    sala = Sala.anfitrion({
      id: idSala(PANT.codigo),
      alHola, alMensaje, alSalir: c => { ausentes.set(c.id, Date.now()); vigilarMaster(); setTimeout(() => { pintarCab(); if (P().fase === 'sala') pintar(); difundir(); }, GRACIA + 100); },
      alEstado: (e, n) => {
        estado = e;
        // Código ocupado una y otra vez sin nadie dentro: mejor otro.
        if (e === 'ocupada' && n >= 4 && !Object.keys(P().jugadores).length) { PANT.codigo = Sala.nuevoCodigo(); guardar(); abrirSala(); }
        pintarConex();
      },
    });
  }
  const conectados = () => new Set((sala?.clientes() || []).map(c => c.id));
  /* Para enseñar quién está: un móvil que se cae y vuelve en unos segundos (WebRTC lo hace a veces,
     y más en algunas teles) no sale como «sin conexión» ni hace parpadear el contador. */
  const GRACIA = 10000, ausentes = new Map();
  const presentes = () => { const on = conectados(), ahora = Date.now(); ausentes.forEach((t, d) => { if (ahora - t < GRACIA) on.add(d); }); return on; };

  function alHola(c, h) {
    const nuevo = !P().jugadores[c.id];
    ausentes.delete(c.id);
    const P2 = R.unir(P(), c.id, h || {});
    PANT.P = P2; guardar();
    if (nuevo) { S.efecto('entra'); toast(`${esc(P2.jugadores[c.id].nombre)} se ha unido`); }
    difundir();
    if (P2.fase === 'sala' || nuevo) pintar(); else pintarCab();
    vigilarMaster();
  }
  function alMensaje(c, m) {
    if (m?.t === 'cantar' && (m.tipo === 'linea' || m.tipo === 'bingo')) {
      if (cantos.some(x => x.disp === c.id && x.tipo === m.tipo)) return;
      const carton = typeof m.carton === 'string' ? m.carton : null, fila = [0, 1, 2].includes(m.fila) ? m.fila : null;
      cantos.push({ disp: c.id, tipo: m.tipo, carton, fila: m.tipo === 'linea' ? fila : null });
      atenderCantos();
    } else if (m?.t === 'mando' && R.esMaster(P(), c.id)) mando(m);
  }
  /* Lo que el master hace desde su móvil: lo mismo que los botones de la pantalla. */
  function mando({ a, k, v, d }) {
    const fase = P().fase;
    if (a === 'empezar' && fase === 'sala') empezar();
    else if (a === 'pausa' && fase === 'juego') pausar(true);
    else if (a === 'seguir' && fase === 'juego') pausar(false);
    else if (a === 'sacarYa' && fase === 'juego') sacarYa();
    else if (a === 'otra' && fase !== 'sala') otra();
    else if (a === 'ajuste' && ['modo', 'linea', 'ritmo'].includes(k)) {
      const val = k === 'ritmo' ? (R.RITMOS.includes(+v) ? +v : null) : k === 'linea' ? !!v : R.MODOS.includes(v) ? v : null;
      if (val != null) ajuste(k, val);
    } else if (a === 'apuesta' && ['on', 'nombre', 'icono', 'precio', 'linea'].includes(k)) apuesta(k, v);
    else if (a === 'jugador' && ['pide', 'ayuda'].includes(k)) jugador(d, k, v);
    else if (a === 'quitar' && P().jugadores[d] && !R.esMaster(P(), d)) quitar(d);
    else if (a === 'echar') echar();
    else if (a === 'master' && P().jugadores[d]) hacerMaster(d);
    else if (a === 'terminar' && fase === 'juego') { otra(); toast('Partida terminada'); }
    else if (a === 'probarVoz') { S.efecto('bola'); S.decir(F.voz(22, { dibujos: R.conDibujos(P()) })); }
  }
  /* Si el móvil del master se apaga o se va y no vuelve en 60 s seguidos, pasa a otro que esté
     conectado, para que siempre haya alguien que pueda llevar la partida. Si vuelve antes, no cambia. */
  let relevo = null;
  function vigilarMaster() {
    clearTimeout(relevo);
    const m = P().master;
    if (m && conectados().has(m)) return;
    relevo = setTimeout(() => {
      const on = conectados(), m2 = P().master;
      if (m2 && on.has(m2)) return;
      const otro = Object.keys(P().jugadores).find(d => on.has(d));
      if (otro) { hacerMaster(otro); toast(`${esc(P().jugadores[otro].nombre)} es ahora el master`); }
    }, 60000);
  }
  function apuesta(k, v) { poner(R.ajustar(P(), { apuesta: { [k]: k === 'on' ? !!v : v } })); pintar(); }
  function jugador(d, k, v) { poner(R.ajustarJugador(P(), d, { [k]: k === 'ayuda' ? !!v : +v })); pintar(); }
  function enviarEstado(c) {
    sala?.enviar(c.id, { t: 'estado', ...R.paraMovil(P(), c.id), codigo: PANT.codigo, pausa: !!PANT.pausa, canto: V.canto ? { tipo: V.canto.tipo, nombre: V.canto.nombre } : null, plazo: plazoLinea > Date.now() ? plazoLinea - Date.now() : 0, enLinea: R.esMaster(P(), c.id) ? [...presentes()] : null });
  }
  function difundir() { (sala?.clientes() || []).forEach(enviarEstado); }

  /* ---------- Sacar bolas ----------
     Cada bola: el gancho la saca (72 % del tiempo elegido) y se abre (el resto); entonces se apunta,
     se manda a los móviles y se canta; luego vuela a su hueco y, de vez en cuando, una coletilla. */
  let hastaColetilla = 5 + R.entero(4), ultimaColetilla = '';
  function programar(ms) { clearTimeout(turno); turno = setTimeout(siguiente, ms); }
  function parar() { clearTimeout(turno); turno = null; }
  /* Una bola o una comprobación a medias se quedan ahí si se corta la partida (se termina o se echa
     a todos): lo que venía detrás del `await vivo(…)` ya no se hace, que volvería a poner la de antes. */
  let tanda = 0;
  async function vivo(algo) {
    const t = tanda, res = await algo;
    return t === tanda ? res : new Promise(() => {});
  }
  function cortar() {
    tanda++; parar();
    cantos.length = 0; plazoLinea = 0; ocupado = false; procesando = false;
    V = {}; anuncio(null);
  }
  const sigue = () => MODO === 'pantalla' && P().fase === 'juego' && !PANT.pausa && !cantos.length && !procesando;
  async function siguiente() {
    if (!sigue() || ocupado) return;
    if (!P().bolsa.length) { PANT.pausa = true; guardar(); pintar(); toast('Ya han salido todas las bolas'); return; }
    ocupado = true; pintar();
    const ms = P().ajustes.ritmo * 1000, dib = R.conDibujos(P()), maq = $('maq');
    const sale = SB.reducedMotion || !maq ? true : await vivo(Gancho.sacar(maq, { ms: ms * 0.72, vale: sigue, sonido: S.efecto }));
    if (!sale || !sigue()) { ocupado = false; pintar(); return; }
    const P2 = R.sacar(P()), n = R.actual(P2);
    V.abriendo = true;
    await vivo(abrirBola(n, { dibujo: dib, ms: SB.reducedMotion ? 400 : ms * 0.28 }));
    V.abriendo = false;
    V.volando = n;
    poner(P2); pintar(); S.efecto('bola');
    if (P().bolsa.length === 5) toast('¡Quedan 5 bolas!');
    await vivo(S.decir(F.voz(n, { dibujos: dib })));
    await vivo(volarAlHueco(n, dib));
    V.volando = null; pintar();
    if (--hastaColetilla <= 0 && sigue()) {
      hastaColetilla = 5 + R.entero(4);
      const cuando = R.lineaAbierta(P()) ? 'linea' : 'bingo';
      const vale = F.COLETILLAS.filter(c => (c.cuando === 'siempre' || c.cuando === cuando) && c.id !== ultimaColetilla);
      const c = vale[R.entero(vale.length)];
      ultimaColetilla = c.id;
      bocadillo(c.texto);
      await vivo(S.decir(c));
      bocadillo(null);
    }
    ocupado = false;
    if (sigue()) programar(500); else pintar();
  }
  function pausar(si) {
    PANT.pausa = si; guardar(); difundir();
    if (si) parar(); else if (!ocupado) programar(600);
    pintar();
  }
  async function sacarYa() { if (ocupado || procesando || cantos.length) return; parar(); const p = PANT.pausa; PANT.pausa = false; await vivo(siguiente()); if (p) { PANT.pausa = true; parar(); guardar(); pintar(); } }

  /* ---------- Línea y bingo ---------- */
  async function atenderCantos() {
    if (procesando) return;
    procesando = true;
    parar();
    while (ocupado) await vivo(espera(150));
    for (;;) {
    while (cantos.length) {
      const c = cantos[0], j = P().jugadores[c.disp];
      if (!j) { cantos.shift(); continue; }
      const tipo = c.tipo === 'bingo' ? 'BINGO' : 'LÍNEA';
      V.canto = { ...c, nombre: j.nombre };
      anuncio(`<span class="an-t">¡${esc(j.nombre)} canta</span><b class="an-g">${tipo}!</b><span class="an-s">Vamos a comprobarlo…</span>`, 'canto');
      S.efecto('canto'); difundir();
      await vivo(espera(700));
      const frases = F.CANTAN[c.tipo], k = R.entero(frases.length);
      await vivo(S.decir({ id: `canta-${c.tipo}-${k + 1}`, texto: frases[k] }));
      const elige = { carton: c.carton, fila: c.fila };
      const res = R.cantar(P(), c.disp, c.tipo, elige);
      if (res.motivo !== 'no-toca' && !res.repetido) await vivo(repasar(c, j, elige));
      if (res.ok && !res.repetido) poner(res.P);
      // La primera línea buena abre el plazo para que otro que también la tenga la cante.
      if (res.ok && c.tipo === 'linea' && !plazoLinea) plazoLinea = Date.now() + PLAZO_LINEA;
      V.canto = null;
      sala?.enviar(c.disp, { t: 'resultado', tipo: c.tipo, ok: res.ok, motivo: res.motivo || null });
      const ganan = (c.tipo === 'bingo' ? P().bingos : P().lineas).map(x => P().jugadores[x.disp]).filter(Boolean);
      const nombres = ganan.map(x => x.nombre);
      if (res.ok) {
        const cart = j.cartones.find(x => x.id === res.carton);
        const fila = c.tipo === 'linea' && cart ? (c.fila ?? R.lineas(cart, P().sacadas)[0]) : -1;
        const gana = R.premio(P(), c.tipo), ap = P().ajustes.apuesta;
        anuncio(`<b class="an-g">¡${tipo}!</b><span class="an-t">${esc(j.nombre)}</span>${gana != null ? `<span class="an-s an-premio">${iconoAp(ap)} Se lleva ${fmt(gana)} ${esc(ap.nombre)}</span>` : ''}${cart ? D.carton(cart, { vista: P().ajustes.modo, marcadas: new Set(P().sacadas), fila }) : ''}`, 'gana', true);
        S.efecto(c.tipo); confeti();
        (sala?.clientes() || []).forEach(x => sala.enviar(x.id, { t: 'anuncio', tipo: c.tipo, ok: true, nombres }));
        difundir();
        await vivo(S.decir({ id: `bien-${c.tipo}`, texto: F.FRASES[`bien-${c.tipo}`] }));
        await vivo(espera(c.tipo === 'bingo' ? 4000 : 3500));
      } else {
        anuncio(`<span class="an-t">${esc(j.nombre)}…</span><b class="an-g">¡No vale!</b><span class="an-s">${res.motivo === 'no-toca' ? 'Ahora no se puede cantar eso' : 'Aún le falta alguno'}</span>`, 'novale');
        S.efecto('novale'); difundir();
        await vivo(S.decir({ id: 'no-vale', texto: F.FRASES['no-vale'] }));
        await vivo(espera(1200));
      }
      cantos.shift();
    }
    // ¿Alguna línea más? Se espera el plazo (al menos 5 s tras el último canto) y se cierra para todos.
    if (!plazoLinea || P().fase !== 'juego' || !R.lineaAbierta(P())) { plazoLinea = 0; break; }
    plazoLinea = Math.max(plazoLinea, Date.now() + 5000);
    anuncio(`<b class="an-g">¿Alguna línea más?</b><span class="an-t">Quien también la tenga, que la cante ya</span><span class="an-s plazo" id="plazoT"></span>`, 'plazo');
    difundir();
    S.decir({ id: 'alguna-linea', texto: F.FRASES['alguna-linea'] });
    while (Date.now() < plazoLinea && !cantos.length) {
      const t = $('plazoT');
      if (t) t.textContent = `Se cierra en ${Math.ceil((plazoLinea - Date.now()) / 1000)} s`;
      await vivo(espera(200));
    }
    if (cantos.length) continue;
    plazoLinea = 0;
    poner(R.cerrarLinea(P()));
    anuncio(`<b class="an-g">¡Línea cerrada!</b><span class="an-s">Seguimos jugando para bingo</span>`, 'cerrada');
    pintar();
    await vivo(S.decir({ id: 'linea-cerrada', texto: F.FRASES['linea-cerrada'] }));
    await vivo(espera(900));
    break;
    }
    anuncio(null);
    procesando = false;
    if (P().fase === 'fin') S.musica('fin');
    pintar(); difundir();
    if (P().fase === 'juego' && !PANT.pausa) programar(1500);
  }

  /* Repasa el cartón como lo haría quien canta en la sala: casilla a casilla, diciendo cada una en
     la línea (en el bingo, solo el sonido, que son 15). Se para en la primera que no ha salido. */
  async function repasar(c, j, elige) {
    const rev = R.revisar(P(), c.disp, c.tipo, elige);
    if (!rev) return;
    const dib = R.conDibujos(P()), s = new Set(P().sacadas), linea = c.tipo === 'linea';
    anuncio(`<span class="an-t">Comprobando ${linea ? 'la línea' : 'el bingo'} de ${esc(j.nombre)}</span>${D.carton(rev.carton, { vista: P().ajustes.modo, cabecera: `${esc(j.nombre)} · Nº ${rev.carton.id}` })}<span class="an-s rev-t" id="revT">&nbsp;</span>`, 'revisa', true);
    const caja = $('anuncio');
    if (linea) caja.querySelectorAll('.carton-g > .cas').forEach((x, i) => x.classList.toggle('otra-fila', Math.floor(i / 9) !== rev.fila));
    const paso = linea ? 700 : 420;
    await vivo(espera(500));
    for (const n of rev.nums) {
      const cel = caja.querySelector(`.cas[data-n="${n}"]`), ok = s.has(n);
      cel?.classList.add('mira');
      const nombre = dib ? mayus(F.de(n).dibujo) : `El ${n}`;
      $('revT').textContent = `${nombre}…`;
      if (linea) await vivo(S.decir(F.repaso(n, { dibujos: dib })));
      else await vivo(espera(paso));
      cel?.classList.remove('mira');
      cel?.classList.add(ok ? 'ok' : 'mal');
      S.efecto(ok ? 'tic' : 'fallo');
      $('revT').textContent = `${nombre}: ${ok ? '¡sí ha salido!' : 'no ha salido'}`;
      await vivo(espera(ok ? paso * 0.6 : 1400));
      if (!ok) return;
    }
    $('revT').textContent = '¡Está todo!';
    await vivo(espera(700));
  }

  /* ---------- Acciones ---------- */
  async function empezar() {
    if (!Object.keys(P().jugadores).length) { toast('Que se una alguien primero con el QR'); return; }
    poner(R.empezar(P()));
    PANT.pausa = false; guardar();
    SB.pantallaCompleta?.pedir();
    S.musica('juego');
    pintar();
    await vivo(S.decir({ id: 'empezamos', texto: F.FRASES.empezamos }));
    programar(800);
  }
  function otra() { cortar(); poner(R.otra(P())); PANT.pausa = true; guardar(); S.musica('sala'); pintar(); }
  function ajuste(k, v) { poner(R.ajustar(P(), { [k]: v })); pintar(); }
  function quitar(disp) { sala?.expulsar(disp); poner(R.quitar(P(), disp)); pintar(); }
  /* Fuera todos: sala vacía con otro código. Se quedan los ajustes (modo, tiempo, apuesta…). */
  function echar() {
    cortar();
    clearTimeout(relevo); ausentes.clear();
    sala?.despedir(); sala = null;
    PANT = { codigo: Sala.nuevoCodigo(), P: R.nueva({ ajustes: P().ajustes }), pausa: true };
    guardar();
    abrirSala();
    S.musica('sala');
    pintar();
    toast('Sala vacía. Ya puede entrar gente nueva');
  }
  function hacerMaster(disp) { poner(R.hacerMaster(P(), disp)); pintar(); }

  return {
    arrancar, echar, conectados, presentes,
    estado: () => estado, ocupado: () => ocupado || procesando, sacando: () => ocupado,
  };
})();

/* ======================================================================
   Móvil: el cartón
   ====================================================================== */
const MOV = (() => {
  let enl = null, estado = 'conectando', E = null, razon = null, ultimaVista = null;
  function empezar() {
    if (enl || !PF.nombre) return;
    enl = Sala.invitado({
      destino: idSala(M.codigo), id: DISP,
      hola: () => ({ nombre: PF.nombre, cartones: PF.cartones }),
      alEstado: (e, motivo) => {
        estado = e; pintarConex();
        if (e !== 'expulsado') return;
        razon = motivo === 'todos' ? 'todos' : 'expulsado';
        // Que al recargar o al volver otro día no intente entrar solo.
        M.activo = false; MSTORE.save(M); PESTANA.poner('bingo-modo', 'inicio');
        $('menu').close(); anuncio(null);
        solo(false);
      },
      alMensaje: m => {
        if (m.t === 'estado') {
          const antes = E;
          E = m;
          if (antes && E.sacadas.length > antes.sacadas.length) alSalirBola();
          if (antes && antes.fase !== 'juego' && E.fase === 'juego') { M.marcas = {}; MSTORE.save(M); S.efecto('entra'); SB.pantallaCompleta?.pedir(); }
          if (E.fase !== 'juego') { V.elegir = null; if (V.solo) solo(false); }
          pintar();
        } else if (m.t === 'resultado') {
          V.cantado = null;
          if (!m.ok) { S.efecto('novale'); toast(m.motivo === 'no-toca' ? 'Ahora no se puede cantar eso' : '¡Aún te falta alguno!'); }
          pintar();
        } else if (m.t === 'anuncio' && m.ok) {
          const yo = E?.yo?.nombre, mia = m.nombres.includes(yo);
          S.efecto(m.tipo);
          anuncio(`<b class="an-g">¡${m.tipo === 'bingo' ? 'BINGO' : 'LÍNEA'}!</b><span class="an-t">${mia ? '¡Has ganado tú!' : esc(m.nombres.join(' y '))}</span>`, mia ? 'gana' : 'otro');
          if (mia) confeti();
          setTimeout(() => anuncio(null), 4000);
        }
      },
    });
  }
  const ayuda = () => !!E?.yo?.ayuda;
  /* Ha salido bola. Sin ayuda no se avisa de nada: hay que estar atento. Con la ayuda (para los
     peques, o para quien quiera) suena un aviso si la tienes y se señala la casilla, pero la marca él. */
  function alSalirBola() {
    if (!ayuda()) return;
    const n = E.sacadas[E.sacadas.length - 1];
    if (E.yo?.cartones.some(c => R.casillas(c).includes(n))) S.efecto('toque');
  }
  const marcadas = id => new Set(M.marcas?.[id] || []);
  function marcar(id, n, si) {
    M.marcas ||= {};
    const s = new Set(M.marcas[id] || []);
    if (si ?? !s.has(n)) s.add(n); else s.delete(n);
    M.marcas[id] = [...s];
    MSTORE.save(M);
  }
  /* Se canta diciendo qué cartón y, en la línea, qué fila: la pantalla solo comprueba esa. */
  function cantar(tipo, carton = null, fila = null) {
    if (!E || E.fase !== 'juego' || V.cantado) return;
    V.cantado = tipo; V.elegir = null;
    S.efecto('canto');
    enl?.enviar({ t: 'cantar', tipo, carton, fila });
    pintar();
    setTimeout(() => { if (V.cantado === tipo) { V.cantado = null; pintar(); } }, 15000);
  }
  function perfil() { enl?.presentarse(); if (!enl) empezar(); }
  function mando(m) { enl?.enviar({ t: 'mando', ...m }); }
  function salir() { enl?.cerrar(); enl = null; M.activo = false; MSTORE.save(M); PESTANA.poner('bingo-modo', 'inicio'); location.replace(base); }
  function cambiarVista(v) { if (ultimaVista === v) return; ultimaVista = v; }
  return { empezar, marcadas, marcar, cantar, perfil, salir, mando, cambiarVista, ayuda, estado: () => estado, E: () => E, razon: () => razon };
})();

/* ======================================================================
   Pintar
   ====================================================================== */
function pintarConex() {
  const e = $('conex');
  let t = '';
  if (MODO === 'movil' && PF.nombre) {
    const s = MOV.estado();
    t = s === 'conectando' ? 'Conectando con la pantalla…' : s === 'sin-anfitrion' ? 'No encuentro la pantalla. ¿Está abierta? Si ahora tiene otro código, escanéalo. Sigo intentándolo…' : s === 'fuera' ? 'Este móvil se ha abierto en otra pestaña' : '';
  } else if (MODO === 'pantalla') {
    const s = PAN.estado();
    t = s === 'sin-servidor' ? 'Sin conexión a internet: los móviles no pueden unirse. Reintentando…' : s === 'error' ? 'Problema de conexión. Reintentando…' : '';
  }
  e.textContent = t;
  e.classList.toggle('hide', !t);
}
function pintarCab() {
  const c = $('cabInfo');
  if (MODO === 'pantalla') {
    const P = PANT.P, n = Object.keys(P.jugadores).length, on = PAN.presentes();
    const conectados = Object.keys(P.jugadores).filter(d => on.has(d)).length;
    c.innerHTML = `<span class="chip">${plural(n, 'jugador', 'jugadores')}${n && conectados < n ? ` · ${conectados} conectados` : ''}</span><span class="cab-cod">Únete con el código <b>${PANT.codigo}</b></span>`;
  } else if (MODO === 'movil') {
  } else c.innerHTML = '';
}

let anunciando = false;
function anuncio(html, cls = '', grande = false) {
  const a = $('anuncio');
  anunciando = !!html;
  if (!html) { a.classList.add('hide'); a.innerHTML = ''; return; }
  bocadillo(null); // que la frase no asome por detrás del cartón que se comprueba
  a.className = `anuncio ${cls}${grande ? ' grande' : ''}`;
  a.innerHTML = `<div class="an-c">${html}</div>`;
}
function confeti() {
  if (SB.reducedMotion) return;
  const caja = document.createElement('div');
  caja.className = 'confeti';
  caja.innerHTML = Array.from({ length: 60 }, (_, i) => `<i style="--x:${R.entero(100)}vw;--r:${R.entero(720) - 360}deg;--d:${(R.entero(120) / 100).toFixed(2)}s;--t:${(2 + R.entero(150) / 100).toFixed(2)}s;background:${D.COLORES[i % D.COLORES.length]}"></i>`).join('');
  document.body.append(caja);
  setTimeout(() => caja.remove(), 5000);
}

/* Mientras alguien escribe o elige en un campo, no se repinta (se le cerraría el teclado o la
   lista); se pinta en cuanto lo suelta. */
let pintarLuego = false;
const escribiendo = () => { const a = document.activeElement; return !!a && $('app').contains(a) && a.matches('input,textarea,select'); };
$('app').addEventListener('focusout', () => setTimeout(() => { if (pintarLuego && !escribiendo()) { pintarLuego = false; pintar(); } }, 0));
function pintar() {
  pintarCab();
  pintarConex();
  if (escribiendo()) { pintarLuego = true; return; }
  pintarLuego = false;
  const app = $('app');
  if (MODO === 'pantalla') pintarPantalla(app);
  else if (MODO === 'movil') app.innerHTML = vistaMovil();
  else app.innerHTML = vistaInicio();
}

/* ---------- Inicio ---------- */
function vistaInicio() {
  return `<div class="inicio">
  <section class="tarj">
   ${Gancho.html({ quedan: 60 })}
   <h1 class="tit">Bingo</h1>
   <p class="sub">Una pantalla hace de bombo y canta las bolas. Cada uno juega con su cartón en el móvil, con números o con dibujos para los peques.</p>
  </section>
  <section class="tarj">
   <h2 class="et">¿Qué es este aparato?</h2>
   <div class="pila">
    <button class="pri" data-a="serPantalla">Esta es la pantalla (el bombo)</button>
    <p class="nota">La tele, el ordenador o una tablet que veáis todos. Enseña el QR para unirse y la partida; no hace falta tocarla, la lleva el master desde su móvil.</p>
   </div>
   <div class="pila">
    <h2 class="et">Jugar con mi móvil</h2>
    <div class="codigo-f"><input id="codSala" class="codigo-in" inputmode="text" autocomplete="off" autocapitalize="characters" maxlength="6" placeholder="Código" aria-label="Código de la partida" value="${esc(V.cod || '')}"><button class="pri peq" data-a="unirme">Entrar</button></div>
    <button class="sec" data-a="escanear">${ICO.qr} Escanear el QR</button>
   </div>
  </section>
 </div>`;
}

/* ---------- Pantalla ----------
   La máquina (#maq) no se vuelve a pintar mientras dura la partida, para que el gancho se mueva
   sin cortes: solo se repintan la bola abierta (#actual) y la columna del tablero (#tvDer). */
function pintarPantalla(app) {
  const P = PANT.P;
  if (P.fase === 'sala') { app.innerHTML = salaPantalla(P); return; }
  const dib = R.conDibujos(P);
  if ($('maq')?.dataset.modo !== P.ajustes.modo) {
    app.innerHTML = `<div class="tv">
  <section class="tv-izq">
   <div id="maq" class="maq" data-modo="${P.ajustes.modo}">${Gancho.html({ quedan: P.bolsa.length, dibujos: dib })}</div>
   <div id="bocadillo" class="bocadillo hide"></div>
   <div id="actual" class="actual"></div>
  </section>
  <section class="tv-der" id="tvDer"><div id="tvTab" class="tv-tab"></div><div id="tvPie"></div></section>
 </div>`;
  }
  if (!PAN.sacando()) Gancho.rellenar($('maq'), P.bolsa.length);
  if (!V.abriendo) poner1($('actual'), actualHtml(P, dib));
  const [tab, pie] = derechaHtml(P, dib);
  if (poner1($('tvTab'), tab)) medirTablero();
  poner1($('tvPie'), pie);
}
/* Cambia el HTML de una pieza solo si es distinto: cada repintado de la tele cuesta, y más en una
   tele lenta. Devuelve true si lo ha cambiado. */
function poner1(el, html) {
  if (!el || el.__html === html) return false;
  el.innerHTML = html; el.__html = html;
  return true;
}
/* Lo que mide cada hueco del tablero (--hz), lo más grande que quepa en su casilla. Se mide en vez
   de usar container queries, que los navegadores de muchas teles no entienden. */
function medirTablero() {
  const t = $('tvTab')?.querySelector('.tablero'), c = t?.querySelector('.tb');
  if (!c) return;
  const r = c.getBoundingClientRect(), hz = Math.max(12, Math.floor(Math.min(r.width, r.height) * 0.92));
  if (t.__hz !== hz) { t.__hz = hz; t.style.setProperty('--hz', `${hz}px`); }
}
let medirLuego = 0;
addEventListener('resize', () => { cancelAnimationFrame(medirLuego); medirLuego = requestAnimationFrame(medirTablero); });
function actualHtml(P, dib) {
  const n = R.actual(P);
  if (n == null) return `<div class="espera"><b class="actual-n">¡Preparados!</b><span class="actual-a">El gancho va a por la primera bola</span></div>`;
  return D.premio(n, { dibujo: dib });
}
function derechaHtml(P, dib) {
  const fin = P.fase === 'fin';
  const ult = P.sacadas.filter(x => x !== V.volando).slice(-6, -1).reverse();
  const ganadores = (l) => l.map(x => esc(P.jugadores[x.disp]?.nombre ?? '?')).join(' y ');
  const master = P.jugadores[P.master]?.nombre;
  return [D.tablero(P.sacadas, { dibujos: dib, fuera: V.volando }), `<div class="tv-pie">
    <div class="pie-f">
     <span class="et">Anteriores</span>
     <div class="anteriores">${ult.map(x => D.bola(x, { dibujo: dib })).join('') || '<span class="nota">—</span>'}</div>
     <span class="premios">${P.ajustes.linea ? `<span class="premio${P.lineas.length ? ' hecho' : ''}">Línea${P.lineas.length ? `: ${ganadores(P.lineas)}` : ''}</span>` : ''}<span class="premio${P.bingos.length ? ' hecho' : ''}">Bingo${P.bingos.length ? `: ${ganadores(P.bingos)}` : ''}</span></span>
    </div>
    <div class="pie-f estado-tv">
     ${fin ? '<b>Partida terminada</b><small>El master puede empezar otra</small>' : PANT.pausa ? `<b>${ICO.pausa} En pausa</b><small>El master la sigue desde su móvil</small>` : `<b>${P.sacadas.length} de 90</b><small>Una bola cada ${P.ajustes.ritmo} s</small>`}
     ${master ? `<small>${ICO.corona} Master: ${esc(master)}</small>` : ''}
     ${(() => { const bt = R.bote(P), ap = P.ajustes.apuesta; return bt ? `<span class="bote">${iconoAp(ap)} Bote <b>${fmt(bt.total)} ${esc(ap.nombre)}</b></span>` : ''; })()}
    </div>
    <span class="tv-qr" title="Escanea para unirte">${qr(enlace(PANT.codigo))}<b>${PANT.codigo}</b></span>
   </div>
   ${sonidoHtml()}`];
}

/* La bola sale por la trampilla, cae delante de la máquina y se abre. Con números es una bola de
   feria transparente con otra de color dentro: el número solo se ve al abrirla. Con dibujos es una
   figura sin forma de nada que da vueltas y se convierte en el dibujo. Dura `ms`. */
async function abrirBola(n, { dibujo, ms }) {
  const caja = $('actual');
  if (!caja) return;
  const c = D.color(n);
  caja.innerHTML = dibujo
    ? `<div class="rev dib"><span class="figura"><svg viewBox="-15 -15 30 30" aria-hidden="true"><path d="${Gancho.FORMAS[R.entero(Gancho.FORMAS.length)]}" fill="${c}" stroke="#1e1a1d" stroke-width="2.4" stroke-linejoin="round"/></svg></span><span class="destello"></span>${D.premio(n, { dibujo: true })}</div>`
    : `<div class="rev"><span class="capsula" style="--c:${c}"><span class="cap cap-a"></span><span class="cap cap-b"></span></span>${D.premio(n)}</div>`;
  if (SB.reducedMotion) { await espera(ms); return; }
  const t = f => Math.max(60, ms * f);
  const an = (el, kf, dur, easing = 'ease-in-out') => el?.animate(kf, { duration: dur, easing, fill: 'both' }).finished;
  // Sale de la trampilla de la máquina.
  const tr = $('maq')?.querySelector('.trampilla')?.getBoundingClientRect();
  const pieza = caja.querySelector(dibujo ? '.figura' : '.capsula'), r = pieza.getBoundingClientRect();
  const dx = tr ? tr.left + tr.width / 2 - (r.left + r.width / 2) : 0, dy = tr ? tr.top + tr.height / 2 - (r.top + r.height / 2) : -200;
  const premio = caja.querySelector(dibujo ? '.obj' : '.interior');
  premio.style.opacity = '0';
  await an(pieza, [
    { transform: `translate(${dx}px,${dy}px) scale(.3)`, offset: 0 },
    { transform: 'translate(0,0) scale(1)', offset: 0.7, easing: 'cubic-bezier(.3,0,.7,1)' },
    { transform: 'translate(0,-14%) scale(1)', offset: 0.85 },
    { transform: 'translate(0,0) scale(1)', offset: 1 },
  ], t(0.35), 'linear');
  if (dibujo) {
    await an(pieza, [{ transform: 'rotate(0) scale(1)' }, { transform: 'rotate(200deg) scale(1.15)' }, { transform: 'rotate(380deg) scale(1.25)' }], t(0.3));
    S.efecto('magia');
    an(caja.querySelector('.destello'), [{ transform: 'scale(.2)', opacity: 1 }, { transform: 'scale(1.6)', opacity: 0 }], t(0.2), 'ease-out');
    await an(pieza, [{ transform: 'rotate(380deg) scale(1.25)', opacity: 1 }, { transform: 'rotate(420deg) scale(1.8)', opacity: 0 }], t(0.12));
    premio.style.opacity = '';
    await an(premio, [{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(1.12)', opacity: 1, offset: 0.7 }, { transform: 'scale(1)', opacity: 1 }], t(0.23), 'ease-out');
    return;
  }
  // Se tambalea, se abre en dos y sale rodando la bola de color con el número.
  await an(pieza, [{ transform: 'rotate(0)' }, { transform: 'rotate(-14deg)' }, { transform: 'rotate(12deg)' }, { transform: 'rotate(0)' }], t(0.15));
  S.efecto('abre');
  const tapa = caja.querySelector('.capsula .cap-a'), base = caja.querySelector('.capsula .cap-b');
  an(tapa, [{ transform: 'none' }, { transform: 'translate(-70%,-35%) rotate(-40deg)' }], t(0.15), 'ease-out');
  an(base, [{ transform: 'none' }, { transform: 'translate(70%,25%) rotate(30deg)' }], t(0.15), 'ease-out');
  premio.style.opacity = '';
  const dicho = premio.querySelector('i');
  if (dicho) dicho.style.opacity = '0';
  await an(premio.querySelector('.bola'), [
    { transform: 'scale(.35) rotate(-220deg)', opacity: 0.6 },
    { transform: 'scale(1.15) rotate(15deg)', opacity: 1, offset: 0.7 },
    { transform: 'scale(1) rotate(0)', opacity: 1 },
  ], t(0.35), 'cubic-bezier(.2,.8,.3,1)');
  if (dicho) { dicho.style.opacity = ''; dicho.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 300 }); }
}

/* Después de cantarla, la bola vuela a su hueco del tablero. */
async function volarAlHueco(n, dibujo) {
  const hueco = document.querySelector(`.tablero .tb[data-n="${n}"] .agujero`)?.getBoundingClientRect();
  const desde = $('actual')?.querySelector('.interior .bola, .obj-c')?.getBoundingClientRect();
  if (!hueco || !desde || SB.reducedMotion) return;
  const v = document.createElement('div');
  v.className = 'vuela';
  v.innerHTML = D.bola(n, { dibujo });
  Object.assign(v.style, { left: `${hueco.left}px`, top: `${hueco.top}px`, width: `${hueco.width}px`, height: `${hueco.height}px` });
  document.body.append(v);
  const k = Math.max(desde.width, desde.height) / hueco.width;
  const dx = desde.left + desde.width / 2 - (hueco.left + hueco.width / 2), dy = desde.top + desde.height / 2 - (hueco.top + hueco.height / 2);
  await v.animate([
    { transform: `translate(${dx}px,${dy}px) scale(${k})`, opacity: 0.4 },
    { transform: `translate(${dx * 0.4}px,${dy * 0.4 - 60}px) scale(${(k + 1) / 2})`, opacity: 1, offset: 0.5 },
    { transform: 'none', opacity: 1 },
  ], { duration: 750, easing: 'ease-in-out', fill: 'both' }).finished;
  S.efecto('marca');
  setTimeout(() => v.remove(), 30);
}

/* Bocadillo de la máquina para las coletillas («¡Atentos a sus cartones!»). */
function bocadillo(texto) {
  const b = $('bocadillo');
  if (!b) return;
  if (anunciando) texto = null;
  b.textContent = texto || '';
  b.classList.toggle('hide', !texto);
}
function salaPantalla(P) {
  const js = Object.entries(P.jugadores), on = PAN.presentes(), a = P.ajustes, bt = R.bote(P);
  return `<div class="tv tv-sala">
  <section class="tarj sala-qr">
   <h1 class="tit">¡A jugar!</h1>
   <p class="sub">Escanea el QR con la cámara del móvil o abre el Bingo y escribe el código.</p>
   <div class="qr">${qr(enlace(PANT.codigo))}</div>
   <p class="codigo-g"><small>Código</small><b>${PANT.codigo}</b></p>
  </section>
  <section class="tarj sala-j">
   <h2 class="et">Jugadores (${js.length})</h2>
   <ul class="jugadores">${js.map(([d, j]) => `<li class="${on.has(d) ? '' : 'off'}${P.master === d ? ' es-master' : ''}"><b>${esc(j.nombre)}${P.master === d ? ` <span class="rol">${ICO.corona} Master</span>` : ''}</b><small>${plural(j.pide, 'cartón', 'cartones')}${j.ayuda ? ' · con ayuda' : ''}${on.has(d) ? '' : ' · sin conexión'}</small></li>`).join('') || '<li class="vacio">Aún no hay nadie. ¡Escanead el QR!</li>'}</ul>
   <p class="nota">${js.length ? `El <b>master</b> prepara la partida desde su móvil: reglas, cartones y ayudas, y cuándo empezar. Esta pantalla solo enseña el juego.` : 'El primero que entre será el <b>master</b> y llevará la partida desde su móvil. Esta pantalla solo enseña el juego.'}</p>
   ${js.length ? '<button class="sec peq echar" data-a="echar">Echar a todos</button>' : ''}
   <h2 class="et">La partida</h2>
   <ul class="resumen">
    <li><span>Juego</span><b>${a.modo === 'dibujos' ? 'Con dibujos' : 'Con números'}</b></li>
    <li><span>Premios</span><b>${a.linea ? 'Línea y bingo' : 'Solo bingo'}</b></li>
    <li><span>Cada bola</span><b>${a.ritmo} segundos</b></li>
    ${bt ? `<li><span>Bote</span><b>${iconoAp(a.apuesta)} ${fmt(bt.total)} ${esc(a.apuesta.nombre)}</b><small>${fmt(a.apuesta.precio)} por cartón${a.linea ? ` · línea ${fmt(bt.linea)} · bingo ${fmt(bt.bingo)}` : ''}</small></li>` : ''}
   </ul>
  </section>
  ${sonidoHtml()}
 </div>`;
}
/* Sin un toque, el navegador no deja sonar la voz: se pide una vez, encima de todo. */
const sonidoHtml = () => (S.activo() ? '' : `<button class="activar-son" data-a="sonido">${ICO.voz} Toca la pantalla para activar el sonido</button>`);

/* ---------- Móvil ---------- */
/* Vista de solo los cartones: sin cabecera ni avisos que no hagan falta, para que quepan grandes.
   Se sale con la ×. */
function solo(si) {
  V.solo = si;
  document.body.classList.toggle('solo-cartones', si);
  pintar();
  scrollTo(0, 0);
}
function vistaMovil() {
  if (MOV.razon() === 'todos') return `<section class="tarj"><h1 class="tit">Han salido todos</h1><p class="sub">Se ha vaciado la sala. Para volver a jugar, escanea el código nuevo de la pantalla.</p><button class="pri ancho" data-a="escanear">${ICO.qr} Escanear el QR</button><button class="sec ancho" data-a="salir">Volver al inicio</button></section>`;
  if (MOV.razon() === 'expulsado') return `<section class="tarj"><h1 class="tit">Fuera de la partida</h1><p class="sub">El master te ha quitado de la partida.</p><button class="pri ancho" data-a="salir">Volver al inicio</button></section>`;
  if (!PF.nombre || V.editar) return perfilMovil();
  const E = MOV.E();
  if (!E || !E.yo) return `<section class="tarj centro-t"><h1 class="tit">Hola, ${esc(PF.nombre)}</h1><p class="sub">Conectando con la pantalla del bingo (código ${esc(M.codigo)})…</p><div class="carga">${Gancho.html({ quedan: 40 })}</div></section>`;
  if (E.fase === 'sala') return `${E.soyMaster ? masterSala(E) : ''}<section class="tarj centro-t">
   <h1 class="tit">¡Estás dentro!</h1>
   <p class="sub">${E.soyMaster ? 'Cuando estéis todos, empieza la partida desde arriba.' : 'Esperando a que el master empiece la partida.'}</p>
   ${Gancho.html({ quedan: 70, dibujos: E.ajustes.modo === 'dibujos' })}
   <p class="nota">Juegas como <b>${esc(E.yo.nombre)}</b> · ${plural(E.yo.pide, 'cartón', 'cartones')}${E.yo.ayuda ? ' · con ayuda' : ''} · Partida con ${E.ajustes.modo === 'dibujos' ? 'dibujos' : 'números'}</p>
   ${E.bote ? `<p class="nota bote-n">${iconoAp(E.ajustes.apuesta)} Pones <b>${fmt(E.bote.pone[DISP] ?? E.yo.pide * E.ajustes.apuesta.precio)} ${esc(E.ajustes.apuesta.nombre)}</b> · Bote ${fmt(E.bote.total)}</p>` : ''}
   <button class="sec ancho" data-a="editar">Cambiar</button>
   <p class="nota">En la partida: ${E.jugadores.map(esc).join(', ')}</p>
   ${E.soyMaster ? '' : `<p class="nota">${E.master ? `El master es <b>${esc(E.master)}</b>: elige las reglas, tus cartones y la ayuda, y empieza la partida.` : ''}</p>`}
  </section>`;
  const yo = E.yo, dib = E.ajustes.modo === 'dibujos', n = E.sacadas[E.sacadas.length - 1];
  const ay = MOV.ayuda(), tengo = ay && n != null && yo.cartones.some(c => R.casillas(c).includes(n));
  const senal = ay ? new Set(E.sacadas) : null;
  const P = { fase: E.fase, sacadas: E.sacadas, ajustes: E.ajustes, lineas: E.lineas, bingos: E.bingos, lineaCerrada: E.lineaCerrada, jugadores: { yo } };
  const puede = R.puede(P, 'yo');
  const lineaAbierta = R.lineaAbierta(P), fin = E.fase === 'fin';
  const tocaLinea = lineaAbierta || (E.ajustes.linea && !E.lineas.length && !E.bingos.length);
  if (V.elegir === 'linea' && !tocaLinea) V.elegir = null;
  const elegir = fin ? null : V.elegir;
  const b = n ? F.de(n) : null;
  return `<div class="movil${dib ? ' con-dib' : ''}${V.solo ? ' solo' : ''}">
  ${V.solo ? `<button class="salir-solo" data-a="solo:no" aria-label="Salir de la vista de cartones">×</button>` : ''}
  <div class="ultima${tengo ? ' tengo' : ''}">
   ${D.bola(n ?? null, { dibujo: dib })}
   <div>${b ? `<b>${dib ? `¡${esc(mayus(b.dibujo))}!` : `Ha salido el ${n}`}</b><small>${[!dib && b.apodo ? esc(mayus(b.apodo)) : '', tengo ? '¡Lo tienes!' : ''].filter(Boolean).join(' · ')}</small>` : `<b>Ahora empieza</b><small>Atento a la pantalla</small>`}</div>
  </div>
  ${E.plazo && !E.canto ? `<p class="aviso plazo">¿Alguna línea más? Si la tienes, cántala ya: se cierra en unos segundos</p>` : ''}
  ${elegir ? `<p class="aviso elige-a">${elegir === 'linea' ? 'Toca la línea que cantas' : 'Toca el cartón con el que cantas bingo'} <button class="sec peq" data-a="noElegir">Cancelar</button></p>` : ''}
  ${E.canto ? `<p class="aviso">${esc(E.canto.nombre)} canta ${E.canto.tipo === 'bingo' ? 'bingo' : 'línea'}… comprobando</p>` : ''}
  ${fin ? `<p class="aviso fin">¡Bingo de ${esc(E.bingos.map(x => x.nombre).join(' y '))}! ${E.soyMaster ? '' : 'Esperando otra partida…'}</p>` : ''}
  ${E.soyMaster ? masterJuego(E) : ''}
  <div class="cartones">${yo.cartones.map(c => D.carton(c, { vista: E.ajustes.modo, marcadas: MOV.marcadas(c.id), senal, ult: n, tocar: !fin && !elegir, elegir, cabecera: `${esc(yo.nombre)} · Nº ${c.id}` })).join('')}</div>
  ${E.bote ? `<p class="nota centro-t bote-n">${iconoAp(E.ajustes.apuesta)} Bote ${fmt(E.bote.total)} ${esc(E.ajustes.apuesta.nombre)}${E.ajustes.linea ? ` · línea ${fmt(E.bote.linea)} · bingo ${fmt(E.bote.bingo)}` : ''}</p>` : ''}
  <p class="nota centro-t">Toca ${dib ? 'los dibujos' : 'los números'} que salgan para marcarlos${ay ? ' (con ayuda: se señalan los que faltan)' : ''} · ${E.ajustes.linea ? (E.lineas.length ? `Línea: ${esc(E.lineas.map(x => x.nombre).join(' y '))}` : 'Se juega línea y bingo') : 'Se juega solo bingo'}</p>
  ${fin ? '' : `<div class="barra">
   ${V.solo ? '' : `<button class="sec ver-solo" data-a="solo:si" aria-label="Ver solo los cartones" title="Ver solo los cartones">${ICO.cartones}</button>`}
   ${tocaLinea
    ? `<button class="sec cantar${ay && puede.linea ? ' brilla' : ''}" data-a="cantar:linea" ${V.cantado || elegir ? 'disabled' : ''}>${V.cantado ? 'Cantado…' : '¡Línea!'}</button>`
    : `<button class="pri cantar${ay && puede.bingo ? ' brilla' : ''}" data-a="cantar:bingo" ${V.cantado || elegir ? 'disabled' : ''}>${V.cantado ? 'Cantado…' : '¡Bingo!'}</button>`}
  </div>`}
 </div>`;
}
/* Lo que ve el master en su móvil, además de su cartón. */
const selRitmo = (v, et) => `<select data-mando-ajuste="ritmo" aria-label="${et}">${R.RITMOS.map(s => `<option value="${s}"${s === v ? ' selected' : ''}>${s} s</option>`).join('')}</select>`;
function masterSala(E) {
  const a = E.ajustes;
  return `<section class="tarj master">
   <h2 class="tit-m">${ICO.corona} Eres el master</h2>
   <p class="sub">Juegas como los demás y además llevas la partida: la pantalla solo la enseña, todo se decide aquí.</p>
   <div class="modos" role="radiogroup" aria-label="Jugar con números o con dibujos">
    <button role="radio" aria-checked="${a.modo === 'numeros'}" data-a="mando:ajuste" data-k="modo" data-v="numeros"><span class="vm">${[7, 22, 45].map(n => `<b>${n}</b>`).join('')}</span><b>Números</b></button>
    <button role="radio" aria-checked="${a.modo === 'dibujos'}" data-a="mando:ajuste" data-k="modo" data-v="dibujos"><span class="vm">${[7, 22, 45].map(n => D.img(n)).join('')}</span><b>Dibujos</b></button>
   </div>
   <div class="fila-aj"><span><b>Cantar línea</b><small>Además del bingo.</small></span><button class="intr" role="switch" aria-checked="${a.linea}" data-a="mando:ajuste" data-k="linea" data-v="${a.linea ? '' : '1'}" aria-label="Cantar línea"><i></i></button></div>
   <div class="fila-aj"><span><b>Tiempo de cada bola</b><small>Lo que tarda el gancho en sacarla.</small></span>${selRitmo(a.ritmo, 'Tiempo de cada bola')}</div>
   ${apuestaHtml(a, E.bote)}
   <h3 class="et">Jugadores: cartones y ayuda</h3>
   <ul class="mjug">${(E.detalle || []).map(j => jugadorMaster(E, j)).join('')}</ul>
   <p class="nota">La corona pasa el master a otro jugador y la × lo saca de la partida.</p>
   <button class="pri ancho" data-a="mando:empezar">Empezar la partida</button>
   <button class="sec ancho" data-a="mando:probarVoz">${ICO.voz} Probar el sonido de la pantalla</button>
  </section>`;
}
/* Un jugador en la lista del master: conexión, cartones, ayuda, pasarle el master o quitarlo. */
function jugadorMaster(E, j, { soloAyuda = false } = {}) {
  const yo = j.d === DISP, off = E.enLinea && !E.enLinea.includes(j.d);
  return `<li class="${off ? 'off' : ''}"><b>${esc(j.nombre)}${yo ? ' <small>(tú)</small>' : ''}${off ? ' <small>sin conexión</small>' : ''}</b>${ajustesJugador(j, { soloAyuda })}${yo ? '' : `<span class="mj-b"><button class="corona" data-a="mando:master" data-d="${esc(j.d)}" aria-label="Pasar el master a ${esc(j.nombre)}" title="Pasar el master">${ICO.corona}</button>${soloAyuda ? '' : `<button class="x" data-a="mando:quitar" data-d="${esc(j.d)}" aria-label="Quitar a ${esc(j.nombre)}">×</button>`}</span>`}</li>`;
}
function masterJuego(E) {
  if (E.fase === 'fin') return `<div class="master-b"><span class="rol">${ICO.corona} Master</span><button class="pri peq" data-a="mando:otra">Otra partida</button></div>`;
  return `<div class="master-b"><div class="mb-f"><span class="rol">${ICO.corona} Master</span><button class="sec peq ayudas" data-a="verAyudas" aria-expanded="${!!V.verAyudas}">Jugadores</button><button class="sec peq fin-m${V.terminarM ? ' peligro' : ''}" data-a="terminarM">${V.terminarM ? '¿Seguro?' : 'Terminar'}</button></div>
   <div class="mb-f"><button class="sec peq" data-a="mando:${E.pausa ? 'seguir' : 'pausa'}">${E.pausa ? `${ICO.seguir} ${E.sacadas.length ? 'Seguir' : 'Empezar'}` : `${ICO.pausa} Pausa`}</button>
   <button class="sec peq" data-a="mando:sacarYa" aria-label="Sacar una bola ya">${ICO.sacar} Ya</button>
   ${selRitmo(E.ajustes.ritmo, 'Tiempo de cada bola')}</div>
  </div>
  ${V.verAyudas ? `<ul class="mjug tarj">${(E.detalle || []).map(j => jugadorMaster(E, j, { soloAyuda: true })).join('')}</ul>` : ''}`;
}

/* ---------- Piezas compartidas (pantalla y móvil del master) ---------- */
const fmt = n => Number(n || 0).toLocaleString('es-ES', { maximumFractionDigits: 2 });
const iconoAp = a => `<img class="ico-ap" src="apuestas/${a.icono}.svg" alt="" draggable="false">`;
/* Cartones y ayuda de un jugador. Los cartones solo se cambian en la sala. */
function ajustesJugador(j, { soloAyuda = false } = {}) {
  const pide = j.pide || 1;
  return `<span class="aj-j">
   ${soloAyuda ? '' : `<span class="pasos" aria-label="Cartones"><button class="sec peq" data-jug="${esc(j.d)}" data-k="pide" data-v="${pide - 1}" aria-label="Menos cartones" ${pide <= 1 ? 'disabled' : ''}>−</button><b class="num" title="Cartones">${pide}</b><button class="sec peq" data-jug="${esc(j.d)}" data-k="pide" data-v="${pide + 1}" aria-label="Más cartones" ${pide >= R.MAX_CARTONES ? 'disabled' : ''}>+</button></span>`}
   <button class="intr ayuda-s" role="switch" aria-checked="${!!j.ayuda}" data-jug="${esc(j.d)}" data-k="ayuda" data-v="${j.ayuda ? '' : '1'}" aria-label="Ayuda"><span>Ayuda</span><i></i></button>
  </span>`;
}
/* La apuesta: qué se apuesta (con su icono), cuánto vale cada cartón y cómo se reparte. */
function apuestaHtml(a, bote) {
  const ap = a.apuesta;
  return `<div class="apuesta">
   <div class="fila-aj"><span><b>Apuesta</b><small>Cada cartón cuesta algo y el bote se lo llevan la línea y el bingo.</small></span><button class="intr" role="switch" aria-checked="${ap.on}" data-ap="on" data-apv="${ap.on ? '' : '1'}" aria-label="Apuesta"><i></i></button></div>
   ${ap.on ? `
   <label class="campo"><span>¿Qué se apuesta?</span><input data-ap-in="nombre" maxlength="16" value="${esc(ap.nombre)}" placeholder="euros, chuches, puntos…" autocomplete="off"></label>
   <div class="iconos" role="radiogroup" aria-label="Icono de la apuesta">${R.ICONOS_APUESTA.map(i => `<button role="radio" aria-checked="${ap.icono === i}" data-ap="icono" data-apv="${i}" aria-label="${i}"><img src="apuestas/${i}.svg" alt="" draggable="false"></button>`).join('')}</div>
   <div class="fila-aj"><span><b>Precio de cada cartón</b></span><span class="precio"><input data-ap-in="precio" inputmode="decimal" value="${fmt(ap.precio)}" aria-label="Precio de cada cartón" autocomplete="off"><small>${esc(ap.nombre)}</small></span></div>
   ${a.linea ? `<div class="fila-aj"><span><b>Para la línea</b><small>Del bote. El resto, para el bingo.</small></span><select data-ap-sel="linea" aria-label="Parte del bote para la línea">${R.REPARTOS.map(r => `<option value="${r}"${r === ap.linea ? ' selected' : ''}>${r} %</option>`).join('')}</select></div>` : ''}
   ${bote ? `<p class="nota bote-n">${iconoAp(ap)} Bote: <b>${fmt(bote.total)} ${esc(ap.nombre)}</b>${a.linea ? ` · línea ${fmt(bote.linea)} · bingo ${fmt(bote.bingo)}` : ''}</p>` : ''}` : ''}
  </div>`;
}
function perfilMovil() {
  const p = V.perfil ||= { nombre: PF.nombre, cartones: PF.cartones };
  const dentro = !!MOV.E()?.yo;
  return `<section class="tarj">
  <h1 class="tit">${PF.nombre ? 'Tu cartón' : '¿Cómo te llamas?'}</h1>
  <label class="campo"><span>Nombre</span><input id="nm" maxlength="20" autocomplete="nickname" value="${esc(p.nombre)}" placeholder="Tu nombre"></label>
  ${dentro ? `<p class="nota">Tus cartones y la ayuda los decide el master.</p>` : `<div class="fila-aj"><span><b>Cartones</b><small>Los que pides. Luego el master puede cambiarlos.</small></span>
   <span class="pasos"><button class="sec peq" data-a="cartones:-1" aria-label="Menos cartones" ${p.cartones <= 1 ? 'disabled' : ''}>−</button><b class="num">${p.cartones}</b><button class="sec peq" data-a="cartones:1" aria-label="Más cartones" ${p.cartones >= R.MAX_CARTONES ? 'disabled' : ''}>+</button></span>
  </div>`}
  <button class="pri ancho" data-a="guardarPerfil">${PF.nombre ? 'Guardar' : 'Entrar en la partida'}</button>
 </section>`;
}

/* ======================================================================
   Acciones
   ====================================================================== */
function entrar(codigo) {
  const c = Sala.limpiarCodigo(codigo);
  if (!c) { toast('Ese código no vale: son 6 letras y números'); return false; }
  M = { codigo: c, activo: true, marcas: M.codigo === c ? M.marcas : {} };
  MSTORE.save(M);
  PESTANA.poner('bingo-modo', 'movil');
  location.replace(base);
  return true;
}
/* En la tele o en el móvil del master. */
function echarATodos() {
  const n = MODO === 'pantalla' ? Object.keys(PANT.P.jugadores).length : MOV.E()?.jugadores.length;
  const jugando = (MODO === 'pantalla' ? PANT.P : MOV.E())?.fase === 'juego';
  SB.confirmarEchar({
    detalle: `${n === 1 ? 'Sale 1 jugador' : `Salen los ${n} jugadores`}${MODO === 'movil' ? ', tú también,' : ''} y la pantalla enseña un código nuevo.${jugando ? ' La partida se acaba aquí.' : ''} Quien quiera volver tendrá que escanearlo.`,
    alEchar: () => (MODO === 'pantalla' ? PAN.echar() : MOV.mando({ a: 'echar' })),
  });
}
const ACC = {
  echar: echarATodos,
  // Sin recargar: es la única manera de que el mismo toque la ponga a pantalla completa.
  serPantalla: () => {
    MODO = 'pantalla'; PESTANA.poner('bingo-modo', MODO);
    document.body.classList.replace('es-inicio', 'es-pantalla');
    SB.pantallaCompleta?.pedir();
    scrollTo(0, 0); PAN.arrancar();
  },
  unirme: () => entrar($('codSala')?.value),
  escanear: () => Escaner.abrir({ texto: 'Apunta al QR de la pantalla del bingo', alLeer: t => { const c = Sala.codigoDeUrl(t, 'sala'); if (!c) return 'Ese QR no es el de un bingo'; return entrar(c); } }),
  mando: (x, b) => { S.efecto('toque'); if (x === 'empezar') SB.pantallaCompleta?.pedir(); MOV.mando({ a: x, k: b.dataset.k, v: b.dataset.v, d: b.dataset.d }); },
  terminarM: () => { if (!V.terminarM) { V.terminarM = true; pintar(); setTimeout(() => { V.terminarM = false; pintar(); }, 4000); return; } V.terminarM = false; MOV.mando({ a: 'terminar' }); },
  sonido: () => { setTimeout(pintar, 150); },
  editar: () => { V.editar = true; V.perfil = null; pintar(); },
  verAyudas: () => { V.verAyudas = !V.verAyudas; pintar(); },
  cartones: x => { V.perfil.cartones = Math.max(1, Math.min(R.MAX_CARTONES, V.perfil.cartones + +x)); pintar(); },
  guardarPerfil: () => {
    const nombre = R.limpiarNombre($('nm')?.value || '');
    if (!$('nm')?.value.trim()) { toast('Escribe tu nombre'); $('nm')?.focus(); return; }
    PF = { ...PF, ...V.perfil, nombre };
    PERFIL.save(PF);
    V.editar = false; V.perfil = null;
    MOV.perfil();
    pintar();
  },
  // ¡Línea! pide elegir la fila; ¡Bingo! pide el cartón si hay más de uno.
  cantar: x => {
    const cs = MOV.E()?.yo?.cartones || [];
    if (x === 'bingo' && cs.length === 1) { MOV.cantar('bingo', cs[0].id); return; }
    S.efecto('toque'); V.elegir = x; pintar();
  },
  cantarEn: (x, b) => MOV.cantar(x, b.dataset.c, x === 'linea' ? +b.dataset.f : null),
  noElegir: () => { V.elegir = null; pintar(); },
  solo: x => { S.efecto('toque'); solo(x === 'si'); },
  salir: () => MOV.salir(),
};
$('app').addEventListener('click', e => {
  const cas = e.target.closest('button.cas[data-n]');
  if (cas && MODO === 'movil') {
    const n = +cas.dataset.n, id = cas.dataset.c;
    MOV.marcar(id, n);
    const on = MOV.marcadas(id).has(n);
    S.efecto(on ? 'marca' : 'toque');
    cas.classList.toggle('marcada', on);
    cas.classList.toggle('falta', !on && !!MOV.ayuda() && MOV.E()?.sacadas.includes(n));
    cas.setAttribute('aria-pressed', on);
    return;
  }
  const jg = e.target.closest('[data-jug]');
  if (jg && !jg.disabled) { S.efecto('toque'); cambiarJugador(jg.dataset.jug, jg.dataset.k, jg.dataset.v); return; }
  const ap = e.target.closest('[data-ap]');
  if (ap) { S.efecto('toque'); cambiarApuesta(ap.dataset.ap, ap.dataset.apv); return; }
  const b = e.target.closest('[data-a]');
  if (!b || b.disabled) return;
  const [a, x] = b.dataset.a.split(':');
  ACC[a]?.(x, b);
});
/* Desde el móvil del master: la pantalla solo enseña la partida. */
const cambiarJugador = (d, k, v) => MOV.mando({ a: 'jugador', d, k, v });
const cambiarApuesta = (k, v) => MOV.mando({ a: 'apuesta', k, v });
$('app').addEventListener('change', e => {
  const m = e.target.closest('[data-mando-ajuste]');
  if (m && MODO === 'movil') MOV.mando({ a: 'ajuste', k: m.dataset.mandoAjuste, v: +m.value });
  const ai = e.target.closest('[data-ap-in], [data-ap-sel]');
  if (ai) cambiarApuesta(ai.dataset.apIn || ai.dataset.apSel, ai.value);
});
$('app').addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'codSala') { t.value = t.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); V.cod = t.value; }
  if (t.id === 'nm' && V.perfil) V.perfil.nombre = t.value;
});
$('app').addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  if (e.target.id === 'codSala') { e.preventDefault(); ACC.unirme(); }
  if (e.target.id === 'nm' || e.target.matches('[data-ap-in]')) { e.preventDefault(); e.target.blur(); }
});
/* Juego de tocar: nada de menús del sistema al mantener pulsado. */
document.addEventListener('contextmenu', e => { if (!e.target.closest('input,textarea')) e.preventDefault(); });

/* ---------- Pantalla encendida ---------- */
const LUZ = SB.store('bingo-pantalla');
let candado = null, luzPedida = LUZ.load() !== false;
const hayLuz = () => 'wakeLock' in navigator;
async function luz(on) {
  luzPedida = on; LUZ.save(on);
  try {
    if (on && !candado && hayLuz() && document.visibilityState === 'visible') {
      candado = await navigator.wakeLock.request('screen');
      candado.addEventListener('release', () => { candado = null; });
    } else if (!on && candado) { await candado.release(); candado = null; }
  } catch (e) { /* sin permiso (p. ej. modo ahorro): se reintenta en el siguiente toque */ }
}
document.addEventListener('visibilitychange', () => { if (luzPedida && document.visibilityState === 'visible') luz(true); });
addEventListener('pointerdown', () => { if (luzPedida && !candado) luz(true); }, { capture: true, passive: true });
luz(luzPedida);

/* ---------- Menú ---------- */
const pctVol = v => (v ? `${v} %` : 'Apagado');
const deslizador = (k, t) => { const v = Math.round(S.ajustes[k] * 100); return `<label class="vol"><span><b>${t}</b><output>${pctVol(v)}</output></span><input type="range" min="0" max="100" step="5" value="${v}" data-vol="${k}" style="--v:${v}%"></label>`; };
const interruptorMenu = (m, on, t) => `<button data-m="${m}" role="switch" aria-checked="${on}">${t} <i></i></button>`;
const menu = $('menu');
const BOTON_ECHAR = '<button data-m="echar" class="peligro">Echar a todos los jugadores</button>';
function pintarMenu() {
  const luzB = hayLuz() ? interruptorMenu('luz', luzPedida, 'Mantener la pantalla encendida') : '';
  const salir = `<a href="../" data-exit>Salir al menú de juegos</a>`;
  const l = {
    pantalla: [deslizador('voz', 'Voz'), deslizador('efectos', 'Efectos de sonido'), deslizador('musica', 'Música'), luzB,
      PANT && Object.keys(PANT.P.jugadores).length ? BOTON_ECHAR : '', `<button data-m="dejar">Usar como móvil de jugador</button>`, salir],
    movil: [deslizador('efectos', 'Efectos de sonido'), luzB,
      PF.nombre ? `<button data-m="editar">Tu nombre</button>` : '', MOV.E()?.soyMaster && !MOV.razon() ? BOTON_ECHAR : '', `<button data-m="salirPartida" class="peligro">Salir de la partida</button>`, salir],
    inicio: [deslizador('efectos', 'Efectos de sonido'), luzB, salir],
  };
  $('menuL').innerHTML = l[MODO].join('');
}
document.addEventListener('input', e => {
  const t = e.target.closest?.('[data-vol]');
  if (!t) return;
  const v = +t.value, k = t.dataset.vol;
  S.volumen(k, v / 100);
  t.style.setProperty('--v', `${v}%`);
  t.parentElement.querySelector('output').textContent = pctVol(v);
});
document.addEventListener('change', e => {
  const k = e.target.dataset?.vol;
  if (k === 'efectos') S.efecto('bola');
  if (k === 'voz') S.decir(F.voz(15, { dibujos: MODO === 'pantalla' && R.conDibujos(PANT.P) }));
});
$('menuBtn').addEventListener('click', () => { pintarMenu(); menu.showModal(); });
menu.addEventListener('click', e => {
  if (e.target === menu || e.target.closest('[data-cerrar]')) { menu.close(); return; }
  const b = e.target.closest('[data-m]');
  if (!b) return;
  const m = b.dataset.m;
  if (m === 'luz') { luz(!luzPedida).then(pintarMenu); return; }
  menu.close();
  if (m === 'dejar') { PESTANA.poner('bingo-modo', 'inicio'); location.replace(base); }
  if (m === 'echar') echarATodos();
  if (m === 'editar') ACC.editar();
  if (m === 'salirPartida') MOV.salir();
});

/* ---------- Arranque ---------- */
if (MODO === 'pantalla') PAN.arrancar();
else {
  if (MODO === 'movil') MOV.empezar();
  pintar();
}
}
