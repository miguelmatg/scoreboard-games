/*
 * Pantalla completa en la home y en todos los juegos.
 * Depende de assets/js/core.js (SB) y de los estilos de assets/css/fullscreen.css.
 *
 * Uso: basta un <button data-fullscreen></button> en la página (en los juegos, dentro del menú).
 * Un juego puede pedirla al empezar la partida con SB.pantallaCompleta.pedir().
 * El texto, el icono y el clic los pone este archivo.
 *
 *  - Los navegadores solo dejan entrar tras un toque, y al cambiar de página se sale. Por eso se
 *    recuerda en la pestaña (sessionStorage) que se quería pantalla completa y, en la página
 *    nueva, se vuelve a entrar con el primer toque. Si se sale a propósito, se olvida.
 *  - Safari en iPhone no tiene pantalla completa para páginas: el botón explica cómo añadir la
 *    web a la pantalla de inicio, donde se abre como app (assets/manifest.json). Abierta así ya
 *    no hay nada que quitar y el botón no sale.
 */
{
  const root = document.documentElement;
  const request = root.requestFullscreen || root.webkitRequestFullscreen; // webkit: iPad con iPadOS antiguo
  const exit = document.exitFullscreen || document.webkitExitFullscreen;
  const supported = !!request && (document.fullscreenEnabled ?? document.webkitFullscreenEnabled) !== false;
  const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  const isApp = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const isIphone = /iPhone|iPod/.test(navigator.userAgent);

  const KEY = 'sb-pantalla-completa';
  const wanted = {
    get() { try { return sessionStorage.getItem(KEY) === '1'; } catch (e) { return false; } },
    set(on) { try { if (on) sessionStorage.setItem(KEY, '1'); else sessionStorage.removeItem(KEY); } catch (e) {} },
  };

  const ICON_IN = 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5';
  const ICON_OUT = 'M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5';
  const paint = () => document.querySelectorAll('[data-fullscreen]').forEach(b => {
    const on = isFull();
    b.classList.toggle('hide', !supported && isApp);
    b.innerHTML = `<span>${on ? 'Salir de pantalla completa' : 'Pantalla completa'}</span><svg class="sb-full-i" viewBox="0 0 24 24" aria-hidden="true"><path d="${on ? ICON_OUT : ICON_IN}"/></svg>`;
  });

  const SHARE = '<svg class="sb-full-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M8 11H5v10h14V11h-3"/></svg>';
  const HELP_IPHONE = `<p>El iPhone no deja que una web ocupe toda la pantalla, pero sí si la abres como una app:</p>
 <ol><li>Toca <b>Compartir</b> ${SHARE} en el navegador. Si no lo ves, está dentro del botón <b>···</b>.</li>
 <li>Elige <b>Añadir a pantalla de inicio</b> y, si aparece, deja activado <b>Abrir como app web</b>.</li>
 <li>Abre <b>Marcadores</b> desde el icono nuevo.</li></ol>
 <p class="sb-full-n">La app guarda sus partidas aparte: una que tengas a medias aquí no aparecerá allí. Para entrar en una sala, hazlo desde la app con el código o su lector de QR.</p>`;
  const HELP_OTHER = `<p>Este navegador no deja que la web se ponga a pantalla completa. Busca «Pantalla completa» en el menú del propio navegador, o abre la página en otro, como Chrome.</p>`;
  let dlg;
  const help = () => {
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.className = 'sb-full';
      dlg.setAttribute('aria-labelledby', 'sbFullT');
      dlg.innerHTML = `<h2 id="sbFullT">Pantalla completa</h2>${isIphone ? HELP_IPHONE : HELP_OTHER}<button autofocus>Entendido</button>`;
      dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('button')) dlg.close(); });
      document.body.append(dlg);
    }
    dlg.showModal();
  };

  /* Devuelve si se ha podido entrar. En Safari antiguo la función no devuelve promesa. */
  const enter = async () => {
    try { await request.call(root, { navigationUI: 'hide' }); return true; } catch (e) { return false; }
  };
  const toggle = async () => {
    if (!supported) { help(); return; }
    if (isFull()) { wanted.set(false); exit.call(document); return; }
    wanted.set(true);
    if (!await enter()) { wanted.set(false); help(); }
  };

  const TEXT = 'input:not([type=range],[type=checkbox],[type=radio],[type=button]),textarea';
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-fullscreen]');
    if (b) { b.closest('dialog')?.close(); toggle(); return; }
    // Primer toque tras cambiar de página: volver a entrar. En un enlace no, que ya se va de aquí.
    if (supported && wanted.get() && !isFull() && !e.defaultPrevented && !e.target.closest(`a[href],${TEXT}`)) enter();
  });

  /* Si se sale con Esc o con el gesto del sistema, no se vuelve a entrar. Al cambiar de página
     también se sale, pero eso no cuenta; ni cuando el iPad sale solo al ir a escribir. */
  let leaving = false;
  addEventListener('pagehide', () => { leaving = true; });
  addEventListener('pageshow', () => { leaving = false; paint(); });
  const changed = () => {
    if (!isFull() && !leaving && !document.activeElement?.matches(TEXT)) wanted.set(false);
    paint();
  };
  /* Para un juego que quiere pantalla completa al empezar la partida: entra si el navegador lo deja
     (hace falta un toque reciente) y, si no, en el primer toque. Sin pantalla completa, nada. */
  SB.pantallaCompleta = { pedir() { if (!supported || isFull()) return; wanted.set(true); enter(); } };

  document.addEventListener('fullscreenchange', changed);
  document.addEventListener('webkitfullscreenchange', changed);
  paint();
}
