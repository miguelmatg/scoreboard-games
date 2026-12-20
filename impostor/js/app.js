/*
 * Interfaz del Impostor en un solo móvil: se pasa el móvil para ver el papel y para votar.
 * Depende de assets/js/core.js (SB), exit.js, temporizador.js, countdown.js (pitidos) y de
 * js/rules.js, words.js, fuente-palabras.js, estado.js, stats.js, avatar.js y sonido.js.
 *
 * La partida (ImpostorEstado) se guarda en localStorage 'impostor-v1' tras cada paso; lo que
 * solo es de la pantalla (qué jugador tiene el móvil, si se está mirando el papel) vive en V y
 * no se guarda: al recargar, nunca se ve un papel destapado.
 */
{
const { $, esc, toast } = SB;
const E = ImpostorEstado, R = ImpostorRules, A = Avatar, ST = ImpostorStats, S = Sonido;
const fuente = FuentePalabras.crear(ImpostorPalabras);
const CATS = fuente.ids;
const STORE = SB.store('impostor-v1'), HIST = SB.store('impostor-historial');
const MAX_JUGADORES = 12;

let P = STORE.load();
if (!P || P.v !== 1) P = E.nueva(CATS);
let V = { p: null };
const syncExit = SB.exitToMenu({ slug: 'impostor', inProgress: () => E.enCurso(P), status: () => `Ronda ${P.ronda?.n ?? 1}` });

/* ---------- Utilidades ---------- */
const J = id => P.jugadores.find(j => j.id === id);
const nombre = id => esc(J(id)?.nombre ?? '?');
const num = id => P.jugadores.findIndex(j => j.id === id) + 1;
const r = () => P.ronda;
const ahora = () => Date.now();
const plural = (n, a, b) => (n === 1 ? a : b);
const catNombre = id => esc(fuente.nombre(id));

function guardar(P2) {
  const antes = P.historial.length;
  P = P2;
  if (P.historial.length > antes) { // ronda terminada: también al histórico del móvil
    const h = HIST.load() || [];
    h.push({ ...P.historial[P.historial.length - 1], fecha: ahora() });
    HIST.save(h.slice(-500));
  }
  STORE.save(P); syncExit();
}
const hacer = P2 => { if (P2 !== P) guardar(P2); pintar(); };

function pantalla() {
  if (V.p) return V.p;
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
const barra = (...b) => `<div class="barra">${b.join('')}</div>`;

/* Rueda de reconocimiento: los sospechosos sobre la pared del kit. Con `tocar`, se pueden elegir. */
function rueda(ids, { tocar = false, sel = null, sellos = {}, nombres = true } = {}) {
  const w = ids.length * 200 + 80;
  return `<div class="rueda${tocar ? ' toca' : ''}${sel ? ' hay' : ''}"><div class="rueda-f">
  <svg class="rueda-p" viewBox="0 0 ${w} 470" aria-hidden="true">${A.pared(w)}</svg>
  ${ids.map(id => {
    const fig = A.figura(J(id).avatar, { num: num(id), sello: sellos[id] });
    const nm = nombres ? `<span class="sus-n">${nombre(id)}</span>` : '';
    return tocar
      ? `<button class="sus${sel === id ? ' sel' : ''}" data-a="elegir" data-id="${id}" aria-pressed="${sel === id}" aria-label="${nombre(id)}, sospechoso ${num(id)}">${fig}${nm}</button>`
      : `<div class="sus">${fig}${nm}</div>`;
  }).join('')}</div></div>`;
}
const SELLO_IMP = { t: 'IMPOSTOR' }, SELLO_INO = { t: 'INOCENTE', c: '#1f7a45' };

/* ---------- Pantallas ---------- */
const P_ = {};

P_.inicio = () => {
  const ej = [
    { cara: 'cuadrada', piel: 2, ojos: 'entornados', boca: 'picara', pelo: 'tupe', colorPelo: 0, barba: 'manillar', extra: 'nada', cuerpo: 'fuerte', altura: 'alta', ropa: 'chaqueta', colorRopa: 1, pantalon: 1 },
    { cara: 'redonda', piel: 5, ojos: 'grandes', boca: 'sonrisa', pelo: 'afro', colorPelo: 1, barba: 'ninguna', extra: 'pendientes', cuerpo: 'delgado', altura: 'baja', ropa: 'rayas', colorRopa: 2, pantalon: 2 },
    { cara: 'ancha', piel: 1, ojos: 'normales', boca: 'seria', pelo: 'calvo', colorPelo: 4, barba: 'corta', extra: 'gafascuadradas', cuerpo: 'robusto', altura: 'media', ropa: 'sudadera', colorRopa: 0, pantalon: 0 },
  ];
  const hay = P.jugadores.length >= R.MIN_JUGADORES;
  return `<section class="portada">
   <div class="portada-r">${A.rueda(ej.map((a, i) => ({ a, num: [427, 440, 453][i], sello: i === 1 ? SELLO_IMP : null })), { paso: 170, margen: 50 })}</div>
   ${titulo('El Impostor', 'Todos sabéis la palabra secreta… menos uno. Decid una palabra cada uno, debatid y votad quién es el impostor.')}
   <div class="pila">
    ${hay ? boton('empezar', 'Jugar con los mismos', 'pri', '') + boton('ir:jugadores', 'Cambiar jugadores', 'sec') : boton('ir:jugadores', 'Nueva partida')}
    ${boton('ir:stats', 'Estadísticas', 'sec')}
    ${boton('ir:ayuda', 'Cómo se juega', 'sec')}
   </div>
   <p class="nota">De 3 a ${MAX_JUGADORES} jugadores con un solo móvil, que se va pasando.</p>
  </section>`;
};

P_.jugadores = () => {
  const n = P.jugadores.length;
  return `${titulo('Los sospechosos', 'En el orden en que estáis sentados. Toca a uno para cambiar su ficha.')}
  <ol class="lista">${P.jugadores.map((j, i) => `<li>
   <button class="fila" data-a="editar" data-id="${j.id}">${busto(j.id)}<span class="fila-n">${esc(j.nombre)}</span></button>
   <button class="ic" data-a="subir" data-id="${j.id}" aria-label="Subir a ${esc(j.nombre)}" ${i === 0 ? 'disabled' : ''}>↑</button>
   <button class="ic" data-a="bajar" data-id="${j.id}" aria-label="Bajar a ${esc(j.nombre)}" ${i === n - 1 ? 'disabled' : ''}>↓</button>
   <button class="ic x" data-a="quitar" data-id="${j.id}" aria-label="Quitar a ${esc(j.nombre)}">×</button></li>`).join('')}</ol>
  ${n < MAX_JUGADORES ? boton('nuevo', '+ Añadir sospechoso', 'sec ancho') : ''}
  ${n < R.MIN_JUGADORES ? `<p class="nota">Hacen falta al menos ${R.MIN_JUGADORES} jugadores (faltan ${R.MIN_JUGADORES - n}).</p>` : ''}
  ${barra(boton('ir:ajustes', 'Siguiente: ajustes', 'pri', n < R.MIN_JUGADORES ? 'disabled' : ''))}`;
};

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
  const k = f.id ? num(f.id) : P.jugadores.length + 1;
  return `<div class="ficha">
  <div class="ficha-v pared">${A.figura(a, { recorte: 1, fondo: 1, palabra: (f.nombre || '?').toUpperCase(), cat: `SOSPECHOSO Nº ${k}` })}</div>
  <div class="ficha-nm"><label class="vh" for="nm">Nombre</label><input id="nm" maxlength="12" value="${esc(f.nombre)}" placeholder="Nombre" autocomplete="off" enterkeyhint="done">${boton('azar', 'Al azar', 'sec peq')}</div>
  <div class="pest" role="tablist">${Object.entries(PESTANAS).map(([t, l]) => `<button role="tab" data-a="pest" data-t="${t}" aria-selected="${f.tab === t}">${l}</button>`).join('')}</div>
  <div class="panel" role="tabpanel">${PANEL[f.tab]()}</div>
  ${barra(boton('cancelarFicha', 'Cancelar', 'sec'), boton('guardarFicha', f.id ? 'Guardar ficha' : 'Entrar en la rueda'))}</div>`;
};

const pasos = (k, v, min, max, lab) => `<div class="pasos"><button data-a="paso" data-k="${k}" data-d="-1" aria-label="${lab} menos" ${v <= min ? 'disabled' : ''}>−</button><b class="num">${v}</b><button data-a="paso" data-k="${k}" data-d="1" aria-label="${lab} más" ${v >= max ? 'disabled' : ''}>+</button></div>`;
const interruptor = (k, v, t, sub) => `<button class="intr" data-a="intr" data-k="${k}" role="switch" aria-checked="${v}"><span><b>${t}</b><small>${sub}</small></span><i></i></button>`;
const TXT_T = s => (s ? (s < 60 ? `${s} s` : `${s / 60} min`) : 'Sin límite');
P_.ajustes = () => {
  const a = P.ajustes, n = P.jugadores.length;
  const tiempos = (k, t) => `<h3 class="et">${t}</h3><div class="chips">${E.OPCIONES_TIEMPO[k].map(s => `<button data-a="tiempo" data-k="${k}" data-v="${s}" aria-pressed="${a[k] === s}">${TXT_T(s)}</button>`).join('')}</div>`;
  return `${titulo('Ajustes', `${n} jugadores.`)}
  <div class="tarj"><div class="fila-aj"><span><b>Impostores</b><small>Con más de uno se juega por eliminación.</small></span>${pasos('impostores', Math.min(a.impostores, R.maxImpostores(n)), 1, R.maxImpostores(n), 'Impostores')}</div>
  <div class="fila-aj"><span><b>Vueltas de palabras</b><small>Antes de debatir y votar.</small></span>${pasos('vueltas', a.vueltas, 1, 3, 'Vueltas')}</div>
  ${interruptor('pista', a.pista, 'Pista para el impostor', 'Además de la categoría, que la ve siempre.')}
  ${interruptor('ultimaOportunidad', a.ultimaOportunidad, 'Última oportunidad', 'Si pillan al impostor, puede ganar adivinando la palabra.')}</div>
  ${tiempos('tiempoPalabra', 'Tiempo por turno de palabra')}${tiempos('tiempoDebate', 'Tiempo de debate')}${tiempos('tiempoVoto', 'Tiempo para votar')}
  <h3 class="et">Categorías</h3><div class="chips">${CATS.map(c => `<button data-a="cat" data-v="${c}" aria-pressed="${a.categorias.includes(c)}">${catNombre(c)}</button>`).join('')}</div>
  ${barra(boton('ir:jugadores', 'Jugadores', 'sec'), boton('empezar', 'Empezar ronda'))}`;
};

/* Reparto: el móvil pasa de mano en mano; cada uno mantiene pulsado para ver su papel. */
P_.reparto = () => {
  const ro = r(), id = P.jugadores.map(j => j.id).find(x => !ro.vistos.includes(x)), j = J(id);
  const n = ro.vistos.length, tot = P.jugadores.length;
  if (V.quien !== id) V = { p: null, quien: id, ver: false, mirado: false };
  if (!V.ver) return `${titulo(`Pásale el móvil a ${esc(j.nombre)}`, `${n} de ${tot} han visto su papel. Que no mire nadie más.`)}
   <div class="centro">${busto(id, 'grande')}</div>
   ${barra(boton('soy', `Soy ${esc(j.nombre)}`))}`;
  const imp = ro.impostores.includes(id);
  const papel = imp
    ? `<p class="papel-t imp">Eres el impostor</p><p class="papel-s">No sabes la palabra. Categoría: <b>${catNombre(ro.categoria)}</b>.${P.ajustes.pista ? ` Pista: <b>${esc(ro.pista)}</b>.` : ''}${P.ajustes.impostores > 1 ? ' Hay más impostores, pero no sabes quiénes.' : ''}</p>`
    : `<p class="papel-t">La palabra es <b>${esc(ro.palabra)}</b></p><p class="papel-s">Categoría: <b>${catNombre(ro.categoria)}</b>. Di algo relacionado, sin ponérselo fácil al impostor.</p>`;
  return `${titulo(`${esc(j.nombre)}, tu papel`, 'Mantén pulsado para verlo. Al soltar se tapa.')}
  <div class="papel" data-hold tabindex="0" role="button" aria-label="Mantén pulsado para ver tu papel">
   <div class="papel-tapa"><span>Mantén pulsado</span></div>
   <div class="papel-ver"><div class="pared ficha-poli">${A.figura(j.avatar, { recorte: 1, fondo: 1, palabra: imp ? '???' : ro.palabra.toUpperCase(), cat: `Nº ${num(id)} · ${fuente.nombre(ro.categoria).toUpperCase()}` })}</div>${papel}</div>
  </div>
  ${barra(boton('visto', 'Ya lo he visto', 'pri', V.mirado ? '' : 'disabled'))}
  <p class="nota" id="sigue">${n + 1 < tot ? `Después, pásale el móvil a ${esc(J(P.jugadores.map(x => x.id).find(x => x !== id && !ro.vistos.includes(x))).nombre)}.` : 'Eres el último: después empiezan las palabras.'}</p>`;
};

P_.palabras = () => {
  const ro = r(), id = ro.orden[ro.turno];
  const vueltas = P.ajustes.vueltas;
  return `${titulo(`Le toca a ${nombre(id)}`, ro.turno === 0 && ro.vuelta === 1 ? `Empieza ${nombre(id)}, elegido al azar. Seguid el orden de la mesa.` : 'Di en voz alta una palabra relacionada. Sin repetir.')}
  ${vueltas > 1 ? `<p class="chip-l">Vuelta ${ro.vuelta} de ${vueltas}</p>` : ''}
  <div class="centro">${busto(id, 'grande turno')}</div>
  ${ro.finFase ? '<div id="tmp"></div>' : ''}
  <ol class="orden">${ro.orden.map((x, i) => `<li class="${i < ro.turno ? 'ya' : i === ro.turno ? 'ahora' : ''}">${busto(x)}<span>${nombre(x)}</span></li>`).join('')}</ol>
  ${barra(boton('hecho', ro.turno + 1 < ro.orden.length || ro.vuelta < vueltas ? 'Hecho, siguiente' : 'Hecho, a debatir'))}`;
};

P_.debate = () => `${titulo('Debate', '¿Quién no sabía de qué hablaba? Discutidlo en voz alta.')}
  ${r().finFase ? '<div id="tmp"></div>' : ''}
  ${rueda(E.vivos(P))}
  ${barra(boton('aVotar', 'A votar'))}`;

/* Votación: se pasa el móvil y cada uno vota en secreto. */
P_.votacion = () => {
  const ro = r(), v = E.siguienteVotante(P), hechos = Object.keys(ro.votos).length, tot = E.vivos(P).length;
  const tmp = ro.finFase ? '<div id="tmp"></div>' : '';
  if (!v) return `${titulo('Ya han votado todos', 'Dejad el móvil donde lo veáis todos.')}${tmp}
   <div class="centro">${rueda(E.vivos(P), { nombres: true })}</div>${barra(boton('revelar', 'Revelar'))}`;
  if (V.votante !== v) V = { p: null, votante: v, elegir: false, sel: null };
  if (!V.elegir) return `${titulo(`Pásale el móvil a ${nombre(v)}`, `${hechos} de ${tot} han votado. El voto es secreto.`)}${tmp}
   <div class="centro">${busto(v, 'grande')}</div>${barra(boton('voyAVotar', `Soy ${nombre(v)}, voy a votar`))}`;
  const otros = E.vivos(P).filter(x => x !== v);
  return `${titulo('¿Quién es?', `${nombre(v)}, toca al sospechoso. Nadie más lo verá.`)}${tmp}
  ${rueda(otros, { tocar: true, sel: V.sel })}
  <p class="nota">Desliza para ver a todos.</p>
  ${barra(boton('votar:paso', 'Paso', 'sec'), boton('votar', V.sel ? `Acusar a ${nombre(V.sel)} (nº ${num(V.sel)})` : 'Elige a alguien', 'pri', V.sel ? '' : 'disabled'))}`;
};

const listaVotos = votos => `<details class="votos"><summary>Quién votó a quién</summary><ul>${Object.entries(votos).map(([a, b]) => `<li><b>${nombre(a)}</b> → ${b ? nombre(b) : '<i>pasó</i>'}</li>`).join('')}</ul></details>`;
P_.revelacion = () => {
  const ro = r(), u = E.ultima(ro), k = ro.acusaciones.length;
  const nuevo = V.revelado !== k;
  if (nuevo) { V.revelado = k; V.animar = true; }
  if (u.empate) return `${titulo('¡Empate!', 'Nadie queda acusado. Con empate gana el impostor.')}${listaVotos(u.votos)}${barra(boton('seguir', 'Ver quién era'))}`;
  const imp = u.eraImpostor;
  const sig = u.resultado === 'oportunidad' ? 'Última oportunidad' : u.resultado === 'sigue' ? 'Seguir jugando' : 'Ver el resultado';
  const quedan = u.resultado === 'sigue' ? `<p class="sub">${imp ? 'Pero aún quedan impostores en la rueda.' : 'Los impostores siguen en la rueda.'} Otra vuelta con los que quedan.</p>` : '';
  return `<div class="rev${V.animar ? ' rev-espera' : ''}">
   ${titulo(`${nombre(u.acusado)} ${imp ? 'era el impostor' : 'era inocente'}`, `El más votado, con ${u.conteo[u.acusado]} ${plural(u.conteo[u.acusado], 'voto', 'votos')}.`)}
   <div class="rev-p pared">${A.figura(J(u.acusado).avatar, { num: num(u.acusado), fondo: 1, sello: imp ? SELLO_IMP : SELLO_INO })}</div>
   <p class="rev-redoble" aria-hidden="true">Y el más votado es…</p>
   ${quedan}${listaVotos(u.votos)}
   ${barra(boton('seguir', sig))}</div>`;
};

P_.oportunidad = () => {
  const ro = r(), id = E.ultima(ro).acusado;
  return `${titulo(`${nombre(id)}, última oportunidad`, 'Di en voz alta cuál crees que era la palabra. Si aciertas, ganas tú.')}
  <div class="centro">${busto(id, 'grande')}</div>
  ${V.mostrar ? `<p class="palabra">${esc(ro.palabra)}</p><p class="sub centro-t">¿Ha acertado?</p>${barra(boton('acierto:no', 'Ha fallado', 'sec'), boton('acierto:si', 'Ha acertado'))}`
    : barra(boton('mostrar', 'Ya lo ha dicho: enseñar la palabra'))}`;
};

P_.fin = () => {
  const ro = r(), gImp = ro.ganador === 'impostores', varios = ro.impostores.length > 1;
  const sellos = Object.fromEntries(ro.impostores.map(id => [id, SELLO_IMP]));
  const quien = ro.impostores.map(nombre).join(' y ');
  const motivo = ro.acerto ? `${nombre(ro.acerto)} ha adivinado la palabra.` : gImp ? (E.ultima(ro)?.empate ? 'Ha habido empate en la votación.' : `${plural(ro.impostores.length, 'El impostor era', 'Los impostores eran')} ${quien}.`) : `${plural(ro.impostores.length, 'El impostor era', 'Los impostores eran')} ${quien}.`;
  return `<p class="chip-l">Ronda ${ro.n}</p>
  <h1 class="tit veredicto">${gImp ? (varios ? 'Ganan los <em>impostores</em>' : 'Gana el <em>impostor</em>') : 'Ganan los <em>inocentes</em>'}</h1>
  <p class="sub">${motivo}</p>
  <div class="res-p"><span>La palabra era</span><b>${esc(ro.palabra)}</b><span>${catNombre(ro.categoria)} · pista: ${esc(ro.pista)}</span></div>
  ${rueda(P.jugadores.map(j => j.id), { sellos })}
  ${barra(boton('ir:stats', 'Estadísticas', 'sec'), boton('empezar', 'Otra ronda'))}
  ${boton('ir:jugadores', 'Cambiar jugadores o ajustes', 'sec ancho')}`;
};

const RANK = [['impostor', 'Más veces impostor', 'veces'], ['ganaImpostor', 'Más victorias como impostor', 'victorias'], ['ganaInocente', 'Más victorias como inocente', 'victorias'], ['votosAcertados', 'Más votos acertados', 'votos'], ['palabrasAcertadas', 'Más palabras acertadas en la última oportunidad', 'aciertos']];
P_.stats = () => {
  const hist = V.hist ? HIST.load() || [] : P.historial, s = ST.calcular(hist);
  const camp = { impostor: 'impostor', ganaImpostor: 'ganaImpostor', ganaInocente: 'ganaInocente', votosAcertados: 'votosAcertados', palabrasAcertadas: 'palabrasAcertadas' };
  return `${titulo('Estadísticas')}
  <div class="pest pest-s" role="tablist">${[['', 'Esta partida'], ['1', 'Todas en este móvil']].map(([v, l]) => `<button role="tab" data-a="hist" data-v="${v}" aria-selected="${!!V.hist === !!v}">${l}</button>`).join('')}</div>
  <div class="cifras"><div><b class="num">${s.rondas}</b><span>${plural(s.rondas, 'ronda', 'rondas')}</span></div><div><b class="num">${s.impostores || 0}</b><span>ganan impostores</span></div><div><b class="num">${s.inocentes || 0}</b><span>ganan inocentes</span></div></div>
  ${s.rondas ? RANK.map(([k, t, u]) => `<h3 class="et">${t}</h3>${s.rankings[k].length ? `<ol class="rank">${s.rankings[k].map(j => `<li><span>${esc(j.nombre)}</span><b class="num">${j[camp[k]]}</b></li>`).join('')}</ol>` : '<p class="nota">Nadie todavía.</p>'}`).join('') : '<p class="nota">Aún no hay rondas terminadas.</p>'}
  ${V.hist && s.rondas ? boton('borrarHist', V.borrar ? '¿Seguro? Toca otra vez para borrar' : 'Borrar el histórico de este móvil', 'sec ancho peligro') : ''}
  ${barra(boton('volver', 'Volver', 'sec'))}`;
};

P_.ayuda = () => `${titulo('Cómo se juega')}
  <div class="texto">
  <p>Todos reciben la misma <b>palabra secreta</b> menos el <b>impostor</b>, que solo sabe la categoría (y una pista, si está activada). Nadie sabe quién es.</p>
  <ol>
   <li><b>Reparto.</b> Pasaos el móvil: cada uno mantiene pulsado para ver su papel.</li>
   <li><b>Palabras.</b> Por turnos, cada uno dice en voz alta una palabra relacionada con la secreta, sin repetir. Nunca empieza el impostor.</li>
   <li><b>Debate.</b> Discutid quién parece no saber de qué va la cosa.</li>
   <li><b>Votación.</b> Pasaos el móvil y votad en secreto. El más votado queda acusado.</li>
  </ol>
  <p>Si el acusado es el impostor, ganan los inocentes… salvo que adivine la palabra en su <b>última oportunidad</b>. Si acusáis a un inocente o hay <b>empate</b>, gana el impostor.</p>
  <p>Con <b>varios impostores</b> se juega por eliminación: el más votado sale de la rueda y se sigue hasta que caen todos los impostores (ganan los inocentes) o hay tantos impostores como inocentes (ganan ellos).</p>
  </div>${barra(boton('volver', 'Volver', 'sec'))}`;

/* ---------- Pintar ---------- */
let reloj = null;
const MUSICA = { inicio: 'sala', jugadores: 'sala', ficha: 'sala', ajustes: 'sala', ayuda: 'sala', reparto: 'sala', palabras: 'palabras', debate: 'debate', votacion: 'votacion', revelacion: null, oportunidad: null, fin: 'final', stats: 'final' };
function pintar() {
  const p = pantalla();
  reloj?.parar(); reloj = null;
  document.body.dataset.p = p;
  $('app').innerHTML = P_[p]();
  const enJuego = r() && !V.p;
  $('cabChip').textContent = enJuego ? `Ronda ${r().n}` : '';
  $('cabChip').classList.toggle('hide', !enJuego);
  S.musica(MUSICA[p]);
  if (enJuego && r().finFase && $('tmp')) montarReloj();
  if (p === 'revelacion' && V.animar) animarRevelacion();
  if (p === 'reparto' && V.ver) montarPapel();
}

const TOTAL = { palabras: 'tiempoPalabra', debate: 'tiempoDebate', votacion: 'tiempoVoto' };
function montarReloj() {
  const ro = r(), fase = ro.fase, fin = ro.finFase;
  reloj = Temporizador.montar($('tmp'), {
    fin, total: P.ajustes[TOTAL[fase]],
    cadaSegundo: s => { if (s > 0 && s <= 5) S.efecto('tictac'); },
    alAcabar: () => {
      if (!r() || r().fase !== fase || r().finFase !== fin) return;
      if (fase === 'palabras') { toast('¡Tiempo!'); S.efecto('turno'); hacer(E.hecho(P, ahora())); }
      else if (fase === 'debate') { toast('Se acabó el debate: a votar'); hacer(E.aVotar(P, ahora())); }
      else if (fase === 'votacion') { toast('Se acabó el tiempo: quien no ha votado, pasa'); revelar(); }
    },
  });
}

function animarRevelacion() {
  const el = document.querySelector('.rev');
  if (!el || SB.reducedMotion) { V.animar = false; el?.classList.remove('rev-espera'); S.efecto('sello'); return; }
  S.efecto('redoble');
  setTimeout(() => { V.animar = false; el.classList.remove('rev-espera'); el.classList.add('rev-ya'); setTimeout(() => S.efecto('sello'), 350); }, 1600);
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

/* ---------- Acciones ---------- */
function empezar() {
  if (P.jugadores.length < R.MIN_JUGADORES) { ir('jugadores'); return; }
  V = { p: null };
  S.efecto('inicio');
  hacer(E.empezarRonda(P, { fuente }));
  scrollTo(0, 0);
}
function revelar() { S.efecto('todos'); V = { p: null }; hacer(E.cerrarVotacion(P)); scrollTo(0, 0); }
function editar(id) {
  const j = id ? J(id) : null;
  V = { p: 'ficha', ficha: { id, a: j ? { ...j.avatar } : A.azar(), nombre: j ? j.nombre : '', tab: 'cara' }, volver: 'jugadores' };
  pintar(); scrollTo(0, 0);
}
function guardarFicha() {
  const f = V.ficha, nm = f.nombre.trim();
  if (!nm) { toast('Ponle un nombre'); $('nm')?.focus(); return; }
  if (P.jugadores.some(j => j.id !== f.id && ST.clave(j.nombre) === ST.clave(nm))) { toast('Ya hay alguien con ese nombre'); return; }
  const P2 = JSON.parse(JSON.stringify(P));
  if (f.id) Object.assign(P2.jugadores.find(j => j.id === f.id), { nombre: nm, avatar: f.a });
  else { P2.jugadores.push({ id: E.nuevoId(P2), nombre: nm, avatar: f.a }); S.efecto('entra'); }
  guardar(P2); ir('jugadores');
}
const cambiaJugadores = fn => { const P2 = JSON.parse(JSON.stringify(P)); fn(P2); hacer(P2); };
const mover = (id, d) => cambiaJugadores(P2 => { const l = P2.jugadores, i = l.findIndex(j => j.id === id), k = i + d; if (k >= 0 && k < l.length) [l[i], l[k]] = [l[k], l[i]]; });
const ajuste = fn => cambiaJugadores(P2 => fn(P2.ajustes));

const ACC = {
  'ir': x => ir(x), empezar, editar: (_, b) => editar(b.dataset.id), nuevo: () => editar(null),
  subir: (_, b) => mover(b.dataset.id, -1), bajar: (_, b) => mover(b.dataset.id, 1),
  quitar: (_, b) => cambiaJugadores(P2 => { P2.jugadores = P2.jugadores.filter(j => j.id !== b.dataset.id); }),
  pest: (_, b) => { V.ficha.tab = b.dataset.t; pintar(); document.querySelector('.panel')?.scrollTo(0, 0); },
  pieza: (_, b) => { const v = b.dataset.v; V.ficha.a[b.dataset.k] = /^\d+$/.test(v) ? +v : v; S.efecto('toque'); const y = document.querySelector('.panel')?.scrollTop; pintar(); const pn = document.querySelector('.panel'); if (pn) pn.scrollTop = y; },
  azar: () => { V.ficha.a = A.azar(); pintar(); },
  cancelarFicha: () => ir('jugadores'), guardarFicha,
  paso: (_, b) => ajuste(a => { const k = b.dataset.k, max = k === 'vueltas' ? 3 : R.maxImpostores(P.jugadores.length); a[k] = Math.max(1, Math.min(max, Math.min(a[k], max) + +b.dataset.d)); }),
  intr: (_, b) => ajuste(a => { a[b.dataset.k] = !a[b.dataset.k]; }),
  tiempo: (_, b) => ajuste(a => { a[b.dataset.k] = +b.dataset.v; }),
  cat: (_, b) => ajuste(a => { const c = b.dataset.v, l = a.categorias; if (l.includes(c)) { if (l.length > 1) a.categorias = l.filter(x => x !== c); else toast('Deja al menos una categoría'); } else a.categorias = CATS.filter(x => x === c || l.includes(x)); }),
  soy: () => { V.ver = true; pintar(); },
  visto: () => { const id = V.quien; V = { p: null }; hacer(E.visto(P, id, ahora())); scrollTo(0, 0); },
  hecho: () => { S.efecto('turno'); hacer(E.hecho(P, ahora())); },
  aVotar: () => { V = { p: null }; hacer(E.aVotar(P, ahora())); },
  voyAVotar: () => { V.elegir = true; pintar(); },
  elegir: (_, b) => { V.sel = b.dataset.id; S.efecto('toque'); const x = document.querySelector('.rueda')?.scrollLeft; pintar(); const rr = document.querySelector('.rueda'); if (rr) rr.scrollLeft = x; },
  votar: x => { const a = x === 'paso' ? null : V.sel; S.efecto('voto'); const v = V.votante; V = { p: null }; const P2 = E.votar(P, v, a); hacer(P2); if (!E.siguienteVotante(P2)) S.efecto('todos'); scrollTo(0, 0); },
  revelar,
  seguir: () => { V = { p: null }; hacer(E.seguir(P, ahora())); if (r().fase === 'fin') S.efecto(r().ganador === 'impostores' ? 'gana-impostor' : 'ganan-inocentes'); scrollTo(0, 0); },
  mostrar: () => { V.mostrar = true; pintar(); },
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
  if (e.target.id !== 'nm' || !V.ficha) return;
  V.ficha.nombre = e.target.value;
  const k = V.ficha.id ? num(V.ficha.id) : P.jugadores.length + 1;
  document.querySelector('.ficha-v').innerHTML = A.figura(V.ficha.a, { recorte: 1, fondo: 1, palabra: (e.target.value.trim() || '?').toUpperCase(), cat: `SOSPECHOSO Nº ${k}` });
});
$('app').addEventListener('keydown', e => { if (e.target.id === 'nm' && e.key === 'Enter') { e.preventDefault(); e.target.blur(); } });

/* ---------- Menú ---------- */
const menu = $('menu');
function pintarMenu() {
  const libre = !E.enCurso(P);
  $('menuL').innerHTML = [
    libre ? `<button data-m="jugadores">Jugadores</button><button data-m="ajustes">Ajustes</button>` : '',
    `<button data-m="stats">Estadísticas</button><button data-m="ayuda">Cómo se juega</button>`,
    `<button data-m="efectos" role="switch" aria-checked="${S.ajustes.efectos}">Efectos de sonido <i></i></button>`,
    `<button data-m="musica" role="switch" aria-checked="${S.ajustes.musica}">Música <i></i></button>`,
    P.ronda || P.historial.length ? `<button data-m="terminar" class="peligro">${V.terminar ? '¿Seguro? Toca otra vez' : 'Terminar la partida'}</button>` : '',
    `<a href="../" data-exit>Salir al menú de juegos</a>`,
  ].join('');
}
$('menuBtn').addEventListener('click', () => { V.terminar = false; pintarMenu(); menu.showModal(); });
menu.addEventListener('click', e => {
  if (e.target === menu || e.target.closest('[data-cerrar]')) { menu.close(); return; }
  const b = e.target.closest('[data-m]');
  if (!b) return;
  const m = b.dataset.m;
  if (m === 'efectos' || m === 'musica') { S.cambiar(m); pintarMenu(); return; }
  if (m === 'terminar') {
    if (!V.terminar) { V.terminar = true; pintarMenu(); return; }
    const P2 = E.nueva(CATS); P2.jugadores = P.jugadores; P2.ajustes = P.ajustes;
    menu.close(); guardar(P2); ir('inicio'); toast('Partida terminada'); return;
  }
  menu.close(); ir(m);
});

pintar();
}
