/*
 * Interfaz de Garabatos. Cada pestaña es una de estas:
 *   pantalla   la tele: abre la sala, lleva la partida y enseña el juego. No se toca.
 *   anfitrion  un móvil que abre la sala porque no hay tele; además juega
 *   movil      uno o dos jugadores que entran con el QR o el código
 *   inicio     aún no se ha elegido
 * Las reglas están en juego.js; el papel, en papel.js; los dibujos, en lienzo.js y envio.js.
 *
 * Guardado local:
 *   garabatos-partida      quien abre la sala: { codigo, P }
 *   garabatos-movil        { codigo, activo, visto, anfitrion, nombres: [1 o 2], dib: { clave, med, pasos } }
 *   garabatos-dispositivo  id fijo del móvil
 *
 * Mensajes (dentro de la sala):
 *   hola { nombres }
 *   móvil → sala   listo · entrega { clave, j, med, pasos } · notas { g, notas: { id: 1..5 } } · pong { h } · repetir
 *                  mando { a, k, v } (solo el máster) · en el dibujo libre, los de envio.js
 *   sala → móvil   estado { v } (Juego.vista) · dibujos { clave, lista } · pide · ping { h }
 */
{
const { $, esc, toast } = SB;
const L = Lienzo;
const HSTORE = SB.store('garabatos-partida'), MSTORE = SB.store('garabatos-movil'), DSTORE = SB.store('garabatos-dispositivo');
const idSala = codigo => 'scoreboard-garabatos-' + codigo;
const pestana = {
  leer(k) { try { return sessionStorage.getItem('garabatos-' + k); } catch (e) { return null; } },
  poner(k, v) { try { sessionStorage.setItem('garabatos-' + k, v); } catch (e) { /* sin almacenamiento */ } },
};

/* ---------- Qué es esta pestaña ---------- */
const base = location.href.split(/[?#]/)[0];
const salaUrl = Sala.limpiarCodigo(new URLSearchParams(location.search).get('sala'));
if (salaUrl) history.replaceState(null, '', base);
const M = { codigo: '', activo: false, visto: 0, anfitrion: false, nombres: [], dib: null, ...MSTORE.load() };
if (!Array.isArray(M.nombres)) M.nombres = [];
if (M.nombre) { M.nombres = [M.nombre]; delete M.nombre; delete M.pasos; delete M.med; } // de la primera versión
// Solo se vuelve sola a una partida reciente: el código de ayer ya no lleva a ninguna parte.
if (!M.anfitrion && Date.now() - M.visto > 3 * 3600e3) M.activo = false;
let MODO = pestana.leer('modo');
if (salaUrl && !(M.anfitrion && M.codigo === salaUrl)) { Object.assign(M, { codigo: salaUrl, activo: true, visto: Date.now(), anfitrion: false }); MSTORE.save(M); MODO = 'movil'; }
else if (!['pantalla', 'anfitrion', 'movil', 'inicio'].includes(MODO)) MODO = !M.activo ? 'inicio' : M.anfitrion ? 'anfitrion' : 'movil';
if (MODO === 'movil' && !Sala.limpiarCodigo(M.codigo)) MODO = 'inicio';
pestana.poner('modo', MODO);
document.body.classList.add('es-' + MODO);

let DISP = DSTORE.load();
if (typeof DISP !== 'string' || !DISP) { DISP = 'g' + Sala.nuevoCodigo() + Sala.nuevoCodigo(); DSTORE.save(DISP); }

function irA(modo) { pestana.poner('modo', modo); location.replace(base); }
function entrar(codigo) {
  const c = Sala.limpiarCodigo(codigo);
  if (!c) { toast('Ese código no vale: son 6 letras y números'); return false; }
  Object.assign(M, { codigo: c, activo: true, visto: Date.now(), anfitrion: false }); MSTORE.save(M);
  irA('movil');
  return true;
}

/* ---------- Piezas comunes ---------- */
const conexion = t => { $('conex').textContent = t; $('conex').classList.toggle('hide', !t); };
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const nota1 = n => n.toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const y = l => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}`);
const MODOS = { clasico: 'Clásico', telefono: 'Teléfono roto', equipos: 'Teléfono por equipos', libre: 'Dibujo libre' };
const tiempo = s => (s ? `${s} s` : 'Sin límite');
const enlace = codigo => `${base}?sala=${codigo}`;
const qr = texto => { const q = qrcode(0, 'M'); q.addData(texto); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true, alt: 'Código QR para entrar' }); };
const quien = (v, id) => v.jugadores.find(j => j.id === id)?.nombre || '';
/* Cada jugador lleva una cera de un color, el mismo en la tele y en todos los móviles: sale de su id y,
   si ya está cogido, es el siguiente libre. */
const CERAS = ['#e8403a', '#3b9be8', '#ffd23e', '#f08fb8', '#a8d64a', '#8a4fd3', '#f28a30', '#35c4b5', '#a5622a', '#f4efe2', '#4a4653', '#ff9d86'];
function colores(v) {
  const c = {}, libres = CERAS.slice();
  v.jugadores.forEach(j => {
    let i = ((parseInt(j.id.slice(1), 10) || 1) - 1) % CERAS.length;
    while (!libres[i] && libres.some(Boolean)) i = (i + 1) % CERAS.length;
    c[j.id] = CERAS[i]; libres[i] = '';
  });
  return c;
}
/* Por equipos, las ceras son del color del equipo. */
const EQUIPOS = [['rojo', '#f2645e'], ['azul', '#5db0f0'], ['amarillo', '#ffd23e'], ['verde', '#a8d64a'], ['morado', '#b58ae8'], ['naranja', '#f9a04b']];
const equipo = eq => `Equipo ${EQUIPOS[eq]?.[0] || ''}`, tinte = eq => EQUIPOS[eq]?.[1] || '#f4efe2';
const porEquipos = v => v.ajustes.modo === 'equipos';
const color = (v, id) => (porEquipos(v) ? tinte(v.jugadores.find(j => j.id === id)?.eq) : colores(v)[id] || '#f4efe2');
/* Una cera con el nombre en la etiqueta. resto: lo que va después del nombre, en HTML. */
const cera = (v, id, resto = '', cls = '', estilo = '') => `<li class="cera ${cls}" style="--c:${color(v, id)};${estilo}"><b>${esc(quien(v, id))}</b>${resto}</li>`;
/* Una cera suelta, para decir de quién es algo. */
const suya = (v, id) => `<span class="cera" style="--c:${color(v, id)}"><b>${esc(quien(v, id))}</b></span>`;
const TITULO = '<img class="titulo" src="img/titulo.svg" alt="Garabatos" width="1018" height="180">';
const poner = (el, html) => { if (el.__html === html) return false; el.innerHTML = html; el.__html = html; return true; };

/* Un solo reloj en pantalla: cuenta hacia FIN (hora de este aparato). */
let FIN = null;
function pintarRelojes() {
  document.querySelectorAll('[data-reloj]').forEach(e => {
    e.classList.toggle('hide', !FIN);
    if (!FIN) return;
    const s = Math.max(0, Math.ceil((FIN - Date.now()) / 1000));
    e.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    e.classList.toggle('poco', s <= 10);
  });
}
const RELOJ = '<span class="reloj num hide" data-reloj role="timer"></span>';

/* Fotos de los dibujos de la ronda: se pintan una vez, a tamaño justo, y se reutilizan (rellenar
   cuesta, y más en la tele). Los <canvas data-foto="i"> de la página enseñan la foto i. */
const fotos = { clave: '', lista: [], hechas: new Map(), taller: null };
function ponerDibujos(m) {
  const lista = (Array.isArray(m.lista) ? m.lista : []).slice(0, Juego.MAX_JUGADORES).map(d => { const med = L.limpiarMedidas(d?.med); return { ...d, med, pasos: L.limpiarTodo(d?.pasos, med) }; });
  Object.assign(fotos, { clave: String(m.clave), lista });
  fotos.hechas.clear();
}
function foto(i, desde) {
  if (fotos.hechas.has(i)) return fotos.hechas.get(i);
  const d = fotos.lista[i];
  if (!d) return null;
  if (!desde) { fotos.taller ||= L.dibujo(document.createElement('canvas')); fotos.taller.poner(d.pasos, d.med); }
  const c = document.createElement('canvas'), k = Math.min(1, 900 / Math.max(d.med.w, d.med.h));
  c.width = Math.round(d.med.w * k); c.height = Math.round(d.med.h * k);
  c.getContext('2d').drawImage(desde || fotos.taller.canvas, 0, 0, c.width, c.height);
  fotos.hechas.set(i, c);
  return c;
}
function pintarFotos(raiz) {
  raiz.querySelectorAll('canvas[data-foto]').forEach(c => {
    const f = foto(+c.dataset.foto);
    if (!f || c.dataset.hecha || c.dataset.traza) return;
    c.dataset.hecha = 1;
    c.width = f.width; c.height = f.height;
    c.getContext('2d').drawImage(f, 0, 0);
  });
}

/* Entrar en otra partida, con el código o con el QR. */
const otraPartida = `<form id="cod"><label>Código de la tele<input id="codSala" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="7" placeholder="Código"></label><button class="pri">Entrar</button></form>
  <button class="sec" type="button" data-a="escanear">Escanear el QR</button>`;
const escanear = () => Escaner.abrir({ texto: 'Apunta al QR de la partida', alLeer: t => { const c = Sala.codigoDeUrl(t, 'sala'); return c ? entrar(c) : 'Ese QR no es el de Garabatos'; } });

/* En la tele o en el móvil del máster. */
const confirmarEchar = (v, alEchar) => SB.confirmarEchar({
  detalle: `${v.jugadores.length === 1 ? 'Sale 1 jugador' : `Salen los ${v.jugadores.length} jugadores`}${MODO === 'movil' ? ', tú también,' : ''} y la tele enseña un código nuevo.${v.fase === 'sala' || v.fase === 'fin' ? '' : ' La partida se acaba aquí.'} Quien quiera volver tendrá que escanearlo.`,
  alEchar,
});

/* La frase en voz alta, con la voz del aparato. */
const hayVoz = 'speechSynthesis' in window;
function leer(frase) {
  if (!hayVoz) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(frase);
  u.lang = 'es-ES'; u.rate = 0.9;
  const voz = speechSynthesis.getVoices().find(v => v.lang === 'es-ES');
  if (voz) u.voice = voz;
  speechSynthesis.speak(u);
}

/* La pantalla no se apaga mientras se juega, si el navegador lo permite. */
let candado = null;
async function luz() {
  if (!('wakeLock' in navigator) || candado || document.visibilityState !== 'visible') return;
  try { candado = await navigator.wakeLock.request('screen'); candado.addEventListener('release', () => { candado = null; }); } catch (e) { /* sin batería o sin permiso */ }
}
function sinApagarse() {
  luz();
  document.addEventListener('visibilitychange', luz);
  addEventListener('pointerdown', luz, { passive: true });
  setInterval(pintarRelojes, 250);
}

/* ======================================================================
   La sala: quien la abre lleva la partida
   ====================================================================== */
function abrirSala({ alCambiar, alDibujar = () => {}, alVolver = () => {}, local = null }) {
  const guardada = HSTORE.load();
  const P = guardada?.P?.v === 1 ? Juego.recuperar(guardada.P) : Juego.nueva();
  let codigo = Sala.limpiarCodigo(guardada?.codigo) || Sala.limpiarCodigo(SB.store('garabatos-pantalla').load()?.codigo) || Sala.nuevoCodigo();
  const nacio = Date.now(), ausentes = new Map(); // disp → desde cuándo no está
  let sala = null, fase = P.fase;

  const ido = disp => {
    if (disp === local || sala.clientes().some(c => c.id === disp)) return 0;
    return Date.now() - (ausentes.get(disp) ?? nacio);
  };
  function vista(disp) {
    const v = Juego.vista(P, disp, Date.now());
    v.codigo = codigo;
    v.fuera = [...new Set(P.jugadores.map(j => j.disp))].filter(d => ido(d) > 6000);
    return v;
  }
  const traje = new Map(); // disp → los dibujos que ya se le han mandado
  function enviarA(id, conDibujos) {
    const d = Juego.dibujos(P, id), clave = d ? d.clave : '';
    if (d && (conDibujos || traje.get(id) !== clave)) sala.enviar(id, { t: 'dibujos', ...d });
    traje.set(id, clave);
    sala.enviar(id, { t: 'estado', v: vista(id) });
  }
  function cambia() {
    HSTORE.save({ codigo, P });
    const d = Juego.dibujos(P, local), nuevos = !!d && d.clave !== traje.get(local);
    traje.set(local, d ? d.clave : '');
    sala.clientes().forEach(c => enviarA(c.id));
    alCambiar(vista(local), nuevos ? d : null, fase !== P.fase);
    fase = P.fase;
  }
  function recibir(disp, m) {
    if (!m || typeof m !== 'object') return;
    const ahora = Date.now();
    let si = false;
    if (m.t === 'listo') si = Juego.listo(P, disp, ahora);
    else if (m.t === 'entrega') {
      const med = L.limpiarMedidas(m.med);
      si = !!P.ronda && m.clave === `${P.partida}-${P.ronda.n}` && Juego.entregar(P, disp, m.j, m.texto != null ? { texto: Juego.limpiarTexto(m.texto) } : { med, pasos: L.limpiarTodo(m.pasos, med) }, ahora);
    } else if (m.t === 'notas') si = Juego.puntuar(P, disp, m.g, m.notas, ahora);
    else if (m.t === 'mando') si = disp === P.master && mando(m, ahora);
    else alDibujar(disp, m, P);
    if (si) cambia();
  }
  function mando({ a, k, v }, ahora) {
    if (a === 'ajuste') return Juego.ajustar(P, k, v);
    if (a === 'ayuda') return Juego.ayudar(P, k, v);
    if (a === 'master') return Juego.hacerMaster(P, k);
    if (a === 'quitar') { if (k === P.master || !Juego.quitar(P, k, ahora)) return false; sala.expulsar(k); return true; }
    if (a === 'echar') { if (!local) echar(); return false; } // echar ya se lo cuenta a la tele
    if (a === 'empezar') {
      [...new Set(P.jugadores.map(j => j.disp))].filter(d => ido(d) > 10000).forEach(d => Juego.quitar(P, d, ahora)); // los que ya no están
      return Juego.empezar(P, ahora) || true;
    }
    if (a === 'equipo') return Juego.cambiarEquipo(P, k, v);
    if (a === 'repartir') return Juego.repartir(P, Math.random);
    if (a === 'cerrar') return Juego.cerrar(P, ahora, Math.random, k);
    if (a === 'siguiente') return Juego.siguiente(P, ahora);
    if (a === 'sala') return Juego.aLaSala(P);
    return false;
  }
  /* Fuera todos: sala vacía con otro código. */
  function echar() {
    Juego.vaciar(P);
    ausentes.clear(); traje.clear();
    sala.despedir();
    codigo = Sala.nuevoCodigo();
    abrir();
    cambia();
  }
  function hola(disp, h) {
    ausentes.delete(disp);
    Juego.unir(P, disp, (Array.isArray(h?.nombres) ? h.nombres : []).map(nombre => ({ nombre })));
    cambia();
  }
  function abrir() {
    sala = Sala.anfitrion({
      id: idSala(codigo),
      alHola: (c, h) => { hola(c.id, h); enviarA(c.id, true); alVolver(c.id, P); },
      alMensaje: (c, m) => recibir(c.id, m),
      alSalir: c => { ausentes.set(c.id, Date.now()); setTimeout(cambia, 6500); },
      alEstado: (e, n) => {
        // Código ocupado una y otra vez sin nadie dentro: mejor otro.
        if (e === 'ocupada' && n >= 4 && P.jugadores.every(j => j.disp === local)) { sala.cerrar(); codigo = Sala.nuevoCodigo(); abrir(); cambia(); return; }
        conexion(e === 'sin-servidor' || e === 'error' ? 'Sin conexión a internet. Reintentando…' : e === 'ocupada' ? 'Preparando la sala…' : '');
      },
    });
  }
  abrir();
  setInterval(() => {
    let si = Juego.avanzar(P, Date.now(), ido);
    // Si el máster se ha ido, que la partida no se quede sin nadie que la lleve.
    if (P.master && ido(P.master) > 60000) { const otro = P.jugadores.find(j => !ido(j.disp)); if (otro && Juego.hacerMaster(P, otro.disp)) si = true; }
    if (si) cambia();
  }, 1000);
  return { P, vista, cambia, echar, recibir, hola, codigo: () => codigo, enviar: (id, m) => sala.enviar(id, m), aTodos: m => sala.aTodos(m) };
}

/* ======================================================================
   La tele
   ====================================================================== */
/* El alto más grande con el que caben en filas dibujos de estas formas (ancho / alto) en W × H.
   pie: lo que ocupa cada uno a lo alto además del dibujo; lados: lo que ocupa a lo ancho. */
function altoQueCabe(formas, W, H, hueco, pie, minAncho = 0, lados = 0) {
  const caben = alto => {
    let filas = 1, x = 0;
    for (const r of formas) {
      const w = Math.max(minAncho, Math.ceil(r * alto)) + lados;
      if (w > W) return false;
      if (x && x + hueco + w > W) { filas++; x = w; } else x += (x ? hueco : 0) + w;
    }
    return filas * (alto + pie) + (filas - 1) * hueco <= H;
  };
  let alto = Math.max(60, H - pie);
  while (alto > 60 && !caben(alto)) alto -= 4;
  return alto;
}

function pantalla() {
  const app = $('app');
  let v = null, avanza = null, desde = 0, alLlegar = null, libre = null;

  /* Un solo bucle de pintado, que se para cuando no hay nada que pintar. */
  let girando = false;
  function girar(t) {
    let queda = libre ? libre.fotograma(t) : false;
    if (avanza) {
      if (!desde) desde = t;
      if (avanza(t - desde)) { avanza = null; alLlegar?.(); } else queda = true;
    }
    if (queda || avanza) requestAnimationFrame(girar); else { girando = false; libre?.parado(); }
  }
  const girarYa = () => { if (!girando) { girando = true; requestAnimationFrame(girar); } };
  /* Traza un dibujo solo, en ms. */
  function trazar(dibujo, d, ms, luego) {
    dibujo.poner([], d.med);
    desde = 0; alLlegar = luego;
    avanza = Envio.repeticion(dibujo, d.pasos, SB.reducedMotion ? 1 : ms);
    girarYa();
  }

  const S = abrirSala({
    alCambiar: (v2, dibujos) => { v = v2; if (dibujos) ponerDibujos(dibujos); pintar(); },
    alDibujar: (disp, m) => libre?.recibir(disp, m),
    alVolver: (disp, P) => { if (P.fase === 'libre') S.enviar(disp, { t: 'pide' }); },
  });

  const marco = (info, cuerpo, cls = '') => `<div class="tv ${cls}"><header class="tv-cab"><h1>${TITULO}</h1><p id="tvInfo">${info}</p>${RELOJ}<button class="ctl" data-tv="menu" aria-label="Menú" aria-haspopup="dialog">${Papel.ico('menu')}</button></header>${cuerpo}</div>`;
  /* La tele no se toca para jugar; el menú es para lo que no puede esperar a que el máster esté. */
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-tv]')?.dataset.tv;
    if (a === 'menu') {
      $('menuL').innerHTML = v.jugadores.length ? '<button data-tv="echar">Echar a todos los jugadores</button>' : '';
      $('menuL').classList.toggle('hide', !v.jugadores.length);
      $('menu').showModal();
    } else if (a === 'echar') { $('menu').close(); confirmarEchar(v, () => { S.echar(); toast('Sala vacía. Ya puede entrar gente nueva'); }); }
  });
  const entra = () => `<aside class="papel cuadros entra"><div class="qr">${qr(enlace(v.codigo))}</div><p>Escanéalo o escribe</p><b>${v.codigo}</b></aside>`;
  const maestro = () => v.jugadores.filter(j => j.disp === v.master).map(j => j.nombre);
  const ronda = () => `${MODOS[v.ajustes.modo]}, ronda ${v.n} de ${v.ajustes.rondas}`;

  let puesto = ''; // qué hay en la tele: se repinta entero solo si cambia
  function escena(clave, html, alPoner) {
    if (puesto === clave) return;
    puesto = clave; avanza = null; libre = null;
    app.innerHTML = html;
    alPoner?.();
  }
  function pintar() {
    FIN = v.quedan != null ? Date.now() + v.quedan : null;
    if (v.fase === 'sala') sala();
    else if (v.fase === 'libre') escena('libre', marco('', `<div class="tv-cuerpo">${entra()}<div class="mesa" id="mesa"></div></div>`) + '<div class="repe hide" id="repe"><p id="repeN"></p><canvas></canvas></div>', () => { libre = mesaLibre(); });
    else if (v.fase === 'dibujar') dibujar();
    else if (v.fase === 'notas') notas();
    else if (v.fase === 'cadena') cadena();
    else if (v.fase === 'final') final();
    else if (v.fase === 'equipos') equipos();
    else if (v.fase === 'comparar') comparar();
    else if (porEquipos(v)) finEquipos();
    else if (v.fase === 'resultado') resultado();
    else fin();
    pintarRelojes();
  }
  function sala() {
    const a = v.ajustes, m = maestro(), conRondas = a.modo !== 'libre';
    escena('sala' + v.codigo, marco('', `<div class="tv-cuerpo">${entra()}<section class="tv-sala"><h2 id="cuantos"></h2><ul class="gente" id="gente"></ul><div class="papel cuadros plan" id="plan"></div></section></div><i class="tijeras"></i>`));
    poner($('cuantos'), v.jugadores.length ? `Ya ${v.jugadores.length === 1 ? 'está 1' : `están ${v.jugadores.length}`}` : 'Escanead el código con el móvil');
    // Los huecos de las ceras que faltan, para que se vea que cabe más gente.
    const huecos = Math.max(0, 6 - v.jugadores.length);
    $('gente').classList.toggle('varios', v.jugadores.length > 6);
    $('gente').classList.toggle('muchos', v.jugadores.length > 8);
    const orden = porEquipos(v) ? v.jugadores.slice().sort((a, b) => a.eq - b.eq) : v.jugadores;
    poner($('gente'), orden.map(j => {
      const jefe = j.disp === v.master && v.jugadores.find(x => x.disp === j.disp) === j, con = v.jugadores.find(x => x.disp === j.disp && x !== j), fuera = v.fuera.includes(j.disp);
      return cera(v, j.id, `<small>${fuera ? 'Sin conexión' : porEquipos(v) ? (v.jugadores.length > 8 ? EQUIPOS[j.eq][0] : equipo(j.eq)) : jefe ? 'Máster' : con ? `Con ${esc(con.nombre)}` : ''}</small>`, fuera ? 'off' : '');
    }).join('') + '<li class="cera falta" aria-hidden="true"></li>'.repeat(huecos));
    poner($('plan'), `<i class="dib-${a.modo}"></i><div><b>${MODOS[a.modo]}</b><p>${conRondas ? `${porEquipos(v) ? `${a.equipos} equipos, ` : ''}${plural(a.rondas, 'ronda', 'rondas')}, ${a.tiempo ? `${a.tiempo} segundos por dibujo` : 'sin límite de tiempo'}${porEquipos(v) ? '' : `, frases ${Frases.NOMBRES[a.dificultad].toLowerCase()}`}` : 'Cada uno dibuja lo que quiera y se ve aquí'}</p><p>${m.length ? `${esc(y(m))} ${m.length > 1 ? 'empiezan' : 'empieza'} la partida desde su móvil.` : 'El primero que entre llevará la partida desde su móvil.'}</p></div>`);
  }
  function dibujar() {
    escena('dibujar' + v.clave, marco(ronda(), `<div class="tv-frase"><div class="papel cuadros nota-g"><p>Dibujad todos</p><b>${esc(v.frase)}</b></div></div><ul class="gente fila" id="gente"></ul>`));
    poner($('gente'), v.juegan.map(id => { const si = v.hechos.includes(id); return cera(v, id, `<small>${si ? 'Listo' : 'Dibujando'}</small>`, si ? 'hecho' : ''); }).join(''));
  }
  /* El dibujo, grande y pegado con celo a la derecha; a la izquierda, la nota que lo cuenta. */
  const lado = (nota, pie = '') => `<div class="tv-cuerpo par"><div class="tv-nota"><div class="papel cuadros nota-g">${nota}</div>${pie}</div><div class="gran" id="gran"><span class="folio"><canvas></canvas></span></div></div>`;
  const enMarco = (c, med) => Papel.encajar(c, med, $('gran').clientWidth - innerHeight * 0.05, $('gran').clientHeight - innerHeight * 0.07);
  function notas() {
    const i = v.g;
    escena(`notas${v.clave}-${i}`, marco(ronda(), lado(`<p>Dibujo ${i + 1} de ${v.total}</p><b>${esc(v.frase)}</b>`, '<div class="cuenta" id="cuenta"></div>')), () => {
      const d = fotos.lista[i];
      if (!d) return;
      const c = $('gran').querySelector('canvas'), D = L.dibujo(c);
      enMarco(c, d.med);
      trazar(D, d, 3500, () => foto(i, c));
    });
    const van = v.votan - v.faltan;
    poner($('cuenta'), `<p>${v.faltan ? `Poned nota en el móvil: ${van} de ${v.votan}` : 'Todas las notas puestas'}</p><div class="votos" aria-hidden="true">${Array.from({ length: v.votan }, (_, k) => `<i class="${k < van ? 'si' : ''}"></i>`).join('')}</div>`);
  }
  /* Teléfono roto: a quién le toca, sin enseñar nada de lo que hace. */
  function cadena() {
    escena('cadena' + v.clave, marco(ronda(), '<div class="hilo"><i class="vaso"></i><div class="papel cuadros nota-g" id="toca"></div><i class="vaso azul-v"></i></div><ol class="gente fila" id="gente"></ol>'));
    const { j, t, estado } = v.toca;
    poner($('toca'), `<p>${estado === 'pasar' ? 'Le toca a' : t === 'd' ? 'Está dibujando' : 'Está adivinando'}</p><b>${esc(quien(v, j))}</b>`);
    poner($('gente'), v.juegan.map(id => { const si = v.hechos.includes(id); return cera(v, id, `<small>${si ? 'Listo' : v.saltados.includes(id) ? 'Saltado' : id === j ? 'Le toca' : 'Espera'}</small>`, si ? 'hecho' : v.saltados.includes(id) ? 'off' : id === j ? 'toca' : ''); }).join(''));
  }
  /* La cadena, paso a paso y, al acabar, entera. */
  function final() {
    if (v.todo) { cadenaEntera(); return; }
    const x = v.cadena[v.ver - 1], antes = v.cadena[v.ver - 2];
    escena(`final${v.clave}-${v.ver}`, marco(ronda(), !x ? `<div class="tv-frase"><div class="papel cuadros nota-g"><p>La frase era</p><b>${esc(v.frase)}</b></div></div>`
      : x.t === 'd' ? lado(`${suya(v, x.j)}<b>lo dibujó así</b>`)
        : antes ? lado(`${suya(v, x.j)}<p>vio</p><b>${esc(x.texto)}</b>`) : `<div class="tv-frase"><div class="papel cuadros nota-g">${suya(v, x.j)}<p>vio</p><b>${esc(x.texto)}</b></div></div>`), () => {
      const g = x?.t === 'd' ? x.g : antes?.g, d = fotos.lista[g];
      if (!d) return;
      const c = $('gran').querySelector('canvas');
      enMarco(c, d.med);
      if (x.t === 'd') trazar(L.dibujo(c), d, 5000, () => foto(g, c));
      else { c.dataset.foto = g; pintarFotos(app); }
    });
  }
  const comoAcaba = () => { const u = v.cadena[v.cadena.length - 1]; return !u ? ['', 'Nadie ha llegado a dibujarla'] : v.entera ? ['¡Ha llegado entera!', u.texto] : u.t === 'f' ? ['Ha acabado en', u.texto] : ['Ha acabado en', `El dibujo de ${quien(v, u.j)}`]; };
  function cadenaEntera() {
    const como = comoAcaba();
    tendal('entera' + v.clave, ['Empezó en', v.frase], como, v.cadena);
  }
  /* La cadena entera, tendida de una cuerda, con cómo empezó y cómo acabó arriba. */
  function tendal(clave, empezo, acabo, cadena, cls = '') {
    escena(clave, marco(ronda(), `<div class="hilo corto ${cls}"><i class="vaso"></i><div class="papel cuadros nota-g"><p>${empezo[0]}</p><b>${esc(empezo[1])}</b></div><div class="papel cuadros nota-g"${cls ? ` style="animation-delay:${(cadena.length * 0.7).toFixed(1)}s"` : ''}><p>${acabo[0]}</p><b>${esc(acabo[1])}</b></div><i class="vaso azul-v"></i></div><div class="expo muchos tendido" id="expo"></div>`), () => {
      const caja = $('expo'), formas = cadena.map(x => { const m = x.t === 'd' ? fotos.lista[x.g]?.med : null; return m ? m.w / m.h : 1; });
      const vh = innerHeight / 100, minimo = innerWidth * 0.11, alto = altoQueCabe(formas, caja.clientWidth, caja.clientHeight, 16, 11.5 * vh + 16, minimo, 16);
      caja.innerHTML = cadena.map((x, i) => `<figure class="papel obra" style="width:${Math.max(minimo, Math.floor(alto * formas[i])) + 16}px;--alto:${alto}px;animation-delay:${(i * (cls ? 0.7 : 0.15)).toFixed(2)}s">${x.t === 'd' ? `<canvas data-foto="${x.g}"></canvas>` : `<div class="dicho cuadros" style="font-size:${Math.max(16, Math.floor(alto / (x.texto.length > 24 ? 9 : 6)))}px">${esc(x.texto)}</div>`}${firma(x.j, x.copia ? '<small>de memoria</small>' : '')}</figure>`).join('');
      pintarFotos(caja);
    });
  }

  /* ---------- Teléfono por equipos ---------- */
  const HACE = { d: 'Dibuja', c: 'Copia', f: 'Adivina' };
  const tarjetas = (l, cls = '') => `<div class="equipos e${l.length} ${cls}">${l.map(x => `<section class="papel cuadros equipo" style="--z:${tinte(x.eq)}"><h2>${equipo(x.eq)}</h2>${x.html}</section>`).join('')}</div>`;
  /* Cada equipo, con quién va, sin enseñar nada de lo que hacen. */
  function equipos() {
    escena('equipos' + v.clave, marco(ronda(), '<p class="aviso">Todos los equipos tienen la misma palabra. Un punto si llega hasta el final.</p><div class="tv-cuerpo" id="eqs"></div>'));
    const filas = Math.max(...v.equipos.map(e => e.juegan.length));
    poner($('eqs'), tarjetas(v.equipos.map(e => ({ eq: e.eq, html: `<ol class="gente">${e.juegan.map(id => { const si = e.hechos.includes(id), no = e.saltados.includes(id), va = e.toca?.j === id; return cera(v, id, `<small>${si ? '' : no ? 'Saltado' : va ? (e.toca.estado === 'pasar' ? 'Le toca' : HACE[e.toca.t]) : ''}</small>`, si ? 'hecho' : no ? 'off' : va ? 'toca' : ''); }).join('')}</ol>${e.toca ? '' : '<p class="ya">¡Han acabado!</p>'}` })), filas > 4 ? 'altos' : ''));
  }
  /* La cadena de cada equipo y, al acabar, cómo van. */
  const respuesta = e => { const u = e.cadena[e.cadena.length - 1]; return u?.t === 'f' ? u.texto : 'Sin respuesta'; };
  function comparar() {
    if (v.todo) { marcador(`marcador${v.clave}`, ronda(), `<div class="tv-frase corta"><div class="papel cuadros nota-g"><p>La palabra era</p><b>${esc(v.frase)}</b></div></div>`, true); return; }
    const e = v.equipos[v.ver];
    tendal(`comparar${v.clave}-${v.ver}`, ['La palabra era', v.frase], [`${equipo(e.eq)}: ${e.bien ? '¡ha llegado!' : 'no ha llegado'}`, respuesta(e)], e.cadena, e.bien ? 'bien' : 'mal');
  }
  function marcador(clave, info, arriba, conRespuesta) {
    escena(clave, marco(info, `${arriba}<div class="tv-cuerpo">${tarjetas(v.tabla.map(t => { const e = conRespuesta && v.equipos.find(x => x.eq === t.eq); return { eq: t.eq, html: `${conRespuesta ? `<p class="dijo${e?.bien ? ' bien' : ''}">${e ? esc(respuesta(e)) : 'No ha jugado'}</p>` : `<p class="dijo">${esc(y(v.jugadores.filter(j => j.eq === t.eq).map(j => j.nombre)))}</p>`}<strong class="pega${t.puesto === 1 && t.puntos ? ' gana' : ''}">${t.puntos}</strong><p>${t.puntos === 1 ? 'punto' : 'puntos'}</p>` }; }), 'marca')}</div>`));
  }
  const ganadores = () => v.tabla.filter(t => t.puesto === 1).map(t => EQUIPOS[t.eq][0]);
  function finEquipos() {
    const g = ganadores();
    marcador('fin' + v.clave, MODOS.equipos, `<div class="tv-frase corta"><div class="papel cuadros nota-g"><b>${!v.tabla[0]?.puntos ? 'Nadie ha acertado' : g.length > 1 ? `Empate: ${y(g)}` : `Gana el equipo ${g[0]}`}</b></div></div>`, false);
  }
  /* El nombre, con el color de su cera delante. */
  const firma = (id, resto = '') => `<figcaption style="--c:${color(v, id)}"><i></i><b>${esc(quien(v, id))}</b>${resto}</figcaption>`;
  const obra = (x, pie, ancho, extra = '') => `<figure class="papel obra" style="width:${ancho + 16}px;${extra}"><canvas data-foto="${x.g}"></canvas>${firma(x.j, pie ? `<small>${pie}</small>` : '')}<strong class="pega${x.top ? ' gana' : ''}">${nota1(x.nota)}</strong></figure>`;
  /* Hasta seis, separados y con los puntos que llevan; si son más, juntos, para que se vean grandes. */
  function resultado() {
    const con = v.resultado.filter(x => x.g >= 0), sin = v.resultado.filter(x => x.g < 0), mejor = con[0]?.nota;
    escena('resultado' + v.clave, marco(ronda(), `<div class="tv-frase corta"><div class="papel cuadros nota-g"><b>${esc(v.frase)}</b></div></div><div class="expo" id="expo"></div>`), () => {
      const caja = $('expo'), formas = con.map(x => { const m = fotos.lista[x.g]?.med || { w: 1, h: 1 }; return m.w / m.h; });
      const muchos = con.length > 6, minimo = muchos ? innerWidth * 0.11 : 150;
      const vh = innerHeight / 100, hueco = muchos ? 2.4 * vh : 5 * vh;
      const alto = altoQueCabe(formas, caja.clientWidth, caja.clientHeight - 3 * vh, hueco, (muchos ? 5.4 : 6.4) * vh + 16, minimo, 16 + 2 * vh);
      const total = id => v.tabla.find(t => t.j === id)?.puntos ?? 0;
      caja.classList.toggle('muchos', muchos);
      caja.innerHTML = con.map((x, i) => {
        const z = { ...x, top: x.nota === mejor }, ancho = Math.max(minimo, Math.floor(alto * formas[i])), extra = `--alto:${alto}px;animation-delay:${((con.length - 1 - i) * (muchos ? 0.2 : 0.35)).toFixed(2)}s`;
        return obra(z, !muchos && v.n > 1 ? `Lleva ${nota1(total(x.j))}` : '', ancho, extra);
      }).join('')
        + (sin.length ? `<p class="sin">Sin dibujo: ${esc(y(sin.map(x => quien(v, x.j))))}</p>` : '') || '<p class="sin">Nadie ha dibujado nada.</p>';
      pintarFotos(caja);
    });
  }
  /* Las ceras de la clasificación, más largas cuantos más puntos. */
  const PUESTOS = v2 => { const max = v2.tabla[0]?.puntos || 1; return v2.tabla.map(t => cera(v2, t.j, `<small>${t.puesto}.º</small><em>${nota1(t.puntos)}</em>`, t.puesto === 1 ? 'gana' : '', `width:calc((100% - 1.25em)*${(0.58 + 0.42 * t.puntos / max).toFixed(2)})`)).join(''); };
  function fin() {
    const ganan = v.tabla.filter(t => t.puesto === 1).map(t => quien(v, t.j)), d = fotos.lista[0];
    escena('fin' + v.clave, marco('Clásico', `<div class="tv-cuerpo final"><div class="tv-nota"><div class="papel cuadros nota-g"><b>${ganan.length > 1 ? `Empate: ${esc(y(ganan))}` : `Gana ${esc(ganan[0] || '')}`}</b>${d ? `<p>Su mejor dibujo: ${esc(String(d.frase))}</p>` : ''}</div><ol class="tabla${v.tabla.length > 6 ? ' larga' : v.tabla.length > 4 ? ' media' : ''}">${PUESTOS(v)}</ol></div><div class="expo" id="expo"></div></div>`, 'con-tabla'), () => {
      if (!d) return;
      const caja = $('expo'), r = d.med.w / d.med.h, vh = innerHeight / 100, alto = altoQueCabe([r], caja.clientWidth - 10 * vh, caja.clientHeight - 8 * vh, 0, 7 * vh + 16, 150);
      caja.innerHTML = obra({ g: 0, j: v.tabla[0].j, nota: d.nota, top: true }, '', Math.max(150, Math.floor(alto * r)), `--alto:${alto}px`);
      pintarFotos(caja);
    });
  }

  /* Dibujo libre: el papel de cada móvil, según se dibuja. */
  function mesaLibre() {
    const fichas = new Map(), mesa = $('mesa'), repe = $('repe'), grande = L.dibujo(repe.querySelector('canvas'));
    const saltos = [];
    let antes = 0;
    function colocar() {
      const l = [...fichas.values()], formas = l.map(f => { const { w, h } = f.dibujo.medidas(); return w / h; });
      if (!l.length) return;
      const alto = altoQueCabe(formas, mesa.clientWidth, mesa.clientHeight, 18, 44);
      l.forEach((f, i) => { f.caja.style.width = `${Math.floor(alto * formas[i])}px`; });
    }
    function ficha(disp) {
      let f = fichas.get(disp);
      if (f) return f;
      const caja = document.createElement('article');
      caja.className = 'papel ficha';
      caja.innerHTML = '<p><b></b><small></small></p><canvas></canvas>';
      const dibujo = L.dibujo(caja.querySelector('canvas'));
      f = { caja, dibujo, rec: Envio.receptor(dibujo) };
      fichas.set(disp, f);
      mesa.append(caja);
      f.nombre = y(v.jugadores.filter(j => j.disp === disp).map(j => j.nombre));
      caja.querySelector('b').textContent = f.nombre;
      return f;
    }
    return {
      colocar,
      recibir(disp, m) {
        if (!v.jugadores.some(j => j.disp === disp)) return;
        const f = ficha(disp);
        if (m.t === 'pong') { f.caja.querySelector('small').textContent = `${Math.max(1, Math.round((Date.now() - m.h) / 2))} ms`; return; }
        if (m.t === 'repetir') {
          const d = { med: f.dibujo.medidas(), pasos: f.dibujo.pasos().slice() };
          if (!d.pasos.length) return;
          Papel.encajar(grande.canvas, d.med, innerWidth * 0.95, innerHeight * 0.84);
          $('repeN').textContent = `Así lo ha dibujado ${f.nombre}`;
          repe.classList.remove('hide');
          trazar(grande, d, 7000, () => setTimeout(() => { if (!avanza) repe.classList.add('hide'); }, 2500));
          return;
        }
        if (!f.rec.recibir(m)) S.enviar(disp, { t: 'pide' });
        if (m.t === 'entero') colocar();
        girarYa();
      },
      fotograma(t) {
        if (antes) { saltos.push(t - antes); if (saltos.length > 90) saltos.shift(); }
        antes = t;
        let queda = false;
        fichas.forEach(f => { if (f.rec.fotograma()) queda = true; });
        return queda;
      },
      parado() { antes = 0; },
      cada2s() {
        S.aTodos({ t: 'ping', h: Date.now() });
        fichas.forEach((f, disp) => f.caja.classList.toggle('off', v.fuera.includes(disp)));
        if (saltos.length > 20) $('tvInfo').textContent = `${Math.round(1000 * saltos.length / saltos.reduce((a, b) => a + b, 0))} imágenes por segundo`;
      },
    };
  }
  setInterval(() => libre?.cada2s(), 2000);
  // La tele se queda abierta horas: entre partidas mira si hay versión nueva, para ir a la par de los móviles.
  setInterval(() => { if (v?.fase === 'sala') SB.checkUpdate(); }, 60000);
  let espera = null;
  addEventListener('resize', () => { clearTimeout(espera); espera = setTimeout(() => { if (libre) libre.colocar(); else { puesto = ''; pintar(); } }, 300); });
  S.cambia();
}

/* ======================================================================
   El móvil de los jugadores
   ====================================================================== */
function jugar() {
  const app = $('app');
  let E = null, papel = null, papelDe = '', entregado = null, estado = 'conectando', editar = !(M.nombres.length && pestana.leer('dentro') === M.codigo);
  const V = { notas: {}, de: '' }; // notas elegidas para el dibujo V.de
  let enl = null, S = null;
  // Si la partida no aparece se ofrece probar otro código o salir. A media partida se espera más:
  // puede ser la tele recargando. `perdida` se queda puesta hasta que la partida conteste.
  let vaciada = false; // si está fuera, es que han echado a todos
  let perdida = false, muda = null, busca = null; // muda: conecta, pero no le cuentan la partida
  const darPorPerdida = () => { busca = null; perdida = true; pintar(); };
  const esperarla = ms => { busca ??= setTimeout(darPorPerdida, ms); };
  const enviar = m => { if (S) S.recibir(DISP, m); else enl?.enviar(m); };
  const mando = (a, k, v) => enviar({ t: 'mando', a, k, v });

  const syncExit = SB.exitToMenu({ slug: 'garabatos', inProgress: () => !!E && E.fase !== 'sala' && E.fase !== 'fin', status: () => (E?.n ? `Ronda ${E.n}` : 'Dibujando') });

  function conectar() {
    if (MODO === 'anfitrion') {
      if (S) { S.hola(DISP, { nombres: M.nombres }); return; }
      S = abrirSala({ local: DISP, alCambiar: (v, d) => { if (d) ponerDibujos(d); recibirEstado(v); } });
      M.codigo = S.codigo(); MSTORE.save(M);
      S.hola(DISP, { nombres: M.nombres });
      return;
    }
    if (enl) { enl.presentarse(); return; }
    enl = Sala.invitado({
      destino: idSala(M.codigo), id: DISP, hola: () => ({ nombres: M.nombres }),
      alEstado: (e, motivo) => {
        estado = e;
        conexion({ conectando: 'Conectando…', 'sin-anfitrion': E && !perdida ? 'No encuentro la partida. Sigo buscándola…' : '', fuera: 'Garabatos se ha abierto en otra pestaña' }[e] || '');
        if (['sin-anfitrion', 'sin-paso', 'sin-servidor'].includes(e) && !E) perdida = true;
        else if (!['conectado', 'expulsado', 'fuera'].includes(e) && !perdida) esperarla(E ? 20000 : 6000);
        if (e === 'conectado') { clearTimeout(muda); muda = setTimeout(() => { if (!E) { estado = 'muda'; perdida = true; pintar(); } }, 8000); }
        if (e === 'expulsado') {
          vaciada = motivo === 'todos';
          // Que al recargar o al volver otro día no intente entrar solo.
          M.activo = false; MSTORE.save(M); pestana.poner('modo', 'inicio');
          E = null; FIN = null; clearTimeout(busca); clearTimeout(muda);
          callar(); quitarPapel(); syncExit();
          if ($('menu').open) $('menu').close();
        }
        if (e === 'expulsado' || !E) pintar();
      },
      alMensaje: m => {
        if (m?.t === 'estado') recibirEstado(m.v);
        else if (m?.t === 'dibujos') { ponerDibujos(m); if (E) pintar(); }
        else if (m?.t === 'pide') { if (papelDe === 'libre') enviar(papel.entero()); }
        else if (m?.t === 'ping') enviar({ t: 'pong', h: m.h });
      },
    });
  }
  function recibirEstado(v) {
    E = v; perdida = false; clearTimeout(busca); busca = null;
    if (Date.now() - M.visto > 60000) { M.visto = Date.now(); MSTORE.save(M); }
    const q = E.fase === 'dibujar' || E.turno ? E.turno?.quedan : E.quedan;
    FIN = q != null ? Date.now() + q : null;
    syncExit();
    pintar();
  }

  /* ---------- Pintar ---------- */
  function quitarPapel() { papel?.quitar(); papel = null; papelDe = ''; app.__html = null; }
  function pintar() {
    if (estado === 'expulsado' && vaciada) { poner(app, `<div class="pag"><h1>Han salido todos</h1><p>Se ha vaciado la sala. Para volver a jugar, escanea el código nuevo de la tele.</p><button class="pri" data-a="escanear">Escanear el QR</button><button class="sec" data-a="dejar">Volver al inicio</button></div>`); return; }
    if (estado === 'expulsado') { poner(app, `<div class="pag"><h1>Fuera de la partida</h1><p>El máster te ha quitado.</p><button class="pri" data-a="dejar">Volver al inicio</button></div>`); return; }
    if (editar) { if (!$('n1')) { quitarPapel(); poner(app, vistaNombres()); } return; }
    if (!E || (perdida && !(papel && FIN > Date.now()))) { if (!escribiendo()) { if (papel) quitarPapel(); poner(app, vistaBuscando()); } return; }
    const t = E.turno, clave = E.fase === 'libre' ? 'libre' : t?.estado === 'dibujando' ? `${E.clave}-${t.j}` : '';
    if (clave && entregado?.id === clave) { enviar(entregado.m); if (papel) quitarPapel(); } // se perdió por el camino: otra vez
    else if (clave) { ponerPapel(clave); return; }
    else if (papel) quitarPapel();
    if (t?.estado !== 'adivinando') callar();
    const html = t?.estado === 'adivinando' ? vistaAdivinar() : t?.estado === 'mirando' ? vistaMirar() : E.fase === 'equipos' ? vistaEquipos() : E.fase === 'comparar' ? vistaComparar() : E.fase === 'fin' && porEquipos(E) ? vistaFinEquipos() : E.fase === 'cadena' ? vistaCadena() : E.fase === 'final' ? vistaFinal() : E.fase === 'sala' ? vistaSala() : E.fase === 'dibujar' || E.fase === 'libre' ? vistaEspera() : E.fase === 'notas' ? vistaNotas() : E.fase === 'resultado' ? vistaResultado() : vistaFin();
    if (poner(app, html)) {
      scrollTo(0, V.arriba === E.fase + E.g ? scrollY : 0);
      if ($('resp')) { $('resp').value = V.texto; pintarOpciones(); }
    }
    V.arriba = E.fase + E.g;
    pintarFotos(app);
    if (E.fase === 'final' || E.fase === 'comparar') alUltimo();
    pintarRelojes();
  }
  const escribiendo = () => ['codSala', 'resp'].includes(document.activeElement?.id);
  function vistaBuscando() {
    const vieja = estado === 'muda', pega = Sala.ayuda(estado), no = perdida && !vieja;
    return `<div class="pag"><h1>${pega ? pega.titulo : no ? `No encuentro la partida ${esc(M.codigo)}` : vieja ? 'La tele no contesta' : `Buscando la partida ${esc(M.codigo)}…`}</h1>
     ${pega ? Sala.ayudaHtml(estado) : no ? '<p>¿Es ese el código que sale ahora en la tele? Si lo es, sigo buscando y entras en cuanto aparezca.</p>' : vieja ? '<p>Seguramente tiene abierta una versión anterior del juego. Recarga la página en la tele y entras sin hacer nada más.</p>' : ''}
     ${perdida ? otraPartida : ''}<button class="sec" data-a="dejar">Volver al inicio</button></div>`;
  }
  function ponerPapel(clave) {
    if (papelDe === clave) { papel.fin(FIN); return; }
    quitarPapel();
    papelDe = clave;
    const libre = clave === 'libre', j = E.jugadores.find(x => x.id === E.turno?.j), id = libre ? `libre-${M.codigo}` : clave, copia = E.turno?.t === 'c', frase = copia ? 'Lo que acabas de ver' : E.frase, claveR = E.clave;
    papel = Papel.montar(app, {
      guardado: M.dib?.clave === id ? M.dib : null,
      alGuardar: d => { M.dib = { clave: id, ...d }; MSTORE.save(M); },
      alMenu: abrirMenu,
      ...(libre ? {
        alPaso: enviar,
        alRepetir: () => { if (MODO === 'anfitrion') { toast('Aquí no hay tele'); return; } enviar({ t: 'repetir' }); toast('Mirad la tele'); },
      } : {
        frase, quien: j?.nombre, fin: FIN, leer: hayVoz && !copia ? () => leer(frase) : null,
        alAcabar: d => {
          const m = { t: 'entrega', clave: claveR, j: j.id, ...d };
          entregado = { id: clave, m };
          if (hayVoz) speechSynthesis.cancel();
          enviar(m);
        },
      }),
    });
    if (libre) enviar(papel.entero());
    else if (j?.ayuda && !copia) leer(frase);
  }

  const vasos = '<div class="vasos" aria-hidden="true"><i class="vaso"></i><i class="vaso azul-v"></i></div>';
  const cab = (titulo, sub = '', reloj = false) => `<header class="cab"><div>${sub ? `<small>${sub}</small>` : ''}<h1>${titulo}</h1></div>${reloj ? RELOJ : ''}<button class="ctl" data-a="menu" aria-label="Menú" aria-haspopup="dialog">${Papel.ico('menu')}</button></header>`;
  const vistaNombres = () => `<form class="pag" id="quien"><h1>¿Quién juega en este móvil?</h1>${MODO === 'movil' && !E ? `<p>Vas a entrar en la partida <b>${esc(M.codigo)}</b>.</p>` : ''}
   <label>Jugador 1<input id="n1" maxlength="14" autocomplete="nickname" required value="${esc(M.nombres[0] || '')}"></label>
   <label>Jugador 2 (si lo compartís)<input id="n2" maxlength="14" autocomplete="off" value="${esc(M.nombres[1] || '')}"></label>
   <p>Mejor un móvil por persona. Si sois dos, en el Clásico dibujáis por turnos.</p>
   <button class="pri">Entrar</button>${E ? '' : '<button class="sec" type="button" data-a="dejar">Volver al inicio</button>'}</form>`;

  const grupo = (titulo, k, ops, etiqueta) => `<fieldset><legend>${titulo}</legend><div class="opc">${ops.map(o => `<button data-a="ajuste" data-k="${k}" data-v="${o}" aria-pressed="${E.ajustes[k] === o}">${etiqueta(o)}</button>`).join('')}</div></fieldset>`;
  const lista = l => `<ul class="lista">${l.map(j => {
    const primero = E.jugadores.find(x => x.disp === j.disp) === j, suyo = j.disp === DISP;
    return `<li class="${E.fuera.includes(j.disp) ? 'off' : ''}"><span class="cera" style="--c:${color(E, j.id)}"><b>${esc(j.nombre)}</b></span><small>${E.fuera.includes(j.disp) ? 'Sin conexión' : [suyo ? 'Tú' : '', j.disp === E.master && primero ? 'Máster' : '', j.ayuda && !E.soyMaster ? 'Con ayuda' : ''].filter(Boolean).join(' · ')}</small>
      ${E.soyMaster ? `<div class="acc">${porEquipos(E) && primero ? `<button class="chico" data-a="equipo" data-k="${esc(j.disp)}" data-v="${(j.eq + 1) % E.ajustes.equipos}" aria-label="Pasar a ${esc(j.nombre)} al ${equipo((j.eq + 1) % E.ajustes.equipos).toLowerCase()}">Cambiar de equipo</button>` : ''}<button class="chico" data-a="ayuda" data-k="${j.id}" aria-pressed="${j.ayuda}">Ayuda</button>${primero && !suyo ? `<button class="chico" data-a="master" data-k="${esc(j.disp)}">Hacer máster</button><button class="chico" data-a="quitar" data-k="${esc(j.disp)}" aria-label="Quitar a ${esc(j.nombre)}">Quitar</button>` : ''}</div>` : ''}</li>`;
  }).join('')}</ul>`;
  function vistaSala() {
    const a = E.ajustes, conRondas = a.modo !== 'libre', faltan = conRondas ? Juego.minimo(E) - E.jugadores.length : 0, eqs = porEquipos(E), corto = faltan > 0 ? null : E.cortos?.[0];
    const jefe = E.jugadores.filter(j => j.disp === E.master).map(j => j.nombre);
    const lleno = !E.tuyos.length;
    return `<div class="pag sala">${cab(E.soyMaster ? 'Nueva partida' : lleno ? 'La mesa está llena' : '¡Estáis dentro!'.replace('Estáis', E.tuyos.length > 1 ? 'Estáis' : 'Estás'), `Partida ${E.codigo}`)}
    ${MODO === 'anfitrion' ? `<div class="papel cuadros entra"><div class="qr">${qr(enlace(E.codigo))}</div><p>Los demás lo escanean o escriben</p><b>${E.codigo}</b></div>` : ''}
    ${E.soyMaster ? `${grupo('Modo', 'modo', Juego.OPCIONES.modo, o => MODOS[o]).replace('class="opc"', 'class="opc pares"')}
     <p class="nota">${a.modo === 'clasico' ? 'La misma frase para todos. Dibujáis a la vez y luego ponéis nota a cada dibujo sin saber de quién es.' : a.modo === 'telefono' ? 'De uno en uno: el primero dibuja una frase, el siguiente ve el dibujo y adivina, el otro dibuja lo que ha adivinado… Al final se ve en qué ha acabado.' : eqs ? 'Todos los equipos salen de la misma palabra y se la pasan: uno dibuja, otro adivina… Un punto para cada equipo al que le llegue hasta el final.' : `Cada uno dibuja lo que quiera${MODO === 'anfitrion' ? '.' : ' y se ve en la tele según lo hace.'}`}</p>
     ${conRondas ? (eqs ? grupo('Equipos', 'equipos', Juego.OPCIONES.equipos, String) : grupo('Frases', 'dificultad', Juego.OPCIONES.dificultad, o => Frases.NOMBRES[o])) + grupo('Tiempo por dibujo', 'tiempo', Juego.OPCIONES.tiempo, tiempo) + grupo('Rondas', 'rondas', Juego.OPCIONES.rondas, String) : ''}` : lleno ? `<p>Ya sois ${Juego.MAX_JUGADORES}, que es el máximo.</p>` : `<p>${esc(y(jefe))} ${jefe.length > 1 ? 'preparan' : 'prepara'} la partida: ${MODOS[a.modo]}${conRondas ? `, ${plural(a.rondas, 'ronda', 'rondas')}, ${a.tiempo ? `${a.tiempo} segundos por dibujo` : 'sin límite de tiempo'}` : ''}.</p>`}
    <h2>${plural(E.jugadores.length, 'jugador', 'jugadores')}</h2>
    ${eqs ? `${Array.from({ length: a.equipos }, (_, eq) => { const l = E.jugadores.filter(j => j.eq === eq); return `<h3 class="de-eq" style="--c:${tinte(eq)}"><i></i>${equipo(eq)}</h3>${l.length ? lista(l) : '<p class="nota">Sin nadie todavía.</p>'}`; }).join('')}${E.soyMaster && E.jugadores.length > 2 ? '<button class="sec" data-a="repartir">Mezclar los equipos</button>' : ''}` : lista(E.jugadores)}
    ${E.soyMaster && conRondas ? '<p class="nota">Ayuda: para los peques. El móvil les lee la frase en voz alta y tienen el doble de tiempo.</p>' : ''}
    ${lleno ? '' : '<button class="sec" data-a="nombres">Cambiar los nombres de este móvil</button>'}
    ${E.soyMaster ? `<div class="abajo"><button class="pri" data-a="empezar" ${faltan > 0 || corto != null ? 'disabled' : ''}>${corto != null ? `Al ${equipo(corto).toLowerCase()} le falta gente` : faltan > 1 ? `Faltan ${faltan} jugadores` : faltan > 0 ? 'Falta otro jugador' : 'Empezar'}</button></div>` : ''}</div>`;
  }
  function vistaEspera() {
    const t = E.turno;
    if (t?.estado === 'pasar') return `<div class="pag centro">${cab('', '', true)}<div class="papel cuadros pasa"><p>Dibujo guardado. Ahora pásale el móvil a</p><b>${esc(quien(E, t.j))}</b><p>El dibujo de ${esc(quien(E, t.antes))} está escondido.</p></div><button class="pri" data-a="listo">Soy ${esc(quien(E, t.j))}</button></div>`;
    const quedan = (E.juegan || []).filter(id => !E.hechos.includes(id)).map(id => quien(E, id));
    return `<div class="pag">${cab(esc(E.frase || 'Garabatos'), E.n ? `Ronda ${E.n} de ${E.ajustes.rondas}` : '')}
     <p class="gordo">${t ? 'Dibujo entregado.' : 'La ronda ya ha empezado. Entras en la siguiente.'}</p>
     <p>${quedan.length ? `${quedan.length > 1 ? 'Faltan' : 'Falta'} ${esc(y(quedan))}.` : 'Ya están todos.'}</p>
     ${E.juegan ? `<ul class="ceras">${E.juegan.map(id => { const si = E.hechos.includes(id); return cera(E, id, `<small>${si ? 'Listo' : 'Dibujando'}</small>`, si ? 'hecho' : ''); }).join('')}</ul>` : ''}
     ${E.soyMaster && quedan.length ? '<div class="abajo"><button class="sec" data-a="cerrar">No esperar más</button></div>' : ''}</div>`;
  }
  function vistaNotas() {
    const de = `${E.clave}-${E.g}`;
    if (V.de !== de) { V.de = de; V.notas = {}; }
    const yaNo = !E.puedo.length;
    return `<div class="pag notas${E.puedo.length > 1 ? ' dos' : ''}">${cab(esc(E.frase), `Dibujo ${E.g + 1} de ${E.total}`, true)}
     <div class="papel marco"><canvas data-foto="${E.g}" data-de="${de}"></canvas></div>
     ${yaNo ? `<p class="gordo">${!E.tuyos.some(id => E.juegan.includes(id)) ? 'Estos dibujos los puntúan los que han jugado la ronda.' : E.mio && E.tuyos.length === 1 ? 'Este es el tuyo. A ver qué nota te ponen.' : 'Notas puestas.'}</p><p>${E.faltan ? `${E.faltan > 1 ? 'Faltan' : 'Falta'} ${plural(E.faltan, 'nota', 'notas')}.` : ''}</p>${E.soyMaster ? '<div class="abajo"><button class="sec" data-a="cerrar">Pasar al siguiente</button></div>' : ''}`
      : `${E.puedo.map(id => `<fieldset><legend>Nota de ${esc(quien(E, id))}</legend><div class="opc estrellas">${[1, 2, 3, 4, 5].map(n => `<button data-a="nota" class="pega" data-k="${id}" data-v="${n}" aria-pressed="${V.notas[id] === n}">${n}</button>`).join('')}</div></fieldset>`).join('')}
       <div class="abajo"><button class="pri" data-a="notas" ${E.puedo.every(id => V.notas[id]) ? '' : 'disabled'}>${E.puedo.length > 1 ? 'Dar las notas' : 'Dar la nota'}</button></div>`}</div>`;
  }

  /* ---------- Teléfono roto ---------- */
  function vistaCadena() {
    const t = E.turno, n = esc(quien(E, (t || E.toca).j)), dos = E.tuyos.length > 1;
    if (t) return `<div class="pag centro">${cab('', '', true)}${vasos}<div class="papel cuadros pasa"><p>${dos ? 'Pásale el móvil a' : 'Te toca'}</p><b>${n}</b><p>${t.t === 'd' ? `Vas a dibujar una ${porEquipos(E) ? 'palabra' : 'frase'}.` : t.t === 'c' ? 'Vas a ver un dibujo unos segundos. Luego se esconde y lo dibujas de memoria.' : 'Vas a ver un dibujo: escribe o di qué es.'} Que no lo vea nadie más.</p></div><button class="pri" data-a="listo">${dos ? `Soy ${n}` : 'Empezar'}</button></div>`;
    const yo = E.tuyos.filter(id => E.juegan.includes(id)), quedan = yo.filter(id => !E.hechos.includes(id) && !E.saltados.includes(id));
    return `<div class="pag">${cab(`${E.toca.estado === 'pasar' ? 'Le toca a' : E.toca.t === 'd' ? 'Dibuja' : 'Adivina'} ${n}`, `Teléfono roto, ronda ${E.n} de ${E.ajustes.rondas}`, true)}
     <p>${!yo.length ? 'La ronda ya ha empezado. Entras en la siguiente.' : quedan.length ? 'Espera tu turno, y no mires.' : 'Ya has jugado. Al final se ve la cadena entera.'}</p>
     ${vasos}<ol class="ceras">${E.juegan.map(id => { const si = E.hechos.includes(id); return cera(E, id, `<small>${si ? 'Listo' : E.saltados.includes(id) ? 'Saltado' : id === E.toca.j ? 'Le toca' : ''}</small>`, si ? 'hecho' : E.saltados.includes(id) ? 'off' : id === E.toca.j ? 'toca' : ''); }).join('')}</ol>
     ${E.soyMaster ? '<div class="abajo"><button class="sec" data-a="cerrar">Saltar este turno</button></div>' : ''}</div>`;
  }
  /* El dibujo queda a la vista todo el turno, también con el teclado abierto (ver colocarTeclado). Lo
     escrito no va en este HTML: si cambiara con cada letra, el siguiente aviso de la sala repintaría
     la página y se cerraría el teclado. Lo pone pintar(). */
  function vistaAdivinar() {
    const de = `${E.clave}-${E.turno.j}`;
    if (V.de !== de) { V.de = de; V.texto = M.texto?.clave === de ? M.texto.v : ''; }
    return `<form class="adivina" id="adivina"><header class="cab"><div><small>${esc(quien(E, E.turno.j))}, adivina</small><h1>¿Qué es?</h1></div>${RELOJ}<button class="ctl" type="button" data-a="menu" aria-label="Menú" aria-haspopup="dialog">${Papel.ico('menu')}</button></header>
     <div class="papel marco"><canvas data-foto="0" data-de="${de}"></canvas></div>
     ${porEquipos(E) ? '<div class="opciones" id="opciones" aria-live="polite"></div>' : ''}
     <div class="dice"><input id="resp" maxlength="60" autocomplete="off" enterkeyhint="send" aria-label="Qué es el dibujo" placeholder="${porEquipos(E) ? 'Escribe y elige de la lista' : 'Escribe qué es'}">${Oido ? `<button class="ctl" type="button" data-a="hablar" id="hablar" aria-label="Decirlo con la voz" aria-pressed="false">${Papel.ico('micro')}</button>` : ''}</div>
     <button class="pri">Enviar</button></form>`;
  }
  /* Por equipos se responde con una palabra de la lista, que se va filtrando. Como lo escrito, va aparte
     del HTML de la página para que no se cierre el teclado. */
  function pintarOpciones() {
    if (!$('opciones')) return;
    const l = Frases.buscar(V.texto), ya = Frases.exacta(V.texto);
    poner($('opciones'), l.map(w => `<button type="button" class="chico" data-a="palabra" data-v="${esc(w)}" aria-pressed="${w === ya}">${esc(w)}</button>`).join('') || `<p>${V.texto.trim() ? 'No hay ninguna así. Prueba con otra.' : 'Con las primeras letras salen las palabras.'}</p>`);
  }
  /* Antes de copiarlo: se ve el dibujo y luego se esconde. */
  const vistaMirar = () => `<div class="adivina mirar"><header class="cab"><div><small>${esc(quien(E, E.turno.j))}, míralo bien</small><h1>Luego lo dibujas tú</h1></div>${RELOJ}<button class="ctl" type="button" data-a="menu" aria-label="Menú" aria-haspopup="dialog">${Papel.ico('menu')}</button></header>
     <div class="papel marco"><canvas data-foto="0" data-de="${E.clave}-${E.turno.j}"></canvas></div>
     <button class="pri" data-a="listo">Ya lo tengo</button></div>`;
  function vistaEquipos() {
    if (E.turno) return vistaCadena();
    const yo = E.jugadores.find(j => E.tuyos.includes(j.id)), mio = E.equipos.find(e => e.juegan.some(id => E.tuyos.includes(id)));
    const HACE = { d: 'Dibujando', c: 'Copiando', f: 'Adivinando' };
    const fila = e => `<h3 class="de-eq" style="--c:${tinte(e.eq)}"><i></i>${equipo(e.eq)}${e.toca ? '' : ': han acabado'}</h3><ol class="ceras">${e.juegan.map(id => { const si = e.hechos.includes(id), no = e.saltados.includes(id), va = e.toca?.j === id; return cera(E, id, `<small>${si ? 'Listo' : no ? 'Saltado' : va ? (e.toca.estado === 'pasar' ? 'Le toca' : HACE[e.toca.t]) : ''}</small>`, si ? 'hecho' : no ? 'off' : va ? 'toca' : ''); }).join('')}</ol>${E.soyMaster && e.toca ? `<button class="chico" data-a="cerrar" data-k="${e.eq}">Saltar a ${esc(quien(E, e.toca.j))}</button>` : ''}`;
    return `<div class="pag">${cab(!mio ? 'Ya han empezado' : !mio.toca ? 'Habéis acabado' : `${mio.toca.estado === 'pasar' ? 'Le toca a' : { d: 'Dibuja', c: 'Copia', f: 'Adivina' }[mio.toca.t]} ${esc(quien(E, mio.toca.j))}`, `${MODOS.equipos}, ronda ${E.n} de ${E.ajustes.rondas}`)}
     <p>${!mio ? `Entras en la ronda siguiente${yo ? `, en el ${equipo(yo.eq).toLowerCase()}` : ''}.` : !mio.toca ? 'A ver qué hacen los demás.' : E.tuyos.some(id => mio.juegan.includes(id) && !mio.hechos.includes(id) && !mio.saltados.includes(id)) ? 'Espera tu turno, y no mires.' : 'Ya has jugado. Al final se ven las cadenas.'}</p>
     ${(mio ? [mio] : []).concat(E.equipos.filter(e => e !== mio)).map(fila).join('')}</div>`;
  }
  const respuesta = e => { const u = e.cadena[e.cadena.length - 1]; return u?.t === 'f' ? u.texto : ''; };
  const pasos = (cadena, traza) => cadena.map((x, i) => `<li class="papel${x.t === 'd' ? '' : ' cuadros'}">${x.t === 'd' ? `<small>${suya(E, x.j)} ${x.copia ? 'lo copió de memoria' : 'lo dibujó así'}</small><canvas data-foto="${x.g}" data-de="${E.clave}-${x.g}"${traza && i === cadena.length - 1 ? ' data-traza="1"' : ''}></canvas>` : `<small>${suya(E, x.j)} vio</small><b>${esc(x.texto)}</b>`}</li>`).join('');
  function vistaComparar() {
    const ultima = E.n >= E.ajustes.rondas, bien = E.equipos.filter(e => e.bien);
    return `<div class="pag">${cab(!E.todo ? equipo(E.equipos[E.ver].eq) : !bien.length ? 'No le ha llegado a nadie' : bien.length === E.equipos.length ? '¡Les ha llegado a todos!' : `${bien.length > 1 ? 'Han acertado' : 'Ha acertado'}: ${y(bien.map(e => EQUIPOS[e.eq][0]))}`, `${MODOS.equipos}, ronda ${E.n} de ${E.ajustes.rondas}`)}
     <div class="papel cuadros acaba"><p>La palabra era</p><b>${esc(E.frase)}</b></div>
     ${E.todo ? `<h2>Cómo vais</h2>${tablaEquipos()}` : ''}
     ${E.equipos.map(e => `<section class="grupo-eq"><h3 class="de-eq" style="--c:${tinte(e.eq)}"><i></i>${equipo(e.eq)}: ${e.bien ? '¡ha llegado!' : respuesta(e) ? `ha acabado en ${esc(respuesta(e))}` : 'sin respuesta'}</h3><ol class="cadena">${pasos(e.cadena)}</ol></section>`).join('')}
     ${seguir('siguiente', !E.todo ? 'Seguir' : ultima ? 'Ver quién gana' : 'Siguiente ronda')}</div>`;
  }
  const tablaEquipos = () => { const max = E.tabla[0]?.puntos || 1; return `<ol class="ceras tabla">${E.tabla.map(t => `<li class="cera ${t.puesto === 1 && t.puntos ? 'gana' : ''}" style="--c:${tinte(t.eq)};width:calc((100% - 1.25em)*${(0.7 + 0.3 * t.puntos / max).toFixed(2)})"><b>${equipo(t.eq)}</b><em>${t.puntos}</em></li>`).join('')}</ol>`; };
  function vistaFinEquipos() {
    const g = E.tabla.filter(t => t.puesto === 1), mio = E.jugadores.find(j => E.tuyos.includes(j.id))?.eq, hay = !!E.tabla[0]?.puntos;
    return `<div class="pag">${cab(!hay ? 'Nadie ha acertado' : g.length > 1 ? 'Empate' : g[0].eq === mio ? '¡Habéis ganado!' : `Gana el ${equipo(g[0].eq).toLowerCase()}`)}${tablaEquipos()}${seguir('sala', 'Otra partida')}</div>`;
  }
  function apuntar(v) { V.texto = v; pintarOpciones(); M.texto = { clave: V.de, v }; MSTORE.save(M); }
  function responder() {
    if (E?.turno?.estado !== 'adivinando') return;
    const m = { t: 'entrega', clave: E.clave, j: E.turno.j, texto: $('resp')?.value ?? V.texto };
    callar();
    enviar(m);
  }
  /* Voz a texto con lo que trae el navegador. Lo dicho queda escrito, para corregirlo antes de enviar. */
  const Oido = window.SpeechRecognition || window.webkitSpeechRecognition;
  let oido = null;
  function callar() { const o = oido; oido = null; if (o) { try { o.abort(); } catch (e) { /* ya parado */ } } $('hablar')?.setAttribute('aria-pressed', false); }
  function hablar() {
    if (oido) { oido.stop(); return; }
    const o = oido = new Oido(), fin = () => { if (oido === o) callar(); };
    o.lang = 'es-ES'; o.interimResults = true;
    o.onresult = e => {
      if (oido !== o || !$('resp')) return;
      const t = Juego.limpiarTexto([...e.results].map(r => r[0].transcript).join(' '));
      $('resp').value = t; apuntar(t);
    };
    o.onerror = e => {
      if (oido !== o) return;
      fin();
      if (e.error === 'aborted') return;
      toast(e.error === 'no-speech' ? 'No te he oído. Prueba otra vez' : 'Aquí no puedo escucharte. Escríbelo o usa el micrófono del teclado');
    };
    o.onend = fin;
    $('hablar').setAttribute('aria-pressed', true);
    try { o.start(); } catch (e) { fin(); }
  }
  /* El teclado tapa media pantalla: la página de adivinar ocupa justo lo que queda a la vista
     y se deja solo el dibujo, el reloj y la respuesta (se envía con la tecla del teclado). */
  const vv = window.visualViewport;
  function colocarTeclado() {
    document.documentElement.style.setProperty('--vv', `${vv.height}px`);
    document.documentElement.style.setProperty('--vt', `${vv.offsetTop}px`);
    document.documentElement.classList.toggle('tecleando', vv.height < 520 && document.activeElement?.id === 'resp');
  }
  if (vv) { vv.addEventListener('resize', colocarTeclado); vv.addEventListener('scroll', colocarTeclado); ['focusin', 'focusout'].forEach(e => document.addEventListener(e, () => setTimeout(colocarTeclado))); colocarTeclado(); }
  setInterval(() => { if (E?.turno?.estado === 'adivinando' && FIN && Date.now() >= FIN) responder(); }, 500);

  function vistaFinal() {
    const ultima = E.n >= E.ajustes.rondas, u = E.cadena[E.cadena.length - 1];
    return `<div class="pag">${cab(E.todo ? (E.entera ? '¡Ha llegado entera!' : 'Así ha acabado') : 'La cadena', `Teléfono roto, ronda ${E.n} de ${E.ajustes.rondas}`)}
     <ol class="cadena"><li class="papel cuadros"><small>La frase era</small><b>${esc(E.frase)}</b></li>
     ${E.cadena.map((x, i) => `<li class="papel${x.t === 'd' ? '' : ' cuadros'}">${x.t === 'd' ? `<small>${suya(E, x.j)} lo dibujó así</small><canvas data-foto="${x.g}" data-de="${E.clave}-${x.g}"${!E.todo && i === E.cadena.length - 1 ? ' data-traza="1"' : ''}></canvas>` : `<small>${suya(E, x.j)} vio</small><b>${esc(x.texto)}</b>`}</li>`).join('')}</ol>
     ${E.todo ? `<div class="papel cuadros acaba"><p>${u ? 'Empezó en' : 'Nadie ha llegado a dibujar'}</p><b>${esc(E.frase)}</b>${u ? `<p>Ha acabado en</p><b>${u.t === 'f' ? esc(u.texto) : `el dibujo de ${esc(quien(E, u.j))}`}</b>` : ''}</div>${E.saltados.length ? `<p class="nota">Sin jugar esta ronda: ${esc(y(E.saltados.map(id => quien(E, id))))}.</p>` : ''}` : ''}
     ${E.soyMaster ? seguir('siguiente', !E.todo ? 'Seguir' : ultima ? 'Otra partida' : 'Siguiente ronda') : ''}</div>`;
  }
  /* Baja hasta lo último que ha salido y, si es un dibujo, lo traza. */
  let trazando = 0;
  function alUltimo() {
    const paso = `${E.clave}-${E.ver}`;
    if (V.paso === paso) return;
    V.paso = paso;
    if (E.fase === 'comparar') {
      const g = app.querySelectorAll('.grupo-eq');
      if (E.todo) scrollTo(0, 0); else if (E.ver > 0) g[g.length - 1]?.scrollIntoView({ block: 'start', behavior: SB.reducedMotion ? 'auto' : 'smooth' });
      return;
    }
    const l = app.querySelectorAll('.cadena li'), ult = E.todo ? app.querySelector('.acaba') : l[l.length - 1];
    if (E.ver > 0) ult?.scrollIntoView({ block: 'center', behavior: SB.reducedMotion ? 'auto' : 'smooth' });
    const c = app.querySelector('canvas[data-traza]'), d = c && fotos.lista[+c.dataset.foto];
    if (!d) return;
    const este = ++trazando, D = L.dibujo(c);
    D.poner([], d.med);
    const avanza = Envio.repeticion(D, d.pasos, SB.reducedMotion ? 1 : 5000);
    let desde = 0;
    requestAnimationFrame(function paso2(t) {
      if (este !== trazando || !c.isConnected) return;
      desde ||= t;
      if (!avanza(t - desde)) requestAnimationFrame(paso2);
    });
  }

  const seguir = (a, texto) => (E.soyMaster ? `<div class="abajo"><button class="pri" data-a="${a}">${texto}</button></div>` : '');
  function vistaResultado() {
    const ultima = E.n >= E.ajustes.rondas, mejor = E.resultado[0]?.nota;
    return `<div class="pag">${cab(esc(E.frase), `Ronda ${E.n} de ${E.ajustes.rondas}`)}
     <ul class="expo-m">${E.resultado.map(x => `<li class="papel">${x.g >= 0 ? `<canvas data-foto="${x.g}" data-de="${E.clave}-${x.g}"></canvas>` : '<p>Sin dibujo</p>'}<div style="--c:${color(E, x.j)}"><i></i><b>${esc(quien(E, x.j))}</b></div><strong class="pega${x.g >= 0 && x.nota === mejor ? ' gana' : ''}">${nota1(x.nota)}</strong></li>`).join('')}</ul>
     ${E.n > 1 ? `<h2>Cómo vais</h2>${tabla()}` : ''}
     ${E.soyMaster ? '' : `<p>${ultima ? 'Ahora, quién gana.' : 'Enseguida empieza la ronda siguiente.'}</p>`}${seguir('siguiente', ultima ? 'Ver quién gana' : 'Siguiente ronda')}</div>`;
  }
  const tabla = () => { const max = E.tabla[0]?.puntos || 1; return `<ol class="ceras tabla">${E.tabla.map(t => cera(E, t.j, `<small>${t.puesto}.º</small><em>${nota1(t.puntos)}</em>`, t.puesto === 1 ? 'gana' : '', `width:calc((100% - 1.25em)*${(0.62 + 0.38 * t.puntos / max).toFixed(2)})`)).join('')}</ol>`; };
  function vistaFin() {
    const g = E.tabla.filter(t => t.puesto === 1), d = fotos.clave.endsWith('-fin') ? fotos.lista[0] : null;
    const tu = g.length === 1 && E.tuyos.length === 1 && E.tuyos[0] === g[0].j;
    return `<div class="pag">${cab(tu ? '¡Has ganado!' : g.length > 1 ? 'Empate' : `Gana ${esc(quien(E, g[0]?.j))}`)}${tabla()}
     ${d ? `<div class="papel marco"><canvas data-foto="0" data-de="fin${E.clave}"></canvas></div><p>${esc(String(d.frase))}, el mejor dibujo de ${esc(quien(E, g[0].j))}.</p>` : ''}${seguir('sala', 'Otra partida')}</div>`;
  }

  /* ---------- Acciones ---------- */
  function abrirMenu() {
    $('menuL').innerHTML = `${E?.soyMaster && E.fase !== 'sala' ? `<button data-a="terminar">${E.fase === 'libre' ? 'Volver a la sala' : 'Terminar la partida'}</button>` : ''}${E?.soyMaster && MODO === 'movil' ? '<button data-a="echar">Echar a todos los jugadores</button>' : ''}<button data-a="dejar">${MODO === 'anfitrion' ? 'Cerrar la sala' : 'Salir de la partida'}</button>`;
    $('menu').showModal();
  }
  const ACC = {
    menu: abrirMenu,
    ajuste: b => mando('ajuste', b.dataset.k, /^\d+$/.test(b.dataset.v) ? +b.dataset.v : b.dataset.v),
    ayuda: b => mando('ayuda', b.dataset.k, b.getAttribute('aria-pressed') !== 'true'),
    master: b => mando('master', b.dataset.k),
    quitar: b => { if (Papel.seguro(b, '¿Seguro?')) mando('quitar', b.dataset.k); },
    empezar: () => { SB.pantallaCompleta?.pedir(); mando('empezar'); },
    listo: () => enviar({ t: 'listo' }),
    cerrar: b => { if (Papel.seguro(b, '¿Seguro?')) mando('cerrar', b.dataset.k ? +b.dataset.k : null); },
    equipo: b => mando('equipo', b.dataset.k, +b.dataset.v),
    repartir: () => mando('repartir'),
    // Al elegir se cierra el teclado y queda a la vista el botón de enviar.
    palabra: b => { $('resp').value = b.dataset.v; apuntar(b.dataset.v); $('resp').blur(); },
    siguiente: () => mando('siguiente'),
    sala: () => mando('sala'),
    terminar: b => { if (E.fase === 'libre' || Papel.seguro(b, '¿Terminar para todos?')) { $('menu').close(); mando('sala'); } },
    echar: () => { $('menu').close(); confirmarEchar(E, () => mando('echar')); },
    nota: b => { V.notas[b.dataset.k] = +b.dataset.v; pintar(); },
    notas: () => enviar({ t: 'notas', g: E.g, notas: V.notas }),
    escanear,
    hablar,
    nombres: () => { editar = true; pintar(); },
    dejar: () => { M.activo = false; M.anfitrion = false; MSTORE.save(M); enl?.cerrar(); SB.progress.set('garabatos', null); irA('inicio'); },
  };
  document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) ACC[b.dataset.a]?.(b); });
  app.addEventListener('submit', e => {
    e.preventDefault();
    if (e.target.id === 'cod') { entrar($('codSala').value); return; }
    if (e.target.id === 'adivina') {
      if (porEquipos(E)) {
        const l = Frases.buscar($('resp').value), w = Frases.exacta($('resp').value) || (l.length === 1 ? l[0] : '');
        if (w) { $('resp').value = w; apuntar(w); responder(); } else toast('Elige una palabra de la lista');
      } else if (Juego.limpiarTexto($('resp').value)) responder(); else toast('Escribe o di qué es');
      return;
    }
    const l = [$('n1').value, $('n2').value].map(Juego.limpiarNombre).filter(Boolean);
    if (!l.length) return;
    M.nombres = l; M.activo = true; M.visto = Date.now(); M.anfitrion = MODO === 'anfitrion'; editar = false;
    // Ese toque deja poner la pantalla completa; al recargar ya no se vuelve a preguntar.
    SB.pantallaCompleta?.pedir();
    conectar();
    MSTORE.save(M); pestana.poner('dentro', M.codigo);
    pintar();
  });
  app.addEventListener('input', e => { if (e.target.id === 'resp') apuntar(e.target.value); });
  if (!editar) conectar();
  pintar();
}

/* ======================================================================
   Inicio
   ====================================================================== */
function inicio() {
  $('app').innerHTML = `<div class="pag">
  <a class="volver" href="../" data-exit>‹ Juegos</a>
  <h1 class="marca">${TITULO}</h1>
  <p class="lema">Dibujad en el móvil: todos la misma frase, y luego ponéis nota, o al Teléfono roto, de uno en uno o por equipos, a ver en qué acaba.</p>
  <button class="pri" id="soyTele">Esta es la tele</button>
  ${otraPartida}
  <button class="sec" id="crear">Crear partida sin tele</button>
  <i class="tijeras"></i>
 </div>`;
  SB.exitToMenu({ slug: 'garabatos' });
  // Sin recargar: es la única manera de que el mismo toque ponga la tele a pantalla completa.
  $('soyTele').onclick = () => {
    MODO = 'pantalla'; pestana.poner('modo', MODO);
    document.body.classList.replace('es-inicio', 'es-pantalla');
    SB.pantallaCompleta?.pedir();
    sinApagarse(); scrollTo(0, 0); pantalla();
  };
  $('crear').onclick = () => { HSTORE.save(null); irA('anfitrion'); };
  $('cod').onsubmit = e => { e.preventDefault(); entrar($('codSala').value); };
  document.querySelector('[data-a=escanear]').onclick = escanear;
}
$('menu').addEventListener('click', e => { if (e.target === $('menu') || e.target.closest('[data-cerrar]')) $('menu').close(); });

if (MODO !== 'inicio') sinApagarse();
if (MODO === 'pantalla') pantalla(); else if (MODO === 'inicio') inicio(); else jugar();
}
