/*
 * Interfaz del Impostor. Un mismo móvil puede ser:
 *   anfitrión  crea la partida y la guarda. Sus jugadores se pasan el móvil; los demás se unen
 *              con su propio móvil (QR o código) y puede aceptar una pantalla de ayuda.
 *   invitado   uno o varios jugadores en otro móvil: ven su papel, dicen «hecho» y votan aquí.
 *   ayuda      pantalla de ayuda (guía de la partida): lo enseña todo a la mesa, sin secretos,
 *              con la música y los sonidos. Uno como mucho.
 * Con un solo móvil (sin otros ni ayuda) no se abre ninguna conexión.
 *
 * Depende de assets/js/core.js (SB), exit.js, temporizador.js, countdown.js (pitidos), sala.js,
 * escaner.js, vendor/peerjs y vendor/qrcode-generator, y de js/rules.js, words.js,
 * fuente-palabras.js, estado.js, stats.js, red.js, avatar.js y sonido.js.
 *
 * Guardado local:
 *   impostor-v1         la partida del anfitrión (ImpostorEstado + sala: { otros, ayuda, codigo, ayudaCodigo })
 *   impostor-movil-v1   el invitado: { v, codigo, activo, disp, jugadores: [{ k, u, nombre, avatar }], papeles }
 *   impostor-ayuda-v1   la pantalla de ayuda: { codigo } (se reutiliza para que el anfitrión la encuentre)
 * Qué es cada pestaña (anfitrión, invitado o ayuda) y su id van en sessionStorage, por pestaña:
 * así, con dos pestañas abiertas en el mismo navegador (o al recargar una), ninguna se convierte
 * en la otra ni se pelean por el mismo id. Solo el invitado vuelve solo al reabrir el navegador.
 *   impostor-dispositivo  id fijo de este móvil, para que el anfitrión lo reconozca al volver
 * Lo que solo es de la pantalla (quién tiene el móvil, si se está mirando el papel) vive en V y
 * no se guarda: al recargar, nunca se ve un papel destapado.
 */
{
const { $, esc, toast } = SB;
const E = ImpostorEstado, R = ImpostorRules, A = Avatar, ST = ImpostorStats, S = Sonido, N = ImpostorRed;
const fuente = FuentePalabras.crear(ImpostorPalabras);
const CATS = fuente.ids;
const STORE = SB.store('impostor-v1'), HIST = SB.store('impostor-historial');
const GSTORE = SB.store('impostor-movil-v1'), AYSTORE = SB.store('impostor-ayuda-v1'), DSTORE = SB.store('impostor-dispositivo');
const MAX_JUGADORES = N.MAX_JUGADORES;
const SALA0 = { otros: false, ayuda: false, codigo: null, ayudaCodigo: null };

/* Lo de esta pestaña: sobrevive a recargarla, pero no se comparte con otras. */
const PESTANA = {
  leer: k => { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
  poner: (k, v) => { try { if (v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { /* sin almacenamiento */ } },
};
/* Identificador secreto de una ficha: con él se reconoce a su jugador si vuelve (js/red.js). */
const nuevaFicha = () => { const a = new Uint32Array(4); if (globalThis.crypto?.getRandomValues) crypto.getRandomValues(a); else a.forEach((_, i) => { a[i] = Math.random() * 2 ** 32; }); return 'f' + Array.from(a, x => x.toString(36)).join(''); };
const nuevoDisp = () => 'd' + Math.random().toString(36).slice(2, 12);

/* ---------- Qué es este móvil ---------- */
const params = new URLSearchParams(location.search);
const salaUrl = Sala.limpiarCodigo(params.get('sala')), ayudaUrl = Sala.limpiarCodigo(params.get('ayuda'));
const base = location.href.split(/[?#]/)[0];
if (salaUrl || ayudaUrl) history.replaceState(null, '', base);

let P = STORE.load();
if (!P || P.v !== 1) P = E.nueva(CATS);
P.sala = { ...SALA0, ...P.sala };
let G = GSTORE.load();
if (!G || G.v !== 1) G = null;
let AY = AYSTORE.load();

let MODO = PESTANA.leer('impostor-modo');
if (salaUrl) {
  G = { v: 1, codigo: salaUrl, disp: G?.codigo === salaUrl ? G.disp : null, jugadores: G?.jugadores || [], papeles: G?.codigo === salaUrl ? G.papeles : null, activo: true };
  MODO = 'invitado';
} else if (ayudaUrl) {
  // QR de una pantalla de ayuda leído con la cámara del móvil de la partida.
  P.sala = { ...P.sala, ayuda: true, ayudaCodigo: ayudaUrl };
  STORE.save(P);
  MODO = 'anfitrion';
} else if (!['anfitrion', 'invitado', 'ayuda'].includes(MODO)) MODO = G?.activo ? 'invitado' : 'anfitrion';
if (MODO === 'invitado' && !G) MODO = 'anfitrion';
if (MODO === 'ayuda' && !Sala.limpiarCodigo(AY?.codigo)) MODO = 'anfitrion';
PESTANA.poner('impostor-modo', MODO);

/* Id de este móvil para la sala: fijo en la pestaña. El invitado lo guarda también con su
   partida, para volver con el mismo si se reabre el navegador. */
let DISP = PESTANA.leer('impostor-disp');
if (MODO === 'invitado') DISP = G.disp || DISP || DSTORE.load() || nuevoDisp();
if (typeof DISP !== 'string' || !DISP) DISP = nuevoDisp();
PESTANA.poner('impostor-disp', DISP);
if (MODO === 'invitado' && G.disp !== DISP) G.disp = DISP;
if (MODO === 'invitado') { G.jugadores.forEach(j => { j.u ||= nuevaFicha(); }); GSTORE.save(G); }
if (MODO !== 'anfitrion') P = E.nueva(CATS); // se llena con lo que mande el anfitrión
document.body.classList.add('es-' + MODO);

let V = { p: null };
const aqui = new Set(); // jugadores de otro móvil sin conexión que el anfitrión lleva en el suyo
const syncExit = SB.exitToMenu({ slug: 'impostor', inProgress: () => MODO === 'anfitrion' && E.enCurso(P), status: () => `Ronda ${P.ronda?.n ?? 1}` });

/* ---------- Utilidades ---------- */
const J = id => P.jugadores.find(j => j.id === id);
const nombre = id => esc(J(id)?.nombre ?? '?');
const num = id => P.jugadores.findIndex(j => j.id === id) + 1;
const r = () => P.ronda;
const ahora = () => Date.now();
const plural = (n, a, b) => (n === 1 ? a : b);
const catNombre = id => esc(fuente.nombre(id));
const copia = x => JSON.parse(JSON.stringify(x));
const manda = () => MODO === 'anfitrion';

/* Los jugadores que juegan en este móvil. */
function mios() {
  if (MODO === 'anfitrion') return P.jugadores.filter(j => !j.disp || aqui.has(j.id)).map(j => j.id);
  if (MODO === 'invitado') return Object.values(INV.tuyos()).filter(id => J(id));
  return [];
}
const esMio = id => mios().includes(id);
const conectado = disp => (MODO === 'anfitrion' ? HOST.conectados().has(disp) : INV.conectados().has(disp) || AYU.conectados().has(disp));

/* El papel de un jugador de este móvil (el invitado lo recibe del anfitrión). */
function papelDe(id) {
  if (MODO === 'anfitrion') return N.papelDe(P, id);
  return G?.papeles?.ronda === r()?.n ? G.papeles.jugadores[id] || null : null;
}

function guardar(P2) {
  const antes = P.historial.length;
  P = P2;
  if (P.historial.length > antes) { // ronda terminada: también al histórico del móvil
    const h = HIST.load() || [];
    h.push({ ...P.historial[P.historial.length - 1], fecha: ahora() });
    HIST.save(h.slice(-500));
  }
  STORE.save(P); syncExit();
  HOST.alCambiar();
}
/* Lo que se hace en este móvil. En un invitado, se adelanta en pantalla lo que se ha pedido al
   anfitrión: su siguiente estado lo confirma o lo corrige. */
const hacer = P2 => { if (P2 !== P) { if (manda()) guardar(P2); else P = P2; } pintar(); };
/* Lo que llega de otro móvil: no se repinta mientras alguien mantiene pulsado su papel o
   está haciendo su ficha. */
function repintar(faseAntes) {
  const ocupado = !!document.querySelector('.papel.viendo') || V.p === 'ficha';
  if (ocupado && r()?.fase === faseAntes) { pintarConex(); return; }
  if (V.p === 'quien' && r()?.fase !== faseAntes) V = { p: null };
  if (V.p === 'ficha' && r()?.fase !== faseAntes && E.enCurso(P)) V = { p: null };
  pintar();
}

function pantalla() {
  if (V.p) return V.p;
  if (MODO === 'ayuda') {
    if (!AYU.recibido()) return 'ayudaEspera';
    return r() ? (r().fase === 'fin' ? 'fin' : r().fase) : 'ayudaSala';
  }
  if (MODO === 'invitado') {
    if (!INV.recibido() || !G.jugadores.length || INV.espera() || !r() || !mios().length) return 'mesa';
    return r().fase;
  }
  if (r() && r().fase !== 'fin') return r().fase;
  if (r()) return 'fin';
  return 'inicio';
}
const ir = p => { V = { p }; pintar(); scrollTo(0, 0); };
const alJuego = () => { V = { p: null }; pintar(); scrollTo(0, 0); };

/* ---------- Piezas de pantalla ---------- */
const busto = (id, cls = '') => `<span class="busto ${cls}">${A.cabeza(J(id).avatar)}</span>`;
const titulo = (t, sub = '') => `<h1 class="tit">${t}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}`;
const boton = (a, txt, cls = 'pri', extra = '') => `<button class="${cls}" data-a="${a}" ${extra}>${txt}</button>`;
const barra = (...b) => (b.filter(Boolean).length ? `<div class="barra">${b.join('')}</div>` : '');
const qr = texto => { const q = qrcode(0, 'M'); q.addData(texto); q.make(); return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true, alt: 'Código QR' }); };
const enlaceSala = codigo => `${base}?sala=${codigo}`;
const enlaceAyuda = codigo => `${base}?ayuda=${codigo}`;
const etiqueta = j => (j.disp ? `<small class="disp ${conectado(j.disp) ? 'on' : 'off'}">${aqui.has(j.id) ? 'En este móvil' : conectado(j.disp) ? 'En su móvil' : 'Sin conexión'}</small>` : '');

/* Rueda de reconocimiento: los sospechosos sobre la pared del kit. Con `tocar`, se pueden elegir. */
function rueda(ids, { tocar = false, sel = null, sellos = {}, nombres = false, yo = null } = {}) {
  const w = ids.length * 200 + 80;
  return `<div class="rueda${tocar ? ' toca' : ''}${sel ? ' hay' : ''}"><div class="rueda-f">
  <svg class="rueda-p" viewBox="0 0 ${w} 470" aria-hidden="true">${A.pared(w)}</svg>
  ${ids.map(id => {
    const fig = A.figura(J(id).avatar, { nombre: J(id).nombre, sello: sellos[id] });
    const nm = id === yo ? '<span class="sus-n">Tú</span>' : nombres ? `<span class="sus-n">${nombre(id)}</span>` : '';
    return tocar && id !== yo
      ? `<button class="sus${sel === id ? ' sel' : ''}" data-a="elegir" data-id="${id}" aria-pressed="${sel === id}" aria-label="${nombre(id)}">${fig}${nm}</button>`
      : `<div class="sus${id === yo ? ' yo' : ''}">${fig}${nm}</div>`;
  }).join('')}</div></div>`;
}
const SELLO_IMP = { t: 'IMPOSTOR' }, SELLO_INO = { t: 'INOCENTE', c: '#1f7a45' };

/* Quién falta (por ver su papel o por votar), y dónde lo hace. */
function listaFaltan(ids) {
  return `<ul class="faltan">${ids.map(id => {
    const j = J(id), fuera = j.disp && !conectado(j.disp) && !aqui.has(id);
    return `<li>${busto(id)}<span class="fila-n">${nombre(id)}</span>${j.disp ? etiqueta(j) : '<small class="disp">Este móvil</small>'}${fuera && manda() ? boton('aqui', 'Hacerlo aquí', 'sec peq', `data-id="${id}"`) : ''}</li>`;
  }).join('')}</ul>`;
}

/* ---------- Pantallas ---------- */
const P_ = {};

P_.inicio = () => {
  const ej = [
    { cara: 'cuadrada', piel: 2, ojos: 'entornados', boca: 'picara', pelo: 'tupe', colorPelo: 0, barba: 'manillar', extra: 'nada', cuerpo: 'fuerte', altura: 'alta', ropa: 'chaqueta', colorRopa: 1, pantalon: 1 },
    { cara: 'redonda', piel: 5, ojos: 'grandes', boca: 'sonrisa', pelo: 'afro', colorPelo: 1, barba: 'ninguna', extra: 'pendientes', cuerpo: 'delgado', altura: 'baja', ropa: 'rayas', colorRopa: 2, pantalon: 2 },
    { cara: 'ancha', piel: 1, ojos: 'normales', boca: 'seria', pelo: 'calvo', colorPelo: 4, barba: 'corta', extra: 'gafascuadradas', cuerpo: 'robusto', altura: 'media', ropa: 'sudadera', colorRopa: 0, pantalon: 0 },
  ];
  const hay = P.jugadores.length > 0 || !!P.ronda;
  return `<section class="portada">
   <div class="portada-r">${A.rueda(ej.map((a, i) => ({ a, num: [427, 440, 453][i], sello: i === 1 ? SELLO_IMP : null })), { paso: 170, margen: 50 })}</div>
   ${titulo('El Impostor', 'Todos sabéis la palabra secreta… menos uno. Decid una palabra cada uno, debatid y votad quién es el impostor.')}
   <div class="pila">
    ${hay ? boton('continuar', 'Continuar partida') + boton('nueva', 'Nueva partida', 'sec') : boton('nueva', 'Nueva partida')}
    ${boton('ir:unirse', 'Unirme a una partida', 'sec')}
    ${boton('serAyuda', 'Usar como pantalla de ayuda', 'sec')}
   </div>
   <div class="pila pila-2">${boton('ir:stats', 'Estadísticas', 'sec peq')}${boton('ir:ayuda', 'Cómo se juega', 'sec peq')}</div>
   <p class="nota">De 3 a ${MAX_JUGADORES} jugadores: con un solo móvil que se va pasando, o con un móvil cada uno.</p>
  </section>`;
};

const pasos = (k, v, min, max, lab, a = 'paso') => `<div class="pasos"><button data-a="${a}" data-k="${k}" data-d="-1" aria-label="${lab} menos" ${v <= min ? 'disabled' : ''}>−</button><b class="num">${v}</b><button data-a="${a}" data-k="${k}" data-d="1" aria-label="${lab} más" ${v >= max ? 'disabled' : ''}>+</button></div>`;
const interruptor = (k, v, t, sub, a = 'intr') => `<button class="intr" data-a="${a}" data-k="${k}" role="switch" aria-checked="${v}"><span><b>${t}</b><small>${sub}</small></span><i></i></button>`;
/* Volumen de efectos o música (0–100). Con 0 queda apagado. Se maneja en el listener de 'input' de abajo. */
const pctVol = v => v ? `${v} %` : 'Apagado';
const deslizador = (k, t) => { const v = Math.round(S.ajustes[k] * 100); return `<label class="vol"><span><b>${t}</b><output>${pctVol(v)}</output></span><input type="range" min="0" max="100" step="5" value="${v}" data-vol="${k}" style="--v:${v}%"></label>`; };
const controlesSonido = (musica = true) => deslizador('efectos', 'Efectos de sonido') + (musica ? deslizador('musica', 'Música') : '');

/* Nueva partida: cuántos juegan en este móvil y si se conectan otros móviles o una pantalla. */
P_.modo = () => {
  const m = V.modo, falta = !m.otros && m.n < R.MIN_JUGADORES;
  return `${titulo('Nueva partida', '¿Cómo vais a jugar?')}
  <div class="tarj">
   <div class="fila-aj"><span><b>Jugadores en este móvil</b><small>Se lo van pasando para ver su ficha y votar.</small></span>${pasos('n', m.n, 1, MAX_JUGADORES, 'Jugadores en este móvil', 'pasoModo')}</div>
   ${interruptor('otros', m.otros, 'Más jugadores con su propio móvil', 'Se unen con un QR o un código. Cada móvil puede llevar a uno o a varios.', 'intrModo')}
   ${interruptor('ayuda', m.ayuda, 'Pantalla de ayuda', 'Otro móvil, una tablet o un ordenador enseña la partida a todos, con música y sonidos.', 'intrModo')}
  </div>
  ${falta ? `<p class="nota">Con un solo móvil hacen falta al menos ${R.MIN_JUGADORES} jugadores.</p>` : ''}
  ${barra(boton('volver', 'Cancelar', 'sec'), boton('crearPartida', 'Siguiente', 'pri', falta ? 'disabled' : ''))}`;
};

/* Conexiones del anfitrión: el QR para los móviles y la pantalla de ayuda. */
function bloqueOtros() {
  const c = P.sala.codigo;
  if (!P.sala.otros) return boton('activar:otros', '+ Jugadores con su propio móvil', 'sec ancho');
  const est = HOST.estado();
  const aviso = est === 'ocupada' ? 'La sala está ocupada (¿la partida abierta en otra pestaña?). Reintentando…' : est === 'lista' ? 'Lista: ya se pueden unir.' : est === 'sin-servidor' ? 'Sin conexión a internet. Reintentando…' : 'Abriendo la sala…';
  const remotos = P.jugadores.some(j => j.disp);
  return `<div class="tarj conectar"><h3 class="et">Con su propio móvil</h3>
   <div class="qr-c"><div class="qr">${qr(enlaceSala(c))}</div>
   <p class="codigo-g"><small>Código</small><b>${c}</b></p></div>
   <p class="nota">Escanead el QR con la cámara, o abrid El Impostor y tocad «Unirme a una partida». <b>${aviso}</b></p>
   ${remotos || E.enCurso(P) ? '' : boton('desactivar:otros', 'No usar otros móviles', 'sec peq')}</div>`;
}
function bloqueAyuda() {
  if (!P.sala.ayuda) return boton('activar:ayuda', '+ Pantalla de ayuda', 'sec ancho');
  if (HOST.hayAyuda()) return `<div class="tarj conectar"><h3 class="et">Pantalla de ayuda</h3><p class="ok-t">Conectada. Ahí se ve la partida, sin secretos.</p>${boton('quitarAyuda', 'Quitar la pantalla de ayuda', 'sec peq')}</div>`;
  if (P.sala.ayudaCodigo) return `<div class="tarj conectar"><h3 class="et">Pantalla de ayuda</h3><p class="nota">Conectando con la pantalla <b>${P.sala.ayudaCodigo}</b>… Tiene que estar abierta en «Usar como pantalla de ayuda».</p>${boton('quitarAyuda', 'Cancelar', 'sec peq')}</div>`;
  return `<div class="tarj conectar"><h3 class="et">Pantalla de ayuda</h3>
   <p class="nota">En la otra pantalla, abre El Impostor y toca «Usar como pantalla de ayuda». Después escanea su QR o escribe su código.</p>
   <div class="codigo-f"><label class="vh" for="codAyuda">Código de la pantalla de ayuda</label><input id="codAyuda" class="codigo-in" maxlength="7" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="CÓDIGO" value="${esc(V.codAyuda || '')}" enterkeyhint="go">${boton('conectarAyuda', 'Conectar', 'pri peq')}</div>
   ${boton('escanear:ayuda', 'Escanear su QR', 'sec ancho')}
   ${E.enCurso(P) ? '' : boton('desactivar:ayuda', 'Sin pantalla de ayuda', 'sec peq')}</div>`;
}

P_.jugadores = () => {
  const n = P.jugadores.length;
  return `${titulo('Los sospechosos', n > 1 ? 'Colocadlos como estáis sentados.' : 'Añade a quien juega en este móvil.')}
  ${mesa()}
  <h3 class="et">Fichas</h3>
  <ol class="lista">${P.jugadores.map(j => `<li>
   <button class="fila" data-a="editar" data-id="${j.id}">${busto(j.id)}<span class="fila-n">${esc(j.nombre)}</span>${etiqueta(j)}</button>
   <button class="ic x" data-a="quitar" data-id="${j.id}" aria-label="Quitar a ${esc(j.nombre)}">×</button></li>`).join('')}</ol>
  ${n < MAX_JUGADORES ? boton('nuevo', '+ Añadir sospechoso en este móvil', 'sec ancho') : ''}
  ${bloqueOtros()}${bloqueAyuda()}
  ${n < R.MIN_JUGADORES ? `<p class="nota">Hacen falta al menos ${R.MIN_JUGADORES} jugadores (faltan ${R.MIN_JUGADORES - n}).</p>` : ''}
  ${barra(boton('ir:ajustes', 'Siguiente: ajustes', 'pri', n < R.MIN_JUGADORES ? 'disabled' : ''))}`;
};

/* La mesa, como en Pili Pili: todos en círculo en el orden en que se sientan (en el sentido de
   las agujas del reloj). Se toca a uno y luego a otro para cambiarlos de sitio. */
function mesa() {
  const l = P.jugadores, n = l.length;
  if (n < 2) return '';
  const R = n > 6 ? 40 : 37, izq = P.ajustes.sentido === -1;
  const flecha = ang => `<path d="M${50 + R * Math.cos(ang)} ${50 + R * Math.sin(ang)}l-1 -6 6 2z" transform="rotate(${(ang + 0.9) * 180 / Math.PI} ${50 + R * Math.cos(ang)} ${50 + R * Math.sin(ang)})"/>`;
  return `<div class="mesa${izq ? ' izq' : ''}" role="group" aria-label="Orden de la mesa">
   <svg class="mesa-r" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="${R}" /><g${izq ? ' transform="translate(100 0) scale(-1 1)"' : ''}>${[-0.9, 2.24].map(flecha).join('')}</g></svg>
   <button class="mesa-c" data-a="sentido" aria-label="Cambiar el sentido de los turnos"><span class="mesa-f" aria-hidden="true">${izq ? '↺' : '↻'}</span><b>${izq ? 'Al revés de las agujas' : 'Como las agujas del reloj'}</b><small>Toca para cambiar</small></button>
   ${l.map((j, i) => { const a = (-90 + (i * 360) / n) * Math.PI / 180; return `<button class="silla${V.cambio === j.id ? ' on' : ''}" style="left:${(50 + R * Math.cos(a)).toFixed(2)}%;top:${(50 + R * Math.sin(a)).toFixed(2)}%" data-a="silla" data-id="${j.id}" aria-pressed="${V.cambio === j.id}" aria-label="${esc(j.nombre)}, sitio ${i + 1}">${busto(j.id)}<span class="nm">${esc(j.nombre)}</span></button>`; }).join('')}
  </div>
  <p class="nota mesa-n">${V.cambio ? `Ahora toca a quien se cambia con ${nombre(V.cambio)}` : 'Toca a dos para cambiarlos de sitio.'}</p>`;
}

/* Lo mismo, a mitad de partida (desde el menú). */
P_.conexiones = () => `${titulo('Móviles y pantalla de ayuda', E.enCurso(P) ? 'Quien se una ahora entra en la siguiente ronda. Si se cae un móvil, vuelve solo al abrir otra vez El Impostor.' : '')}
  ${bloqueOtros()}${bloqueAyuda()}
  ${P.jugadores.some(j => j.disp) ? `<h3 class="et">Jugadores en otros móviles</h3>${listaFaltan(P.jugadores.filter(j => j.disp).map(j => j.id))}` : ''}
  ${barra(boton('volver', 'Volver', 'sec'))}`;

/* Unirse a la partida de otro móvil. */
P_.unirse = () => `${titulo('Unirme a una partida', 'Pide el código a quien ha creado la partida, o escanea su QR.')}
  <div class="codigo-f"><label class="vh" for="codSala">Código de la partida</label><input id="codSala" class="codigo-in" maxlength="7" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="CÓDIGO" value="${esc(V.codSala || '')}" enterkeyhint="go"></div>
  ${boton('escanear:sala', 'Escanear el QR', 'sec ancho')}
  ${barra(boton('volver', 'Cancelar', 'sec'), boton('unirme', 'Unirme'))}`;

/* El invitado antes de cada ronda: sus fichas y quién hay en la partida. */
P_.mesa = () => {
  const est = INV.estado(), mias = G.jugadores, enCurso = E.enCurso(P);
  const txt = { conectando: 'Conectando con la partida…', conectado: INV.recibido() ? 'Conectado a la partida.' : 'Conectado. Esperando a la partida…', 'sin-anfitrion': `No encuentro la partida <b>${G.codigo}</b>. ¿Está abierto El Impostor en el móvil que la creó? Reintentando…`, fuera: 'Este móvil sigue en la partida desde otra pestaña. Puedes cerrar esta.', expulsado: INV.razon() === 'lleno' ? `La partida está llena (${MAX_JUGADORES} jugadores como mucho).` : INV.razon() === 'cerrada' ? 'Esa partida no admite otros móviles.' : INV.razon() === 'todos' ? 'Han salido todos los jugadores. Para volver, escanea el código nuevo de la partida.' : 'Te han sacado de la partida.' }[est] || (Sala.ayuda(est) ? `${Sala.ayuda(est).titulo}.` : '');
  if (!mias.length) return `${titulo('Unirme a la partida', `Código <b>${G.codigo}</b>. Primero, tu ficha de sospechoso.`)}
   ${barra(boton('salirPartida', 'Cancelar', 'sec'), boton('nuevoMio', 'Crear mi ficha'))}`;
  const otros = P.jugadores.filter(j => !mios().includes(j.id));
  return `${titulo(mias.length > 1 ? 'Jugáis en este móvil' : 'Juegas en este móvil', `<span class="conex-t ${est}">${txt}</span>`)}${Sala.ayudaHtml(est)}
  <ol class="lista">${mias.map(j => `<li><button class="fila" data-a="editarMio" data-k="${j.k}" ${enCurso ? 'disabled' : ''}><span class="busto">${A.cabeza(j.avatar)}</span><span class="fila-n">${esc(j.nombre)}</span></button>
   ${mias.length > 1 && !enCurso ? `<button class="ic x" data-a="quitarMio" data-k="${j.k}" aria-label="Quitar a ${esc(j.nombre)}">×</button>` : ''}</li>`).join('')}</ol>
  ${!enCurso && mias.length < MAX_JUGADORES ? boton('nuevoMio', '+ Otro jugador en este móvil', 'sec ancho') : ''}
  ${INV.espera() ? '<p class="nota"><b>La ronda ya ha empezado: entraréis en la siguiente.</b></p>' : ''}
  ${INV.recibido() && otros.length ? `<h3 class="et">En la partida</h3><ul class="faltan">${otros.map(j => `<li>${busto(j.id)}<span class="fila-n">${esc(j.nombre)}</span>${etiqueta(j)}</li>`).join('')}</ul>` : ''}
  <p class="nota">Cuando estéis todos, quien creó la partida empieza la ronda.</p>
  ${est === 'expulsado' ? barra(boton('salirPartida', 'Salir', 'sec'), INV.razon() === 'todos' ? boton('escanear:sala', 'Escanear el QR') : boton('volverAEntrar', 'Volver a entrar')) : barra(boton('salirPartida', 'Salir de la partida', 'sec'))}`;
};

/* Pantalla de ayuda: todas sus pantallas están en js/tele.js. */
const TELE = ImpostorTele.crear({ A, E, ST, esc, plural, qr, conectado });
ImpostorTele.vertical.addListener(() => { if (MODO === 'ayuda') pintar(); });
const VER_RESULTADO = 10000;
let finDesde = null, pasarAClas = null;
function pantallaTele(p) {
  const k = p === 'revelacion' || p === 'oportunidad' ? `${p}-${r().n}-${r().acusaciones.length}` : null;
  // Redoble una vez por resultado. Tras una votación, el de la oportunidad ya ha sonado.
  if (k && V.revelado !== k) { V.revelado = k; if (p === 'revelacion' || E.ultima(r()).adivina) V.animar = true; }
  const sala = AYU.sala();
  // Al acabar la ronda, el resultado y, sin tocar nada, la clasificación hasta que empiece la siguiente.
  clearTimeout(pasarAClas);
  if (p !== 'fin') finDesde = null;
  else if (E.competitivo(P)) {
    finDesde ??= ahora();
    const falta = finDesde + VER_RESULTADO - ahora();
    if (falta <= 0) p = 'clasificacion'; else pasarAClas = setTimeout(pintar, falta);
  }
  return TELE[p](P, { sala, codigo: AY?.codigo, enlace: p === 'ayudaEspera' ? enlaceAyuda(AY.codigo) : enlaceSala(sala?.codigo), estado: AYU.estado(), animar: !!V.animar });
}

/* Ficha de entrada: el editor de avatar. */
const PESTANAS = { cara: 'Cara', pelo: 'Pelo', barba: 'Barba', extra: 'Extras', cuerpo: 'Cuerpo', ropa: 'Ropa' };
const NOM = A.NOMBRES;
P_.ficha = () => {
  const f = V.ficha, a = f.a;
  const miniaturas = (k, t) => `<h3 class="et">${t}</h3><div class="mini">${A.CAT[k].map(v => `<button data-a="pieza" data-k="${k}" data-v="${v}" aria-pressed="${a[k] === v}">${A.cabeza({ ...a, [k]: v })}<small>${esc(NOM[v])}</small></button>`).join('')}</div>`;
  const colores = (k, t, l) => `<h3 class="et">${t}</h3><div class="col">${l.map((c, i) => `<button data-a="pieza" data-k="${k}" data-v="${i}" aria-pressed="${a[k] === i}" aria-label="${t} ${i + 1}" style="--c:${Array.isArray(c) ? c[0] : c}"></button>`).join('')}</div>`;
  const chips = (k, t) => `<h3 class="et">${t}</h3><div class="chips">${A.CAT[k].map(v => `<button data-a="pieza" data-k="${k}" data-v="${v}" aria-pressed="${a[k] === v}">${esc(NOM[v])}</button>`).join('')}</div>`;
  const PANEL = {
    cara: () => miniaturas('cara', 'Forma') + colores('piel', 'Piel', A.PIEL) + miniaturas('ojos', 'Ojos') + miniaturas('boca', 'Boca'),
    pelo: () => miniaturas('pelo', 'Peinado') + colores('colorPelo', 'Color del pelo', A.PELO_C),
    barba: () => miniaturas('barba', 'Barba y bigote'),
    extra: () => miniaturas('extra', 'Gafas, gorros y más'),
    cuerpo: () => `<h3 class="et">Tipo de cuerpo</h3><div class="mini alto">${A.CAT.cuerpo.map(v => `<button data-a="pieza" data-k="cuerpo" data-v="${v}" aria-pressed="${a.cuerpo === v}">${A.figura({ ...a, cuerpo: v, altura: 'media' }, { num: '' })}<small>${esc(NOM[v])}</small></button>`).join('')}</div>` + chips('altura', 'Altura'),
    ropa: () => miniaturas('ropa', 'Prenda') + colores('colorRopa', 'Color de la ropa', A.ROPA_C) + colores('pantalon', 'Pantalón', A.PANT_C),
  };
  const nuevo = f.id == null && f.k == null;
  return `<div class="ficha">
  ${V.cadena > 1 ? `<p class="chip-l">Faltan ${V.cadena} fichas</p>` : ''}
  <div class="ficha-v pared">${A.figura(a, { recorte: 1, fondo: 1, palabra: (f.nombre || '?').toUpperCase(), cat: `SOSPECHOSO Nº ${f.n}` })}</div>
  <div class="ficha-nm"><label class="vh" for="nm">Nombre</label><input id="nm" maxlength="12" value="${esc(f.nombre)}" placeholder="Nombre" autocomplete="off" enterkeyhint="done">${boton('azar', 'Al azar', 'sec peq')}</div>
  <div class="pest" role="tablist">${Object.entries(PESTANAS).map(([t, l]) => `<button role="tab" data-a="pest" data-t="${t}" aria-selected="${f.tab === t}">${l}</button>`).join('')}</div>
  <div class="panel" role="tabpanel">${PANEL[f.tab]()}</div>
  ${barra(boton('cancelarFicha', 'Cancelar', 'sec'), boton('guardarFicha', nuevo ? 'Entrar en la rueda' : 'Guardar ficha'))}</div>`;
};

const ADIVINAR = {
  pillado: ['Si le pillan', 'Si le acusáis, tiene una última oportunidad: si dice la palabra, gana él.'],
  turno: ['En su turno', 'En su turno puede decir que es el impostor y decir la palabra en vez de una pista. Si acierta, gana; si falla, pierde.'],
  siempre: ['En cualquier momento', 'Durante las palabras o el debate puede decir que es el impostor y decir la palabra. Si acierta, gana; si falla, pierde.'],
  nunca: ['Nunca', 'Si le pillan, pierde. No hay última oportunidad.'],
};
const TXT_PUNTOS = (({ voto, inocentes, aguanta, sinVotos, impostor }) => `Votar a un impostor, ${voto}. Ganar como inocente, ${inocentes}. De impostor: ganar, ${impostor}; que no te acusen en una votación, ${aguanta}; y que además nadie te vote, ${sinVotos} más.`)(ST.PUNTOS);
const TXT_T = s => (s ? (s < 60 ? `${s} s` : `${s / 60} min`) : 'Sin límite');
P_.ajustes = () => {
  const a = P.ajustes, n = P.jugadores.length;
  const tiempos = (k, t) => `<h3 class="et">${t}</h3><div class="chips">${E.OPCIONES_TIEMPO[k].map(s => `<button data-a="tiempo" data-k="${k}" data-v="${s}" aria-pressed="${a[k] === s}">${TXT_T(s)}</button>`).join('')}</div>`;
  return `${titulo('Ajustes', `${n} jugadores.`)}
  <div class="tarj"><div class="fila-aj"><span><b>Impostores</b><small>Con más de uno se juega por eliminación.</small></span>${pasos('impostores', Math.min(a.impostores, R.maxImpostores(n)), 1, R.maxImpostores(n), 'Impostores')}</div>
  <div class="fila-aj"><span><b>Vueltas de palabras</b><small>Antes de debatir y votar.</small></span>${pasos('vueltas', a.vueltas, 1, 3, 'Vueltas')}</div>
  ${interruptor('competitivo', E.competitivo(P), 'Modo competitivo', 'Cada ronda suma puntos y la clasificación sale al acabar.')}
  ${interruptor('turnos', a.turnos !== false, 'Pasar el turno con «Hecho»', 'Cada uno toca «Hecho» al decir su palabra. Si lo quitas, decís la palabra en orden y pasáis al debate.')}
  ${interruptor('pista', a.pista, 'Pista para el impostor', 'Una palabra que le orienta un poco.')}
  ${interruptor('categoria', a.categoria !== false, 'Categoría para el impostor', 'Sabe de qué tema es la palabra.')}
  ${interruptor('seguir', a.seguir !== false, 'Seguir si acusáis a un inocente', 'Sale de la rueda y otra vuelta con la misma palabra. Si no, gana el impostor.')}</div>
  ${E.competitivo(P) ? `<p class="nota"><b>Puntos.</b> ${TXT_PUNTOS}</p>` : ''}
  <h3 class="et">Cuándo puede adivinar la palabra el impostor</h3>
  <div class="chips">${Object.entries(ADIVINAR).map(([v, [l]]) => `<button data-a="adivinarModo" data-v="${v}" aria-pressed="${E.cuando(a) === v}">${l}</button>`).join('')}</div>
  <p class="nota">${ADIVINAR[E.cuando(a)][1]}</p>
  ${tiempos('tiempoPalabra', 'Tiempo por turno de palabra')}${tiempos('tiempoDebate', 'Tiempo de debate')}${tiempos('tiempoVoto', 'Tiempo para votar')}
  <h3 class="et">Categorías</h3><div class="chips">${CATS.map(c => `<button data-a="cat" data-v="${c}" aria-pressed="${a.categorias.includes(c)}">${catNombre(c)}</button>`).join('')}</div>
  <h3 class="et">Sonido</h3><div class="tarj sonido">${controlesSonido(suenaAqui())}</div>
  ${barra(boton('ir:jugadores', 'Jugadores', 'sec'), boton('empezar', 'Empezar ronda'))}`;
};

/* Reparto: cada móvil enseña el papel de sus jugadores. Si en un móvil juegan varios, se lo
   pasan; cada uno mantiene pulsado para ver su papel. */
P_.reparto = () => {
  const ro = r(), mis = mios().filter(x => !ro.vistos.includes(x)), id = mis[0];
  const n = ro.vistos.length, tot = P.jugadores.length;
  if (!id) {
    const faltan = P.jugadores.map(j => j.id).filter(x => !ro.vistos.includes(x));
    return `${titulo('Cada uno mira su ficha', `${n} de ${tot} ya lo han visto. Que no mire nadie el de otro.`)}
     ${faltan.length ? `<h3 class="et">Faltan</h3>${listaFaltan(faltan)}` : ''}`;
  }
  const j = J(id);
  if (V.quien !== id) V = { p: null, quien: id, ver: mios().length === 1, mirado: false };
  if (!V.ver) return `${titulo(`Pásale el móvil a ${esc(j.nombre)}`, `${n} de ${tot} han visto su ficha. Que no mire nadie más.`)}
   <div class="centro">${busto(id, 'grande')}</div>
   ${barra(boton('soy', `Soy ${esc(j.nombre)}`))}`;
  const pa = papelDe(id);
  if (!pa) return `${titulo(`${esc(j.nombre)}, tu ficha`, 'Recibiendo tu ficha…')}<div class="centro">${busto(id, 'grande')}</div>`;
  const imp = pa.impostor, cat = pa.categoria ? fuente.nombre(pa.categoria) : null;
  // La palabra en grande y, si hay categoría, en una línea encima. El impostor: «Eres el impostor».
  const extra = imp ? [pa.pista ? `Pista: <b>${esc(pa.pista)}</b>` : '', pa.varios ? 'Hay más impostores, pero no sabes quiénes.' : ''].filter(Boolean) : [];
  const papel = `${cat ? `<p class="papel-c">${esc(cat)}</p>` : ''}${imp ? '<p class="papel-t imp">Eres el impostor</p>' : `<p class="papel-t">${esc(pa.palabra)}</p>`}${extra.length ? `<p class="papel-s">${extra.join('<br>')}</p>` : ''}`;
  const sig = mis.find(x => x !== id);
  return `${titulo(`${esc(j.nombre)}, tu ficha`, 'Mantén pulsado para verla. Al soltar se tapa.')}
  <div class="papel" data-hold tabindex="0" role="button" aria-label="Mantén pulsado para ver tu ficha">
   <div class="papel-tapa"><span>Mantén pulsado</span></div>
   <div class="papel-ver"><div class="pared ficha-poli">${A.figura(j.avatar, { recorte: 1, fondo: 1, palabra: imp ? '???' : pa.palabra.toUpperCase(), cat: (cat || j.nombre).toUpperCase() })}</div>${papel}</div>
  </div>
  ${barra(boton('visto', 'Ya lo he visto', 'pri', V.mirado ? '' : 'disabled'))}
  <p class="nota" id="sigue">${sig ? `Después, pásale el móvil a ${nombre(sig)}.` : n + 1 < tot ? 'Cuando lo hayáis visto todos, empiezan las palabras.' : 'Eres el último: después empiezan las palabras.'}</p>`;
};

P_.palabras = () => {
  if (P.ajustes.turnos === false) return palabrasSinTurnos();
  const ro = r(), id = ro.orden[ro.turno], mio = esMio(id) && MODO === 'invitado';
  const vueltas = P.ajustes.vueltas;
  const sub = mio ? 'Di en voz alta una palabra relacionada y toca «Hecho».' : ro.turno === 0 && ro.vuelta === 1 ? `Empieza ${nombre(id)}, elegido al azar. Seguid el orden de la mesa.` : 'Di en voz alta una palabra relacionada. Sin repetir.';
  const puedo = manda() || esMio(id);
  return `${titulo(mio ? `Te toca, ${nombre(id)}` : `Le toca a ${nombre(id)}`, sub)}
  ${vueltas > 1 ? `<p class="chip-l">Vuelta ${ro.vuelta} de ${vueltas}</p>` : ''}
  <div class="centro">${busto(id, 'grande turno')}</div>
  ${ro.finFase ? '<div id="tmp"></div>' : ''}
  <ol class="orden">${ro.orden.map((x, i) => `<li class="${i < ro.turno ? 'ya' : i === ro.turno ? 'ahora' : ''}">${busto(x)}<span>${nombre(x)}</span></li>`).join('')}</ol>
  ${puedo ? barra(botonAdivinar(), boton('hecho', ro.turno + 1 < ro.orden.length || ro.vuelta < vueltas ? 'Hecho, siguiente' : 'Hecho, a debatir')) : botonAdivinar() ? barra(botonAdivinar()) : ''}`;
};

/* Sin turnos: cada uno dice su palabra en el orden de la mesa sin tocar nada; al acabar, a debatir. */
function palabrasSinTurnos() {
  const ro = r(), v = P.ajustes.vueltas;
  return `${titulo('Decid vuestra palabra', `En este orden${v > 1 ? `, ${v} vueltas` : ''}. Empieza ${nombre(ro.orden[0])}. Sin repetir.`)}
  <ol class="orden lista-o">${ro.orden.map(x => `<li>${busto(x)}<span>${nombre(x)}</span></li>`).join('')}</ol>
  ${manda() ? barra(botonAdivinar(), boton('hecho', 'A debatir')) : `${botonAdivinar() ? barra(botonAdivinar()) : ''}<p class="nota">Cuando acabéis, se pasa al debate.</p>`}`;
}

/* «Adivinar la palabra»: quien diga que es el impostor y la diga. Sale para todos los que
   pueden, sean impostores o no, para no delatar a nadie. */
const candidatosAdivinar = () => (manda() ? E.vivos(P) : mios()).filter(id => E.puedeAdivinar(P, id));
const botonAdivinar = () => (candidatosAdivinar().length ? boton('adivinar', 'Adivinar', 'sec') : '');
P_.quien = () => {
  const c = candidatosAdivinar();
  if (!c.length) return `${titulo('Ya no se puede adivinar')}${barra(boton('volver', 'Volver', 'sec'))}`;
  if (!c.includes(V.sel)) V.sel = c.length === 1 ? c[0] : null;
  return `${titulo('Adivinar la palabra', 'Quien lo intente dice que es el impostor y dice la palabra en voz alta. Si acierta, gana; si falla, pierde. Si no era el impostor, sale de la rueda.')}
  ${c.length > 1 ? rueda(c, { tocar: true, sel: V.sel }) : `<div class="centro">${busto(c[0], 'grande')}</div>`}
  ${barra(boton('volver', 'Cancelar', 'sec'), boton('confirmarAdivinar', V.sel ? `${nombre(V.sel)} va a adivinar` : 'Elige quién', 'pri', V.sel ? '' : 'disabled'))}`;
};

P_.debate = () => `${titulo('Debate', '¿Quién no sabía de qué hablaba? Discutidlo en voz alta.')}
  ${r().finFase ? '<div id="tmp"></div>' : ''}
  ${rueda(E.vivos(P))}
  ${manda() ? barra(botonAdivinar(), boton('aVotar', 'A votar')) : `${botonAdivinar() ? barra(botonAdivinar()) : ''}<p class="nota">Cuando acabe el debate, votarás aquí, en tu móvil.</p>`}`;

/* Votación: cada móvil vota por sus jugadores, en secreto. Si en uno juegan varios, se lo pasan. */
P_.votacion = () => {
  const ro = r(), vivos = E.vivos(P), pend = vivos.filter(x => !(x in ro.votos)), hechos = vivos.length - pend.length, tot = vivos.length;
  const tmp = ro.finFase ? '<div id="tmp"></div>' : '';
  const misPend = mios().filter(x => pend.includes(x)), v = misPend[0];
  if (!v) {
    if (!pend.length) return `${titulo('Ya han votado todos', manda() ? 'Dejad el móvil donde lo veáis todos.' : 'Ahora se revela quién es el más votado.')}${tmp}
     <div class="centro">${rueda(vivos)}</div>${manda() ? barra(boton('revelar', 'Revelar')) : ''}`;
    return `${titulo('Votando…', `${hechos} de ${tot} han votado. Nadie verá a quién.`)}${tmp}
     <h3 class="et">Faltan</h3>${listaFaltan(pend)}
     ${manda() ? barra(boton('revelar', 'Revelar sin esperar', 'sec')) : ''}`;
  }
  if (V.votante !== v) V = { p: null, votante: v, elegir: mios().filter(x => vivos.includes(x)).length === 1, sel: null };
  if (!V.elegir) return `${titulo(`Pásale el móvil a ${nombre(v)}`, `${hechos} de ${tot} han votado. El voto es secreto.`)}${tmp}
   <div class="centro">${busto(v, 'grande')}</div>${barra(boton('voyAVotar', `Soy ${nombre(v)}, voy a votar`))}`;
  return `${titulo('¿Quién es?', `${nombre(v)}, toca al sospechoso. Nadie más lo verá.`)}${tmp}
  ${rueda(vivos, { tocar: true, sel: V.sel, yo: v })}
  <p class="nota">Desliza para ver a todos.</p>
  ${barra(boton('votar:paso', 'Paso', 'sec'), boton('votar', V.sel ? `Acusar a ${nombre(V.sel)}` : 'Elige a alguien', 'pri', V.sel ? '' : 'disabled'))}`;
};

const listaVotos = votos => `<details class="votos"><summary>Quién votó a quién</summary><ul>${Object.entries(votos).map(([a, b]) => `<li><b>${nombre(a)}</b> → ${b ? nombre(b) : '<i>pasó</i>'}</li>`).join('')}</ul></details>`;
const esperaAnfitrion = () => (manda() ? '' : `<p class="nota">Quien creó la partida sigue desde su móvil.</p>`);
P_.revelacion = () => {
  const ro = r(), u = E.ultima(ro), k = `${ro.n}-${ro.acusaciones.length}`;
  const nuevo = V.revelado !== k;
  if (nuevo) { V.revelado = k; V.animar = true; }
  if (u.empate) return `<div class="rev${V.animar ? ' rev-espera' : ''}" data-sello="no">
   ${titulo('¡Empate!', 'Nadie queda acusado. Con empate gana el impostor.')}
   <p class="rev-redoble" aria-hidden="true">Y el más votado es…</p>
   ${listaVotos(u.votos)}${manda() ? barra(boton('seguir', 'Ver quién era')) : esperaAnfitrion()}</div>`;
  const imp = u.eraImpostor;
  const sig = u.resultado === 'oportunidad' ? 'Última oportunidad' : u.resultado === 'sigue' ? 'Seguir jugando' : 'Ver el resultado';
  const quedan = u.resultado === 'sigue' ? `<p class="sub">${imp ? 'Pero aún quedan impostores en la rueda.' : 'Los impostores siguen en la rueda.'} Otra vuelta con los que quedan.</p>` : '';
  return `<div class="rev${V.animar ? ' rev-espera' : ''}">
   ${titulo(`${nombre(u.acusado)} ${imp ? 'era el impostor' : 'era inocente'}`, u.adivina ? 'Dijo que era el impostor, pero no.' : `El más votado, con ${u.conteo[u.acusado]} ${plural(u.conteo[u.acusado], 'voto', 'votos')}.`)}
   <div class="rev-p pared">${A.figura(J(u.acusado).avatar, { nombre: J(u.acusado).nombre, fondo: 1, sello: imp ? SELLO_IMP : SELLO_INO })}</div>
   <p class="rev-redoble" aria-hidden="true">${u.adivina ? '¿Era el impostor…?' : 'Y el más votado es…'}</p>
   ${quedan}${u.adivina ? '' : listaVotos(u.votos)}
   ${manda() ? barra(boton('seguir', sig)) : esperaAnfitrion()}</div>`;
};

P_.oportunidad = () => {
  const ro = r(), u = E.ultima(ro), id = u.acusado, k = `op-${ro.n}-${ro.acusaciones.length}`;
  // Si se ha descubierto él mismo, no ha habido revelación: el redoble suena aquí.
  if (V.revelado !== k) { V.revelado = k; if (u.adivina) V.animar = true; }
  const abajo = !manda() ? `<p class="nota">La mesa decide si ha acertado.</p>`
    : V.mostrar ? `<div class="rev${V.animar ? ' rev-espera' : ''}" data-sello="no"><p class="rev-redoble" aria-hidden="true">La palabra era…</p><p class="palabra">${esc(ro.palabra)}</p><p class="sub centro-t">¿Ha acertado?</p>${barra(boton('acierto:no', 'Ha fallado', 'sec'), boton('acierto:si', 'Ha acertado'))}</div>`
      : barra(boton('mostrar', 'Ya lo ha dicho: enseñar la palabra'));
  if (V.animar && u.adivina && !V.mostrar) return `<div class="rev rev-espera" data-sello="no" data-repintar="1">${titulo(`${nombre(id)} es el impostor`, '')}<p class="rev-redoble" aria-hidden="true">¿Es el impostor…?</p><div class="centro">${busto(id, 'grande')}</div>${abajo}</div>`;
  const t = u.adivina ? titulo(`${nombre(id)} es el impostor`, 'Lo ha confesado. Que diga en voz alta la palabra: si acierta, gana; si falla, pierde.')
    : titulo(`${nombre(id)}, última oportunidad`, 'Di en voz alta cuál crees que era la palabra. Si aciertas, ganas tú.');
  return `${t}
  <div class="centro">${busto(id, 'grande')}</div>${abajo}`;
};

P_.fin = () => {
  const ro = r(), gImp = ro.ganador === 'impostores', varios = ro.impostores.length > 1;
  const sellos = Object.fromEntries(ro.impostores.map(id => [id, SELLO_IMP]));
  const quien = ro.impostores.map(nombre).join(' y ');
  const u = E.ultima(ro);
  const motivo = u?.adivina && u.eraImpostor && !u.acerto ? `${nombre(u.acusado)} dijo que era el impostor y falló la palabra.` : ro.acerto ? `${nombre(ro.acerto)} ha adivinado la palabra.` : gImp ? (E.ultima(ro)?.empate ? 'Ha habido empate en la votación.' : `${plural(ro.impostores.length, 'El impostor era', 'Los impostores eran')} ${quien}.`) : `${plural(ro.impostores.length, 'El impostor era', 'Los impostores eran')} ${quien}.`;
  const botones = manda()
    ? `${barra(boton('ir:stats', 'Estadísticas', 'sec'), boton('empezar', 'Otra ronda'))}${boton('ir:jugadores', 'Cambiar jugadores o ajustes', 'sec ancho')}`
    : `<p class="nota">Esperando a que empiece otra ronda.</p>${barra(boton('ir:stats', 'Estadísticas', 'sec'))}`;
  return `<p class="chip-l">Ronda ${ro.n}</p>
  <h1 class="tit veredicto">${gImp ? (varios ? 'Ganan los <em>impostores</em>' : 'Gana el <em>impostor</em>') : 'Ganan los <em>inocentes</em>'}</h1>
  <p class="sub">${motivo}</p>
  <div class="res-p"><span>La palabra era</span><b>${esc(ro.palabra)}</b><span>${catNombre(ro.categoria)} · pista: ${esc(ro.pista)}</span></div>
  ${rueda(P.jugadores.map(j => j.id), { sellos })}
  ${clasPuntos()}
  ${botones}`;
};

/* Clasificación del modo competitivo, en el móvil. */
function clasPuntos() {
  if (!E.competitivo(P) || !P.historial.length) return '';
  return `<h3 class="et">Clasificación</h3><ol class="rank puntos">${ST.clasificar(P.historial, P.jugadores).map(j => `<li class="${j.puesto === 1 ? 'uno' : ''}"><i>${j.puesto}</i>${busto(j.id)}<span>${esc(j.nombre)}<small>${j.impostor ? `Impostor ${j.impostor} ${plural(j.impostor, 'vez', 'veces')}, ganó ${j.ganaImpostor}` : 'Aún no ha sido impostor'}</small></span>${j.ultima ? `<em>+${j.ultima}</em>` : ''}<b class="num">${j.puntos}</b></li>`).join('')}</ol>`;
}
const RANK = [['impostor', 'Más veces impostor', 'veces'], ['ganaImpostor', 'Más victorias como impostor', 'victorias'], ['ganaInocente', 'Más victorias como inocente', 'victorias'], ['votosAcertados', 'Más votos acertados', 'votos'], ['palabrasAcertadas', 'Más palabras acertadas en la última oportunidad', 'aciertos']];
function clasificaciones(hist) {
  const s = ST.calcular(hist, { porId: !V.hist });
  if (!s.rondas) return '<p class="nota">Aún no hay rondas terminadas.</p>';
  return `<div class="cifras"><div><b class="num">${s.rondas}</b><span>${plural(s.rondas, 'ronda', 'rondas')}</span></div><div><b class="num">${s.impostores || 0}</b><span>ganan impostores</span></div><div><b class="num">${s.inocentes || 0}</b><span>ganan inocentes</span></div></div>
  <div class="ranks">${RANK.map(([k, t]) => `<div><h3 class="et">${t}</h3>${s.rankings[k].length ? `<ol class="rank">${s.rankings[k].map(j => `<li><span>${esc(j.nombre)}</span><b class="num">${j[k]}</b></li>`).join('')}</ol>` : '<p class="nota">Nadie todavía.</p>'}</div>`).join('')}</div>`;
}
P_.stats = () => {
  const hist = V.hist ? HIST.load() || [] : P.historial, s = ST.calcular(hist);
  return `${titulo('Estadísticas')}
  <div class="pest pest-s" role="tablist">${[['', 'Esta partida'], ['1', 'Todas en este móvil']].map(([v, l]) => `<button role="tab" data-a="hist" data-v="${v}" aria-selected="${!!V.hist === !!v}">${l}</button>`).join('')}</div>
  ${V.hist ? '' : clasPuntos()}
  ${clasificaciones(hist)}
  ${V.hist && s.rondas ? boton('borrarHist', V.borrar ? '¿Seguro? Toca otra vez para borrar' : 'Borrar el histórico de este móvil', 'sec ancho peligro') : ''}
  ${barra(boton('volver', 'Volver', 'sec'))}`;
};

P_.ayuda = () => `${titulo('Cómo se juega')}
  <div class="texto">
  <p>Todos reciben la misma <b>palabra secreta</b> menos el <b>impostor</b>, que solo sabe la categoría (y una pista, si está activada). Nadie sabe quién es.</p>
  <ol>
   <li><b>Reparto.</b> Cada uno mantiene pulsado para ver su ficha, en su móvil o pasándose uno.</li>
   <li><b>Palabras.</b> Por turnos, en el sentido de la mesa, cada uno dice en voz alta una palabra relacionada con la secreta, sin repetir. Quien empieza sale al azar entre todos, impostor incluido.</li>
   <li><b>Debate.</b> Discutid quién parece no saber de qué va la cosa.</li>
   <li><b>Votación.</b> Votad en secreto. El más votado queda acusado.</li>
  </ol>
  <p>Si el acusado es el impostor, ganan los inocentes. Si es inocente, sale de la rueda y se sigue con <b>la misma palabra</b> hasta que caen todos los impostores (ganan los inocentes) o quedan tantos impostores como inocentes (ganan ellos). Con <b>empate</b> gana el impostor.</p>
  <p>El impostor puede ganar <b>adivinando la palabra</b>. Según los ajustes: solo cuando le pillan (su última oportunidad), en su turno, en cualquier momento de las palabras o el debate, o nunca. Si se descubre él mismo y falla, pierde.</p>
  <h3 class="et">Modo competitivo</h3>
  <p>Cada ronda suma puntos. ${TXT_PUNTOS} Se puede quitar en los ajustes.</p>
  <h3 class="et">Con varios móviles</h3>
  <p>Quien crea la partida elige cuántos juegan en su móvil y si se unen otros. Cada móvil se une con el QR o el código de la partida y puede llevar a uno o a varios jugadores. Si se cae la conexión o se recarga, vuelve solo.</p>
  <p>La <b>pantalla de ayuda</b> (otro móvil, una tablet o un ordenador) enseña a todos el turno, el tiempo, quién falta por votar y el resultado, con la música. Nunca enseña la palabra ni quién es el impostor.</p>
  </div>${barra(boton('volver', 'Volver', 'sec'))}`;

/* ---------- Pintar ---------- */
/* Las cuatro fases de la ronda arriba: las hechas, la de ahora y las que faltan. */
const FASES = ['reparto', 'palabras', 'debate', 'votacion'];
function barraFases(p) {
  const k = FASES.indexOf(p === 'quien' ? r()?.fase : p);
  if (k < 0 || !r()) return '';
  return `<div class="fases" role="img" aria-label="Fase ${k + 1} de 4">${FASES.map((_, i) => `<i class="${i < k ? 'ya' : i === k ? 'ahora' : ''}"></i>`).join('')}</div>`;
}
let reloj = null;
const MUSICA = { inicio: 'sala', modo: 'sala', jugadores: 'sala', conexiones: 'sala', unirse: 'sala', mesa: 'sala', ayudaEspera: null, ayudaSala: 'sala', ficha: 'sala', ajustes: 'sala', ayuda: 'sala', reparto: 'sala', palabras: 'palabras', debate: 'debate', votacion: 'votacion', revelacion: null, oportunidad: null, quien: null, fin: 'final', stats: 'final' };
/* Suena donde se ve la partida: en la pantalla de ayuda si la hay; si no, en el anfitrión. */
const suenaAqui = () => MODO === 'ayuda' || (MODO === 'anfitrion' && !HOST.ayudaSuena());
const musicaAqui = () => (suenaAqui() ? MUSICA[pantalla()] : null);
function pintar() {
  const p = pantalla();
  reloj?.parar(); reloj = null;
  const foco = document.activeElement?.id, val = foco && $(foco)?.value, x = document.querySelector('.rueda')?.scrollLeft;
  const app = $('app'), html = MODO === 'ayuda' && TELE[p] ? pantallaTele(p) : barraFases(p) + P_[p]();
  // La misma pantalla con algo distinto: solo se cambia eso. La ficha secreta, siempre nueva y tapada.
  if (document.body.dataset.p === p && !app.querySelector('[data-hold]') && !html.includes('data-hold')) SB.repintar(app, html);
  else app.innerHTML = html;
  document.body.dataset.p = p;
  if (foco && $(foco) && typeof val === 'string') { const el = $(foco); el.value = val; el.focus(); }
  const rr = document.querySelector('.rueda');
  if (rr && x) rr.scrollLeft = x;
  const enJuego = r() && !V.p && r().fase !== undefined && ['reparto', 'palabras', 'debate', 'votacion', 'revelacion', 'oportunidad', 'fin'].includes(p);
  $('cabChip').textContent = enJuego ? `Ronda ${r().n}` : '';
  $('cabChip').classList.toggle('hide', !enJuego);
  S.musica(musicaAqui());
  if (enJuego && r().finFase && $('tmp')) montarReloj();
  if ((p === 'revelacion' || p === 'oportunidad') && V.animar) animarRevelacion();
  if (p === 'reparto' && V.ver) montarPapel();
  pintarConex();
}

/* Aviso fijo cuando este móvil ha perdido la conexión con la partida. */
function pintarConex() {
  const el = $('conex');
  let t = '';
  if (MODO === 'invitado' && INV.recibido() && !['conectado', 'expulsado'].includes(INV.estado())) t = 'Sin conexión con la partida. Reconectando…';
  if (MODO === 'ayuda' && AYU.recibido() && AYU.estado() !== 'conectado') t = 'Sin conexión con la partida. Esperando a que vuelva…';
  if (MODO === 'anfitrion' && HOST.activa() && HOST.estado() === 'sin-servidor') t = 'Sin internet: los otros móviles no pueden conectarse.';
  el.textContent = t;
  el.classList.toggle('hide', !t);
}

const TOTAL = { palabras: 'tiempoPalabra', debate: 'tiempoDebate', votacion: 'tiempoVoto' };
function montarReloj() {
  const ro = r(), fase = ro.fase, fin = ro.finFase;
  reloj = Temporizador.montar($('tmp'), {
    fin, total: P.ajustes[TOTAL[fase]],
    cadaSegundo: s => { if (s > 0 && s <= 5 && suenaAqui()) S.efecto('tictac'); },
    alAcabar: () => {
      if (!manda() || !r() || r().fase !== fase || r().finFase !== fin) return; // solo el anfitrión avanza
      if (fase === 'palabras') { toast('¡Tiempo!'); S.efecto('turno'); hacer(E.hecho(P, ahora())); }
      else if (fase === 'debate') { toast('Se acabó el debate: a votar'); V = { p: null }; hacer(E.aVotar(P, ahora())); }
      else if (fase === 'votacion') { toast('Se acabó el tiempo: quien no ha votado, pasa'); revelar(); }
    },
  });
}

/* Redoble antes de cualquier resultado (el más votado, el empate, la palabra o si quien se
   descubre era el impostor); después, el sello si hay cartel que sellar. Al acabar se repinta. */
let redoblando = false;
function animarRevelacion() {
  const el = document.querySelector('.rev-espera');
  if (redoblando) return; // ya suena: al acabar se destapa lo que se vea
  if (!el) { V.animar = false; return; }
  redoblando = true;
  const sonar = suenaAqui() || MODO === 'invitado', sello = el.dataset.sello !== 'no';
  // Si mientras tanto se ha repintado la pantalla, se destapa la que se ve ahora.
  const acabar = () => {
    V.animar = false; redoblando = false;
    const ahora = document.querySelector('.rev-espera');
    if (ahora?.dataset.repintar) { pintar(); return; }
    ahora?.classList.replace('rev-espera', 'rev-ya');
  };
  if (SB.reducedMotion) { acabar(); if (sonar && sello) S.efecto('sello'); return; }
  if (sonar) S.efecto('redoble');
  setTimeout(() => { if (!V.animar) { redoblando = false; return; } acabar(); if (sonar && sello) setTimeout(() => S.efecto('sello'), 350); }, 1600);
}

/* Mantener pulsado para ver el papel. */
function montarPapel() {
  const el = document.querySelector('[data-hold]');
  if (!el) return;
  const on = () => { el.classList.add('viendo'); if (!V.mirado) { V.mirado = true; document.querySelector('[data-a=visto]')?.removeAttribute('disabled'); } };
  const off = () => el.classList.remove('viendo');
  el.addEventListener('pointerdown', e => { e.preventDefault(); on(); try { el.setPointerCapture(e.pointerId); } catch (err) { /* sin captura, se tapa al salir */ } });
  ['pointerup', 'pointercancel', 'pointerleave', 'lostpointercapture'].forEach(t => el.addEventListener(t, off));
  el.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); on(); } });
  el.addEventListener('keyup', off);
  el.addEventListener('blur', off);
  el.addEventListener('contextmenu', e => e.preventDefault());
}

/* Sonidos de lo que pasa en otros móviles. En la pantalla de ayuda suena todo; en un invitado,
   solo su turno y el final. */
function sonidosCambio(a, b) {
  const ra = a?.ronda, rb = b?.ronda, todo = MODO === 'ayuda';
  if (!rb) return;
  if (!ra || ra.n !== rb.n) { if (todo && rb.fase === 'reparto') S.efecto('inicio'); return; }
  if (rb.fase === 'palabras' && (ra.fase !== 'palabras' || ra.turno !== rb.turno || ra.vuelta !== rb.vuelta)) {
    const mio = esMio(rb.orden[rb.turno]);
    if (todo || mio) S.efecto('turno');
    if (mio) navigator.vibrate?.(150);
  }
  const va = Object.keys(ra.votos || {}).length, vb = Object.keys(rb.votos || {}).length;
  if (todo && rb.fase === 'votacion' && vb > va) S.efecto(vb === E.vivos(b).length ? 'todos' : 'voto');
  if (rb.acerto && !ra.acerto) S.efecto('acierta');
  if (rb.fase === 'fin' && ra.fase !== 'fin' && !(rb.acerto && !ra.acerto)) S.efecto(rb.ganador === 'impostores' ? 'gana-impostor' : 'ganan-inocentes');
}

/* ---------- Red: anfitrión ---------- */
const HOST = (() => {
  let sala = null, codigo = null, estado = '', ayuda = null, destino = null, avisada = null, tele = null;
  const pendientes = new Map(); // móviles que llegaron con la ronda en marcha
  const papelEnviado = new Map();
  /* Qué historial tiene ya cada móvil: pesa más que todo lo demás y crece con cada ronda, así que solo se
     manda cuando cambia. */
  const historialEnviado = new Map();
  /* Si a la pantalla de ayuda se le corta la conexión, ella sigue con su música: se le da un margen
     para volver antes de que empiece a sonar también aquí. */
  const GRACIA = 15000;
  let vuelveAntesDe = 0;
  const activa = () => MODO === 'anfitrion' && (P.sala.otros || P.sala.ayuda);
  const clientes = () => (sala ? sala.clientes() : []);
  const unir = (disp, lista) => N.unir(P, disp, lista, { valido: A.valido, conectado: d => conectados().has(d) });
  const conectados = () => new Set(clientes().filter(c => !c.hola?.pantalla).map(c => c.id));

  function actualizar() {
    if (!activa()) { if (sala) { sala.cerrar(); sala = null; ayuda = null; destino = null; vuelveAntesDe = 0; } return; }
    if (!P.sala.codigo) { P.sala.codigo = Sala.nuevoCodigo(); STORE.save(P); }
    if (sala && codigo !== P.sala.codigo) { sala.cerrar(); sala = null; ayuda = null; destino = null; }
    if (!sala) {
      codigo = P.sala.codigo;
      sala = Sala.anfitrion({ id: N.idSala(codigo), alHola, alMensaje, alSalir, alEstado: (e, n) => {
        estado = e;
        // Ocupada una y otra vez sin nadie más en la partida: mejor otro código.
        if (e === 'ocupada' && n >= 4 && !P.jugadores.some(j => j.disp)) { P.sala.codigo = Sala.nuevoCodigo(); STORE.save(P); actualizar(); }
        repintarLobby();
      } });
    }
    const quiere = P.sala.ayuda && P.sala.ayudaCodigo ? N.idAyuda(P.sala.ayudaCodigo) : null;
    if (destino && destino !== quiere) { sala.soltar(destino); ayuda = null; vuelveAntesDe = 0; }
    destino = quiere;
    if (quiere) sala.conectarA(quiere);
  }

  function alHola(c, h) {
    papelEnviado.delete(c.id); historialEnviado.delete(c.id);
    if (h.pantalla) {
      if (!c.destino || c.destino !== destino) { sala.expulsar(c.id); return; }
      ayuda = c.id;
      // Solo se avisa la primera vez: si vuelve tras un corte, sin ruido.
      if (avisada !== destino) { avisada = destino; toast('Pantalla de ayuda conectada'); S.efecto('entra'); }
      enviarEstado(c); pintar(); return;
    }
    if (!P.sala.otros) { sala.enviar(c.id, { t: 'cerrada' }); setTimeout(() => sala?.expulsar(c.id), 200); return; }
    const res = unir(c.id, h.jugadores);
    if (res.lleno) { sala.enviar(c.id, { t: 'lleno' }); setTimeout(() => sala?.expulsar(c.id), 200); return; }
    if (res.espera) pendientes.set(c.id, h.jugadores); else pendientes.delete(c.id);
    if (res.P !== P) {
      const antes = P.jugadores.length;
      guardar(res.P);
      if (P.jugadores.length > antes) { S.efecto('entra'); toast(`${P.jugadores.filter(j => j.disp === c.id).map(j => j.nombre).join(', ')} en la rueda`); }
    } else difundir();
    repintarLobby();
  }

  function alMensaje(c, m) {
    if (c.hola?.pantalla) {
      if (c.id !== ayuda) return;
      if (m?.t === 'echar') echarATodos();
      else if (m?.t === 'tele') { tele = m.tele; refrescarTele(tele); }
      return;
    }
    const fase = r()?.fase;
    const P2 = N.aplicar(P, c.id, m, ahora());
    if (P2 === P) { enviarEstado(c); return; } // no tocaba: se le recuerda cómo va
    if (m.t === 'hecho') S.efecto('turno');
    if (m.t === 'voto') S.efecto(E.siguienteVotante(P2) ? 'voto' : 'todos');
    guardar(P2);
    repintar(fase);
  }

  function alSalir(c) {
    if (c.id === ayuda) {
      ayuda = null; vuelveAntesDe = Date.now() + GRACIA;
      setTimeout(() => { if (!ayuda) S.musica(musicaAqui()); }, GRACIA + 100);
      refrescarTele(null); pintar(); return;
    }
    repintarLobby();
    difundir();
  }

  /* Entre rondas, o con alguien mirando la lista, se repinta al momento. */
  function repintarLobby() {
    const p = pantalla();
    if (['jugadores', 'conexiones', 'inicio', 'fin', 'reparto', 'votacion'].includes(p) && !document.querySelector('.papel.viendo')) pintar();
    else pintarConex();
  }

  function enviarEstado(c, pub = N.publico(P), con = [...conectados()]) {
    if (!sala) return;
    const pantallaAyuda = !!c.hola?.pantalla;
    const tuyos = pantallaAyuda ? {} : Object.fromEntries(P.jugadores.filter(j => j.disp === c.id).map(j => [j.k, j.id]));
    const clave = N.claveHistorial(P), igual = historialEnviado.get(c.id) === clave;
    historialEnviado.set(c.id, clave);
    sala.enviar(c.id, { t: 'estado', P: igual ? { ...pub, historial: [] } : pub, mismoHistorial: igual, ahora: Date.now(), conectados: con, tuyos, espera: pendientes.has(c.id), sala: { codigo, otros: !!P.sala.otros } });
    const ro = P.ronda;
    if (!pantallaAyuda && ro && E.enCurso(P) && papelEnviado.get(c.id) !== ro.n && Object.keys(tuyos).length) {
      sala.enviar(c.id, { t: 'papel', ...N.papeles(P, c.id) });
      papelEnviado.set(c.id, ro.n);
    }
  }
  function difundir() {
    if (!sala) return;
    const pub = N.publico(P), con = [...conectados()];
    clientes().forEach(c => enviarEstado(c, pub, con));
  }

  /* Tras cada cambio: entran los que esperaban (si ya no hay ronda) y se cuenta a todos. */
  let dentro = false;
  function alCambiar() {
    if (!sala || dentro) { difundir(); return; }
    if (!E.enCurso(P) && pendientes.size) {
      dentro = true;
      for (const [disp, lista] of pendientes) {
        const res = unir(disp, lista);
        if (!res.lleno && res.P !== P) { P = res.P; STORE.save(P); }
        pendientes.delete(disp);
      }
      dentro = false;
    }
    difundir();
  }

  /* Partida nueva: los móviles que siguen conectados vuelven a entrar (o salen, si ya no hay otros). */
  function reunir() {
    if (!sala) return;
    for (const c of clientes()) {
      if (c.hola?.pantalla) continue;
      if (!P.sala.otros) { sala.expulsar(c.id); continue; }
      const res = unir(c.id, c.hola?.jugadores);
      if (!res.lleno && res.P !== P) { P = res.P; STORE.save(P); }
    }
    difundir();
  }

  return {
    actualizar, alCambiar, difundir, reunir, conectados, activa,
    estado: () => estado, hayAyuda: () => !!ayuda, ayudaSuena: () => !!ayuda || Date.now() < vuelveAntesDe,
    /* Los ajustes de la pantalla de ayuda (volúmenes y pantalla encendida): cómo están y cambiarlos. */
    tele: () => (ayuda ? tele : null), mandarTele: m => sala?.enviar(ayuda, { t: 'tele', ...m }),
    /* Echa a todos los móviles y cierra la sala; la nueva se abre con `actualizar`. */
    vaciar() { if (ayuda) vuelveAntesDe = Date.now() + GRACIA; sala?.despedir(); sala = null; ayuda = null; destino = null; pendientes.clear(); papelEnviado.clear(); historialEnviado.clear(); },
    expulsar(disp) { pendientes.delete(disp); sala?.expulsar(disp); },
  };
})();

/* ---------- Red: invitado ---------- */
/* Lo que manda el anfitrión, con las horas pasadas a la de este móvil. */
let historialRecibido = [];
function recibirEstado(m) {
  const antes = P, faseAntes = r()?.fase, desfase = (Number(m.ahora) || Date.now()) - Date.now();
  const nuevo = m.P;
  if (m.mismoHistorial) nuevo.historial = historialRecibido; else historialRecibido = nuevo?.historial || [];
  if (nuevo?.ronda?.finFase) nuevo.ronda.finFase -= desfase;
  P = nuevo;
  return { antes, faseAntes };
}
const INV = (() => {
  let enl = null, estado = 'conectando', tuyos = {}, espera = false, recibido = false, razon = null, conectados = new Set();
  function empezar() {
    if (MODO !== 'invitado' || enl || !G.jugadores.length) return;
    enl = Sala.invitado({
      destino: N.idSala(G.codigo), id: DISP, hola: () => ({ jugadores: G.jugadores }),
      alEstado: (e, motivo) => {
        const faseAntes = r()?.fase;
        estado = e;
        if (e === 'conectado') razon = null;
        if (e === 'expulsado') {
          recibido = false; P = E.nueva(CATS);
          if (motivo === 'todos') { razon = 'todos'; G.activo = false; GSTORE.save(G); }
        }
        repintar(faseAntes);
      },
      alMensaje: m => {
        if (m.t === 'estado') {
          const { antes, faseAntes } = recibirEstado(m);
          tuyos = m.tuyos || {}; espera = !!m.espera; conectados = new Set(m.conectados || []); recibido = true;
          sonidosCambio(antes, P);
          guardarHistorial();
          repintar(faseAntes);
        } else if (m.t === 'papel') {
          G.papeles = { ronda: m.ronda, jugadores: m.jugadores || {} }; GSTORE.save(G);
          repintar(r()?.fase);
        } else if (m.t === 'lleno' || m.t === 'cerrada') razon = m.t;
      },
    });
  }
  /* Las rondas que terminan también van al histórico de este móvil. */
  function guardarHistorial() {
    const ro = r();
    if (!ro || ro.fase !== 'fin') return;
    const clave = `${G.codigo}-${P.historial.length}-${ro.n}`;
    if (G.ultimaRonda === clave) return;
    G.ultimaRonda = clave; GSTORE.save(G);
    const h = HIST.load() || [];
    h.push({ ...P.historial[P.historial.length - 1], fecha: ahora() });
    HIST.save(h.slice(-500));
  }
  return {
    empezar, estado: () => estado, tuyos: () => tuyos, espera: () => espera, recibido: () => recibido, razon: () => razon, conectados: () => conectados,
    enviar: m => enl?.enviar(m),
    presentarse() { if (enl) enl.presentarse(); else empezar(); },
    otraVez() { enl?.cerrar(); enl = null; estado = 'conectando'; razon = null; empezar(); },
  };
})();

/* ---------- Red: pantalla de ayuda ---------- */
const AYU = (() => {
  let enl = null, estado = '', recibido = false, sala = null, conectados = new Set(), contada = false;
  /* Los ajustes de esta pantalla, al móvil de la partida, que también los cambia. */
  const contarTele = SB.tele.espaciar(() => enl?.enviar({ t: 'tele', tele: estadoTele() }));
  function empezar() {
    if (MODO !== 'ayuda' || enl) return;
    if (!Sala.limpiarCodigo(AY.codigo)) { AY.codigo = Sala.nuevoCodigo(); AYSTORE.save(AY); }
    enl = Sala.pantalla({
      id: N.idAyuda(AY.codigo), idDispositivo: DISP, hola: () => ({ pantalla: true }),
      alEstado: e => {
        estado = e; contada = false;
        if (e === 'expulsado') { recibido = false; P = E.nueva(CATS); }
        pintar();
      },
      alMensaje: m => {
        if (m.t === 'tele') { cambiarTele(m); contarTele(); return; }
        if (m.t !== 'estado') return;
        if (!contada) { contada = true; contarTele(); }
        const { antes } = recibirEstado(m);
        sala = m.sala; conectados = new Set(m.conectados || []); recibido = true;
        sonidosCambio(antes, P);
        pintar();
      },
    });
  }
  function echar() {
    if (enl.conectado()) { enl.enviar({ t: 'echar' }); return; }
    enl.cerrar(); enl = null; recibido = false; sala = null; conectados = new Set();
    P = E.nueva(CATS);
    AY.codigo = Sala.nuevoCodigo(); AYSTORE.save(AY);
    empezar(); pintar();
  }
  return { empezar, echar, contarTele, estado: () => estado, recibido: () => recibido, sala: () => sala, conectados: () => conectados };
})();

/* ---------- Acciones ---------- */
function empezar() {
  if (P.jugadores.length < R.MIN_JUGADORES) { ir('jugadores'); return; }
  V = { p: null };
  aqui.clear();
  S.efecto('inicio');
  hacer(E.empezarRonda(P, { fuente }));
  scrollTo(0, 0);
}
function revelar() { S.efecto('todos'); V = { p: null }; hacer(E.cerrarVotacion(P)); scrollTo(0, 0); }

/* Ficha nueva o para cambiar. En el anfitrión, por id; en un invitado, por su número k. */
function editar(id) {
  const j = id ? J(id) : null;
  if (j?.disp) { toast(`La ficha de ${j.nombre} se cambia en su móvil`); return; }
  const n = j ? num(id) : P.jugadores.length + 1;
  V = { p: 'ficha', ficha: { id, a: j ? { ...j.avatar } : A.azar(), nombre: j ? j.nombre : '', tab: 'cara', n }, cadena: V.cadena };
  pintar(); scrollTo(0, 0);
}
function editarMio(k) {
  const j = k != null ? G.jugadores.find(x => x.k === k) : null;
  const n = j ? G.jugadores.indexOf(j) + 1 : G.jugadores.length + 1;
  V = { p: 'ficha', ficha: { k: j ? k : null, nuevoMio: !j, a: j ? { ...j.avatar } : A.azar(), nombre: j ? j.nombre : '', tab: 'cara', n } };
  pintar(); scrollTo(0, 0);
}
function guardarFicha() {
  const f = V.ficha, nm = f.nombre.trim();
  if (!nm) { toast('Ponle un nombre'); $('nm')?.focus(); return; }
  if (MODO === 'invitado') {
    const otros = P.jugadores.filter(j => !mios().includes(j.id)).map(j => j.nombre).concat(G.jugadores.filter(j => j.k !== f.k).map(j => j.nombre));
    if (otros.some(x => ST.clave(x) === ST.clave(nm))) { toast('Ya hay alguien con ese nombre'); return; }
    if (f.nuevoMio) { const k = String(Math.max(0, ...G.jugadores.map(j => +j.k || 0)) + 1); G.jugadores.push({ k, u: nuevaFicha(), nombre: nm, avatar: f.a }); S.efecto('entra'); }
    else Object.assign(G.jugadores.find(j => j.k === f.k), { nombre: nm, avatar: f.a });
    GSTORE.save(G);
    INV.presentarse();
    alJuego();
    return;
  }
  if (P.jugadores.some(j => j.id !== f.id && ST.clave(j.nombre) === ST.clave(nm))) { toast('Ya hay alguien con ese nombre'); return; }
  const P2 = copia(P);
  if (f.id) Object.assign(P2.jugadores.find(j => j.id === f.id), { nombre: nm, avatar: f.a });
  else { P2.jugadores.push({ id: E.idPara(P2, { nombre: nm }), nombre: nm, avatar: f.a }); S.efecto('entra'); }
  guardar(P2);
  // Nueva partida: se piden seguidas las fichas de los que juegan en este móvil.
  if (!f.id && V.cadena > 1) { V.cadena--; editar(null); return; }
  V.cadena = 0;
  ir('jugadores');
}
const cambiaJugadores = fn => { const P2 = copia(P); fn(P2); hacer(P2); };
const ajuste = fn => cambiaJugadores(P2 => fn(P2.ajustes));
const cambiaSala = fn => { const P2 = copia(P); fn(P2.sala); guardar(P2); HOST.actualizar(); pintar(); };

/* Echar a todos los jugadores: también a los de este móvil, que se queda solo con la partida vacía
   y otro código. La pantalla de ayuda sigue conectada y enseña el QR nuevo. */
function echarATodos() {
  const P2 = E.nueva(CATS);
  P2.ajustes = P.ajustes;
  P2.sala = { ...P.sala, codigo: Sala.nuevoCodigo() };
  aqui.clear();
  HOST.vaciar();
  menu.close();
  guardar(P2);
  HOST.actualizar();
  ir('jugadores');
  toast('Han salido todos los jugadores');
}
/* La pregunta, en el móvil de la partida o en la pantalla de ayuda. Si a la pantalla se le ha ido el
   móvil de la partida, no puede vaciarla: la suelta y espera otra con un código nuevo. */
function preguntarEchar() {
  const n = P.jugadores.length, sola = MODO === 'ayuda' && AYU.estado() !== 'conectado';
  SB.confirmarEchar({
    detalle: `${n === 1 ? 'Sale 1 jugador' : `Salen los ${n} jugadores`}${E.enCurso(P) ? ' y la ronda se acaba aquí' : ''}. ${sola ? 'El móvil de la partida no contesta, así que esta pantalla la deja y espera una nueva.' : P.sala?.otros || AYU.sala()?.otros ? 'Quien quiera volver tendrá que escanear el código nuevo.' : 'Los ajustes se quedan como están.'}`,
    alEchar: () => (MODO === 'ayuda' ? AYU.echar() : echarATodos()),
  });
}

function nuevaPartida() {
  const locales = P.jugadores.filter(j => !j.disp).length;
  V = { p: 'modo', modo: { n: Math.max(1, locales || 3), otros: P.sala.otros, ayuda: P.sala.ayuda } };
  pintar(); scrollTo(0, 0);
}
function crearPartida() {
  const m = V.modo, locales = P.jugadores.filter(j => !j.disp).slice(0, m.n);
  const P2 = E.nueva(CATS);
  P2.ajustes = P.ajustes;
  P2.jugadores = locales;
  P2.sala = { otros: m.otros, ayuda: m.ayuda, codigo: P.sala.codigo || Sala.nuevoCodigo(), ayudaCodigo: m.ayuda ? P.sala.ayudaCodigo : null };
  aqui.clear();
  guardar(P2);
  HOST.actualizar();
  // Los móviles que siguen conectados vuelven a entrar en la partida nueva.
  HOST.reunir();
  const faltan = m.n - locales.length;
  if (faltan > 0) { V = { p: null, cadena: faltan }; editar(null); } else ir('jugadores');
}
function entrarComoInvitado(codigo) {
  const misma = G?.codigo === codigo; // vuelve a la misma: con el mismo id
  G = { v: 1, codigo, disp: misma ? G.disp : null, jugadores: G?.jugadores || [], papeles: misma ? G.papeles : null, activo: true };
  PESTANA.poner('impostor-modo', 'invitado');
  GSTORE.save(G);
  location.replace(base);
}
function conectarAyuda(texto) {
  const c = Sala.codigoDeUrl(texto, 'ayuda') || Sala.limpiarCodigo(texto);
  if (!c) { toast('Ese código no vale'); return false; }
  V.codAyuda = '';
  cambiaSala(s => { s.ayuda = true; s.ayudaCodigo = c; });
  return true;
}

const ACC = {
  'ir': x => ir(x), empezar, editar: (_, b) => editar(b.dataset.id), nuevo: () => editar(null),
  continuar: () => { if (r()) alJuego(); else ir('jugadores'); },
  nueva: nuevaPartida, crearPartida,
  pasoModo: (_, b) => { V.modo.n = Math.max(1, Math.min(MAX_JUGADORES, V.modo.n + +b.dataset.d)); pintar(); },
  intrModo: (_, b) => { V.modo[b.dataset.k] = !V.modo[b.dataset.k]; pintar(); },
  activar: x => cambiaSala(s => { s[x] = true; }),
  desactivar: x => cambiaSala(s => { s[x] = false; if (x === 'ayuda') s.ayudaCodigo = null; }),
  conectarAyuda: () => conectarAyuda($('codAyuda')?.value || ''),
  quitarAyuda: () => cambiaSala(s => { s.ayudaCodigo = null; }),
  escanear: x => Escaner.abrir(x === 'ayuda'
    ? { texto: 'Apunta al QR de la pantalla de ayuda', alLeer: t => (Sala.codigoDeUrl(t, 'ayuda') ? conectarAyuda(t) : 'Ese QR no es el de una pantalla de ayuda') }
    : { texto: 'Apunta al QR de la partida', alLeer: t => { const c = Sala.codigoDeUrl(t, 'sala'); if (!c) return 'Ese QR no es el de una partida del Impostor'; entrarComoInvitado(c); return true; } }),
  unirme: () => { const c = Sala.limpiarCodigo($('codSala')?.value); if (!c) { toast('Ese código no vale: son 6 letras y números'); return; } entrarComoInvitado(c); },
  serAyuda: () => {
    AY = { codigo: Sala.limpiarCodigo(AY?.codigo) || Sala.nuevoCodigo() }; AYSTORE.save(AY);
    // Sin recargar: es la única manera de que el mismo toque la ponga a pantalla completa.
    MODO = 'ayuda'; PESTANA.poner('impostor-modo', MODO);
    document.body.classList.replace('es-anfitrion', 'es-ayuda');
    SB.pantallaCompleta?.pedir();
    HOST.actualizar(); // cierra la sala que hubiera abierto como móvil de la partida
    P = E.nueva(CATS); V = { p: null }; aqui.clear();
    AYU.empezar(); pintar(); scrollTo(0, 0);
  },
  dejarAyuda: () => { PESTANA.poner('impostor-modo', 'anfitrion'); location.replace(base); },
  salirPartida: () => { GSTORE.save({ ...G, activo: false }); PESTANA.poner('impostor-modo', 'anfitrion'); location.replace(base); },
  volverAEntrar: () => INV.otraVez(),
  nuevoMio: () => editarMio(null), editarMio: (_, b) => editarMio(b.dataset.k),
  quitarMio: (_, b) => { G.jugadores = G.jugadores.filter(j => j.k !== b.dataset.k); GSTORE.save(G); INV.presentarse(); pintar(); },
  aqui: (_, b) => { aqui.add(b.dataset.id); V = { p: null }; pintar(); },
  sentido: () => { S.efecto('toque'); ajuste(a => { a.sentido = a.sentido === -1 ? 1 : -1; }); },
  silla: (_, b) => {
    const id = b.dataset.id, otro = V.cambio;
    if (!otro || otro === id) { V.cambio = otro === id ? null : id; S.efecto('toque'); pintar(); return; }
    V.cambio = null; S.efecto('entra');
    cambiaJugadores(P2 => { const l = P2.jugadores, i = l.findIndex(j => j.id === otro), k = l.findIndex(j => j.id === id); if (i >= 0 && k >= 0) [l[i], l[k]] = [l[k], l[i]]; });
  },
  quitar: (_, b) => {
    const j = J(b.dataset.id);
    if (j?.disp) { HOST.expulsar(j.disp); hacer(N.quitarDispositivo(P, j.disp)); toast('Ese móvil ya no está en la partida'); return; }
    cambiaJugadores(P2 => { P2.jugadores = P2.jugadores.filter(x => x.id !== b.dataset.id); });
  },
  pest: (_, b) => { V.ficha.tab = b.dataset.t; pintar(); document.querySelector('.panel')?.scrollTo(0, 0); },
  pieza: (_, b) => { const v = b.dataset.v; V.ficha.a[b.dataset.k] = /^\d+$/.test(v) ? +v : v; S.efecto('toque'); const y = document.querySelector('.panel')?.scrollTop; pintar(); const pn = document.querySelector('.panel'); if (pn) pn.scrollTop = y; },
  azar: () => { V.ficha.a = A.azar(); pintar(); },
  cancelarFicha: () => { V.cadena = 0; if (MODO === 'invitado') alJuego(); else ir('jugadores'); },
  guardarFicha,
  paso: (_, b) => ajuste(a => { const k = b.dataset.k, max = k === 'vueltas' ? 3 : R.maxImpostores(P.jugadores.length); a[k] = Math.max(1, Math.min(max, Math.min(a[k], max) + +b.dataset.d)); }),
  intr: (_, b) => ajuste(a => { a[b.dataset.k] = !(a[b.dataset.k] ?? true); }),
  tiempo: (_, b) => ajuste(a => { a[b.dataset.k] = +b.dataset.v; }),
  cat: (_, b) => ajuste(a => { const c = b.dataset.v, l = a.categorias; if (l.includes(c)) { if (l.length > 1) a.categorias = l.filter(x => x !== c); else toast('Deja al menos una categoría'); } else a.categorias = CATS.filter(x => x === c || l.includes(x)); }),
  soy: () => { V.ver = true; pintar(); },
  visto: () => { const id = V.quien; V = { p: null }; if (MODO === 'invitado') INV.enviar({ t: 'visto', jugador: id }); hacer(E.visto(P, id, ahora())); scrollTo(0, 0); },
  adivinar: () => { V = { p: 'quien', sel: null }; pintar(); scrollTo(0, 0); },
  confirmarAdivinar: () => {
    const id = V.sel;
    if (!id) return;
    if (MODO === 'invitado') {
      if (!papelDe(id)?.impostor) { toast('Tú sabes la palabra: solo el impostor puede adivinarla'); return; }
      V = { p: null }; INV.enviar({ t: 'adivina', jugador: id }); pintar(); return;
    }
    V = { p: null }; hacer(E.adivina(P, id, ahora())); scrollTo(0, 0);
  },
  adivinarModo: (_, b) => ajuste(a => { a.adivinar = b.dataset.v; delete a.ultimaOportunidad; }),
  hecho: () => { const id = r().orden[r().turno]; S.efecto('turno'); if (MODO === 'invitado') INV.enviar({ t: 'hecho', jugador: id }); hacer(E.hecho(P, ahora())); },
  aVotar: () => { V = { p: null }; hacer(E.aVotar(P, ahora())); },
  voyAVotar: () => { V.elegir = true; pintar(); },
  elegir: (_, b) => { V.sel = b.dataset.id; S.efecto('toque'); pintar(); },
  votar: x => {
    const a = x === 'paso' ? null : V.sel, v = V.votante;
    S.efecto('voto'); V = { p: null };
    if (MODO === 'invitado') INV.enviar({ t: 'voto', jugador: v, a });
    const P2 = E.votar(P, v, a); hacer(P2);
    if (manda() && !E.siguienteVotante(P2)) S.efecto('todos');
    scrollTo(0, 0);
  },
  revelar,
  seguir: () => { V = { p: null }; hacer(E.seguir(P, ahora())); if (r().fase === 'fin') S.efecto(r().ganador === 'impostores' ? 'gana-impostor' : 'ganan-inocentes'); scrollTo(0, 0); },
  mostrar: () => { V.mostrar = true; V.animar = true; pintar(); },
  acierto: x => { V = { p: null }; const si = x === 'si'; if (si) S.efecto('acierta'); hacer(E.acierto(P, si, ahora())); if (r().fase === 'fin' && !si) S.efecto(r().ganador === 'impostores' ? 'gana-impostor' : 'ganan-inocentes'); scrollTo(0, 0); },
  hist: (_, b) => { V.hist = !!b.dataset.v; V.borrar = false; pintar(); },
  borrarHist: () => { if (!V.borrar) { V.borrar = true; pintar(); return; } HIST.save([]); V.borrar = false; toast('Histórico borrado'); pintar(); },
  volver: () => alJuego(),
};

$('app').addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (!b || b.disabled) return;
  const [a, x] = b.dataset.a.split(':');
  ACC[a]?.(x, b);
});
$('app').addEventListener('input', e => {
  const t = e.target;
  if (t.classList.contains('codigo-in')) {
    t.value = t.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (t.id === 'codAyuda') V.codAyuda = t.value; else V.codSala = t.value;
    return;
  }
  if (t.id !== 'nm' || !V.ficha) return;
  V.ficha.nombre = t.value;
  document.querySelector('.ficha-v').innerHTML = A.figura(V.ficha.a, { recorte: 1, fondo: 1, palabra: (t.value.trim() || '?').toUpperCase(), cat: `SOSPECHOSO Nº ${V.ficha.n}` });
});
$('app').addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  if (e.target.id === 'nm') { e.preventDefault(); e.target.blur(); }
  if (e.target.id === 'codAyuda') { e.preventDefault(); ACC.conectarAyuda(); }
  if (e.target.id === 'codSala') { e.preventDefault(); ACC.unirme(); }
});

/* ---------- Pantalla encendida ---------- */
/* Para que no se bloquee en mitad de la partida (sobre todo la pantalla de ayuda). Está activado
   por defecto; el navegador lo suelta al cambiar de pestaña y se vuelve a pedir al volver. */
const LUZ = SB.store('impostor-pantalla');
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
const menu = $('menu');
const BOTON_ECHAR = '<button data-m="echar" class="peligro">Echar a todos los jugadores</button>';
function pintarTele(t) {
  $('grupoTele').classList.toggle('hide', !t);
  $('menu').classList.toggle('con-tele', !!t);
  $('menuTele').innerHTML = t ? SB.tele.html(t) : '';
}
/* Ha cambiado lo de la tele con el menú abierto. */
function refrescarTele(t) {
  if (!menu.open) return;
  if (!t !== !$('menuTele').firstChild) pintarTele(t); else if (t) SB.tele.pintar(t);
}
/* En la tele: cómo está y lo que pide el móvil de la partida. */
const estadoTele = () => ({ vol: Object.fromEntries(Object.entries(S.ajustes).map(([k, v]) => [k, Math.round(v * 100)])), luz: hayLuz() ? luzPedida : null });
function cambiarTele({ k, v, fin }) {
  if (k === 'luz') luz(!!v);
  else if (Object.keys(S.ajustes).includes(k) && Number.isFinite(v)) { S.volumen(k, v / 100); if (fin && k === 'efectos') S.efecto('toque'); }
  else return;
  verAjustes();
}
/* El menú de aquí, al día si lo ha cambiado otro. */
function verAjustes() {
  document.querySelectorAll('[data-vol]').forEach(i => {
    const n = Math.round(S.ajustes[i.dataset.vol] * 100);
    i.value = n; i.style.setProperty('--v', `${n}%`);
    i.parentElement.querySelector('output').textContent = pctVol(n);
  });
  menu.querySelector('[data-m=luz]')?.setAttribute('aria-checked', luzPedida);
}
function pintarMenu() {
  const libre = !E.enCurso(P), sonido = controlesSonido(false), musica = deslizador('musica', 'Música');
  const salir = `<a href="../" data-exit>Salir al menú de juegos</a>`;
  const pantallaLuz = hayLuz() ? `<button data-m="luz" role="switch" aria-checked="${luzPedida}">Mantener la pantalla encendida <i></i></button>` : '';
  const verMas = `<button data-m="stats">Estadísticas</button><button data-m="ayuda">Cómo se juega</button>`;
  // [juego, sonido, ...partida]
  const l = {
    anfitrion: [
      `${libre ? '<button data-m="jugadores">Jugadores</button><button data-m="ajustes">Ajustes</button>' : ''}<button data-m="conexiones">Móviles y pantalla de ayuda</button>${verMas}`,
      sonido + musica,
      HOST.activa() && P.jugadores.length ? BOTON_ECHAR : '',
      P.ronda || P.historial.length ? `<button data-m="terminar" class="peligro">${V.terminar ? '¿Seguro? Toca otra vez' : 'Terminar la partida'}</button>` : '', salir,
    ],
    invitado: [verMas, sonido, `<button data-m="salirPartida" class="peligro">Salir de la partida</button>`, salir],
    ayuda: ['', sonido + musica, AYU.recibido() && P.jugadores.length ? BOTON_ECHAR : '', `<button data-m="dejarAyuda" class="peligro">Dejar de ser pantalla de ayuda</button>`, salir],
  };
  const [juego, volumen, ...partida] = l[MODO];
  $('menuLuz').innerHTML = pantallaLuz;
  $('menuJuego').innerHTML = juego;
  $('menuJuego').parentElement.classList.toggle('hide', !juego);
  $('menuSonido').innerHTML = volumen;
  $('menuPartida').innerHTML = partida.join('');
  pintarTele(MODO === 'anfitrion' ? HOST.tele() : null);
}
/* Volumen: en el menú y en la pantalla de ajustes. Al soltar el de efectos suena un toque de prueba. */
document.addEventListener('input', e => {
  const t = e.target.closest?.('[data-vol]');
  if (!t) return;
  const v = +t.value, k = t.dataset.vol;
  S.volumen(k, v / 100);
  verAjustes(); // el del menú y el de ajustes, a la vez
  if (MODO === 'ayuda') AYU.contarTele();
});
document.addEventListener('change', e => { if (e.target.dataset?.vol === 'efectos') S.efecto('toque'); });
SB.tele.escuchar(m => { if (MODO === 'anfitrion') HOST.mandarTele(m); });
$('menuBtn').addEventListener('click', () => { V.terminar = false; pintarMenu(); menu.showModal(); });
menu.addEventListener('click', e => {
  if (e.target === menu || e.target.closest('[data-cerrar]')) { menu.close(); return; }
  const b = e.target.closest('[data-m]');
  if (!b) return;
  const m = b.dataset.m;
  if (m === 'luz') { luz(!luzPedida).then(() => { pintarMenu(); menu.querySelector('[data-m=luz]')?.focus(); if (MODO === 'ayuda') AYU.contarTele(); }); return; }
  if (m === 'salirPartida' || m === 'dejarAyuda') { menu.close(); ACC[m](); return; }
  if (m === 'echar') { menu.close(); preguntarEchar(); return; }
  if (m === 'terminar') {
    if (!V.terminar) { V.terminar = true; pintarMenu(); menu.querySelector('[data-m=terminar]').focus(); return; }
    const P2 = E.nueva(CATS); P2.jugadores = P.jugadores; P2.ajustes = P.ajustes; P2.sala = P.sala;
    menu.close(); guardar(P2); ir('inicio'); toast('Partida terminada'); return;
  }
  menu.close(); ir(m);
});

/* ---------- Arranque ---------- */
if (MODO === 'anfitrion') {
  HOST.actualizar();
  if (ayudaUrl) { V = { p: 'conexiones' }; toast('Conectando con la pantalla de ayuda…'); }
}
if (MODO === 'invitado') {
  INV.empezar();
  if (!G.jugadores.length) editarMio(null);
}
if (MODO === 'ayuda') AYU.empezar();
pintar();
}
