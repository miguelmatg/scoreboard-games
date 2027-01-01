/*
 * Interfaz de Alicatado. Cada pestaña es una de estas:
 *   pantalla   la tele: abre la sala, lleva la partida y enseña el tablero. No se toca.
 *   anfitrion  un móvil que abre la sala porque no hay tele; además juega
 *   movil      un jugador que entra con el QR o el código
 *   inicio     aún no se ha elegido
 * Las reglas están en juego.js; el tablero y el atril del móvil, en mano.js; los dibujos, en azulejos.js.
 *
 * Guardado local:
 *   alicatado-partida      quien abre la sala: { codigo, P }
 *   alicatado-movil        { codigo, activo, visto, anfitrion, nombre, a }
 *   alicatado-dispositivo  id fijo del móvil
 *
 * Mensajes (dentro de la sala):
 *   hola { nombre, a }     sin nombre aún no entra: ve qué azulejos quedan y, si trae uno, lo reserva
 *   móvil → sala   reservar { a, nombre } · soy { nombre, a } · colocar { clave, puestas } · jugar { clave, puestas }
 *                  cambiar { clave, letras } · pasar { clave } · mando { a, k } (solo el máster)
 *   sala → móvil   estado { v } (Juego.vista) · aviso { texto }
 */
{
const { $, esc, toast } = SB;
const HSTORE = SB.store('alicatado-partida'), MSTORE = SB.store('alicatado-movil'), DSTORE = SB.store('alicatado-dispositivo');
const idSala = codigo => 'scoreboard-alicatado-' + codigo;
const pestana = {
  leer(k) { try { return sessionStorage.getItem('alicatado-' + k); } catch (e) { return null; } },
  poner(k, v) { try { sessionStorage.setItem('alicatado-' + k, v); } catch (e) { /* sin almacenamiento */ } },
};

/* ---------- Qué es esta pestaña ---------- */
const base = location.href.split(/[?#]/)[0];
const salaUrl = Sala.limpiarCodigo(new URLSearchParams(location.search).get('sala'));
if (salaUrl) history.replaceState(null, '', base);
const M = { codigo: '', activo: false, visto: 0, anfitrion: false, nombre: '', a: null, ...MSTORE.load() };
// Solo se vuelve sola a una partida reciente: el código de ayer ya no lleva a ninguna parte.
if (!M.anfitrion && Date.now() - M.visto > 3 * 3600e3) M.activo = false;
let MODO = pestana.leer('modo');
if (salaUrl && !(M.anfitrion && M.codigo === salaUrl)) { Object.assign(M, { codigo: salaUrl, activo: true, visto: Date.now(), anfitrion: false }); MSTORE.save(M); MODO = 'movil'; }
else if (!['pantalla', 'anfitrion', 'movil', 'inicio'].includes(MODO)) MODO = !M.activo ? 'inicio' : M.anfitrion ? 'anfitrion' : 'movil';
if (MODO === 'movil' && !Sala.limpiarCodigo(M.codigo)) MODO = 'inicio';
pestana.poner('modo', MODO);
document.body.classList.add('es-' + MODO);

let DISP = DSTORE.load();
if (typeof DISP !== 'string' || !DISP) { DISP = 'a' + Sala.nuevoCodigo() + Sala.nuevoCodigo(); DSTORE.save(DISP); }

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
const num = n => String(n).replace('-', '−');
const plural = (n, a, b) => `${num(n)} ${n === 1 ? a : b}`;
const y = l => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}`);
const enlace = codigo => `${base}?sala=${codigo}`;
const qr = texto => { const q = qrcode(0, 'M'); q.addData(texto); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true, alt: 'Código QR para entrar' }); };
const quien = (v, id) => v.jugadores.find(j => j.id === id);
const poner = (el, html) => { if (el.__html === html) return false; el.innerHTML = html; el.__html = html; return true; };
const DISCO = '<i class="disco" aria-hidden="true"></i>'; // gira mientras suena
const MENU = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
const palabras = l => y(l.map(Diccionario.escribir));
const lomo = (a, cls = '') => `<span class="lomo ${cls}">${Azulejos.ficha({ a })}</span>`;

/* Lo último que ha pasado, en una frase. */
function contar(u) {
  if (!u) return '';
  if (u.t === 'pasa') return `${u.nombre} ha pasado`;
  if (u.t === 'cambia') return `${u.nombre} ha cambiado ${plural(u.cuantas, 'ficha', 'fichas')}`;
  return `${u.nombre} ha puesto ${palabras(u.palabras)}: ${plural(u.puntos, 'punto', 'puntos')}${u.premio ? ', con 50 por usar las siete' : ''}`;
}
function contarRechazo(r) {
  const sueltas = r.malas.find(p => Diccionario.fichas(Diccionario.escribir(p)) !== p);
  return `${palabras(r.malas)} no ${r.malas.length > 1 ? 'están' : 'está'} en el diccionario${sueltas ? '. CH, LL y RR van en una sola ficha' : ''}`;
}
const contarFinal = v => {
  const s = v.final?.sale && quien(v, v.final.sale);
  return s ? `${s.nombre} ha puesto todas sus fichas y suma ${v.final.suma} de los demás.` : v.jugadores.length < Juego.MIN_JUGADORES ? 'La partida se ha quedado sin jugadores.' : 'Cada uno resta las fichas que le quedaban.';
};
const ganadores = v => v.tabla.filter(t => t.puesto === 1).map(t => quien(v, t.j).nombre);
const quienGana = v => { const g = ganadores(v); return g.length > 1 ? `Empate: ${y(g)}` : `Gana ${g[0] || ''}`; };
const tabla = v => `<ol class="tabla">${v.tabla.map(t => { const j = quien(v, t.j), r = v.final?.resta[t.j]; return `<li class="${t.puesto === 1 ? 'gana' : ''}">${lomo(j.a)}<b>${esc(j.nombre)}</b>${r ? `<small>−${r}</small>` : ''}<em class="num">${num(t.puntos)}</em></li>`; }).join('')}</ol>`;

/* Entrar en otra partida, con el código o con el QR. */
const otraPartida = `<form id="cod"><label>Código de la tele<input id="codSala" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="7" placeholder="Código"></label><button class="pri">Entrar</button></form>
  <button class="sec" type="button" data-a="escanear">Escanear el QR</button>`;
const escanear = () => Escaner.abrir({ texto: 'Apunta al QR de la partida', alLeer: t => { const c = Sala.codigoDeUrl(t, 'sala'); return c ? entrar(c) : 'Ese QR no es el de Alicatado'; } });

/* En la tele o en el móvil del máster. */
const confirmarEchar = (v, alEchar) => SB.confirmarEchar({
  detalle: `${v.jugadores.length === 1 ? 'Sale 1 jugador' : `Salen los ${v.jugadores.length} jugadores`}${MODO === 'movil' ? ', tú también,' : ''} y la tele enseña un código nuevo.${v.fase === 'jugar' ? ' La partida se acaba aquí.' : ''} Quien quiera volver tendrá que escanearlo.`,
  alEchar,
});
/* Botones que piden un segundo toque. */
function seguro(b, texto) {
  const fin = () => { if (!b.__seguro) return; clearTimeout(b.__seguro.t); b.textContent = b.__seguro.antes; b.__seguro = null; };
  if (b.__seguro) { fin(); return true; }
  b.__seguro = { antes: b.textContent, t: setTimeout(fin, 2500) };
  b.textContent = texto;
  return false;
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
}

/* ---------- Música ----------
   Solo suena en la tele, pero se maneja igual en su menú y en el del móvil del máster.
   m = { vol, suena, titulo, t, d, lista }; en el móvil no se cuentan los minutos (t y d). */
const pctVol = n => (n ? `${n} %` : 'Apagada');
const minutos = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const panelMusica = (m, nombre) => `<label class="vol"><span>${nombre} <output>${pctVol(m.vol)}</output></span><input type="range" id="vol" min="0" max="100" step="5" value="${m.vol}"><span class="sonando" aria-hidden="true">${DISCO}<b data-m-titulo></b><small data-m-tiempo></small></span></label>`;
function pintarMusica(m) {
  const hora = m.d ? `${minutos(m.t)} / ${minutos(m.d)}` : '';
  document.querySelectorAll('.sonando').forEach(e => e.classList.toggle('hide', !m.suena));
  document.querySelectorAll('[data-m-titulo]').forEach(e => { if (e.textContent !== m.titulo) e.textContent = m.titulo; });
  document.querySelectorAll('[data-m-tiempo]').forEach(e => { if (e.textContent !== hora) e.textContent = hora; });
  document.querySelectorAll('.avance>i').forEach(e => { e.style.transform = `scaleX(${m.d ? m.t / m.d : 0})`; });
  document.body.classList.toggle('parada', !m.suena);
}
function pintarCanciones(m) {
  const foco = document.activeElement?.dataset.cancion;
  $('cancionesL').innerHTML = m.lista.map(c => `<li><button data-cancion="${esc(c.archivo)}"${c.suena ? ' aria-current="true"' : ''}><span>${c.suena ? DISCO : ''}${esc(c.titulo)}${c.version > 1 ? ` <small>Versión ${c.version}</small>` : ''}</span>${c.suena ? '<small data-m-tiempo></small><i class="avance"><i></i></i>' : ''}</button></li>`).join('');
  pintarMusica(m);
  if (foco) [...$('cancionesL').querySelectorAll('[data-cancion]')].find(b => b.dataset.cancion === foco)?.focus();
}
function abrirCanciones(m) {
  pintarCanciones(m); $('canciones').showModal();
  $('cancionesL').querySelector('[aria-current]')?.scrollIntoView({ block: 'center' });
}
let volMovido = 0; // si se está moviendo aquí, lo que llegue de la tele ya es viejo
function ponerVolumen(v) {
  const i = $('vol');
  if (!i || Date.now() - volMovido < 1000) return;
  i.value = v; i.previousElementSibling.querySelector('output').textContent = pctVol(v);
}
/* pedir('vol', 0-100), pedir('salto', ±1) o pedir('cancion', archivo) */
function escucharMusica(pedir) {
  const poco = SB.tele.espaciar(v => pedir('vol', v));
  $('menuSonido').addEventListener('input', e => {
    if (e.target.id !== 'vol') return;
    const v = +e.target.value;
    volMovido = 0; ponerVolumen(v); volMovido = Date.now();
    poco(v);
  });
  $('canciones').addEventListener('click', e => {
    const s = e.target.closest('[data-salto]'), c = e.target.closest('[data-cancion]');
    if (s) pedir('salto', +s.dataset.salto); else if (c) pedir('cancion', c.dataset.cancion);
  });
}

/* ======================================================================
   La sala: quien la abre lleva la partida
   ====================================================================== */
function abrirSala({ alCambiar, alAvisar = () => {}, local = null, tele = null, alMusica = () => {} }) {
  const guardada = HSTORE.load();
  const P = guardada?.P?.v === 1 ? guardada.P : Juego.nueva();
  P.reservas = {}; // las vuelve a pedir cada móvil al conectarse
  let codigo = Sala.limpiarCodigo(guardada?.codigo) || Sala.nuevoCodigo();
  const nacio = Date.now(), ausentes = new Map(); // disp → desde cuándo no está
  let sala = null;

  const ido = disp => {
    if (disp === local || sala.clientes().some(c => c.id === disp)) return 0;
    return Date.now() - (ausentes.get(disp) ?? nacio);
  };
  function vista(disp) {
    const v = Juego.vista(P, disp);
    v.codigo = codigo;
    if (tele && disp && disp === P.master) v.tele = tele(); // la música de la tele, para quien lleva la partida
    v.fuera = P.jugadores.map(j => j.disp).filter(d => ido(d) > 6000);
    return v;
  }
  const enviarA = id => sala.enviar(id, { t: 'estado', v: vista(id) });
  function cambia() {
    HSTORE.save({ codigo, P });
    sala.clientes().forEach(c => enviarA(c.id));
    alCambiar(vista(local));
  }
  const avisar = (disp, texto) => { if (disp === local) alAvisar(texto); else sala.enviar(disp, { t: 'aviso', texto }); };
  function recibir(disp, m) {
    if (!m || typeof m !== 'object') return;
    const deAhora = m.clave === `${P.partida}-${P.n}`; // lo de un turno que ya pasó no cuenta
    let si = false;
    if (m.t === 'reservar') { if (Juego.reservar(P, disp, m.a, m.nombre)) si = true; else if (disp === local) alCambiar(vista(local)); else enviarA(disp); } // si no puede, que vea de quién es
    else if (m.t === 'soy') si = Juego.unir(P, disp, m);
    else if (m.t === 'mando') si = disp === P.master && mando(m);
    else if (!deAhora || !P.jugadores.some(j => j.disp === disp && j.id === P.turno)) si = false;
    else if (m.t === 'colocar') si = Juego.colocar(P, disp, m.puestas);
    else if (m.t === 'jugar') {
      if (!globalThis.DICCIONARIO_DATOS) { avisar(disp, 'El diccionario aún se está cargando. Prueba en un momento'); return; }
      si = Array.isArray(m.puestas) && Juego.jugar(P, disp, m.puestas);
    } else if (m.t === 'cambiar') si = Juego.cambiar(P, disp, m.letras);
    else if (m.t === 'pasar') si = Juego.pasar(P);
    if (si) cambia();
  }
  const contarTele = SB.tele.espaciar(() => { if (tele && P.master) sala.enviar(P.master, { t: 'tele', tele: tele() }); });
  function mando({ a, k }) {
    if (['vol', 'salto', 'cancion'].includes(a)) { alMusica(a, k); return false; } // no cambia la partida
    if (a === 'empezar') {
      P.jugadores.map(j => j.disp).filter(d => ido(d) > 10000).forEach(d => Juego.quitar(P, d)); // los que ya no están
      return Juego.empezar(P) || true;
    }
    if (a === 'aceptar') return Juego.aceptar(P);
    if (a === 'saltar') return k === P.turno && Juego.pasar(P);
    if (a === 'terminar') return P.fase === 'jugar' && Juego.acabar(P, null);
    if (a === 'sala') return P.fase === 'fin' && Juego.aLaSala(P);
    if (a === 'master') return Juego.hacerMaster(P, k);
    if (a === 'quitar') { if (k === P.master || !Juego.quitar(P, k)) return false; sala.expulsar(k); return true; }
    if (a === 'echar') { if (!local) echar(); return false; } // echar ya se lo cuenta a la tele
    return false;
  }
  /* Fuera todos: sala vacía con otro código. */
  function echar() {
    Juego.vaciar(P);
    ausentes.clear();
    sala.despedir();
    codigo = Sala.nuevoCodigo();
    abrir();
    cambia();
  }
  function hola(disp, h) {
    ausentes.delete(disp);
    if (h?.nombre) Juego.unir(P, disp, h); else Juego.reservar(P, disp, h?.a, '');
    cambia();
  }
  function abrir() {
    sala = Sala.anfitrion({
      id: idSala(codigo),
      alHola: (c, h) => { hola(c.id, h); enviarA(c.id); },
      alMensaje: (c, m) => recibir(c.id, m),
      alSalir: c => { if (Juego.soltar(P, c.id)) setTimeout(cambia); ausentes.set(c.id, Date.now()); setTimeout(cambia, 6500); },
      alEstado: (e, n) => {
        // Código ocupado una y otra vez sin nadie dentro: mejor otro.
        if (e === 'ocupada' && n >= 4 && P.jugadores.every(j => j.disp === local)) { sala.cerrar(); codigo = Sala.nuevoCodigo(); abrir(); cambia(); return; }
        conexion(e === 'sin-servidor' || e === 'error' ? 'Sin conexión a internet. Reintentando…' : e === 'ocupada' ? 'Preparando la sala…' : '');
      },
    });
  }
  abrir();
  setInterval(() => {
    // Si el máster se ha ido, que la partida no se quede sin nadie que la lleve.
    if (P.master && ido(P.master) > 60000) { const otro = P.jugadores.find(j => !ido(j.disp)); if (otro && Juego.hacerMaster(P, otro.disp)) cambia(); }
  }, 1000);
  return { P, vista, cambia, echar, contarTele, recibir, hola, codigo: () => codigo };
}

/* ======================================================================
   La tele
   ====================================================================== */
function pantalla() {
  const app = $('app');
  let v = null, tab = null, puesto = '';
  const S = abrirSala({ alCambiar: v2 => { v = v2; pintar(); }, tele: () => musica(), alMusica: (a, k) => cambiarMusica(a, k) });
  const cab = `<header class="tv-cab"><h1>${Azulejos.TITULO}</h1><button class="ctl" data-tv="menu" aria-label="Menú" aria-haspopup="dialog">${MENU}</button></header>`;

  /* La tele no se toca para jugar; el menú es para lo que no puede esperar a que el máster esté. */
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-tv]')?.dataset.tv;
    if (a === 'menu') {
      $('menuSonido').innerHTML = panelMusica(musica(), 'Música');
      $('menuL').innerHTML = `${v.jugadores.length ? '<button data-tv="echar">Echar a todos los jugadores</button>' : ''}`;
      avanzar();
      $('menu').showModal();
    } else if (a === 'echar') { $('menu').close(); confirmarEchar(v, () => { S.echar(); toast('Sala vacía. Ya puede entrar gente nueva'); }); }
    else if (a === 'canciones') { $('menu').close(); abrirCanciones(musica()); }
  });

  /* ---------- Música: solo suena aquí ---------- */
  const musica = () => ({ ...Musica.tiempo(), vol: Math.round(Musica.volumen() * 100), lista: Musica.lista() });
  let sonaba = null;
  function avanzar() {
    const m = Musica.tiempo();
    pintarMusica(m);
    if (sonaba !== m.suena) { sonaba = m.suena; S.contarTele(); }
  }
  let quitarTitulo = null;
  function titulo(que, c) {
    $('suena').innerHTML = `${DISCO}<div><small>${que}<span data-m-tiempo></span></small>${esc(c.titulo)}<i class="avance"><i></i></i></div>`;
    avanzar();
    $('suena').classList.remove('hide');
    clearTimeout(quitarTitulo);
    quitarTitulo = setTimeout(() => $('suena').classList.add('hide'), 10000);
    if ($('canciones').open) pintarCanciones(musica());
    S.contarTele();
  }
  /* Lo que se cambia, aquí o desde el móvil del máster. */
  function cambiarMusica(a, k) {
    if (a === 'vol' && Number.isFinite(k)) Musica.volumen(k / 100);
    else if (a === 'salto' && (k === 1 || k === -1)) Musica.saltar(k);
    else if (a === 'cancion') { const i = Musica.lista().findIndex(c => c.archivo === k); if (i < 0) return; Musica.poner(i); }
    else return;
    ponerVolumen(musica().vol);
    if ($('canciones').open) pintarCanciones(musica());
    S.contarTele();
  }
  escucharMusica(cambiarMusica);
  // La lista de canciones, medio escondida al final del menú.
  $('menu').insertAdjacentHTML('beforeend', '<button class="escondido" data-tv="canciones">Canciones</button>');
  Musica.empezar({ alSonar: c => titulo('Suena', c), alAcabar: c => titulo('Termina', c), alAvanzar: avanzar });

  function escena(clave, html, alPoner) {
    if (puesto === clave) return;
    puesto = clave; tab = null;
    app.innerHTML = html;
    alPoner?.();
  }
  function pintar() { if (v.fase === 'sala') sala(); else partida(); }
  function sala() {
    const m = v.jugadores.find(j => j.disp === v.master), n = v.jugadores.length;
    escena('sala' + v.codigo, `<div class="tv tv-sala">${cab}<section class="placa entra">${qr(enlace(v.codigo))}<p>Escanéalo o escribe el código</p><b class="codigo">${v.codigo}</b></section><section class="mesa"><div id="gente"></div><p id="plan"></p></section></div>`);
    // Cuatro sitios a la vista y, a partir de ahí, uno libre más hasta llenar la mesa
    const sitios = Math.min(Juego.MAX_JUGADORES, Math.max(4, n + 1));
    $('gente').style.setProperty('--sitios', sitios);
    poner($('gente'), v.jugadores.map(j => `<div class="quien${v.fuera.includes(j.disp) ? ' off' : ''}" style="--n:${j.nombre.length}">${Azulejos.nombre(j.nombre, j.a)}</div>`).join('') + Array.from({ length: sitios - n }, () => `<div class="libre" aria-hidden="true">${'<i></i>'.repeat(7)}</div>`).join(''));
    poner($('plan'), !n ? `Poneos el nombre y elegid azulejo en el móvil. De 2 a ${Juego.MAX_JUGADORES} jugadores.` : n < Juego.MIN_JUGADORES ? 'Falta otro jugador para empezar.' : `${esc(m?.nombre || '')} empieza la partida desde su móvil.`);
  }
  function partida() {
    escena('partida', `<div class="tv"><section>${cab}<h2 id="titulo"></h2><div id="marcador"></div><div class="tv-pie"><p id="dice"></p><p id="bolsa"></p></div></section><div class="tv-tab marco"><div id="tab"></div></div></div>`, () => { tab = Tablero.crear($('tab')); });
    const j = quien(v, v.turno), fin = v.fase === 'fin';
    poner($('titulo'), fin ? esc(quienGana(v)) : `Juega ${esc(j?.nombre || '')}`);
    $('marcador').classList.toggle('llena', v.jugadores.length > 4);
    poner($('marcador'), fin ? tabla(v) : `<ol class="tabla">${v.jugadores.map(x => `<li class="${x.id === v.turno ? 'toca' : ''}${v.fuera.includes(x.disp) ? ' off' : ''}">${lomo(x.a)}<b>${esc(x.nombre)}</b>${v.fuera.includes(x.disp) ? '<small>Sin conexión</small>' : v.bolsa ? '' : `<small>${plural(x.fichas, 'ficha', 'fichas')}</small>`}<em class="num">${num(x.puntos)}</em></li>`).join('')}</ol>`);
    poner($('dice'), esc(v.rechazo ? contarRechazo(v.rechazo) : fin ? contarFinal(v) : contar(v.ultima)));
    $('dice').classList.toggle('mal', !!v.rechazo);
    poner($('bolsa'), `${fin ? '' : v.bolsa ? `${v.bolsa === 1 ? 'Queda' : 'Quedan'} ${plural(v.bolsa, 'ficha', 'fichas')} en la bolsa. ` : 'La bolsa está vacía. '}Código ${v.codigo}`);
    const a = v.mesa.length ? Juego.analizar(v.tablero, v.mesa) : null;
    tab.pintar({ tablero: v.tablero, mesa: v.mesa, azulejo: j?.a, marca: a?.palabras ? a.palabras[0].celdas : v.mesa.length ? null : v.ultima?.celdas });
  }
  // La tele se queda abierta horas: entre partidas mira si hay versión nueva, para ir a la par de los móviles.
  setInterval(() => { if (v?.fase === 'sala') SB.checkUpdate(); }, 60000);
  S.cambia();
}

/* ======================================================================
   El móvil de los jugadores
   ====================================================================== */
function jugar() {
  const app = $('app');
  let E = null, estado = 'conectando', editar = false, mano = null, enl = null, S = null;
  let elegido = M.a, pedido = null;   // azulejo que tengo reservado al entrar, y el que acabo de tocar
  let enviada = '', primera = true;   // lo último que se ha contado de lo que voy poniendo
  // Si la partida no aparece se ofrece probar otro código o salir. A media partida se espera más:
  // puede ser la tele recargando. `perdida` se queda puesta hasta que la partida conteste.
  let vaciada = false, perdida = false, muda = null, busca = null; // muda: conecta, pero no le cuentan la partida
  const esperarla = ms => { busca ??= setTimeout(() => { busca = null; perdida = true; pintar(); }, ms); };
  const enviar = m => { if (S) S.recibir(DISP, m); else enl?.enviar(m); };
  const mando = (a, k) => enviar({ t: 'mando', a, k });
  const miTurno = () => E?.fase === 'jugar' && !!E.yo && E.turno === E.yo;
  const yo = () => quien(E, E.yo);

  const syncExit = SB.exitToMenu({ slug: 'alicatado', inProgress: () => E?.fase === 'jugar' && !!E.yo, status: () => (E?.yo ? plural(yo().puntos, 'punto', 'puntos') : 'Jugando') });
  const presentarme = () => (M.nombre && pestana.leer('dentro') === M.codigo ? { nombre: M.nombre, a: M.a } : { a: elegido });

  function conectar() {
    if (MODO === 'anfitrion') {
      S = abrirSala({ local: DISP, alAvisar: toast, alCambiar: recibirEstado });
      M.codigo = S.codigo(); M.activo = true; M.anfitrion = true; M.visto = Date.now(); MSTORE.save(M);
      S.hola(DISP, presentarme());
      return;
    }
    enl = Sala.invitado({
      destino: idSala(M.codigo), id: DISP, hola: presentarme,
      alEstado: (e, motivo) => {
        estado = e;
        conexion({ conectando: 'Conectando…', 'sin-anfitrion': E && !perdida ? 'No encuentro la partida. Sigo buscándola…' : '', fuera: 'Alicatado se ha abierto en otra pestaña' }[e] || '');
        if (['sin-anfitrion', 'sin-paso', 'sin-servidor'].includes(e) && !E) perdida = true;
        else if (!['conectado', 'expulsado', 'fuera'].includes(e) && !perdida) esperarla(E ? 20000 : 6000);
        if (e === 'conectado') { enviada = ''; clearTimeout(muda); muda = setTimeout(() => { if (!E) { estado = 'muda'; perdida = true; pintar(); } }, 8000); }
        if (e === 'expulsado') {
          vaciada = motivo === 'todos';
          // Que al recargar o al volver otro día no intente entrar solo.
          M.activo = false; MSTORE.save(M); pestana.poner('modo', 'inicio');
          E = null; clearTimeout(busca); clearTimeout(muda);
          syncExit();
          document.querySelectorAll('dialog[open]').forEach(d => d.close());
        }
        if (e === 'expulsado' || !E) pintar();
      },
      alMensaje: m => { if (m?.t === 'estado') recibirEstado(m.v); else if (m?.t === 'tele') { if (E?.tele) { E.tele = m.tele; pintarTele(); } } else if (m?.t === 'aviso') toast(String(m.texto)); },
    });
  }
  function recibirEstado(v) {
    const antes = E;
    E = v; perdida = false; clearTimeout(busca); busca = null;
    if (Date.now() - M.visto > 60000) { M.visto = Date.now(); MSTORE.save(M); }
    if (antes && antes.clave !== v.clave) { enviada = ''; $('cambio').close(); }
    syncExit();
    pintar(); pintarTele();
    if (antes && antes.clave !== v.clave && miTurno()) navigator.vibrate?.(120);
  }

  /* ---------- Pintar ---------- */
  function pagina(html) {
    if (mano) { mano.quitar(); mano = null; primera = true; $('letra').close(); $('cambio').close(); }
    if (poner(app, html)) scrollTo(0, 0);
  }
  function pintar() {
    if (estado === 'expulsado' && vaciada) { pagina('<div class="pag"><h1>Han salido todos</h1><p>Se ha vaciado la sala. Para volver a jugar, escanea el código nuevo de la tele.</p><button class="pri" data-a="escanear">Escanear el QR</button><button class="sec" data-a="dejar">Volver al inicio</button></div>'); return; }
    if (estado === 'expulsado') { pagina('<div class="pag"><h1>Fuera de la partida</h1><p>El máster te ha quitado.</p><button class="pri" data-a="dejar">Volver al inicio</button></div>'); return; }
    if (!E || perdida) { if (document.activeElement?.id !== 'codSala') pagina(vistaBuscando()); return; }
    if (E.fase === 'sala') {
      if (E.yo && !editar) { pagina(vistaSala()); return; }
      if (!E.yo && E.jugadores.length >= Juego.MAX_JUGADORES) { pagina(vistaFuera('La mesa está llena', `Ya sois ${Juego.MAX_JUGADORES}, que es el máximo.`)); return; }
      if ($('entrar')) actualizarEntrar(); else { editar = true; pagina(vistaEntrar()); actualizarEntrar(); }
      return;
    }
    editar = false;
    if (!E.yo) pagina(vistaFuera(E.fase === 'fin' ? 'La partida ha terminado' : 'La partida ya ha empezado', 'Mira esta en la tele. En la siguiente podrás entrar desde aquí.'));
    else if (E.fase === 'fin') pagina(vistaFin());
    else pintarMesa();
  }
  const cab = (titulo, sub = '') => `<header class="cab"><div>${sub ? `<small>${sub}</small>` : ''}<h1>${titulo}</h1></div><button class="ctl" data-a="menu" aria-label="Menú" aria-haspopup="dialog">${MENU}</button></header>`;
  const vistaFuera = (t, p) => `<div class="pag">${cab(t, `Partida ${E.codigo}`)}<p>${p}</p><ul class="lista">${E.jugadores.map(j => `<li>${lomo(j.a)}<b>${esc(j.nombre)}</b></li>`).join('')}</ul></div>`;
  function vistaBuscando() {
    const vieja = estado === 'muda', pega = Sala.ayuda(estado), no = perdida && !vieja;
    return `<div class="pag"><h1>${pega ? pega.titulo : no ? `No encuentro la partida ${esc(M.codigo)}` : vieja ? 'La tele no contesta' : `Buscando la partida ${esc(M.codigo)}…`}</h1>
     ${pega ? Sala.ayudaHtml(estado) : no ? '<p>¿Es ese el código que sale ahora en la tele? Si lo es, sigo buscando y entras en cuanto aparezca.</p>' : vieja ? '<p>Seguramente tiene abierta una versión anterior del juego. Recarga la página en la tele y entras sin hacer nada más.</p>' : ''}
     ${perdida ? otraPartida : ''}<button class="sec" data-a="dejar">Volver al inicio</button></div>`;
  }

  /* ---------- Entrar: nombre y azulejo ---------- */
  const vistaEntrar = () => `<form class="pag entrar" id="entrar"><label>Tu nombre<input id="nombre" maxlength="12" autocomplete="nickname" autocapitalize="words" required value="${esc(M.nombre)}"></label>
    <div class="muestra viva" id="muestra"></div><h2>Elige tu azulejo</h2><div class="modelos viva" id="modelos"></div>
    <div class="abajo"><button class="pri" id="guardar">${E.yo ? 'Guardar' : 'Entrar'}</button></div>${E.yo ? '' : '<button class="sec" type="button" data-a="dejar">Volver al inicio</button>'}</form>`;
  function actualizarEntrar() {
    const de = i => E.jugadores.find(j => j.a === i && j.id !== E.yo) || E.reservas.find(r => r.a === i && !r.mia);
    elegido = E.reservas.find(r => r.mia)?.a ?? (E.yo ? yo().a : null);
    if (pedido != null && de(pedido)) toast('Se te han adelantado. Elige otro azulejo');
    pedido = null;
    pintarMuestra();
    poner($('modelos'), Azulejos.LISTA.map((m, i) => { const d = de(i); return `<button type="button" data-a="azulejo" data-k="${i}" aria-pressed="${elegido === i}" ${d ? 'disabled' : ''}>${Azulejos.ficha({ a: i })}<span>${d ? (d.nombre ? `Lo tiene ${esc(d.nombre)}` : 'Ya lo tiene otro') : m.nombre}</span></button>`; }).join(''));
  }

  function pintarMuestra() {
    const n = Juego.limpiarNombre($('nombre').value) || 'Tu nombre', hay = elegido != null;
    $('muestra').style.setProperty('--n', Math.max(4, n.length));
    poner($('muestra'), hay ? Azulejos.nombre(n, elegido) : '<p>Toca el que más te guste. Es del primero que lo toque.</p>');
    $('guardar').disabled = !hay;
  }

  function vistaSala() {
    const faltan = Juego.MIN_JUGADORES - E.jugadores.length, m = E.jugadores.find(j => j.disp === E.master);
    return `<div class="pag">${cab(E.soyMaster ? 'Nueva partida' : 'Estás dentro', `Partida ${E.codigo}`)}
    ${MODO === 'anfitrion' ? `<div class="entra">${qr(enlace(E.codigo))}<p>Los demás lo escanean o escriben</p><b>${E.codigo}</b></div>` : ''}
    <ul class="lista">${E.jugadores.map(j => `<li class="${E.fuera.includes(j.disp) ? 'off' : ''}">${lomo(j.a)}<b>${esc(j.nombre)}</b><small>${E.fuera.includes(j.disp) ? 'Sin conexión' : [j.id === E.yo ? 'Tú' : '', j.disp === E.master ? 'Máster' : ''].filter(Boolean).join(' · ')}</small>${E.soyMaster && j.id !== E.yo ? `<button class="chico" data-a="master" data-k="${esc(j.disp)}">Hacer máster</button><button class="chico" data-a="quitar" data-k="${esc(j.disp)}">Quitar</button>` : ''}</li>`).join('')}</ul>
    <button class="sec" data-a="editar">Cambiar nombre o azulejo</button>
    <details><summary>Cómo se juega</summary><p>Por turnos, forma palabras cruzadas que toquen las que ya hay. La primera pasa por el centro.</p><p>2L y 3L multiplican la letra; 2P y 3P, la palabra entera. Usar las siete fichas suma 50 puntos.</p><p>CH, LL y RR son una sola ficha. Las tildes no cuentan y el comodín vale por cualquier letra, con cero puntos.</p><p>Acaba cuando alguien se queda sin fichas o cuando todos pasan dos veces seguidas. Lo que te quede se resta.</p></details>
    ${E.soyMaster ? `<div class="abajo"><button class="pri" data-a="empezar" ${faltan > 0 ? 'disabled' : ''}>${faltan > 0 ? 'Falta otro jugador' : 'Empezar'}</button></div>` : `<p>${esc(m?.nombre || '')} empieza la partida.</p>`}</div>`;
  }
  const vistaFin = () => { const g = E.tabla.filter(t => t.puesto === 1); return `<div class="pag">${cab(g.length === 1 && g[0].j === E.yo ? '¡Has ganado!' : esc(quienGana(E)))}${tabla(E)}<p>${esc(contarFinal(E))}</p>${E.soyMaster ? '<div class="abajo"><button class="pri" data-a="sala">Otra partida</button></div>' : ''}</div>`; };

  /* ---------- La mesa ---------- */
  const ERRORES = { linea: 'Todas las fichas van en la misma línea', huecos: 'Hay un hueco entre las fichas', centro: 'La primera palabra pasa por el centro', suelta: 'Tiene que tocar una palabra del tablero', corta: 'Hacen falta al menos dos letras' };
  let analisis = null;
  function montarMesa() {
    app.__html = null;
    app.innerHTML = `<div class="juego"><header class="cab"><h1 id="titulo"></h1><span id="bolsa"></span><button class="ctl" data-a="menu" aria-label="Menú" aria-haspopup="dialog">${MENU}</button></header>
      <div class="marcas" id="marcas"></div><div class="tira"></div><div class="ventana" id="ventana"><div id="tab"></div></div><div class="tira"></div>
      <div class="mandos"><div class="dice"><p id="dice" role="status"></p><button class="chico" id="aceptar" data-a="aceptar">Aceptar</button><button class="chico" id="vista" data-a="vista"></button></div>
      <div class="atril" id="atril"></div>
      <div class="botones"><button class="sec" id="mezclar" data-a="mezclar"></button><button class="sec" id="cambiar" data-a="cambiar">Cambiar</button><button class="sec" id="pasar" data-a="pasar">Pasar</button><button class="pri" id="jugar" data-a="jugar">Jugar</button></div></div></div>`;
    mano = Mano.montar({
      ventana: $('ventana'), tab: $('tab'), atril: $('atril'),
      alCambiar: soloVista => { if (!mano) return; if (!soloVista) { if (E.rechazo) E.rechazo = null; contarPuestas(); } pintarTextos(); },
      pedirLetra: luego => {
        let l = null;
        $('letras').innerHTML = [...Diccionario.LETRAS].map(c => `<button data-l="${c}">${Diccionario.letra(c)}</button>`).join('');
        $('letras').onclick = e => { const b = e.target.closest('[data-l]'); if (b) { l = b.dataset.l; $('letra').close(); } };
        $('letra').onclose = () => luego(l);
        $('letra').showModal();
      },
    });
  }
  /* Le cuenta a la sala lo que voy poniendo, si es mi turno y no lo sabe ya. */
  function contarPuestas() {
    if (!miTurno()) return;
    const puestas = mano.puestas(), s = JSON.stringify(puestas);
    if (s === enviada || (!enviada && s === JSON.stringify(E.mesa))) return;
    enviada = s;
    enviar({ t: 'colocar', clave: E.clave, puestas });
  }
  function pintarMesa() {
    if (!mano) montarMesa();
    const j = quien(E, E.turno), mia = miTurno(), pongo = mano.puestas().length;
    const cayeron = mano.poner({ clave: E.clave, tablero: E.tablero, atril: E.atril, azulejo: yo().a, puedo: true, ajena: mia ? null : { fichas: E.mesa, azulejo: j?.a }, marca: E.ultima?.celdas });
    if (primera && mia && E.mesa.length) mano.recuperar(E.mesa);
    primera = false;
    if (cayeron && pongo && !mia && E.ultima?.j !== E.yo) toast('Han ocupado ese sitio: tus fichas vuelven al atril');
    contarPuestas();
    pintarTextos();
  }
  function pintarTextos() {
    const j = quien(E, E.turno), mia = miTurno(), puestas = mano.puestas();
    analisis = puestas.length ? Juego.analizar(E.tablero, puestas) : null;
    document.body.classList.toggle('mi-turno', mia);
    poner($('titulo'), mia ? 'Te toca' : `Juega ${esc(j?.nombre || '')}`);
    poner($('bolsa'), E.bolsa ? `${E.bolsa} en la bolsa` : 'Bolsa vacía');
    $('marcas').classList.toggle('muchos', E.jugadores.length > 2);
    $('marcas').classList.toggle('llena', E.jugadores.length > 4);
    poner($('marcas'), E.jugadores.map(x => `<div class="${x.id === E.turno ? 'toca' : ''}${E.fuera.includes(x.disp) ? ' off' : ''}">${lomo(x.a)}<span>${x.id === E.yo ? 'Tú' : esc(x.nombre)}</span><b class="num">${num(x.puntos)}</b></div>`).join(''));
    const mal = E.rechazo, ok = analisis && !analisis.error;
    poner($('dice'), esc(mal && (mia || E.soyMaster) ? contarRechazo(mal) : ok ? `${palabras(analisis.palabras.map(x => x.p))}: ${plural(analisis.puntos, 'punto', 'puntos')}` : analisis ? ERRORES[analisis.error] : E.ultima ? contar({ ...E.ultima, nombre: E.ultima.j === E.yo ? 'Tú' : E.ultima.nombre }).replace(/^Tú ha /, 'Has ') : mia ? 'Empiezas tú: pasa por el centro' : 'Puedes ir probando tus fichas mientras'));
    $('dice').classList.toggle('mal', !!mal && (mia || E.soyMaster));
    $('aceptar').classList.toggle('hide', !(mal && E.soyMaster));
    $('vista').classList.toggle('hide', mano.caben());
    $('vista').textContent = mano.lejos() ? 'Acercar' : 'Ver entero';
    $('mezclar').textContent = puestas.length ? 'Recoger' : 'Mezclar';
    $('cambiar').disabled = !mia || !E.bolsa;
    $('pasar').disabled = !mia;
    $('jugar').disabled = !mia || !ok;
  }

  /* ---------- Cambiar fichas ---------- */
  let fuera = new Set();
  function pintarCambio() {
    const n = fuera.size;
    $('cambioP').textContent = `Toca las que quieras devolver. Pierdes el turno.${E.bolsa < Juego.ATRIL ? ` En la bolsa ${E.bolsa === 1 ? 'queda 1' : `quedan ${E.bolsa}`}.` : ''}`;
    $('cambioL').innerHTML = E.atril.map((l, k) => `<button class="sitio" data-c="${k}" aria-pressed="${fuera.has(k)}" aria-label="Ficha ${l === '*' ? 'comodín' : Diccionario.letra(l)}">${Azulejos.ficha({ l, a: yo().a })}</button>`).join('');
    $('cambioSi').textContent = n ? `Cambiar ${plural(n, 'ficha', 'fichas')}` : 'Elige alguna';
    $('cambioSi').disabled = !n || n > E.bolsa;
  }
  $('cambioL').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; const k = +b.dataset.c; if (!fuera.delete(k)) fuera.add(k); pintarCambio(); $('cambioL').children[k].focus(); });
  $('cambioSi').addEventListener('click', () => { $('cambio').close(); enviar({ t: 'cambiar', clave: E.clave, letras: [...fuera].map(k => E.atril[k]) }); });

  /* ---------- Acciones ---------- */
  /* La música de la tele, si llevo la partida. Se pone al día aunque el menú ya esté abierto. */
  function pintarTele() {
    const t = E?.tele, hueco = $('menuSonido');
    hueco.parentElement.classList.toggle('hide', !t);
    if (!t) { hueco.innerHTML = ''; $('canciones').close(); return; }
    if (!$('vol')) hueco.innerHTML = panelMusica(t, 'Música de la tele') + '<button data-a="canciones">Canciones</button>';
    ponerVolumen(t.vol);
    if ($('canciones').open) pintarCanciones({ ...t, d: 0 }); else pintarMusica({ ...t, d: 0 });
  }
  escucharMusica(mando);
  function abrirMenu() {
    pintarTele();
    const jefe = E?.soyMaster, j = E && quien(E, E.turno), ido = E?.fase === 'jugar' ? E.jugadores.filter(x => E.fuera.includes(x.disp) && x.id !== E.yo) : [];
    $('menuL').innerHTML = (jefe && E.fase === 'jugar' ? `${j && j.id !== E.yo ? `<button data-a="saltar" data-k="${j.id}">Pasar el turno de ${esc(j.nombre)}</button>` : ''}${ido.map(x => `<button data-a="quitar" data-k="${esc(x.disp)}">Quitar a ${esc(x.nombre)}</button>`).join('')}<button data-a="terminar">Terminar la partida</button>` : '')
      + (jefe && MODO === 'movil' ? '<button data-a="echar">Echar a todos los jugadores</button>' : '') + `<button data-a="dejar">${MODO === 'anfitrion' ? 'Cerrar la sala' : 'Salir de la partida'}</button>`;
    $('menu').showModal();
  }
  const cerrarMenu = () => { if ($('menu').open) $('menu').close(); };
  const ACC = {
    menu: abrirMenu,
    canciones: () => { cerrarMenu(); abrirCanciones({ ...E.tele, d: 0 }); },
    azulejo: b => { pedido = +b.dataset.k; enviar({ t: 'reservar', a: pedido, nombre: $('nombre').value }); },
    editar: () => { editar = true; pintar(); },
    master: b => mando('master', b.dataset.k),
    quitar: b => { if (seguro(b, '¿Seguro?')) { cerrarMenu(); mando('quitar', b.dataset.k); } },
    empezar: () => { SB.pantallaCompleta?.pedir(); mando('empezar'); },
    sala: () => mando('sala'),
    saltar: b => { if (seguro(b, '¿Seguro?')) { cerrarMenu(); mando('saltar', b.dataset.k); } },
    terminar: b => { if (seguro(b, '¿Terminar para todos?')) { cerrarMenu(); mando('terminar'); } },
    echar: () => { cerrarMenu(); confirmarEchar(E, () => mando('echar')); },
    aceptar: () => { mando('aceptar'); if (miTurno()) enviar({ t: 'jugar', clave: E.clave, puestas: mano.puestas() }); },
    vista: () => mano.alternarVista(),
    mezclar: () => { if (mano.puestas().length) mano.recoger(); else mano.mezclar(); },
    cambiar: () => { mano.recoger(); fuera = new Set(); pintarCambio(); $('cambio').showModal(); },
    pasar: b => { if (seguro(b, '¿Seguro?')) { mano.recoger(); enviar({ t: 'pasar', clave: E.clave }); } },
    jugar: () => enviar({ t: 'jugar', clave: E.clave, puestas: mano.puestas() }),
    escanear,
    dejar: () => { M.activo = false; M.anfitrion = false; MSTORE.save(M); enl?.cerrar(); SB.progress.set('alicatado', null); irA('inicio'); },
  };
  document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) ACC[b.dataset.a]?.(b); });
  app.addEventListener('input', e => { if (e.target.id === 'nombre') pintarMuestra(); });
  app.addEventListener('submit', e => {
    e.preventDefault();
    if (e.target.id === 'cod') { entrar($('codSala').value); return; }
    const nombre = Juego.limpiarNombre($('nombre').value);
    if (!nombre || elegido == null) return;
    Object.assign(M, { nombre, a: elegido, activo: true, visto: Date.now() }); MSTORE.save(M);
    // Ese toque deja poner la pantalla completa; al recargar ya no se vuelve a preguntar.
    SB.pantallaCompleta?.pedir();
    pestana.poner('dentro', M.codigo);
    editar = false;
    enviar({ t: 'soy', nombre, a: elegido });
  });
  pintar();
  conectar();
}

/* ======================================================================
   Inicio
   ====================================================================== */
function inicio() {
  $('app').innerHTML = `<div class="pag viva">
  <a class="volver" href="../" data-exit>‹ Juegos</a>
  <h1 class="marca-t">${Azulejos.TITULO}</h1>
  <p>Palabras cruzadas con fichas: el tablero en la tele y las tuyas en el móvil, sin que las vea nadie.</p>
  <button class="pri" id="soyTele">Esta es la tele</button>
  ${otraPartida}
  <button class="sec" id="crear">Crear partida sin tele</button>
 </div>`;
  SB.exitToMenu({ slug: 'alicatado' });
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
// Si el archivo de pantalla completa no ha cargado (un corte de red), se pide otra vez.
if (!SB.pantallaCompleta) document.body.append(Object.assign(document.createElement('script'), { src: '../assets/js/fullscreen.js?otra' }));
document.querySelectorAll('dialog.hoja').forEach(d => d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-cerrar]')) d.close(); }));

if (MODO !== 'inicio') sinApagarse();
if (MODO === 'pantalla') pantalla(); else if (MODO === 'inicio') inicio(); else jugar();
}
