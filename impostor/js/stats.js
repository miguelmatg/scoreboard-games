/*
 * Estadísticas del Impostor a partir de las rondas terminadas (el historial de la partida
 * o el histórico de todas las partidas del móvil). Global: ImpostorStats.
 * Junta a los jugadores por nombre (sin distinguir mayúsculas ni tildes), para que el
 * histórico sume aunque cambien los id de una partida a otra.
 */
const ImpostorStats = (() => {
  const clave = s => String(s).trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  function calcular(rondas) {
    const g = { rondas: rondas.length, impostores: 0, inocentes: 0 }, J = {};
    const jug = (r, id) => {
      const nombre = r.jugadores.find(j => j.id === id)?.nombre ?? id, k = clave(nombre);
      return (J[k] ||= { nombre, rondas: 0, impostor: 0, ganaImpostor: 0, ganaInocente: 0, votosAcertados: 0, palabrasAcertadas: 0 });
    };
    for (const r of rondas) {
      g[r.ganador] = (g[r.ganador] || 0) + 1;
      for (const { id } of r.jugadores) {
        const j = jug(r, id), imp = r.impostores.includes(id);
        j.rondas++;
        if (imp) { j.impostor++; if (r.ganador === 'impostores') j.ganaImpostor++; }
        else if (r.ganador === 'inocentes') j.ganaInocente++;
      }
      for (const a of r.acusaciones || []) for (const [v, x] of Object.entries(a.votos || {})) if (x && r.impostores.includes(x)) jug(r, v).votosAcertados++;
      if (r.acerto) jug(r, r.acerto).palabrasAcertadas++;
    }
    const lista = Object.values(J);
    const ranking = campo => lista.filter(j => j[campo] > 0).sort((a, b) => b[campo] - a[campo] || a.nombre.localeCompare(b.nombre, 'es'));
    return {
      ...g,
      jugadores: lista,
      rankings: {
        impostor: ranking('impostor'),
        ganaImpostor: ranking('ganaImpostor'),
        ganaInocente: ranking('ganaInocente'),
        votosAcertados: ranking('votosAcertados'),
        palabrasAcertadas: ranking('palabrasAcertadas'),
      },
    };
  }

  /* Puntos del modo competitivo. Una votación solo cuenta para quien seguía en la rueda. */
  const PUNTOS = { voto: 2, inocentes: 1, aguanta: 1, sinVotos: 1, impostor: 3 };
  /* Lo que suma cada uno en una ronda terminada: { id: puntos }. */
  function puntos(r) {
    const s = Object.fromEntries(r.jugadores.map(j => [j.id, 0])), es = id => r.impostores.includes(id);
    for (const id in s) if (es(id) === (r.ganador === 'impostores')) s[id] += es(id) ? PUNTOS.impostor : PUNTOS.inocentes;
    for (const a of r.acusaciones || []) for (const [id, x] of Object.entries(a.votos || {})) {
      if (x && es(x)) s[id] += PUNTOS.voto;
      if (es(id) && a.acusado !== id) s[id] += PUNTOS.aguanta + (a.conteo[id] ? 0 : PUNTOS.sinVotos);
    }
    return s;
  }
  /* Clasificación de los que juegan ahora, de más a menos puntos (con los mismos, mismo puesto):
     [{ id, nombre, puesto, puntos, ultima (los de la última ronda), impostor, ganaImpostor, votosAcertados }] */
  function clasificar(rondas, jugadores) {
    const s = calcular(rondas).jugadores, p = {}, u = rondas[rondas.length - 1];
    const sumar = (r, a) => { const x = puntos(r); for (const j of r.jugadores) a[clave(j.nombre)] = (a[clave(j.nombre)] || 0) + x[j.id]; return a; };
    rondas.forEach(r => sumar(r, p));
    const ult = u ? sumar(u, {}) : {};
    const l = jugadores.map(({ id, nombre }) => {
      const k = clave(nombre), e = s.find(j => clave(j.nombre) === k) || {};
      return { id, nombre, puntos: p[k] || 0, ultima: ult[k] || 0, impostor: e.impostor || 0, ganaImpostor: e.ganaImpostor || 0, votosAcertados: e.votosAcertados || 0 };
    }).sort((a, b) => b.puntos - a.puntos || a.nombre.localeCompare(b.nombre, 'es'));
    l.forEach((j, i) => { j.puesto = i && l[i - 1].puntos === j.puntos ? l[i - 1].puesto : i + 1; });
    return l;
  }

  return { calcular, clave, PUNTOS, puntos, clasificar };
})();

if (typeof module !== 'undefined') module.exports = ImpostorStats;
