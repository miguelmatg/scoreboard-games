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

  return { calcular, clave };
})();

if (typeof module !== 'undefined') module.exports = ImpostorStats;
