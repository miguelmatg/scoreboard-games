/*
 * Temporizador en línea (barra y minutos:segundos) para cualquier juego. Global: Temporizador.
 * Necesita assets/css/temporizador.css. Cuenta hacia una hora fija (ms, como Date.now()),
 * así sobrevive a recargar la página y se puede sincronizar entre móviles.
 *
 *   const t = Temporizador.montar(elemento, { fin, total, alAcabar, cadaSegundo });
 *     fin          hora a la que acaba (ms)
 *     total        duración completa en segundos, para la barra
 *     alAcabar()   se llama una vez al llegar a cero
 *     cadaSegundo(s)  se llama cuando cambia el segundo que queda (para los avisos)
 *   t.parar()
 */
const Temporizador = (() => {
  const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  function montar(el, { fin, total, alAcabar = () => {}, cadaSegundo = () => {} }) {
    el.classList.add('tmp');
    el.innerHTML = '<span class="tmp-t num" aria-live="off"></span><span class="tmp-b"><i></i></span>';
    el.setAttribute('role', 'timer');
    const t = el.querySelector('.tmp-t'), b = el.querySelector('i');
    let ultimo = null, hecho = false, id;
    const paso = () => {
      const ms = Math.max(0, fin - Date.now()), s = Math.ceil(ms / 1000);
      if (s !== ultimo) {
        ultimo = s; t.textContent = mmss(s);
        el.classList.toggle('tmp-poco', s <= 10);
        el.setAttribute('aria-label', `Quedan ${s} segundos`);
        cadaSegundo(s);
      }
      b.style.transform = `scaleX(${total ? Math.min(1, ms / (total * 1000)) : 0})`;
      if (ms <= 0 && !hecho) { hecho = true; clearInterval(id); alAcabar(); }
    };
    id = setInterval(paso, 200);
    paso();
    return { parar: () => clearInterval(id) };
  }
  return { montar, mmss };
})();
