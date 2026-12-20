/*
 * De dónde salen las palabras de cada ronda. Global: FuentePalabras.
 * Hoy solo hay una fuente (las genéricas de words.js); más adelante se podrán enchufar
 * grupos propios (Supabase) con la misma interfaz sin tocar el juego.
 *
 *   FuentePalabras.crear(ImpostorPalabras).siguiente(categorias, usadas, azar)
 *     → { categoria, palabra, pista, reinicio }
 *   categorias: ids activados; usadas: palabras ya salidas en la partida.
 *   Elige al azar una categoría que aún tenga palabras sin salir y una palabra de ella.
 *   Si ya han salido todas, empieza de nuevo (reinicio: true) y el juego vacía `usadas`.
 */
const FuentePalabras = (() => {
  function crear(datos) {
    const cats = datos.categorias;
    const nombre = id => cats[id]?.nombre ?? id;
    function siguiente(categorias, usadas = [], azar = Math.random) {
      const activas = categorias.filter(id => cats[id]);
      if (!activas.length) throw new Error('No hay categorías activadas');
      const ya = new Set(usadas);
      const libres = id => cats[id].palabras.filter(p => !ya.has(p.palabra));
      let reinicio = false, conLibres = activas.filter(id => libres(id).length);
      if (!conLibres.length) { reinicio = true; ya.clear(); conLibres = activas; }
      const categoria = conLibres[Math.min(conLibres.length - 1, Math.floor(azar() * conLibres.length))];
      const l = libres(categoria), p = l[Math.min(l.length - 1, Math.floor(azar() * l.length))];
      return { categoria, palabra: p.palabra, pista: p.pista, reinicio };
    }
    return { siguiente, nombre, ids: Object.keys(cats) };
  }
  return { crear };
})();

if (typeof module !== 'undefined') module.exports = FuentePalabras;
