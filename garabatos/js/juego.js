/*
 * La partida de Garabatos, sin interfaz ni red (se prueba con `npm test`). Global: Juego.
 *
 * La guarda y la cambia solo el aparato que abre la sala (la tele, o un móvil si no hay tele).
 * Las funciones cambian la partida P que reciben y devuelven true si ha cambiado algo (no se
 * copia: lleva los dibujos dentro). `ahora` es Date.now() y `azar`, una función como Math.random.
 *
 * Un aparato (`disp`) lleva uno o dos jugadores; `k` distingue al primero del segundo.
 *
 * Fases: sala → libre → sala
 *        sala → dibujar → notas (dibujo a dibujo) → resultado → dibujar … → fin → sala
 *   dibujar    todos la misma frase a la vez. En un móvil de dos, primero uno y luego el otro:
 *              r.turnos[disp] = { cola: [ids], i, estado: 'dibujando' | 'pasar' | 'hecho', fin }
 *   notas      del 1 al 5 a cada dibujo, menos al propio, sin decir de quién es
 *   resultado  nota media de cada dibujo, que se suma a los puntos de su autor
 *
 * Teléfono roto: sala → cadena → final → cadena … → sala. Una sola frase y una persona cada vez:
 *   cadena     el primero dibuja la frase, el siguiente ve solo ese dibujo y adivina, el otro dibuja
 *              lo adivinado… Quien no hace nada se salta y el siguiente recibe lo mismo.
 *              r.estado = 'pasar' (aún no ha tocado «Empezar») | 'jugando'
 *   final      se enseña la cadena paso a paso: r.ver = 0 (la frase original), 1… (cada eslabón)
 *              y, al acabar, uno más: la cadena entera
 */
const Juego = (() => {
  const F = typeof Frases !== 'undefined' ? Frases : require('./frases.js');
  const MAX_JUGADORES = 12, MIN_JUGADORES = 2, POR_MOVIL = 2;
  const OPCIONES = { modo: ['clasico', 'telefono', 'libre'], dificultad: Object.keys(F.LISTAS), rondas: [1, 2, 3, 4, 5], tiempo: [30, 60, 90, 0] };
  /* En ms. entrada: para leer la frase antes de que corra el reloj. pasar: para pasarse el móvil.
     margen: lo que se espera a que llegue un dibujo tras acabar el tiempo. ida: lo que se espera a
     un móvil que se ha ido; al votar se espera menos (idaNotas), que un voto que falta no importa.
     Teléfono roto: adivinar, para escribir la respuesta; ver*, lo que dura cada paso del final. */
  const T = { entrada: 4000, pasar: 30000, notas: 45000, margen: 8000, ida: 60000, idaNotas: 10000, adivinar: 30000, verDibujo: 7000, verFrase: 4000 };
  const minimo = P => (P.ajustes.modo === 'telefono' ? 3 : MIN_JUGADORES);

  const entero = (n, azar) => Math.floor(azar() * n);
  function barajar(l, azar) {
    const r = l.slice();
    for (let i = r.length - 1; i > 0; i--) { const j = entero(i + 1, azar); [r[i], r[j]] = [r[j], r[i]]; }
    return r;
  }

  const nueva = () => ({ v: 1, ajustes: { modo: 'clasico', dificultad: 'normal', rondas: 3, tiempo: 60 }, jugadores: [], master: null, usadas: [], fase: 'sala', ronda: null, puntos: {}, mejores: {}, id: 0 });

  /* ---------- Quién juega ---------- */
  const de = (P, disp) => P.jugadores.filter(j => j.disp === disp);
  const jugador = (P, id) => P.jugadores.find(j => j.id === id);
  const limpiarNombre = v => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, 14);
  const limpiarTexto = v => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, 60);
  const clave = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function nombreLibre(nombre, otros) {
    const usados = new Set(otros.map(clave));
    let n = nombre;
    for (let i = 2; usados.has(clave(n)); i++) n = `${nombre.slice(0, 11)} ${i}`;
    return n;
  }

  /* Entra o vuelve un móvil con sus jugadores: [{ k, nombre }]. A media partida se quedan los que
     ya jugaban, con su nombre; quien llega nuevo entra en la siguiente ronda. */
  function unir(P, disp, lista) {
    const limpia = (Array.isArray(lista) ? lista : []).slice(0, POR_MOVIL).map((j, i) => ({ k: i ? 'b' : 'a', nombre: limpiarNombre(j?.nombre) })).filter(j => j.nombre);
    if (!limpia.length) return false;
    let cambia = false;
    if (P.fase === 'sala') {
      const antes = P.jugadores.length;
      P.jugadores = P.jugadores.filter(j => j.disp !== disp || limpia.some(x => x.k === j.k));
      cambia = P.jugadores.length !== antes;
    }
    for (const { k, nombre } of limpia) {
      const j = P.jugadores.find(x => x.disp === disp && x.k === k);
      if (j) {
        const n = nombreLibre(nombre, P.jugadores.filter(x => x !== j).map(x => x.nombre));
        if (P.fase === 'sala' && n !== j.nombre) { j.nombre = n; cambia = true; }
      } else if (P.jugadores.length < MAX_JUGADORES) {
        const id = 'j' + (P.id = P.id + 1);
        P.jugadores.push({ id, disp, k, nombre: nombreLibre(nombre, P.jugadores.map(x => x.nombre)), ayuda: false });
        cambia = true;
      }
    }
    if (!P.master && de(P, disp).length) { P.master = disp; cambia = true; }
    return cambia;
  }
  function quitar(P, disp, ahora) {
    if (!de(P, disp).length) return false;
    const r = P.ronda;
    P.jugadores = P.jugadores.filter(j => j.disp !== disp);
    if (P.master === disp) P.master = P.jugadores[0]?.disp ?? null;
    if (r?.turnos) { delete r.turnos[disp]; avanzar(P, ahora, () => 0); }
    else if (P.fase === 'cadena' && r.orden[r.i] && !jugador(P, r.orden[r.i])) otroTurno(P, ahora);
    return true;
  }
  /* Fuera todos y a la sala. Se quedan los ajustes y las frases que ya han salido. */
  function vaciar(P) {
    P.jugadores = []; P.master = null;
    aLaSala(P);
  }
  function hacerMaster(P, disp) {
    if (!de(P, disp).length || P.master === disp) return false;
    P.master = disp;
    return true;
  }
  /* Ayuda: el móvil le lee la frase en voz alta y tiene el doble de tiempo. */
  function ayudar(P, id, si) { const j = jugador(P, id); if (!j) return false; j.ayuda = !!si; return true; }
  function ajustar(P, k, v) {
    if (P.fase !== 'sala' || !Array.isArray(OPCIONES[k]) || !OPCIONES[k].includes(v)) return false;
    P.ajustes[k] = v;
    return true;
  }

  /* ---------- Rondas ---------- */
  function empezar(P, ahora, azar = Math.random) {
    if (P.fase !== 'sala') return false;
    if (P.ajustes.modo === 'libre') { if (!P.jugadores.length) return false; P.fase = 'libre'; return true; }
    if (P.jugadores.length < minimo(P)) return false;
    P.puntos = {}; P.mejores = {}; P.partida = entero(1e9, azar); P.ronda = null;
    P.mesa = barajar(P.jugadores.map(j => j.id), azar); // el orden del Teléfono roto
    nuevaRonda(P, ahora, azar);
    return true;
  }
  function nuevaRonda(P, ahora, azar) {
    const frase = F.siguiente(P.ajustes.dificultad, P.usadas, azar);
    if (P.ajustes.modo === 'telefono') { nuevaCadena(P, frase, ahora); return; }
    const turnos = {};
    for (const j of P.jugadores) (turnos[j.disp] ||= { cola: [], i: 0, estado: 'dibujando', fin: null }).cola.push(j.id);
    P.ronda = { n: (P.ronda?.n || 0) + 1, frase, turnos, dibujos: {}, galeria: [], g: 0, notas: {}, fin: null, resultado: null };
    P.fase = 'dibujar';
    for (const t of Object.values(turnos)) aDibujar(P, t, ahora + T.entrada);
  }
  function aDibujar(P, t, desde) {
    const s = P.ajustes.tiempo * (jugador(P, t.cola[t.i])?.ayuda ? 2 : 1);
    t.estado = 'dibujando';
    t.fin = s ? desde + s * 1000 : null;
  }
  /* Los que juegan la ronda (quien llega tarde, no). */
  const juegan = P => Object.values(P.ronda?.turnos || {}).flatMap(t => t.cola);

  /* El segundo de un móvil compartido ya lo tiene en la mano. */
  function listo(P, disp, ahora) {
    if (P.fase === 'cadena') {
      if (P.ronda.estado !== 'pasar' || jugador(P, P.ronda.orden[P.ronda.i])?.disp !== disp) return false;
      aJugar(P, ahora);
      return true;
    }
    const t = P.fase === 'dibujar' && P.ronda.turnos[disp];
    if (!t || t.estado !== 'pasar') return false;
    aDibujar(P, t, ahora);
    return true;
  }
  /* Llega un dibujo ({ med, pasos } ya limpio). Uno en blanco no entra en la galería. */
  function entregar(P, disp, id, dibujo, ahora, azar = Math.random) {
    if (P.fase === 'cadena') return enlazar(P, disp, id, dibujo, ahora);
    const t = P.fase === 'dibujar' && P.ronda.turnos[disp];
    if (!t || t.estado !== 'dibujando' || t.cola[t.i] !== id) return false;
    if (dibujo?.pasos.length) P.ronda.dibujos[id] = dibujo;
    if (++t.i < t.cola.length) { t.estado = 'pasar'; t.fin = ahora + T.pasar; }
    else { t.estado = 'hecho'; t.fin = null; }
    siHanAcabado(P, ahora, azar);
    return true;
  }
  function siHanAcabado(P, ahora, azar) {
    const r = P.ronda;
    if (P.fase !== 'dibujar' || Object.values(r.turnos).some(t => t.estado !== 'hecho')) return false;
    r.galeria = barajar(Object.keys(r.dibujos).filter(id => jugador(P, id)), azar);
    r.g = -1;
    P.fase = 'notas';
    otroDibujo(P, ahora);
    return true;
  }
  function otroDibujo(P, ahora) {
    const r = P.ronda;
    if (++r.g < r.galeria.length) { r.fin = ahora + T.notas; return; }
    r.fin = null;
    r.resultado = juegan(P).filter(id => jugador(P, id)).map(id => {
      const n = Object.values(r.notas[id] || {});
      const media = n.length ? n.reduce((a, b) => a + b, 0) / n.length : 0;
      P.puntos[id] = (P.puntos[id] || 0) + media;
      if (r.dibujos[id] && media > (P.mejores[id]?.nota ?? -1)) P.mejores[id] = { ...r.dibujos[id], frase: r.frase, nota: media };
      return { j: id, nota: media, g: r.galeria.indexOf(id) };
    }).sort((a, b) => b.nota - a.nota || b.g - a.g);
    P.fase = 'resultado';
  }
  /* Quién tiene que puntuar aún el dibujo que se enseña. */
  function faltan(P) {
    const r = P.ronda, autor = r.galeria[r.g];
    return P.fase === 'notas' ? juegan(P).filter(id => id !== autor && jugador(P, id) && !(id in (r.notas[autor] || {}))) : [];
  }
  /* Notas de los jugadores de un móvil al dibujo g: { id: 1..5 }. */
  function puntuar(P, disp, g, notas, ahora) {
    const r = P.ronda;
    if (P.fase !== 'notas' || g !== r.g || !notas) return false;
    const autor = r.galeria[g], pend = faltan(P).filter(id => jugador(P, id).disp === disp);
    let cambia = false;
    for (const id of pend) if (Number.isInteger(notas[id]) && notas[id] >= 1 && notas[id] <= 5) { (r.notas[autor] ||= {})[id] = notas[id]; cambia = true; }
    if (cambia && !faltan(P).length) otroDibujo(P, ahora);
    return cambia;
  }

  /* ---------- Teléfono roto ---------- */
  function nuevaCadena(P, frase, ahora) {
    // Cada ronda empieza el siguiente; quien ha llegado tarde se pone al final.
    const n = (P.ronda?.n || 0) + 1, estan = P.jugadores.map(j => j.id);
    P.mesa = P.mesa.filter(id => estan.includes(id)).concat(estan.filter(id => !P.mesa.includes(id)));
    if (n > 1) P.mesa.push(P.mesa.shift());
    P.ronda = { n, frase, orden: P.mesa.slice(), i: -1, estado: 'pasar', fin: null, cadena: [], saltados: [], ver: 0 };
    P.fase = 'cadena';
    otroTurno(P, ahora);
  }
  /* Qué le toca hacer al siguiente: 'd', dibujar; 'f', adivinar la frase. */
  const tarea = r => (r.cadena[r.cadena.length - 1]?.t === 'd' ? 'f' : 'd');
  function otroTurno(P, ahora) {
    const r = P.ronda;
    do r.i++; while (r.i < r.orden.length && !jugador(P, r.orden[r.i]));
    r.corta = false;
    if (r.i < r.orden.length) { r.estado = 'pasar'; r.fin = ahora + T.pasar; return; }
    P.fase = 'final';
    r.ver = -1;
    otroPaso(P, ahora);
  }
  function aJugar(P, ahora) {
    const r = P.ronda, ms = P.ajustes.tiempo && (tarea(r) === 'f' ? T.adivinar : P.ajustes.tiempo * 1000);
    r.estado = 'jugando';
    r.fin = ms ? ahora + ms * (jugador(P, r.orden[r.i])?.ayuda ? 2 : 1) : null;
  }
  function saltar(P, ahora) { P.ronda.saltados.push(P.ronda.orden[P.ronda.i]); otroTurno(P, ahora); }
  /* Llega un dibujo { med, pasos } o una respuesta { texto }. */
  function enlazar(P, disp, id, m, ahora) {
    const r = P.ronda;
    if (r.estado !== 'jugando' || r.orden[r.i] !== id || jugador(P, id)?.disp !== disp) return false;
    const t = tarea(r), texto = t === 'f' ? limpiarTexto(m?.texto) : '';
    if (t === 'f' && texto) r.cadena.push({ j: id, t, texto });
    else if (t === 'd' && m?.pasos?.length) r.cadena.push({ j: id, t, med: m.med, pasos: m.pasos });
    else { saltar(P, ahora); return true; }
    otroTurno(P, ahora);
    return true;
  }
  function otroPaso(P, ahora) {
    const r = P.ronda;
    r.ver = r.cadena.length ? r.ver + 1 : 1;
    r.fin = r.ver > r.cadena.length ? null : ahora + (r.cadena[r.ver - 1]?.t === 'd' ? T.verDibujo : T.verFrase);
  }
  /* ¿Ha llegado la frase como salió? Sin contar mayúsculas, tildes, signos ni el artículo. */
  const pelada = s => clave(s).replace(/[^a-z0-9 ]/g, '').replace(/^(un|una|unos|unas|el|la|los|las) /, '').trim();
  function entera(r) {
    const u = r.cadena[r.cadena.length - 1];
    return u?.t === 'f' && pelada(u.texto) === pelada(r.frase);
  }

  /*
   * Lo que cambia solo con el paso del tiempo; se llama cada segundo. ido(disp): ms que lleva ese
   * móvil sin conexión (0 si está).
   */
  function avanzar(P, ahora, ido, azar = Math.random) {
    const r = P.ronda;
    let cambia = false;
    if (P.fase === 'dibujar') {
      for (const [disp, t] of Object.entries(r.turnos)) {
        if (t.estado === 'hecho') continue;
        const fuera = ido(disp);
        if (fuera > T.ida) { t.estado = 'hecho'; t.fin = null; cambia = true; }
        else if (!fuera && t.fin && t.estado === 'pasar' && ahora > t.fin) { aDibujar(P, t, ahora); cambia = true; }
        else if (!fuera && t.fin && t.estado === 'dibujando' && ahora > t.fin + T.margen) { entregar(P, disp, t.cola[t.i], null, ahora, azar); cambia = true; }
      }
      if (siHanAcabado(P, ahora, azar)) cambia = true;
    } else if (P.fase === 'notas') {
      const quedan = faltan(P).filter(id => ido(jugador(P, id).disp) <= T.idaNotas);
      if (!quedan.length || ahora > r.fin) { otroDibujo(P, ahora); cambia = true; }
    } else if (P.fase === 'cadena') {
      const fuera = ido(jugador(P, r.orden[r.i])?.disp), tarde = r.fin && ahora > r.fin + (r.estado === 'jugando' ? T.margen : 0);
      if (fuera > T.ida || (r.corta && tarde)) { saltar(P, ahora); cambia = true; }
      else if (!fuera && tarde) { if (r.estado === 'pasar') aJugar(P, ahora); else saltar(P, ahora); cambia = true; }
    } else if (P.fase === 'final' && r.fin && ahora > r.fin) { otroPaso(P, ahora); cambia = true; }
    return cambia;
  }
  /* El máster no espera más: se recogen los dibujos como estén, o se pasa de dibujo. */
  function cerrar(P, ahora, azar = Math.random) {
    if (P.fase === 'notas') { otroDibujo(P, ahora); return true; }
    if (P.fase === 'cadena') {
      if (P.ronda.estado === 'pasar') saltar(P, ahora);
      else { P.ronda.fin = ahora; P.ronda.corta = true; } // el móvil manda lo que tenga
      return true;
    }
    if (P.fase !== 'dibujar') return false;
    for (const t of Object.values(P.ronda.turnos)) {
      if (t.estado === 'dibujando') { t.cola.length = t.i + 1; t.fin = ahora; }
      else { t.cola.length = t.i; t.estado = 'hecho'; t.fin = null; }
    }
    siHanAcabado(P, ahora, azar);
    return true;
  }
  function siguiente(P, ahora, azar = Math.random) {
    if (P.fase === 'final') {
      if (P.ronda.ver <= P.ronda.cadena.length) { otroPaso(P, ahora); return true; }
      if (P.ronda.n < P.ajustes.rondas && P.jugadores.length >= minimo(P)) { nuevaRonda(P, ahora, azar); return true; }
      return aLaSala(P);
    }
    if (P.fase !== 'resultado') return false;
    if (P.ronda.n < P.ajustes.rondas && P.jugadores.length >= MIN_JUGADORES) nuevaRonda(P, ahora, azar);
    else P.fase = 'fin';
    return true;
  }
  function aLaSala(P) {
    if (P.fase === 'sala') return false;
    P.fase = 'sala'; P.ronda = null; P.puntos = {}; P.mejores = {};
    return true;
  }

  /* De más a menos puntos; los empatados comparten puesto. */
  function clasificacion(P) {
    const l = P.jugadores.filter(j => j.id in P.puntos).map(j => ({ j: j.id, puntos: Math.round(P.puntos[j.id] * 10) / 10 })).sort((a, b) => b.puntos - a.puntos);
    l.forEach((x, i) => { x.puesto = i && l[i - 1].puntos === x.puntos ? l[i - 1].puesto : i + 1; });
    return l;
  }

  /* ---------- Lo que ve cada uno ---------- */
  /*
   * La partida tal como se cuenta al aparato `disp` (null: la tele). De quién es cada dibujo no se
   * dice hasta el resultado. Los plazos van como ms que quedan: los relojes no van a la par.
   */
  function vista(P, disp, ahora) {
    const r = P.ronda, quedan = fin => (fin ? Math.max(0, fin - ahora) : null);
    const v = {
      fase: P.fase, ajustes: P.ajustes, master: P.master, soyMaster: !!disp && P.master === disp,
      jugadores: P.jugadores.map(({ id, nombre, ayuda, disp: d }) => ({ id, nombre, ayuda, disp: d })),
      tuyos: disp ? de(P, disp).map(j => j.id) : [],
    };
    if (!r || P.fase === 'sala' || P.fase === 'libre') return v;
    const esta = id => !!jugador(P, id);
    if (P.fase === 'cadena') {
      // Lo que se dibuja o se adivina solo lo sabe el móvil al que le toca, y cuando ya ha empezado.
      const j = r.orden[r.i], mio = !!disp && jugador(P, j)?.disp === disp, t = tarea(r);
      Object.assign(v, { clave: `${P.partida}-${r.n}`, n: r.n, juegan: r.orden.filter(esta), hechos: r.orden.slice(0, r.i).filter(id => esta(id) && !r.saltados.includes(id)), saltados: r.saltados, toca: { j, t, estado: r.estado }, quedan: r.estado === 'jugando' ? quedan(r.fin) : null });
      if (mio) {
        v.turno = { j, t, estado: r.estado === 'pasar' ? 'pasar' : t === 'd' ? 'dibujando' : 'adivinando', quedan: quedan(r.fin) };
        if (v.turno.estado === 'dibujando') v.frase = r.cadena[r.cadena.length - 1]?.texto ?? r.frase;
      }
      return v;
    }
    if (P.fase === 'final') {
      let g = 0;
      const cadena = r.cadena.map(({ j, t, texto }) => (t === 'd' ? { j, t, g: g++ } : { j, t, texto }));
      return Object.assign(v, { clave: `${P.partida}-${r.n}`, n: r.n, frase: r.frase, ver: r.ver, todo: r.ver > cadena.length, cadena: cadena.slice(0, r.ver), entera: r.ver > cadena.length && entera(r), saltados: r.saltados.filter(esta) });
    }
    Object.assign(v, { clave: `${P.partida}-${r.n}`, n: r.n, frase: r.frase, juegan: juegan(P).filter(esta) });
    if (P.fase === 'dibujar') {
      v.hechos = Object.values(r.turnos).flatMap(t => t.cola.slice(0, t.i)).filter(esta);
      const t = r.turnos[disp];
      if (t) v.turno = { j: t.cola[Math.min(t.i, t.cola.length - 1)], antes: t.i ? t.cola[t.i - 1] : null, estado: t.estado, quedan: quedan(t.fin) };
      // Para la tele: el que más tarda.
      const fines = Object.values(r.turnos).filter(x => x.estado !== 'hecho').map(x => x.fin);
      v.quedan = fines.length && !fines.includes(null) ? quedan(Math.max(...fines)) : null;
    } else if (P.fase === 'notas') {
      const f = faltan(P);
      Object.assign(v, { g: r.g, total: r.galeria.length, quedan: quedan(r.fin), faltan: f.length, votan: juegan(P).filter(id => esta(id) && id !== r.galeria[r.g]).length, puedo: f.filter(id => jugador(P, id).disp === disp), mio: !!disp && jugador(P, r.galeria[r.g])?.disp === disp });
    } else {
      v.resultado = r.resultado.filter(x => esta(x.j));
      v.tabla = clasificacion(P);
    }
    return v;
  }
  /* Los dibujos que necesita el aparato `disp` para pintar la fase, sin autor: { clave, lista } o null. */
  function dibujos(P, disp = null) {
    const r = P.ronda;
    if (P.fase === 'cadena') return r.estado === 'jugando' && tarea(r) === 'f' && disp && jugador(P, r.orden[r.i])?.disp === disp ? { clave: `${P.partida}-${r.n}-${r.i}`, lista: [r.cadena[r.cadena.length - 1]] } : null;
    if (P.fase === 'final') return { clave: `${P.partida}-${r.n}-final`, lista: r.cadena.filter(x => x.t === 'd') };
    if (P.fase === 'notas' || P.fase === 'resultado') return { clave: `${P.partida}-${r.n}`, lista: r.galeria.map(id => r.dibujos[id]) };
    if (P.fase === 'fin') { const m = P.mejores[clasificacion(P)[0]?.j]; return { clave: `${P.partida}-fin`, lista: m ? [m] : [] }; }
    return null;
  }

  return { OPCIONES, MAX_JUGADORES, T, minimo, nueva, limpiarNombre, limpiarTexto, unir, quitar, vaciar, hacerMaster, ayudar, ajustar, empezar, listo, entregar, faltan, puntuar, avanzar, cerrar, siguiente, aLaSala, clasificacion, vista, dibujos };
})();

if (typeof module !== 'undefined') module.exports = Juego;
