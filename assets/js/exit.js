/*
 * Salir de un juego al menú de todos los juegos (la home).
 * Depende de assets/js/core.js (SB) y de los estilos de assets/css/exit.css.
 *
 * Uso en cada juego:
 *   1. Marca con data-exit los enlaces o botones que sacan al menú (<a href="../" data-exit>).
 *   2. Llama una vez a SB.exitToMenu({ slug, inProgress, status }):
 *        slug        carpeta del juego, la misma que en catalog.js
 *        inProgress  () => true si hay una partida empezada que no ha terminado
 *        status      () => texto corto de por dónde va (p. ej. «Ronda 3»), opcional
 *   3. Llama a la función que devuelve (sync) cada vez que guardes la partida, para que
 *      la home sepa si hay una partida a medias y ofrezca seguirla.
 *
 * Con partida en curso pide confirmación antes de salir. La partida no se borra: queda
 * en localStorage (SB.store) y al volver al juego se retoma donde se dejó.
 */
SB.exitToMenu = ({ slug, inProgress = () => false, status = () => '', home = '../' }) => {
  const sync = () => SB.progress.set(slug, inProgress() ? (status() || 'Partida a medias') : null);
  let dlg;
  const ask = () => {
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.className = 'sb-exit';
      dlg.setAttribute('aria-labelledby', 'sbExitT');
      dlg.innerHTML = `<h2 id="sbExitT">¿Salir al menú de juegos?</h2>
 <p>La partida se queda guardada en este móvil. Cuando vuelvas a entrar seguirás donde lo dejaste.</p>
 <div class="sb-exit-btns"><button class="sb-exit-go" value="go">Salir al menú</button><button class="sb-exit-stay" value="stay" autofocus>Seguir jugando</button></div>`;
      dlg.addEventListener('click', e => {
        const b = e.target.closest('button');
        if (b) { dlg.close(); if (b.value === 'go') leave(); }
        else if (e.target === dlg) dlg.close(); // toque fuera del cuadro
      });
      document.body.append(dlg);
    }
    dlg.showModal();
  };
  const leave = () => { sync(); SB.go(home); };
  // En captura para adelantarse a otros manejadores de clic (como el de file:// de core.js).
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-exit]');
    if (!t || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0) return;
    e.preventDefault(); e.stopPropagation();
    if (inProgress()) ask(); else leave();
  }, true);
  return sync;
};
