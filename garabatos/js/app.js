/*
 * Garabatos: se dibuja en el móvil, con el papel a pantalla completa, y se ve en la tele según
 * se hace. Aún no tiene los modos de juego. Cada pestaña es una de estas:
 *   pantalla  la tele: enseña el QR y, cuando entra gente, el papel de cada uno
 *   movil     quien dibuja
 *   inicio    aún no se ha elegido
 *
 * Depende de assets/js (core, exit, fullscreen, sala, escaner), assets/vendor (peerjs, qrcode-generator),
 * lienzo.js y envio.js.
 *
 * Guardado local:
 *   garabatos-pantalla     { codigo }
 *   garabatos-movil        { codigo, activo, nombre, med, pasos }
 *   garabatos-dispositivo  id fijo del móvil
 * Mensajes: los de envio.js, y además
 *   móvil → pantalla  repetir (que la tele vuelva a enseñar cómo se hizo) · pong { h }
 *   pantalla → móvil  pide (el dibujo entero) · ping { h }
 */
{
const { $, esc, toast } = SB;
const L = Lienzo;
const PSTORE = SB.store('garabatos-pantalla'), MSTORE = SB.store('garabatos-movil'), DSTORE = SB.store('garabatos-dispositivo');
const idSala = codigo => 'scoreboard-garabatos-' + codigo;
const sesion = {
  leer() { try { return sessionStorage.getItem('garabatos-modo'); } catch (e) { return null; } },
  poner(v) { try { sessionStorage.setItem('garabatos-modo', v); } catch (e) { /* sin almacenamiento */ } },
};

const base = location.href.split(/[?#]/)[0];
const salaUrl = Sala.limpiarCodigo(new URLSearchParams(location.search).get('sala'));
if (salaUrl) history.replaceState(null, '', base);
const M = { codigo: '', activo: false, nombre: '', pasos: [], ...MSTORE.load() };
let MODO = sesion.leer();
if (salaUrl) { M.codigo = salaUrl; M.activo = true; MSTORE.save(M); MODO = 'movil'; }
else if (!['pantalla', 'movil', 'inicio'].includes(MODO)) MODO = M.activo ? 'movil' : 'inicio';
if (MODO === 'movil' && !Sala.limpiarCodigo(M.codigo)) MODO = 'inicio';
sesion.poner(MODO);
document.body.classList.add('es-' + MODO);
SB.exitToMenu({ slug: 'garabatos' });

let DISP = DSTORE.load();
if (typeof DISP !== 'string' || !DISP) { DISP = 'g' + Sala.nuevoCodigo() + Sala.nuevoCodigo(); DSTORE.save(DISP); }

function irA(modo) { sesion.poner(modo); location.replace(base); }
function entrar(codigo) {
  const c = Sala.limpiarCodigo(codigo);
  if (!c) { toast('Ese código no vale: son 6 letras y números'); return false; }
  M.codigo = c; M.activo = true; MSTORE.save(M);
  irA('movil');
  return true;
}
const limpiarNombre = v => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, 16);
const conexion = t => { $('conex').textContent = t; $('conex').classList.toggle('hide', !t); };

/* Estira un papel hasta llenar un hueco de W × H sin deformarlo. */
function encajar(canvas, { w, h }, W, H) {
  const k = Math.min(W / w, H / h);
  canvas.style.width = `${w * k}px`; canvas.style.height = `${h * k}px`;
}

/* La pantalla no se apaga mientras se juega, si el navegador lo permite. */
let candado = null;
async function luz() {
  if (!('wakeLock' in navigator) || candado || document.visibilityState !== 'visible') return;
  try { candado = await navigator.wakeLock.request('screen'); candado.addEventListener('release', () => { candado = null; }); } catch (e) { /* sin batería o sin permiso */ }
}
if (MODO !== 'inicio') {
  luz();
  document.addEventListener('visibilitychange', luz);
  addEventListener('pointerdown', luz, { passive: true });
}

/* ======================================================================
   Pantalla: la tele
   ====================================================================== */
function pantalla() {
  const codigo = Sala.limpiarCodigo(PSTORE.load()?.codigo) || Sala.nuevoCodigo();
  PSTORE.save({ codigo });
  const enlace = `${base}?sala=${codigo}`;
  const q = qrcode(0, 'M'); q.addData(enlace); q.make();
  $('app').innerHTML = `<div class="tv">
  <header class="tv-cab"><h1>Garabatos</h1><p id="tvInfo"></p></header>
  <div class="tv-cuerpo">
   <aside class="papel entra">
    ${q.createSvgTag({ cellSize: 4, margin: 0, scalable: true, alt: 'Código QR para entrar' })}
    <p>Escanéalo o escribe</p><b>${codigo}</b>
   </aside>
   <div class="mesa" id="mesa"><p class="mesa-v" id="vacia">Escanead el código con el móvil y lo que dibujéis saldrá aquí.</p></div>
  </div>
 </div>
 <div class="repe hide" id="repe"><p id="repeN"></p><canvas></canvas></div>`;
  const fichas = new Map(); // id del móvil → { caja, dibujo, rec, … }
  const mesa = $('mesa'), repe = $('repe');
  const grande = L.dibujo(repe.querySelector('canvas'));
  let avanza = null, desde = 0; // repetición en marcha

  function colocar() {
    const n = fichas.size;
    $('vacia').classList.toggle('hide', n > 0);
    if (!n) return;
    // El alto de papel más grande con el que caben todos, en filas: cada uno tiene su forma.
    const W = mesa.clientWidth, H = mesa.clientHeight, HUECO = 18, PIE = 44;
    const formas = [...fichas.values()].map(f => { const { w, h } = f.dibujo.medidas(); return w / h; });
    const caben = alto => {
      let filas = 1, x = 0;
      for (const r of formas) {
        const w = Math.ceil(r * alto);
        if (w > W) return false;
        if (x && x + HUECO + w > W) { filas++; x = w; } else x += (x ? HUECO : 0) + w;
      }
      return filas * (alto + PIE) + (filas - 1) * HUECO <= H;
    };
    let alto = Math.max(60, H - PIE);
    while (alto > 60 && !caben(alto)) alto -= 4;
    fichas.forEach(f => { const { w, h } = f.dibujo.medidas(); f.caja.style.width = `${Math.floor(alto * w / h)}px`; });
  }
  addEventListener('resize', colocar);

  function ficha(id) {
    let f = fichas.get(id);
    if (f) return f;
    const caja = document.createElement('article');
    caja.className = 'papel ficha';
    caja.innerHTML = '<p><b></b><small></small></p><canvas></canvas>';
    const dibujo = L.dibujo(caja.querySelector('canvas'));
    f = { caja, dibujo, rec: Envio.receptor(dibujo), borrar: null };
    fichas.set(id, f);
    mesa.append(caja);
    colocar();
    return f;
  }

  /* Un solo bucle de pintado, que se para cuando no hay nada que pintar. De paso mide la fluidez. */
  let girando = false, antes = 0;
  const saltos = [];
  function girar(t) {
    if (antes) { saltos.push(t - antes); if (saltos.length > 90) saltos.shift(); }
    antes = t;
    let queda = false;
    fichas.forEach(f => { if (f.rec.fotograma()) queda = true; });
    if (avanza) {
      queda = true;
      if (!desde) desde = t;
      if (avanza(t - desde)) { avanza = null; setTimeout(() => { if (!avanza) repe.classList.add('hide'); }, 2500); }
    }
    if (queda) requestAnimationFrame(girar); else { girando = false; antes = 0; }
  }
  function girarYa() { if (!girando) { girando = true; requestAnimationFrame(girar); } }

  const sala = Sala.anfitrion({
    id: idSala(codigo),
    alHola: (c, h) => {
      const f = ficha(c.id);
      clearTimeout(f.borrar);
      f.caja.classList.remove('off');
      f.nombre = limpiarNombre(h.nombre) || 'Alguien';
      f.caja.querySelector('b').textContent = f.nombre;
      sala.enviar(c.id, { t: 'pide' });
      sala.enviar(c.id, { t: 'ping', h: Date.now() });
    },
    alMensaje: (c, m) => {
      const f = fichas.get(c.id);
      if (!f || !m) return;
      if (m.t === 'pong') { f.caja.querySelector('small').textContent = `${Math.max(1, Math.round((Date.now() - m.h) / 2))} ms`; return; }
      if (m.t === 'repetir') {
        const pasos = f.dibujo.pasos().slice();
        if (!pasos.length) return;
        const med = f.dibujo.medidas();
        grande.poner([], med);
        encajar(grande.canvas, med, innerWidth * 0.95, innerHeight * 0.84);
        $('repeN').textContent = `Así lo ha dibujado ${f.nombre}`;
        repe.classList.remove('hide');
        desde = 0; avanza = Envio.repeticion(grande, pasos, 7000);
        girarYa();
        return;
      }
      if (!f.rec.recibir(m)) sala.enviar(c.id, { t: 'pide' });
      if (m.t === 'entero') colocar();
      girarYa();
    },
    alSalir: c => {
      const f = fichas.get(c.id);
      if (!f) return;
      f.caja.classList.add('off');
      f.caja.querySelector('small').textContent = 'sin conexión';
      f.borrar = setTimeout(() => { f.caja.remove(); fichas.delete(c.id); colocar(); }, 60000);
    },
    alEstado: e => conexion(e === 'sin-servidor' || e === 'error' ? 'Sin conexión a internet. Reintentando…' : e === 'ocupada' ? 'Preparando la sala…' : ''),
  });
  setInterval(() => {
    sala.aTodos({ t: 'ping', h: Date.now() });
    if (saltos.length > 20) $('tvInfo').textContent = `${Math.round(1000 * saltos.length / saltos.reduce((a, b) => a + b, 0))} imágenes por segundo`;
  }, 2000);
}

/* ======================================================================
   Móvil: quien dibuja
   ====================================================================== */
const ICO = {
  goma: '<path d="M7 20h13M4.6 13.4l8.8-8.8a2 2 0 0 1 2.8 0l3.2 3.2a2 2 0 0 1 0 2.8L10.8 19H8l-3.4-3.4a1.6 1.6 0 0 1 0-2.2zM9 9l6 6"/>',
  bote: '<path d="M11 4l8 8-7 7a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8zM8 7L5.5 4.5M4 12.5h14.5"/><path d="M21 15.5c1 1.5 1.5 2.3 1.5 3a1.5 1.5 0 0 1-3 0c0-.7.5-1.5 1.5-3z" fill="currentColor"/>',
  atras: '<path d="M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10H9"/>',
  pincel: '<path d="M20.5 3.5c-4 1.5-8.5 5.5-11 9.5l2.5 2.5c4-2.5 7-8 8.5-12zM9 13.5c-2.5 0-4 1.5-4 3.5 0 1.5-1 2.5-2 3 4 1 8.5 0 8.5-4z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
};
const ico = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICO[k]}</svg>`;

function movil() {
  document.body.classList.add('dibujando');
  $('app').innerHTML = `<div class="dib" id="dib">
  <canvas id="papel" aria-label="Papel para dibujar"></canvas>
  <button class="ctl flota arriba" id="menuBtn" aria-label="Menú" aria-haspopup="dialog">${ico('menu')}</button>
  <button class="ctl flota atras" id="atras" aria-label="Deshacer">${ico('atras')}</button>
  <button class="flota pincel" id="pincel" aria-label="Colores y herramientas" aria-expanded="false" aria-controls="util"></button>
  <div class="util hide" id="util">
   <div class="colores" role="group" aria-label="Color">${L.COLORES.map((c, i) => `<button data-c="${i}" style="--c:${c.hex}" aria-label="${c.nombre}"></button>`).join('')}</div>
   <div class="tools" role="group" aria-label="Herramientas">
    ${['fino', 'medio', 'gordo'].map((n, i) => `<button class="ctl" data-g="${i}" aria-label="Trazo ${n}"><i style="--g:${[7, 13, 22][i]}px"></i></button>`).join('')}
    <button class="ctl" data-h="goma" aria-label="Goma">${ico('goma')}</button><button class="ctl" data-h="bote" aria-label="Rellenar">${ico('bote')}</button>
   </div>
   <div class="pie"><button class="sec" id="nuevo">Papel nuevo</button><button class="pri" id="repetir">Repetir en la tele</button></div>
  </div>
 </div>`;
  const D = L.dibujo($('papel')), caja = $('dib');
  const deLaPantalla = () => L.medidas(caja.clientWidth, caja.clientHeight);
  const ajustar = () => encajar(D.canvas, D.medidas(), caja.clientWidth, caja.clientHeight);
  if (M.med && M.pasos.length) { const med = L.limpiarMedidas(M.med); D.poner(L.limpiarTodo(M.pasos, med), med); }
  else D.poner([], deLaPantalla());
  ajustar();
  let color = 0, grosor = 1, util = 'pincel', pendientes = [], envio = null;

  const enl = Sala.invitado({
    destino: idSala(M.codigo), id: DISP, hola: () => ({ nombre: M.nombre }),
    alEstado: e => conexion({ conectando: 'Conectando con la tele…', 'sin-anfitrion': 'No encuentro la tele. Puedes dibujar mientras sigo buscándola.', fuera: 'Garabatos se ha abierto en otra pestaña' }[e] || ''),
    alMensaje: m => {
      if (m?.t === 'pide') { pendientes = []; mandarTodo(); }
      else if (m?.t === 'ping') enl.enviar({ t: 'pong', h: m.h });
    },
  });
  function mandarTodo() { enl.enviar({ t: 'entero', med: D.medidas(), pasos: D.pasos(), vivo: D.vivo() }); }
  /* Al girar el móvil o entrar en pantalla completa, un papel en blanco toma la forma nueva; uno
     ya empezado se queda como es y se ve entero. */
  addEventListener('resize', () => {
    if (!D.pasos().length && !D.vivo()) { D.poner([], deLaPantalla()); mandarTodo(); }
    ajustar();
  });
  function opciones(si) { $('util').classList.toggle('hide', !si); $('pincel').setAttribute('aria-expanded', si); }
  const guardar = () => { M.med = D.medidas(); M.pasos = D.pasos(); MSTORE.save(M); botones(); };
  function soltar() {
    clearTimeout(envio); envio = null;
    if (pendientes.length) enl.enviar({ t: 'sigue', i: D.pasos().length, p: pendientes });
    pendientes = [];
  }
  function botones() {
    document.querySelectorAll('[data-c]').forEach(b => b.setAttribute('aria-pressed', util !== 'goma' && +b.dataset.c === color));
    document.querySelectorAll('[data-g]').forEach(b => b.setAttribute('aria-pressed', util !== 'bote' && +b.dataset.g === grosor));
    document.querySelectorAll('[data-h]').forEach(b => b.setAttribute('aria-pressed', b.dataset.h === util));
    const pb = $('pincel');
    pb.innerHTML = ico(util);
    pb.style.setProperty('--c', util === 'goma' ? '#fff' : L.COLORES[color].hex);
    pb.classList.toggle('claro', util === 'goma' || [1, 4, 7, 9, 11].includes(color));
    $('atras').disabled = $('nuevo').disabled = $('repetir').disabled = !D.pasos().length;
  }
  L.dedo($('papel'), {
    alEmpezar(x, y) {
      opciones(false);
      const i = D.pasos().length;
      if (util === 'bote') {
        const o = L.limpiar({ t: 'r', c: color, x, y }, D.medidas());
        D.anadir(o); enl.enviar({ ...o, t: 'relleno', i });
        guardar();
        return;
      }
      const o = { t: 'l', c: util === 'goma' ? L.BLANCO : color, g: grosor, p: [x, y] };
      caja.classList.add('trazando');
      D.empezar(o); enl.enviar({ ...o, t: 'trazo', i });
    },
    alSeguir(xy) {
      const v = D.vivo();
      if (!v) return;
      for (let k = 0; k < xy.length; k += 2) if (L.lejos(v.p, xy[k], xy[k + 1])) { D.seguir([xy[k], xy[k + 1]]); pendientes.push(xy[k], xy[k + 1]); }
      if (pendientes.length && !envio) envio = setTimeout(soltar, 50);
    },
    alAcabar() {
      caja.classList.remove('trazando');
      if (!D.vivo()) return;
      soltar();
      enl.enviar({ t: 'fin', i: D.pasos().length });
      D.terminar();
      guardar();
    },
  });
  $('app').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || D.vivo()) return;
    if (b.dataset.c) { color = +b.dataset.c; if (util === 'goma') util = 'pincel'; opciones(false); }
    else if (b.dataset.g) { grosor = +b.dataset.g; if (util === 'bote') util = 'pincel'; }
    else if (b.dataset.h) { util = util === b.dataset.h ? 'pincel' : b.dataset.h; opciones(false); }
    else if (b.id === 'pincel') { opciones($('util').classList.contains('hide')); return; }
    else if (b.id === 'atras') { const n = D.pasos().length - 1; D.cortar(n); enl.enviar({ t: 'quita', n }); guardar(); return; }
    else if (b.id === 'repetir') { opciones(false); enl.enviar({ t: 'repetir' }); toast(enl.conectado() ? 'Mirad la tele' : 'Aún no hay conexión con la tele'); return; }
    else if (b.id === 'nuevo') {
      if (!b.dataset.seguro) { b.dataset.seguro = 1; b.textContent = '¿Borrar todo?'; setTimeout(() => { delete b.dataset.seguro; b.textContent = 'Papel nuevo'; }, 3000); return; }
      delete b.dataset.seguro; b.textContent = 'Papel nuevo';
      D.poner([], deLaPantalla()); ajustar(); mandarTodo(); guardar(); opciones(false);
      return;
    } else if (b.id === 'menuBtn') { $('menu').showModal(); return; }
    botones();
  });
  botones();
}
/* Se pregunta siempre al entrar, aunque ya se sepa: ese toque deja poner la pantalla completa. */
function pedirNombre() {
  $('app').innerHTML = `<form class="inicio" id="quien"><h1>¿Quién eres?</h1><label>Nombre<input id="nm" maxlength="16" autocomplete="nickname" required value="${esc(M.nombre)}"></label><button class="pri">A dibujar</button></form>`;
  $('quien').addEventListener('submit', e => {
    e.preventDefault();
    M.nombre = limpiarNombre($('nm').value);
    if (!M.nombre) return;
    MSTORE.save(M);
    try { sessionStorage.setItem('garabatos-dentro', M.codigo); } catch (x) { /* sin almacenamiento */ }
    SB.pantallaCompleta?.pedir();
    movil();
  });
}

/* ======================================================================
   Inicio y menú
   ====================================================================== */
function inicio() {
  $('app').innerHTML = `<div class="inicio">
  <a class="volver" href="../" data-exit>‹ Juegos</a>
  <h1>Garabatos</h1>
  <p>Cada uno dibuja en su móvil y se ve en la tele según se hace. Los modos de juego, Teléfono roto y Clásico, están en camino.</p>
  <button class="pri" id="soyTele">Esta es la tele</button>
  <form id="cod"><label>Dibujar con este móvil<input id="codSala" autocomplete="off" autocapitalize="characters" maxlength="7" placeholder="Código de la tele"></label><button class="sec">Entrar</button></form>
  <button class="sec" id="escanear">Escanear el QR de la tele</button>
 </div>`;
  $('soyTele').onclick = () => irA('pantalla');
  $('cod').onsubmit = e => { e.preventDefault(); entrar($('codSala').value); };
  $('escanear').onclick = () => Escaner.abrir({ texto: 'Apunta al QR de la tele', alLeer: t => { const c = Sala.codigoDeUrl(t, 'sala'); return c ? entrar(c) : 'Ese QR no es el de Garabatos'; } });
}
$('menu').addEventListener('click', e => {
  if (e.target === $('menu') || e.target.closest('[data-cerrar]')) $('menu').close();
  else if (e.target.closest('#dejar')) { M.activo = false; MSTORE.save(M); irA('inicio'); }
});

if (MODO === 'pantalla') pantalla(); else if (MODO === 'movil') {
  let dentro = null;
  try { dentro = sessionStorage.getItem('garabatos-dentro'); } catch (e) { /* sin almacenamiento */ }
  if (M.nombre && dentro === M.codigo) movil(); else pedirNombre(); // al recargar no se vuelve a preguntar
} else inicio();
}
