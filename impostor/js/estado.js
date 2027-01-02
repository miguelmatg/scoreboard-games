/*
 * Máquina de estados de la partida del Impostor, sin interfaz (se prueba con `npm test`).
 * Global: ImpostorEstado. Depende de ImpostorRules (js/rules.js).
 *
 * Todas las funciones reciben la partida y devuelven una partida nueva (no la modifican), para
 * poder guardarla tal cual en localStorage. `ahora` es la hora en ms (Date.now()) y `azar`, una
 * función como Math.random (por defecto, R.azarSeguro); se inyectan para probarlo.
 *
 * Fases de la ronda:
 *   reparto → palabras (× vueltas) → debate → votacion → revelacion
 *   revelacion → oportunidad (si pillan a un impostor y está activada) → …
 *   revelacion / oportunidad → palabras (otra vuelta con la misma palabra) | fin
 *   palabras / debate → oportunidad (el impostor se descubre para adivinar, según `adivinar`)
 *                     → revelacion (quien dijo serlo era inocente)
 *
 * Ajustes de reglas:
 *   adivinar   cuándo puede decir la palabra el impostor: 'pillado' (última oportunidad al
 *              acusarle), 'turno' (en su turno de palabra), 'siempre' (en las palabras y el
 *              debate) o 'nunca'. Fuera de 'pillado', si le pillan pierde sin más.
 *   seguir     si acusan a un inocente, sale de la rueda y se sigue con la misma palabra hasta
 *              que caen los impostores, adivinan la palabra o igualan a los inocentes.
 *   categoria  el impostor ve la categoría.
 *   competitivo  se cuentan puntos y se enseña la clasificación (js/stats.js). No cambia la ronda.
 */
const ImpostorEstado = (() => {
  const R = typeof ImpostorRules !== 'undefined' ? ImpostorRules : require('./rules.js');

  const AJUSTES = {
    impostores: 1, pista: true, categorias: null, vueltas: 1,
    tiempoPalabra: 30, tiempoDebate: 120, tiempoVoto: 0,
    sentido: 1, turnos: true,
    adivinar: 'pillado', seguir: true, categoria: true, competitivo: true,
  };
  const ADIVINAR = ['pillado', 'turno', 'siempre', 'nunca'];
  /* Partidas guardadas antes de `adivinar`: tenían ultimaOportunidad sí o no. */
  const competitivo = P => P.ajustes.competitivo !== false;
  const cuando = a => (ADIVINAR.includes(a.adivinar) ? a.adivinar : a.ultimaOportunidad === false ? 'nunca' : 'pillado');
  const OPCIONES_TIEMPO = { tiempoPalabra: [0, 15, 30, 60], tiempoDebate: [0, 60, 120, 180, 300], tiempoVoto: [0, 30, 60, 120] };

  const copia = x => JSON.parse(JSON.stringify(x));
  const fin = (seg, ahora) => (seg > 0 ? ahora + seg * 1000 : null);

  function nueva(categorias) {
    return { v: 1, ajustes: { ...AJUSTES, categorias: categorias.slice() }, jugadores: [], usadas: [], ronda: null, historial: [] };
  }

  /* Jugadores: { id, nombre, avatar }. El orden de la lista es el orden de la mesa. */
  /* Ids en el orden en que se habla: el de la mesa, o al revés si se cambia el sentido. */
  const idsMesa = P => { const ids = P.jugadores.map(j => j.id); return P.ajustes.sentido === -1 ? ids.reverse() : ids; };
  /* Fin del turno de palabra. Sin turnos (cada uno dice la suya en orden sin tocar nada) no hay reloj. */
  const finPalabra = (P, ahora) => (P.ajustes.turnos === false ? null : fin(P.ajustes.tiempoPalabra, ahora));

  /* Un id nunca se reutiliza en la partida, aunque se haya ido quien lo tenía: los puntos van por id. */
  const nuevoId = P => 'j' + (Math.max(0, ...P.jugadores.map(j => j.id)
    .concat(...P.historial.map(h => h.jugadores.map(j => j.id)), Object.values(P.conocidos || {}))
    .map(id => +id.slice(1) || 0)) + 1);

  const clave = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
  /* El id de quien entra: el que ya tenía si vuelve, y con él sus puntos. Se le reconoce por el
     identificador secreto de su ficha (`u`, lo guarda su móvil; P.conocidos: { u: id }) y, si no lo
     trae (otro móvil o una ficha hecha de nuevo), por el nombre con el que jugó, si ya no está. */
  function idPara(P, { u, nombre }) {
    const libre = id => id && !P.jugadores.some(j => j.id === id), suyo = u && P.conocidos?.[u];
    if (libre(suyo)) return suyo;
    for (let i = P.historial.length - 1; i >= 0; i--) {
      const j = P.historial[i].jugadores.find(x => clave(x.nombre) === clave(nombre));
      if (j && libre(j.id)) return j.id;
    }
    return nuevoId(P);
  }

  function empezarRonda(P0, { fuente, azar = R.azarSeguro }) {
    const P = copia(P0), a = P.ajustes, ids = P.jugadores.map(j => j.id);
    a.impostores = Math.min(a.impostores, R.maxImpostores(ids.length));
    const w = fuente.siguiente(a.categorias, P.usadas, azar);
    if (w.reinicio) P.usadas = [];
    P.usadas.push(w.palabra);
    const impostores = R.repartir(ids, a.impostores, azar);
    P.ronda = {
      n: P.historial.length + 1, categoria: w.categoria, palabra: w.palabra, pista: w.pista,
      impostores, eliminados: [], fase: 'reparto', vistos: [],
      orden: R.ordenTurnos(idsMesa(P), impostores, [], azar), vuelta: 1, turno: 0,
      votos: {}, acusaciones: [], finFase: null, ganador: null, acerto: null,
    };
    return P;
  }

  const vivos = P => P.jugadores.map(j => j.id).filter(id => !P.ronda.eliminados.includes(id));

  /* Cada jugador ve su papel pasando el móvil; cuando lo han visto todos, empiezan las palabras. */
  function visto(P0, id, ahora) {
    const P = copia(P0), r = P.ronda;
    if (r.fase !== 'reparto') return P0;
    if (!r.vistos.includes(id)) r.vistos.push(id);
    if (P.jugadores.every(j => r.vistos.includes(j.id))) {
      r.fase = 'palabras'; r.vuelta = 1; r.turno = 0; r.finFase = finPalabra(P, ahora);
    }
    return P;
  }

  /* Termina el turno de palabra (botón «Hecho» o fin del tiempo). Sin turnos, pasa al debate. */
  function hecho(P0, ahora) {
    const P = copia(P0), r = P.ronda;
    if (r.fase !== 'palabras') return P0;
    if (P.ajustes.turnos === false) { r.fase = 'debate'; r.finFase = fin(P.ajustes.tiempoDebate, ahora); }
    else if (r.turno + 1 < r.orden.length) { r.turno++; r.finFase = fin(P.ajustes.tiempoPalabra, ahora); }
    else if (r.vuelta < P.ajustes.vueltas) { r.vuelta++; r.turno = 0; r.finFase = fin(P.ajustes.tiempoPalabra, ahora); }
    else { r.fase = 'debate'; r.finFase = fin(P.ajustes.tiempoDebate, ahora); }
    return P;
  }

  function aVotar(P0, ahora) {
    const P = copia(P0), r = P.ronda;
    if (r.fase !== 'debate') return P0;
    r.fase = 'votacion'; r.votos = {}; r.finFase = fin(P.ajustes.tiempoVoto, ahora);
    return P;
  }

  /* Siguiente en votar al pasar el móvil (en orden de mesa entre los que siguen), o null. */
  const siguienteVotante = P => vivos(P).find(id => !(id in P.ronda.votos)) ?? null;

  function votar(P0, votante, a) {
    const r0 = P0.ronda;
    if (r0.fase !== 'votacion' || votante in r0.votos || !R.votoValido(votante, a, vivos(P0))) return P0;
    const P = copia(P0);
    P.ronda.votos[votante] = a;
    return P;
  }

  /* Cierra la votación con los votos que haya (quien no votó se abstiene) y revela. */
  function cerrarVotacion(P0) {
    const P = copia(P0), r = P.ronda, a = P.ajustes;
    if (r.fase !== 'votacion') return P0;
    for (const id of vivos(P)) if (!(id in r.votos)) r.votos[id] = null;
    const c = R.recuento(r.votos);
    const res = R.resolver({ jugadores: P.jugadores.map(j => j.id), impostores: r.impostores, eliminados: r.eliminados, acusado: c.acusado, empate: c.empate, ultimaOportunidad: cuando(a) === 'pillado', seguir: a.seguir !== false });
    r.acusaciones.push({ votos: r.votos, conteo: c.conteo, acusado: c.acusado, empate: c.empate, eraImpostor: c.acusado != null && r.impostores.includes(c.acusado), acerto: null, resultado: res.resultado });
    r.eliminados = res.eliminados; r.votos = {}; r.fase = 'revelacion'; r.finFase = null;
    return P;
  }

  const ultima = r => r.acusaciones[r.acusaciones.length - 1];

  function terminar(P, ganador) {
    const r = P.ronda;
    r.fase = 'fin'; r.ganador = ganador; r.finFase = null;
    P.historial.push({
      n: r.n, categoria: r.categoria, palabra: r.palabra, pista: r.pista,
      jugadores: P.jugadores.map(j => ({ id: j.id, nombre: j.nombre })),
      impostores: r.impostores, eliminados: r.eliminados, acusaciones: r.acusaciones, ganador, acerto: r.acerto,
    });
    return P;
  }

  function nuevaVuelta(P, azar) {
    const r = P.ronda;
    r.orden = R.ordenTurnos(idsMesa(P), r.impostores, r.eliminados, azar);
    r.fase = 'palabras'; r.vuelta = 1; r.turno = 0;
    return P;
  }

  /* Tras ver la revelación. */
  function seguir(P0, ahora, azar = R.azarSeguro) {
    const P = copia(P0), r = P.ronda;
    if (r.fase !== 'revelacion') return P0;
    const u = ultima(r);
    if (u.resultado === 'oportunidad') { r.fase = 'oportunidad'; return P; }
    if (u.resultado === 'sigue') { nuevaVuelta(P, azar); r.finFase = finPalabra(P, ahora); return P; }
    return terminar(P, u.resultado);
  }

  /* La mesa marca si el impostor pillado ha acertado la palabra. */
  function acierto(P0, si, ahora, azar = R.azarSeguro) {
    const P = copia(P0), r = P.ronda;
    if (r.fase !== 'oportunidad') return P0;
    const u = ultima(r);
    u.acerto = !!si;
    const res = R.resolver({ jugadores: P.jugadores.map(j => j.id), impostores: r.impostores, eliminados: r.eliminados.filter(id => id !== u.acusado), acusado: u.acusado, empate: false, ultimaOportunidad: true, acerto: !!si, seguir: P.ajustes.seguir !== false });
    u.resultado = res.resultado;
    if (si) r.acerto = u.acusado;
    if (res.resultado === 'sigue') { nuevaVuelta(P, azar); r.finFase = finPalabra(P, ahora); return P; }
    return terminar(P, res.resultado);
  }

  /* ¿Puede `id` descubrirse ahora para adivinar la palabra? (Lo puede intentar cualquiera: si
     no era impostor, se ve en la revelación.) */
  function puedeAdivinar(P, id) {
    const r = P.ronda, c = cuando(P.ajustes);
    if (!r || !vivos(P).includes(id)) return false;
    if (c === 'turno') return r.fase === 'palabras' && (P.ajustes.turnos === false || r.orden[r.turno] === id);
    if (c === 'siempre') return r.fase === 'palabras' || r.fase === 'debate';
    return false;
  }

  /* `id` dice que es el impostor y va a decir la palabra. Si lo es, pasa a su oportunidad (la
     mesa marca si acierta); si no, sale de la rueda como un inocente acusado. */
  function adivina(P0, id, ahora) {
    if (!puedeAdivinar(P0, id)) return P0;
    const P = copia(P0), r = P.ronda, imp = r.impostores.includes(id);
    const res = imp ? { resultado: 'oportunidad', eliminados: r.eliminados.concat(id) }
      : R.resolver({ jugadores: P.jugadores.map(j => j.id), impostores: r.impostores, eliminados: r.eliminados, acusado: id, empate: false, ultimaOportunidad: false, seguir: P.ajustes.seguir !== false });
    r.acusaciones.push({ votos: {}, conteo: {}, acusado: id, empate: false, eraImpostor: imp, acerto: null, resultado: res.resultado, adivina: true });
    r.eliminados = res.eliminados; r.votos = {}; r.finFase = null;
    r.fase = imp ? 'oportunidad' : 'revelacion';
    return P;
  }

  /* Al recargar, nunca se reanuda con un papel destapado: eso lo decide la interfaz; aquí solo
     se dice si hay partida empezada y sin terminar. */
  const enCurso = P => !!P && !!P.ronda && P.ronda.fase !== 'fin';

  return { AJUSTES, ADIVINAR, OPCIONES_TIEMPO, cuando, competitivo, puedeAdivinar, adivina, nueva, nuevoId, idPara, empezarRonda, vivos, visto, hecho, aVotar, siguienteVotante, votar, cerrarVotacion, seguir, acierto, enCurso, ultima };
})();

if (typeof module !== 'undefined') module.exports = ImpostorEstado;
