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
 *
 * Teléfono por equipos: sala → equipos → comparar → equipos … → fin → sala. Todos los equipos salen de la
 * misma palabra (Frases.PALABRAS) y cada uno hace su cadena, todas a la vez:
 *   equipos    r.equipos = [cadena con eq], como la de arriba, pero se responde con palabras de la
 *              lista y el último siempre adivina. Para que salga la cuenta, si en la cadena quedan
 *              pares con un dibujo delante, al que le toca lo mira (estado 'mirar'), se esconde y lo
 *              vuelve a dibujar de memoria (c.t = 'c').
 *   comparar   la cadena de cada equipo, r.ver = 0, 1… y, al acabar, cómo van. Un punto por acertar.
 * Los de un mismo móvil van siempre en el mismo equipo (j.eq): así no les toca a la vez.
 */
const Juego = (() => {
  const F = typeof Frases !== 'undefined' ? Frases : require('./frases.js');
  const MAX_JUGADORES = 12, MIN_JUGADORES = 2, POR_MOVIL = 2;
  const OPCIONES = { modo: ['clasico', 'telefono', 'equipos', 'libre'], equipos: [2, 3, 4, 5, 6], dificultad: Object.keys(F.LISTAS), rondas: [1, 2, 3, 4, 5], tiempo: [30, 60, 90, 0] };
  /* En ms. entrada: para leer la frase antes de que corra el reloj. pasar: para pasarse el móvil.
     margen: lo que se espera a que llegue un dibujo tras acabar el tiempo. ida: lo que se espera a
     un móvil que se ha ido; al votar se espera menos (idaNotas), que un voto que falta no importa.
     Teléfono roto: adivinar, para escribir la respuesta; mirar, el dibujo que hay que copiar de
     memoria; ver*, lo que dura cada paso del final. */
  const T = { entrada: 4000, pasar: 30000, notas: 45000, margen: 8000, ida: 60000, idaNotas: 10000, adivinar: 30000, mirar: 8000, verDibujo: 7000, verFrase: 4000, verEquipo: 5000, verEslabon: 2500 };
  const minimo = P => (P.ajustes.modo === 'telefono' ? 3 : P.ajustes.modo === 'equipos' ? 2 * P.ajustes.equipos : MIN_JUGADORES);

  const entero = (n, azar) => Math.floor(azar() * n);
  function barajar(l, azar) {
    const r = l.slice();
    for (let i = r.length - 1; i > 0; i--) { const j = entero(i + 1, azar); [r[i], r[j]] = [r[j], r[i]]; }
    return r;
  }

  const nueva = () => ({ v: 1, ajustes: { modo: 'clasico', equipos: 2, dificultad: 'normal', rondas: 3, tiempo: 60 }, jugadores: [], master: null, usadas: [], fase: 'sala', ronda: null, puntos: {}, mejores: {}, id: 0 });

  /* Una partida guardada por una versión anterior. */
  function recuperar(P) {
    P.ajustes = { ...nueva().ajustes, ...P.ajustes };
    if (P.fase === 'cadena' && !P.ronda.t) P.ronda.t = tarea(P, P.ronda);
    colocar(P);
    return P;
  }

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
    colocar(P);
    return cambia;
  }

  /* ---------- Equipos ---------- */
  const miembros = (P, eq) => P.jugadores.filter(j => j.eq === eq);
  const numeros = P => Array.from({ length: P.ajustes.equipos }, (_, i) => i);
  /* Quien no tiene equipo va al que menos gente tiene, con los de su móvil. */
  function colocar(P) {
    for (const { disp } of P.jugadores) {
      const suyos = de(P, disp), ya = suyos.find(j => numeros(P).includes(j.eq))?.eq;
      const eq = ya ?? numeros(P).reduce((a, b) => (miembros(P, b).length < miembros(P, a).length ? b : a));
      suyos.forEach(j => { j.eq = eq; });
    }
  }
  /* Equipos nuevos, al azar o por orden de llegada, lo más igualados que se pueda. */
  function repartir(P, azar) {
    if (P.fase !== 'sala') return false;
    const disps = [...new Set(P.jugadores.map(j => j.disp))], l = azar ? barajar(disps, azar) : disps;
    const antes = P.jugadores;
    antes.forEach(j => { j.eq = null; });
    P.jugadores = l.slice().sort((a, b) => de(P, b).length - de(P, a).length).flatMap(d => de(P, d));
    colocar(P);
    P.jugadores = antes;
    return true;
  }
  function cambiarEquipo(P, disp, eq) {
    if (P.fase !== 'sala' || !numeros(P).includes(eq) || !de(P, disp).length) return false;
    de(P, disp).forEach(j => { j.eq = eq; });
    return true;
  }
  /* Los equipos que no llegan a dos jugadores. */
  const cortos = P => numeros(P).filter(eq => miembros(P, eq).length < 2);
  function quitar(P, disp, ahora) {
    if (!de(P, disp).length) return false;
    const r = P.ronda, c = enCadena(P) && suCadena(P, disp);
    P.jugadores = P.jugadores.filter(j => j.disp !== disp);
    if (P.master === disp) P.master = P.jugadores[0]?.disp ?? null;
    if (r?.turnos) { delete r.turnos[disp]; avanzar(P, ahora, () => 0); }
    else if (c) otroTurno(P, c, ahora);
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
    if (k === 'equipos') repartir(P);
    return true;
  }

  /* ---------- Rondas ---------- */
  function empezar(P, ahora, azar = Math.random) {
    if (P.fase !== 'sala') return false;
    if (P.ajustes.modo === 'libre') { if (!P.jugadores.length) return false; P.fase = 'libre'; return true; }
    if (P.jugadores.length < minimo(P)) return false;
    if (P.ajustes.modo === 'equipos') {
      colocar(P);
      if (cortos(P).length) repartir(P); // alguno se ha ido al empezar
      if (cortos(P).length) return false;
    }
    P.puntos = {}; P.mejores = {}; P.partida = entero(1e9, azar); P.ronda = null;
    P.mesa = barajar(P.jugadores.map(j => j.id), azar); // el orden del Teléfono roto
    nuevaRonda(P, ahora, azar);
    return true;
  }
  function nuevaRonda(P, ahora, azar) {
    if (P.ajustes.modo === 'equipos') { nuevosEquipos(P, F.sacar(F.PALABRAS, P.usadas, azar), ahora); return; }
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
    if (enCadena(P)) {
      const c = suCadena(P, disp);
      if (!c || c.estado === 'jugando') return false;
      empiezaTurno(P, c, ahora);
      return true;
    }
    const t = P.fase === 'dibujar' && P.ronda.turnos[disp];
    if (!t || t.estado !== 'pasar') return false;
    aDibujar(P, t, ahora);
    return true;
  }
  /* Llega un dibujo ({ med, pasos } ya limpio). Uno en blanco no entra en la galería. */
  function entregar(P, disp, id, dibujo, ahora, azar = Math.random) {
    if (enCadena(P)) return enlazar(P, disp, id, dibujo, ahora);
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
  /* Las cadenas en marcha: una (la ronda misma) o una por equipo. */
  const enCadena = P => P.fase === 'cadena' || P.fase === 'equipos';
  const cadenas = P => P.ronda.equipos || [P.ronda];
  const toca = (P, c) => (c.hecha ? null : jugador(P, c.orden[c.i]));
  /* La cadena en la que le toca a ese móvil. */
  const suCadena = (P, disp) => (disp ? cadenas(P).find(c => toca(P, c)?.disp === disp) : null);
  const ultimo = c => c.cadena[c.cadena.length - 1];
  const nuevaDe = orden => ({ orden, i: -1, estado: 'pasar', fin: null, cadena: [], saltados: [] });

  function ponerMesa(P) { // quien ha llegado tarde se pone al final
    const estan = P.jugadores.map(j => j.id);
    P.mesa = P.mesa.filter(id => estan.includes(id)).concat(estan.filter(id => !P.mesa.includes(id)));
  }
  function nuevaCadena(P, frase, ahora) {
    const n = (P.ronda?.n || 0) + 1;
    ponerMesa(P);
    if (n > 1) P.mesa.push(P.mesa.shift()); // cada ronda empieza el siguiente
    P.ronda = { n, frase, ver: 0, ...nuevaDe(P.mesa.slice()) };
    P.fase = 'cadena';
    otroTurno(P, P.ronda, ahora);
  }
  function nuevosEquipos(P, frase, ahora) {
    const n = (P.ronda?.n || 0) + 1;
    ponerMesa(P);
    const equipos = numeros(P).filter(eq => miembros(P, eq).length > 1).map(eq => {
      const l = P.mesa.filter(id => jugador(P, id).eq === eq), k = (n - 1) % l.length;
      return { eq, ...nuevaDe(l.slice(k).concat(l.slice(0, k))) };
    });
    P.ronda = { n, frase, ver: 0, fin: null, equipos };
    P.fase = 'equipos';
    equipos.forEach(c => otroTurno(P, c, ahora));
  }
  /* Qué le toca hacer al siguiente: 'd', dibujar; 'f', adivinar; 'c', copiar de memoria; null, nada. */
  function tarea(P, c) {
    const dibujo = ultimo(c)?.t === 'd';
    if (!P.ronda.equipos) return dibujo ? 'f' : 'd';
    const quedan = c.orden.slice(c.i).filter(id => jugador(P, id)).length;
    return dibujo ? (quedan % 2 ? 'f' : 'c') : quedan > 1 ? 'd' : null; // un dibujo que nadie va a ver, no
  }
  function otroTurno(P, c, ahora) {
    do c.i++; while (c.i < c.orden.length && !jugador(P, c.orden[c.i]));
    c.corta = false;
    c.t = c.i < c.orden.length ? tarea(P, c) : null;
    if (c.t) { c.estado = 'pasar'; c.fin = ahora + T.pasar; return; }
    c.hecha = true; c.fin = null;
    if (cadenas(P).some(x => !x.hecha)) return;
    const r = P.ronda;
    P.fase = r.equipos ? 'comparar' : 'final';
    if (r.equipos) r.equipos.forEach(x => { P.puntos[x.eq] = (P.puntos[x.eq] || 0) + (acierta(r, x) ? 1 : 0); });
    r.ver = -1;
    otroPaso(P, ahora);
  }
  /* Ha tocado «Empezar», o «Ya lo tengo» si estaba mirando un dibujo para copiarlo. */
  function empiezaTurno(P, c, ahora) {
    const doble = toca(P, c)?.ayuda ? 2 : 1, s = P.ajustes.tiempo;
    if (c.t === 'c' && c.estado === 'pasar') { c.estado = 'mirar'; c.fin = s ? ahora + T.mirar * doble : null; return; }
    c.estado = 'jugando';
    c.fin = s ? ahora + (c.t === 'f' ? T.adivinar : s * 1000) * doble : null;
  }
  function saltar(P, c, ahora) { c.saltados.push(c.orden[c.i]); otroTurno(P, c, ahora); }
  /* Llega un dibujo { med, pasos } o una respuesta { texto }. */
  function enlazar(P, disp, id, m, ahora) {
    const c = suCadena(P, disp);
    if (!c || c.estado !== 'jugando' || c.orden[c.i] !== id) return false;
    const texto = c.t !== 'f' ? '' : P.ronda.equipos ? F.exacta(m?.texto || '') : limpiarTexto(m?.texto);
    if (texto) c.cadena.push({ j: id, t: 'f', texto });
    else if (c.t !== 'f' && m?.pasos?.length) c.cadena.push({ j: id, t: 'd', med: m.med, pasos: m.pasos, ...(c.t === 'c' ? { copia: true } : {}) });
    else { saltar(P, c, ahora); return true; }
    otroTurno(P, c, ahora);
    return true;
  }
  function otroPaso(P, ahora) {
    const r = P.ronda;
    if (r.equipos) {
      const c = r.equipos[++r.ver];
      r.fin = c ? ahora + T.verEquipo + T.verEslabon * c.cadena.length : null;
      return;
    }
    r.ver = r.cadena.length ? r.ver + 1 : 1;
    r.fin = r.ver > r.cadena.length ? null : ahora + (r.cadena[r.ver - 1]?.t === 'd' ? T.verDibujo : T.verFrase);
  }
  /* ¿Ha llegado la frase como salió? Sin contar mayúsculas, tildes, signos ni el artículo. */
  const acierta = (r, c) => ultimo(c)?.t === 'f' && F.pelada(ultimo(c).texto) === F.pelada(r.frase);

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
    } else if (enCadena(P)) {
      for (const c of cadenas(P)) {
        if (c.hecha) continue;
        const fuera = ido(toca(P, c)?.disp), tarde = c.fin && ahora > c.fin + (c.estado === 'jugando' ? T.margen : 0);
        if (fuera > T.ida || (c.corta && tarde)) { saltar(P, c, ahora); cambia = true; }
        else if (!fuera && tarde) { if (c.estado === 'jugando') saltar(P, c, ahora); else empiezaTurno(P, c, ahora); cambia = true; }
      }
    } else if ((P.fase === 'final' || P.fase === 'comparar') && r.fin && ahora > r.fin) { otroPaso(P, ahora); cambia = true; }
    return cambia;
  }
  /* El máster no espera más: se recogen los dibujos como estén, o se pasa de dibujo.
     eq: en el Teléfono por equipos, el equipo al que no se espera. */
  function cerrar(P, ahora, azar = Math.random, eq = null) {
    if (P.fase === 'notas') { otroDibujo(P, ahora); return true; }
    if (enCadena(P)) {
      const c = P.ronda.equipos ? P.ronda.equipos.find(x => x.eq === eq) : P.ronda;
      if (!c || c.hecha) return false;
      if (c.estado !== 'jugando') saltar(P, c, ahora);
      else { c.fin = ahora; c.corta = true; } // el móvil manda lo que tenga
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
    if (P.fase === 'comparar') {
      if (P.ronda.ver < P.ronda.equipos.length) otroPaso(P, ahora);
      else if (P.ronda.n < P.ajustes.rondas && cortos(P).length <= P.ajustes.equipos - 2) nuevaRonda(P, ahora, azar);
      else P.fase = 'fin';
      return true;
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
    return conPuesto(l);
  }
  function conPuesto(l) { l.forEach((x, i) => { x.puesto = i && l[i - 1].puntos === x.puntos ? l[i - 1].puesto : i + 1; }); return l; }
  const marcador = P => conPuesto(numeros(P).filter(eq => eq in P.puntos).map(eq => ({ eq, puntos: P.puntos[eq] })).sort((a, b) => b.puntos - a.puntos));

  /* ---------- Lo que ve cada uno ---------- */
  /*
   * La partida tal como se cuenta al aparato `disp` (null: la tele). De quién es cada dibujo no se
   * dice hasta el resultado. Los plazos van como ms que quedan: los relojes no van a la par.
   */
  function vista(P, disp, ahora) {
    const r = P.ronda, quedan = fin => (fin ? Math.max(0, fin - ahora) : null);
    const v = {
      fase: P.fase, ajustes: P.ajustes, master: P.master, soyMaster: !!disp && P.master === disp,
      jugadores: P.jugadores.map(({ id, nombre, ayuda, disp: d, eq }) => ({ id, nombre, ayuda, disp: d, eq })),
      tuyos: disp ? de(P, disp).map(j => j.id) : [],
    };
    if (P.fase === 'sala' && P.ajustes.modo === 'equipos') v.cortos = cortos(P);
    if (!r || P.fase === 'sala' || P.fase === 'libre') return v;
    const esta = id => !!jugador(P, id);
    if (enCadena(P)) {
      // Lo que se dibuja o se adivina solo lo sabe el móvil al que le toca, y cuando ya ha empezado.
      const cuenta = c => ({ juegan: c.orden.filter(esta), hechos: c.orden.slice(0, c.i).filter(id => esta(id) && !c.saltados.includes(id)), saltados: c.saltados, toca: c.hecha ? null : { j: c.orden[c.i], t: c.t, estado: c.estado } });
      Object.assign(v, { clave: `${P.partida}-${r.n}`, n: r.n }, r.equipos ? { equipos: r.equipos.map(c => ({ eq: c.eq, ...cuenta(c) })) } : { ...cuenta(r), quedan: r.estado === 'jugando' ? quedan(r.fin) : null });
      const c = suCadena(P, disp);
      if (c) {
        v.turno = { j: c.orden[c.i], t: c.t, estado: c.estado === 'pasar' ? 'pasar' : c.estado === 'mirar' ? 'mirando' : c.t === 'f' ? 'adivinando' : 'dibujando', quedan: quedan(c.fin) };
        if (c.estado === 'jugando' && c.t === 'd') v.frase = ultimo(c)?.texto ?? r.frase;
      }
      return v;
    }
    if (P.fase === 'comparar') {
      let g = 0;
      const todos = r.equipos.map(c => ({ eq: c.eq, saltados: c.saltados.filter(esta), bien: acierta(r, c), cadena: c.cadena.map(({ j, t, texto, copia }) => (t === 'd' ? { j, t, copia, g: g++ } : { j, t, texto })) }));
      const todo = r.ver >= todos.length;
      return Object.assign(v, { clave: `${P.partida}-${r.n}`, n: r.n, frase: r.frase, ver: r.ver, todo, equipos: todos.slice(0, r.ver + 1) }, todo ? { tabla: marcador(P) } : {});
    }
    if (P.fase === 'fin' && P.ajustes.modo === 'equipos') return Object.assign(v, { clave: `${P.partida}-${r.n}`, tabla: marcador(P) });
    if (P.fase === 'final') {
      let g = 0;
      const cadena = r.cadena.map(({ j, t, texto }) => (t === 'd' ? { j, t, g: g++ } : { j, t, texto }));
      return Object.assign(v, { clave: `${P.partida}-${r.n}`, n: r.n, frase: r.frase, ver: r.ver, todo: r.ver > cadena.length, cadena: cadena.slice(0, r.ver), entera: r.ver > cadena.length && acierta(r, r), saltados: r.saltados.filter(esta) });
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
    if (enCadena(P)) {
      const c = suCadena(P, disp);
      return c && (c.estado === 'mirar' || (c.estado === 'jugando' && c.t === 'f')) ? { clave: `${P.partida}-${r.n}-${c.eq ?? ''}-${c.i}`, lista: [ultimo(c)] } : null;
    }
    if (P.fase === 'comparar') return { clave: `${P.partida}-${r.n}-equipos`, lista: r.equipos.flatMap(c => c.cadena.filter(x => x.t === 'd')) };
    if (P.fase === 'final') return { clave: `${P.partida}-${r.n}-final`, lista: r.cadena.filter(x => x.t === 'd') };
    if (P.fase === 'notas' || P.fase === 'resultado') return { clave: `${P.partida}-${r.n}`, lista: r.galeria.map(id => r.dibujos[id]) };
    if (P.fase === 'fin' && P.ajustes.modo !== 'equipos') { const m = P.mejores[clasificacion(P)[0]?.j]; return { clave: `${P.partida}-fin`, lista: m ? [m] : [] }; }
    return null;
  }

  return { OPCIONES, MAX_JUGADORES, T, minimo, nueva, recuperar, limpiarNombre, limpiarTexto, unir, quitar, vaciar, repartir, cambiarEquipo, hacerMaster, ayudar, ajustar, empezar, listo, entregar, faltan, puntuar, avanzar, cerrar, siguiente, aLaSala, clasificacion, vista, dibujos };
})();

if (typeof module !== 'undefined') module.exports = Juego;
