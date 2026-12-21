/*
 * Interfaz del bingo. Cada pestaña es una de estas:
 *   pantalla  el bombo (tele, ordenador o tablet). Crea la partida (con números o con dibujos),
 *             enseña el QR, saca las bolas,
 *             las canta con voz y comprueba las líneas y los bingos. Es quien manda y la guarda.
 *   movil     un jugador con su cartón (o varios). Se une con el QR o el código, marca y canta.
 *   inicio    aún no se ha elegido.
 * Lo que es cada pestaña va en sessionStorage (dos pestañas del mismo navegador no se pisan).
 *
 * Depende de assets/js/core.js (SB), exit.js, countdown.js, sala.js, escaner.js,
 * vendor/peerjs y vendor/qrcode-generator, y de js/frases.js, rules.js, sonido.js y dibujar.js.
 *
 * Guardado local:
 *   bingo-v1          la pantalla: { codigo, P (BingoRules), pausa }
 *   bingo-movil-v1    el móvil: { codigo, activo, marcas: { [idCarton]: [números] } }
 *   bingo-perfil      el jugador: { nombre, cartones, auto }
 *   bingo-dispositivo id fijo del móvil, para que la pantalla lo reconozca al volver
 *
 * Mensajes (dentro de la sala):
 *   móvil → pantalla   hola { nombre, cartones } · cantar { tipo: 'linea' | 'bingo' }
 *   pantalla → móvil   estado (BingoRules.paraMovil + codigo, canto) · resultado { tipo, ok, motivo }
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
let M = MSTORE.load() || {};
let PF = { nombre: '', cartones: 1, auto: false, ...PERFIL.load() };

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

const qr = texto => { const q = qrcode(0, 'M'); q.addData(texto); q.make(); return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true, alt: 'Código QR para unirse' }); };
const enlace = codigo => `${base}?sala=${codigo}`;
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const mayus = s => s.charAt(0).toUpperCase() + s.slice(1);
const ico = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICO = {
  pausa: ico('<path d="M8 5v14M16 5v14"/>'),
  seguir: ico('<path d="M7 4l13 8-13 8z"/>'),
  sacar: ico('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  voz: ico('<path d="M4 9v6h4l5 4V5L8 9Z"/><path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/>'),
  qr: ico('<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2"/>'),
};

/* ======================================================================
   Pantalla: el bombo
   ====================================================================== */
const PAN = (() => {
  let sala = null, estado = '', turno = null, ocupado = false, procesando = false;
  const cantos = []; // { disp, tipo } por orden de llegada

  function arrancar() {
    if (!PANT) PANT = { codigo: Sala.nuevoCodigo(), P: R.nueva(), pausa: true };
    PANT.pausa = true; // al recargar, quieto hasta que alguien toque «Seguir»
    guardar();
    abrirSala();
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
      alHola, alMensaje, alSalir: () => pintarCab(),
      alEstado: (e, n) => {
        estado = e;
        // Código ocupado una y otra vez sin nadie dentro: mejor otro.
        if (e === 'ocupada' && n >= 4 && !Object.keys(P().jugadores).length) { PANT.codigo = Sala.nuevoCodigo(); guardar(); abrirSala(); }
        pintarConex();
      },
    });
  }
  const conectados = () => new Set((sala?.clientes() || []).map(c => c.id));

  function alHola(c, h) {
    const nuevo = !P().jugadores[c.id];
    const P2 = R.unir(P(), c.id, h || {});
    PANT.P = P2; guardar();
    if (nuevo) { S.efecto('entra'); toast(`${esc(P2.jugadores[c.id].nombre)} se ha unido`); }
    difundir();
    if (P2.fase === 'sala' || nuevo) pintar(); else pintarCab();
  }
  function alMensaje(c, m) {
    if (m?.t === 'cantar' && (m.tipo === 'linea' || m.tipo === 'bingo')) {
      if (cantos.some(x => x.disp === c.id && x.tipo === m.tipo)) return;
      cantos.push({ disp: c.id, tipo: m.tipo });
      atenderCantos();
    }
  }
  function enviarEstado(c) {
    sala?.enviar(c.id, { t: 'estado', ...R.paraMovil(P(), c.id), codigo: PANT.codigo, canto: V.canto ? { tipo: V.canto.tipo, nombre: V.canto.nombre } : null });
  }
  function difundir() { (sala?.clientes() || []).forEach(enviarEstado); }

  /* ---------- Sacar bolas ---------- */
  function programar(ms) { clearTimeout(turno); turno = setTimeout(siguiente, ms); }
  function parar() { clearTimeout(turno); turno = null; }
  async function siguiente() {
    if (MODO !== 'pantalla' || P().fase !== 'juego' || PANT.pausa || cantos.length || ocupado) return;
    if (!P().bolsa.length) { PANT.pausa = true; guardar(); pintar(); toast('Ya han salido todas las bolas'); return; }
    ocupado = true;
    V.mezcla = true; pintar(); S.efecto('manivela');
    await espera(SB.reducedMotion ? 300 : 1400);
    V.mezcla = false;
    if (PANT.pausa || cantos.length || P().fase !== 'juego') { ocupado = false; pintar(); return; }
    poner(R.sacar(P()));
    const n = R.actual(P());
    V.nueva = true; pintar(); S.efecto('bola');
    if (P().bolsa.length === 5) toast('¡Quedan 5 bolas!');
    await espera(500);
    await S.decir(F.voz(n, { dibujos: R.conDibujos(P()) }));
    V.nueva = false;
    ocupado = false;
    if (!PANT.pausa) programar(P().ajustes.ritmo * 1000);
  }
  function pausar(si) {
    PANT.pausa = si; guardar();
    if (si) parar(); else if (!ocupado) programar(600);
    pintar();
  }
  async function sacarYa() { if (ocupado || cantos.length) return; parar(); const p = PANT.pausa; PANT.pausa = false; await siguiente(); if (p) { PANT.pausa = true; parar(); guardar(); pintar(); } }

  /* ---------- Línea y bingo ---------- */
  async function atenderCantos() {
    if (procesando) return;
    procesando = true;
    parar();
    while (ocupado) await espera(150);
    while (cantos.length) {
      const c = cantos[0], j = P().jugadores[c.disp];
      if (!j) { cantos.shift(); continue; }
      const tipo = c.tipo === 'bingo' ? 'BINGO' : 'LÍNEA';
      V.canto = { ...c, nombre: j.nombre };
      anuncio(`<span class="an-t">¡${esc(j.nombre)} canta</span><b class="an-g">${tipo}!</b><span class="an-s">Comprobando…</span>`, 'canto');
      S.efecto('canto'); difundir();
      await espera(700);
      await S.decir({ id: 'comprobando', texto: F.FRASES.comprobando });
      await espera(600);
      const res = R.cantar(P(), c.disp, c.tipo);
      if (res.ok && !res.repetido) poner(res.P);
      V.canto = null;
      sala?.enviar(c.disp, { t: 'resultado', tipo: c.tipo, ok: res.ok, motivo: res.motivo || null });
      const nombres = (c.tipo === 'bingo' ? P().bingos : P().lineas).map(x => P().jugadores[x.disp]?.nombre).filter(Boolean);
      if (res.ok) {
        const cart = j.cartones.find(x => x.id === res.carton);
        const fila = c.tipo === 'linea' && cart ? R.lineas(cart, P().sacadas)[0] : -1;
        anuncio(`<b class="an-g">¡${tipo}!</b><span class="an-t">${esc(j.nombre)}</span>${cart ? D.carton(cart, { vista: P().ajustes.modo, marcadas: new Set(P().sacadas), fila }) : ''}`, 'gana', true);
        S.efecto(c.tipo); confeti();
        (sala?.clientes() || []).forEach(x => sala.enviar(x.id, { t: 'anuncio', tipo: c.tipo, ok: true, nombres }));
        difundir();
        await S.decir({ id: c.tipo, texto: F.FRASES[c.tipo] });
        await espera(c.tipo === 'bingo' ? 4000 : 3500);
      } else {
        anuncio(`<span class="an-t">${esc(j.nombre)}…</span><b class="an-g">¡No vale!</b><span class="an-s">${res.motivo === 'no-toca' ? 'Ahora no se puede cantar eso' : 'Aún le falta alguno'}</span>`, 'novale');
        S.efecto('novale'); difundir();
        await S.decir({ id: 'no-vale', texto: F.FRASES['no-vale'] });
        await espera(1200);
      }
      cantos.shift();
    }
    anuncio(null);
    procesando = false;
    if (P().fase === 'fin') S.musica('fin');
    pintar(); difundir();
    if (P().fase === 'juego' && !PANT.pausa) programar(1500);
  }

  /* ---------- Acciones ---------- */
  async function empezar() {
    if (!Object.keys(P().jugadores).length) { toast('Que se una alguien primero con el QR'); return; }
    poner(R.empezar(P()));
    PANT.pausa = false; guardar();
    S.musica('juego');
    pintar();
    await S.decir({ id: 'empezamos', texto: F.FRASES.empezamos });
    programar(800);
  }
  function otra() { parar(); cantos.length = 0; poner(R.otra(P())); PANT.pausa = true; guardar(); S.musica('sala'); pintar(); }
  function ajuste(k, v) { poner(R.ajustar(P(), { [k]: v })); pintar(); }
  function quitar(disp) { sala?.expulsar(disp); poner(R.quitar(P(), disp)); pintar(); }
  function nuevoCodigo() { PANT.codigo = Sala.nuevoCodigo(); guardar(); abrirSala(); pintar(); }

  return {
    arrancar, empezar, otra, ajuste, quitar, pausar, sacarYa, nuevoCodigo, conectados,
    estado: () => estado, ocupado: () => ocupado || procesando,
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
      alEstado: e => { estado = e; pintarConex(); if (e === 'expulsado') { razon = 'expulsado'; pintar(); } },
      alMensaje: m => {
        if (m.t === 'estado') {
          const antes = E;
          E = m;
          if (antes && E.sacadas.length > antes.sacadas.length) alSalirBola();
          if (antes && antes.fase !== 'juego' && E.fase === 'juego') { M.marcas = {}; MSTORE.save(M); S.efecto('entra'); }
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
  /* Ha salido bola: vibra y, con «marcar solo», se marca. */
  function alSalirBola() {
    const n = E.sacadas[E.sacadas.length - 1];
    const tengo = E.yo?.cartones.some(c => R.casillas(c).includes(n));
    if (tengo) { S.efecto('bola'); if (PF.auto) E.yo.cartones.forEach(c => { if (R.casillas(c).includes(n)) marcar(c.id, n, true); }); }
  }
  function marcadas(id) {
    const s = new Set(M.marcas?.[id] || []);
    if (PF.auto && E) E.sacadas.forEach(n => s.add(n));
    return s;
  }
  function marcar(id, n, si) {
    M.marcas ||= {};
    const s = new Set(M.marcas[id] || []);
    if (si ?? !s.has(n)) s.add(n); else s.delete(n);
    M.marcas[id] = [...s];
    MSTORE.save(M);
  }
  function cantar(tipo) {
    if (!E || E.fase !== 'juego' || V.cantado) return;
    V.cantado = tipo;
    S.efecto('canto');
    enl?.enviar({ t: 'cantar', tipo });
    pintar();
    setTimeout(() => { if (V.cantado === tipo) { V.cantado = null; pintar(); } }, 15000);
  }
  function perfil() { enl?.presentarse(); if (!enl) empezar(); }
  function salir() { enl?.cerrar(); enl = null; M.activo = false; MSTORE.save(M); PESTANA.poner('bingo-modo', 'inicio'); location.replace(base); }
  function cambiarVista(v) { if (ultimaVista === v) return; ultimaVista = v; }
  return { empezar, marcadas, marcar, cantar, perfil, salir, cambiarVista, estado: () => estado, E: () => E, razon: () => razon };
})();

/* ======================================================================
   Pintar
   ====================================================================== */
function pintarConex() {
  const e = $('conex');
  let t = '';
  if (MODO === 'movil' && PF.nombre) {
    const s = MOV.estado();
    t = s === 'conectando' ? 'Conectando con la pantalla…' : s === 'sin-anfitrion' ? 'No encuentro la pantalla. ¿Está abierta? Sigo intentándolo…' : s === 'fuera' ? 'Este móvil se ha abierto en otra pestaña' : '';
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
    const P = PANT.P, n = Object.keys(P.jugadores).length, on = PAN.conectados();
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

function pintar() {
  pintarCab();
  pintarConex();
  const app = $('app');
  if (MODO === 'pantalla') app.innerHTML = vistaPantalla();
  else if (MODO === 'movil') app.innerHTML = vistaMovil();
  else app.innerHTML = vistaInicio();
}

/* ---------- Inicio ---------- */
function vistaInicio() {
  return `<div class="inicio">
  <section class="tarj">
   ${D.maquina({ quedan: 60 })}
   <h1 class="tit">Bingo</h1>
   <p class="sub">Una pantalla hace de bombo y canta las bolas. Cada uno juega con su cartón en el móvil, con números o con dibujos para los peques.</p>
  </section>
  <section class="tarj">
   <h2 class="et">¿Qué es este aparato?</h2>
   <div class="pila">
    <button class="pri" data-a="serPantalla">Esta es la pantalla (el bombo)</button>
    <p class="nota">La tele, el ordenador o una tablet que veáis todos. Enseña un QR para que os unáis.</p>
   </div>
   <div class="pila">
    <h2 class="et">Jugar con mi móvil</h2>
    <div class="codigo-f"><input id="codSala" class="codigo-in" inputmode="text" autocomplete="off" autocapitalize="characters" maxlength="6" placeholder="Código" aria-label="Código de la partida" value="${esc(V.cod || '')}"><button class="pri peq" data-a="unirme">Entrar</button></div>
    <button class="sec" data-a="escanear">${ICO.qr} Escanear el QR</button>
   </div>
  </section>
 </div>`;
}

/* ---------- Pantalla ---------- */
function vistaPantalla() {
  const P = PANT.P;
  if (P.fase === 'sala') return salaPantalla(P);
  const dib = R.conDibujos(P), n = R.actual(P), b = n ? F.de(n) : null;
  const ult = P.sacadas.slice(-6, -1).reverse();
  const fin = P.fase === 'fin';
  const ganadores = (l) => l.map(x => esc(P.jugadores[x.disp]?.nombre ?? '?')).join(' y ');
  return `<div class="tv">
  <section class="tv-izq">
   ${D.maquina({ quedan: P.bolsa.length, mezcla: V.mezcla, saliendo: V.nueva ? n : null })}
   <div class="actual${V.nueva ? ' nueva' : ''}">
    ${D.bola(n, { cls: 'grande', dibujo: dib })}
    <div class="actual-t">
     ${!b ? `<b class="actual-n">¡Preparados!</b><span class="actual-a">Ahora sale la primera bola</span>`
      : dib ? `<b class="actual-n">¡${esc(mayus(b.dibujo))}!</b>`
      : `<b class="actual-n">¡El ${n}!</b>${b.apodo ? `<i class="actual-a">«${esc(b.apodo)}»</i>` : ''}`}
    </div>
   </div>
  </section>
  <section class="tv-der">
   ${D.tablero(P.sacadas, { dibujos: dib })}
   <div class="tv-pie">
    <span class="et">Anteriores</span>
    <div class="anteriores">${ult.map(x => D.bola(x, { dibujo: dib })).join('') || '<span class="nota">—</span>'}</div>
    <span class="premios">${P.ajustes.linea ? `<span class="premio${P.lineas.length ? ' hecho' : ''}">Línea${P.lineas.length ? `: ${ganadores(P.lineas)}` : ''}</span>` : ''}<span class="premio${P.bingos.length ? ' hecho' : ''}">Bingo${P.bingos.length ? `: ${ganadores(P.bingos)}` : ''}</span></span>
   </div>
   <div class="mandos">
    ${fin ? `<button class="pri" data-a="otra">Otra partida</button>` : `
    <button class="pri" data-a="${PANT.pausa ? 'seguir' : 'pausa'}">${PANT.pausa ? `${ICO.seguir} ${P.sacadas.length ? 'Seguir' : 'Empezar'}` : `${ICO.pausa} Pausa`}</button>
    <button class="sec" data-a="sacarYa" ${PAN.ocupado() ? 'disabled' : ''}>${ICO.sacar} Sacar ya</button>
    <label class="ritmo"><span>Entre bolas</span><select data-ajuste="ritmo">${R.RITMOS.map(s => `<option value="${s}"${s === P.ajustes.ritmo ? ' selected' : ''}>${s} s</option>`).join('')}</select></label>`}
    <span class="tv-qr" title="Escanea para unirte">${qr(enlace(PANT.codigo))}</span>
   </div>
  </section>
 </div>`;
}
function salaPantalla(P) {
  const js = Object.entries(P.jugadores), on = PAN.conectados();
  return `<div class="tv tv-sala">
  <section class="tarj sala-qr">
   <h1 class="tit">¡A jugar!</h1>
   <p class="sub">Escanea el QR con la cámara del móvil o abre el Bingo y escribe el código.</p>
   <div class="qr">${qr(enlace(PANT.codigo))}</div>
   <p class="codigo-g"><small>Código</small><b>${PANT.codigo}</b></p>
  </section>
  <section class="tarj sala-j">
   <h2 class="et">Jugadores (${js.length})</h2>
   <ul class="jugadores">${js.map(([d, j]) => `<li class="${on.has(d) ? '' : 'off'}"><b>${esc(j.nombre)}</b><small>${plural(j.pide || 1, 'cartón', 'cartones')}${on.has(d) ? '' : ' · sin conexión'}</small><button class="x" data-a="quitar" data-d="${esc(d)}" aria-label="Quitar a ${esc(j.nombre)}">×</button></li>`).join('') || '<li class="vacio">Aún no hay nadie. ¡Escanead el QR!</li>'}</ul>
   <h2 class="et">Ajustes</h2>
   <div class="modos" role="radiogroup" aria-label="Jugar con números o con dibujos">
    <button role="radio" aria-checked="${P.ajustes.modo === 'numeros'}" data-a="modo:numeros"><span class="vm">${[7, 22, 45].map(n => `<b>${n}</b>`).join('')}</span><b>Números</b><small>El bingo de siempre, del 1 al 90</small></button>
    <button role="radio" aria-checked="${P.ajustes.modo === 'dibujos'}" data-a="modo:dibujos"><span class="vm">${[7, 22, 45].map(n => D.img(n)).join('')}</span><b>Dibujos</b><small>Para los peques: animales y cosas, sin números</small></button>
   </div>
   <div class="fila-aj"><span><b>Cantar línea</b><small>Además del bingo, gana quien completa una fila.</small></span><button class="intr" role="switch" aria-checked="${P.ajustes.linea}" data-a="linea" aria-label="Cantar línea"><i></i></button></div>
   <div class="fila-aj"><span><b>Tiempo entre bolas</b><small>Después de cantar cada una. Con niños, mejor con calma.</small></span><select data-ajuste="ritmo" aria-label="Tiempo entre bolas">${R.RITMOS.map(s => `<option value="${s}"${s === P.ajustes.ritmo ? ' selected' : ''}>${s} segundos</option>`).join('')}</select></div>
   <div class="pila">
    <button class="pri" data-a="empezar" ${js.length ? '' : 'disabled'}>Empezar</button>
    <button class="sec" data-a="probarVoz">${ICO.voz} Probar el sonido</button>
   </div>
  </section>
 </div>`;
}

/* ---------- Móvil ---------- */
function vistaMovil() {
  if (MOV.razon() === 'expulsado') return `<section class="tarj"><h1 class="tit">Fuera de la partida</h1><p class="sub">La pantalla te ha quitado de la partida.</p><button class="pri ancho" data-a="salir">Volver al inicio</button></section>`;
  if (!PF.nombre || V.editar) return perfilMovil();
  const E = MOV.E();
  if (!E || !E.yo) return `<section class="tarj centro-t"><h1 class="tit">Hola, ${esc(PF.nombre)}</h1><p class="sub">Conectando con la pantalla del bingo (código ${esc(M.codigo)})…</p><div class="carga">${D.maquina({ quedan: 40, mezcla: true })}</div></section>`;
  if (E.fase === 'sala') return `<section class="tarj centro-t">
   <h1 class="tit">¡Estás dentro!</h1>
   <p class="sub">Esperando a que la pantalla empiece la partida.</p>
   ${D.maquina({ quedan: 70 })}
   <p class="nota">Juegas como <b>${esc(E.yo.nombre)}</b> · ${plural(E.yo.pide, 'cartón', 'cartones')} · Partida con ${E.ajustes.modo === 'dibujos' ? 'dibujos' : 'números'}</p>
   <button class="sec ancho" data-a="editar">Cambiar</button>
   <p class="nota">En la partida: ${E.jugadores.map(esc).join(', ')}</p>
  </section>`;
  const yo = E.yo, dib = E.ajustes.modo === 'dibujos', n = E.sacadas[E.sacadas.length - 1];
  const tengo = n != null && yo.cartones.some(c => R.casillas(c).includes(n));
  const P = { fase: E.fase, sacadas: E.sacadas, ajustes: E.ajustes, lineas: E.lineas, bingos: E.bingos, jugadores: { yo } };
  const puede = R.puede(P, 'yo');
  const lineaAbierta = R.lineaAbierta(P), fin = E.fase === 'fin';
  const b = n ? F.de(n) : null;
  return `<div class="movil${dib ? ' con-dib' : ''}">
  <div class="ultima${tengo ? ' tengo' : ''}">
   ${D.bola(n ?? null, { dibujo: dib })}
   <div>${b ? `<b>${dib ? `¡${esc(mayus(b.dibujo))}!` : `Ha salido el ${n}`}</b><small>${[!dib && b.apodo ? esc(b.apodo) : '', tengo ? '¡Lo tienes!' : ''].filter(Boolean).join(' · ')}</small>` : `<b>Ahora empieza</b><small>Atento a la pantalla</small>`}</div>
  </div>
  ${E.canto ? `<p class="aviso">${esc(E.canto.nombre)} canta ${E.canto.tipo === 'bingo' ? 'bingo' : 'línea'}… comprobando</p>` : ''}
  ${fin ? `<p class="aviso fin">¡Bingo de ${esc(E.bingos.map(x => x.nombre).join(' y '))}! Esperando otra partida…</p>` : ''}
  <div class="cartones">${yo.cartones.map(c => D.carton(c, { vista: E.ajustes.modo, marcadas: MOV.marcadas(c.id), sacadas: dib ? new Set(E.sacadas) : null, ult: n, tocar: !fin, cabecera: `${esc(yo.nombre)} · Nº ${c.id}` })).join('')}</div>
  <p class="nota centro-t">${PF.auto ? 'Se marcan solos' : 'Toca para marcar'} · ${E.ajustes.linea ? (E.lineas.length ? `Línea: ${esc(E.lineas.map(x => x.nombre).join(' y '))}` : 'Se juega línea y bingo') : 'Se juega solo bingo'}</p>
  ${fin ? '' : `<div class="barra">
   ${E.ajustes.linea ? `<button class="sec cantar${dib && puede.linea ? ' brilla' : ''}" data-a="cantar:linea" ${lineaAbierta && !V.cantado ? '' : 'disabled'}>¡Línea!</button>` : ''}
   <button class="pri cantar${dib && puede.bingo ? ' brilla' : ''}" data-a="cantar:bingo" ${V.cantado ? 'disabled' : ''}>${V.cantado ? 'Cantado…' : '¡Bingo!'}</button>
  </div>`}
 </div>`;
}
function perfilMovil() {
  const p = V.perfil ||= { nombre: PF.nombre, cartones: PF.cartones };
  return `<section class="tarj">
  <h1 class="tit">${PF.nombre ? 'Tu cartón' : '¿Cómo te llamas?'}</h1>
  <label class="campo"><span>Nombre</span><input id="nm" maxlength="20" autocomplete="nickname" value="${esc(p.nombre)}" placeholder="Tu nombre"></label>
  <div class="fila-aj"><span><b>Cartones</b><small>Más cartones, más fácil cantar (y más que mirar).</small></span>
   <span class="pasos"><button class="sec peq" data-a="cartones:-1" aria-label="Menos cartones" ${p.cartones <= 1 ? 'disabled' : ''}>−</button><b class="num">${p.cartones}</b><button class="sec peq" data-a="cartones:1" aria-label="Más cartones" ${p.cartones >= R.MAX_CARTONES ? 'disabled' : ''}>+</button></span>
  </div>
  <p class="nota">Los cartones se reparten al empezar; si entras con la partida en marcha, se quedan los que te toquen.</p>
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
const ACC = {
  serPantalla: () => { PESTANA.poner('bingo-modo', 'pantalla'); location.replace(base); },
  unirme: () => entrar($('codSala')?.value),
  escanear: () => Escaner.abrir({ texto: 'Apunta al QR de la pantalla del bingo', alLeer: t => { const c = Sala.codigoDeUrl(t, 'sala'); if (!c) return 'Ese QR no es el de un bingo'; return entrar(c); } }),
  empezar: () => PAN.empezar(),
  otra: () => PAN.otra(),
  pausa: () => PAN.pausar(true),
  seguir: () => PAN.pausar(false),
  sacarYa: () => PAN.sacarYa(),
  linea: () => PAN.ajuste('linea', !PANT.P.ajustes.linea),
  quitar: (_, b) => PAN.quitar(b.dataset.d),
  probarVoz: () => { S.efecto('bola'); S.decir(F.voz(22, { dibujos: R.conDibujos(PANT.P) })); },
  modo: x => { S.efecto('toque'); PAN.ajuste('modo', x); },
  editar: () => { V.editar = true; V.perfil = null; pintar(); },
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
  cantar: x => MOV.cantar(x),
  salir: () => MOV.salir(),
};
$('app').addEventListener('click', e => {
  const cas = e.target.closest('.cas[data-n]');
  if (cas && MODO === 'movil') {
    if (PF.auto) { toast('Se marcan solos (cámbialo en el menú)'); return; }
    const n = +cas.dataset.n, id = cas.dataset.c;
    MOV.marcar(id, n);
    const on = MOV.marcadas(id).has(n);
    S.efecto(on ? 'marca' : 'toque');
    cas.classList.toggle('marcada', on);
    cas.classList.remove('nueva', 'falta');
    cas.setAttribute('aria-pressed', on);
    return;
  }
  const b = e.target.closest('[data-a]');
  if (!b || b.disabled) return;
  const [a, x] = b.dataset.a.split(':');
  ACC[a]?.(x, b);
});
$('app').addEventListener('change', e => {
  const t = e.target.closest('[data-ajuste]');
  if (t && MODO === 'pantalla') PAN.ajuste(t.dataset.ajuste, +t.value);
});
$('app').addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'codSala') { t.value = t.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); V.cod = t.value; }
  if (t.id === 'nm' && V.perfil) V.perfil.nombre = t.value;
});
$('app').addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  if (e.target.id === 'codSala') { e.preventDefault(); ACC.unirme(); }
  if (e.target.id === 'nm') { e.preventDefault(); e.target.blur(); }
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
let terminar = false;
function pintarMenu() {
  const luzB = hayLuz() ? interruptorMenu('luz', luzPedida, 'Mantener la pantalla encendida') : '';
  const salir = `<a href="../" data-exit>Salir al menú de juegos</a>`;
  const l = {
    pantalla: [deslizador('voz', 'Voz'), deslizador('efectos', 'Efectos de sonido'), deslizador('musica', 'Música'), luzB,
      `<button data-m="codigo">Cambiar el código de la sala</button>`,
      PANT?.P.fase !== 'sala' ? `<button data-m="terminar" class="peligro">${terminar ? '¿Seguro? Toca otra vez' : 'Terminar esta partida'}</button>` : '',
      `<button data-m="dejar">Usar como móvil de jugador</button>`, salir],
    movil: [deslizador('efectos', 'Efectos de sonido'), interruptorMenu('auto', PF.auto, 'Marcar solo los números que salen'), luzB,
      PF.nombre ? `<button data-m="editar">Nombre y cartón</button>` : '', `<button data-m="salirPartida" class="peligro">Salir de la partida</button>`, salir],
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
$('menuBtn').addEventListener('click', () => { terminar = false; pintarMenu(); menu.showModal(); });
menu.addEventListener('click', e => {
  if (e.target === menu || e.target.closest('[data-cerrar]')) { menu.close(); return; }
  const b = e.target.closest('[data-m]');
  if (!b) return;
  const m = b.dataset.m;
  if (m === 'luz') { luz(!luzPedida).then(pintarMenu); return; }
  if (m === 'auto') { PF.auto = !PF.auto; PERFIL.save(PF); pintarMenu(); pintar(); return; }
  if (m === 'terminar') { if (!terminar) { terminar = true; pintarMenu(); return; } menu.close(); PAN.otra(); toast('Partida terminada'); return; }
  menu.close();
  if (m === 'codigo') PAN.nuevoCodigo();
  if (m === 'dejar') { PESTANA.poner('bingo-modo', 'inicio'); location.replace(base); }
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
