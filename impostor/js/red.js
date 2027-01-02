/*
 * Partida del Impostor entre varios móviles: lo que se cuenta a cada uno y lo que se acepta de
 * cada uno. Sin interfaz ni red (se prueba con `npm test`). Global: ImpostorRed.
 * Depende de ImpostorEstado (js/estado.js). La red la pone assets/js/sala.js.
 *
 * El móvil que crea la partida (anfitrión) guarda la partida entera y es el único que la cambia.
 * A los demás (invitados y pantalla de ayuda) les manda:
 *   estado  la partida sin secretos (`publico`): ni la palabra, ni quién es impostor, ni a quién
 *           ha votado cada uno hasta que se revela.
 *   papel   a cada móvil, solo el papel de sus jugadores (`papeles`).
 * Y de cada invitado acepta, si toca y si el jugador es de ese móvil (`aplicar`):
 *   visto { jugador }          ya ha visto su papel
 *   hecho { jugador }          ha dicho su palabra (solo en su turno)
 *   voto  { jugador, a }       su voto (a: id o null para pasar)
 *   adivina { jugador }        dice que es el impostor y va a decir la palabra (según el ajuste)
 *
 * Cada jugador de un invitado lleva `disp` (el id fijo del móvil) y `k` (su número en ese móvil),
 * para reconocerlo cuando el móvil vuelve a entrar, y `u`, el identificador secreto de su ficha: lo
 * crea y lo guarda su móvil, no se enseña a los demás y vale aunque cambie de nombre o de pestaña.
 */
const ImpostorRed = (() => {
  const E = typeof ImpostorEstado !== 'undefined' ? ImpostorEstado : require('./estado.js');
  const PREFIJO = 'scoreboard-impostor-';
  const MAX_JUGADORES = 12;
  const idSala = codigo => PREFIJO + codigo;
  const idAyuda = codigo => PREFIJO + 'ayuda-' + codigo;
  const copia = x => JSON.parse(JSON.stringify(x));
  const clave = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

  /* La partida sin secretos. Al terminar la ronda ya se puede saber todo. */
  function publico(P, { historial = 100 } = {}) {
    const r = P.ronda, fin = !!r && r.fase === 'fin';
    return {
      v: 1,
      ajustes: P.ajustes,
      jugadores: P.jugadores.map(({ id, nombre, avatar, disp }) => ({ id, nombre, avatar, disp: disp || null })),
      historial: P.historial.slice(-historial),
      usadas: [],
      ronda: r && {
        n: r.n, fase: r.fase, vistos: r.vistos, orden: r.orden, vuelta: r.vuelta, turno: r.turno,
        votos: Object.fromEntries(Object.keys(r.votos).map(k => [k, true])),
        acusaciones: r.acusaciones, eliminados: r.eliminados, finFase: r.finFase, ganador: r.ganador, acerto: r.acerto,
        categoria: fin ? r.categoria : null, palabra: fin ? r.palabra : '', pista: fin ? r.pista : '',
        impostores: fin ? r.impostores : [],
      },
    };
  }

  /* Cambia cuando cambia el historial: con esto se sabe si un móvil ya lo tiene. */
  const claveHistorial = P => `${P.historial.length}|${JSON.stringify(P.historial[P.historial.length - 1] || null)}`;

  /* El papel de un jugador de la ronda en curso. */
  function papelDe(P, id) {
    const r = P.ronda, imp = r.impostores.includes(id);
    return imp
      ? { impostor: true, categoria: P.ajustes.categoria === false ? null : r.categoria, pista: P.ajustes.pista ? r.pista : null, varios: r.impostores.length > 1 }
      : { impostor: false, categoria: r.categoria, palabra: r.palabra };
  }

  const deDispositivo = (P, disp) => P.jugadores.filter(j => j.disp === disp).map(j => j.id);

  /* Solo los papeles de los jugadores de ese móvil. */
  function papeles(P, disp) {
    if (!P.ronda) return null;
    return { ronda: P.ronda.n, jugadores: Object.fromEntries(deDispositivo(P, disp).map(id => [id, papelDe(P, id)])) };
  }

  /* Lo que manda un móvil sobre sus jugadores: [{ k, u, nombre, avatar }], ya limpio. */
  function limpiarLista(lista, valido = () => true) {
    if (!Array.isArray(lista)) return [];
    const vistos = new Set();
    return lista.slice(0, MAX_JUGADORES).map(j => ({
      k: String(j?.k ?? '').slice(0, 12), nombre: String(j?.nombre ?? '').trim().slice(0, 12), avatar: j?.avatar,
      u: /^[a-z0-9]{8,40}$/.test(j?.u) ? j.u : null,
    })).filter(j => j.k && j.nombre && j.avatar && typeof j.avatar === 'object' && valido(j.avatar) && !vistos.has(j.k) && vistos.add(j.k));
  }

  /* Un nombre que no tenga nadie más (Ana, Ana 2, Ana 3…). */
  function nombreLibre(nombre, otros) {
    const usados = new Set(otros.map(clave));
    if (!usados.has(clave(nombre))) return nombre;
    for (let i = 2; ; i++) {
      const n = `${nombre.slice(0, 9)} ${i}`;
      if (!usados.has(clave(n))) return n;
    }
  }

  /* Quien ya jugaba con otro `disp` que no está conectado pasa a este móvil. */
  function recuperar(P0, disp, lista, conectado) {
    let P = P0;
    for (const x of lista) {
      const i = x.u ? P.jugadores.findIndex(j => j.u === x.u && j.disp !== disp) : -1;
      if (i < 0 || conectado(P.jugadores[i].disp) || P.jugadores.some(j => j.disp === disp && j.k === x.k)) continue;
      if (P === P0) P = copia(P0);
      Object.assign(P.jugadores[i], { disp, k: x.k });
    }
    return P;
  }

  /*
   * Entra o vuelve un móvil con sus jugadores. Con una ronda en marcha no se toca la partida:
   * los que ya estaban siguen jugando y los nuevos esperan a la siguiente (`espera`).
   * Si alguien vuelve desde otra pestaña u otra sesión y la de antes ya no está conectada
   * (`conectado(disp)`), sigue siendo el mismo jugador, también a mitad de ronda.
   * Devuelve { P, tuyos: { k: id }, espera, lleno }.
   */
  function unir(P0, disp, lista0, { valido, maximo = MAX_JUGADORES, conectado = () => false } = {}) {
    const lista = limpiarLista(lista0, valido);
    P0 = recuperar(P0, disp, lista, conectado);
    const es = (j, x) => j.disp === disp && (j.u && x.u ? j.u === x.u : j.k === x.k);
    const suyos = P0.jugadores.filter(j => j.disp === disp);
    const tuyosDe = P => Object.fromEntries(P.jugadores.filter(j => j.disp === disp).map(j => [j.k, j.id]));
    if (E.enCurso(P0)) {
      const espera = lista.some(x => !suyos.some(j => es(j, x)));
      return { P: P0, tuyos: tuyosDe(P0), espera, lleno: false };
    }
    const otros = P0.jugadores.filter(j => j.disp !== disp);
    if (otros.length + lista.length > maximo) return { P: P0, tuyos: tuyosDe(P0), espera: false, lleno: true };
    const P = copia(P0);
    // Se queda en su sitio de la mesa quien ya estaba; los nuevos, al final.
    const nuevos = [], libre = u => !!u && !P.jugadores.concat(nuevos).some(j => j.u === u);
    P.jugadores = P.jugadores.filter(j => j.disp !== disp || lista.some(x => es(j, x)));
    for (const x of lista) {
      const j = P.jugadores.find(y => es(y, x));
      const nombres = P.jugadores.filter(y => y !== j).map(y => y.nombre).concat(nuevos.map(y => y.nombre));
      const nombre = nombreLibre(x.nombre, nombres);
      if (j) Object.assign(j, { nombre, avatar: x.avatar, k: x.k }, !j.u && libre(x.u) ? { u: x.u } : null);
      else nuevos.push({ id: null, nombre, avatar: x.avatar, disp, k: x.k, ...(libre(x.u) ? { u: x.u } : null) });
    }
    for (const j of nuevos) { j.id = E.idPara(P, j); P.jugadores.push(j); }
    for (const j of P.jugadores) if (j.u) (P.conocidos ||= {})[j.u] = j.id;
    return { P, tuyos: tuyosDe(P), espera: false, lleno: false };
  }

  /* Quita los jugadores de un móvil (fuera de una ronda). */
  function quitarDispositivo(P0, disp) {
    if (E.enCurso(P0) || !P0.jugadores.some(j => j.disp === disp)) return P0;
    const P = copia(P0);
    P.jugadores = P.jugadores.filter(j => j.disp !== disp);
    return P;
  }

  /* Lo que pide un invitado, si toca y si es sobre un jugador suyo. Si no, la misma partida. */
  function aplicar(P, disp, m, ahora) {
    const r = P.ronda;
    if (!r || !m || typeof m !== 'object') return P;
    const mio = P.jugadores.some(j => j.id === m.jugador && j.disp === disp);
    if (!mio) return P;
    if (m.t === 'visto' && r.fase === 'reparto') return E.visto(P, m.jugador, ahora);
    if (m.t === 'hecho' && r.fase === 'palabras' && r.orden[r.turno] === m.jugador) return E.hecho(P, ahora);
    if (m.t === 'adivina') return E.adivina(P, m.jugador, ahora);
    if (m.t === 'voto' && r.fase === 'votacion' && (m.a === null || typeof m.a === 'string')) return E.votar(P, m.jugador, m.a);
    return P;
  }

  return { PREFIJO, MAX_JUGADORES, idSala, idAyuda, clave, publico, claveHistorial, papelDe, papeles, deDispositivo, limpiarLista, unir, quitarDispositivo, aplicar };
})();

if (typeof module !== 'undefined') module.exports = ImpostorRed;
