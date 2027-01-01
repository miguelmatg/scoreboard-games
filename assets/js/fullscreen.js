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
 *  - Junto a cada botón se pone otro para añadir la web a la pantalla de inicio, donde se abre como
 *    app, sin barras (assets/manifest.json). En Android, Chrome deja hacerlo con un toque; donde no
 *    se puede (iPhone y otros navegadores) explica los pasos. Abierta como app ya no sale.
 *  - Safari en iPhone no tiene pantalla completa para páginas: allí solo sale ese segundo botón.
 */
{
  const root = document.documentElement;
  const request = root.requestFullscreen || root.webkitRequestFullscreen; // webkit: iPad con iPadOS antiguo
  const exit = document.exitFullscreen || document.webkitExitFullscreen;
  const supported = !!request && (document.fullscreenEnabled ?? document.webkitFullscreenEnabled) !== false;
  const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  // Abierta como app a pantalla completa (Android), no por haberla pedido aquí.
  const appFull = () => matchMedia('(display-mode: fullscreen)').matches && !isFull();
  const isApp = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches || appFull();
  const UA = navigator.userAgent;
  const isIphone = /iPhone|iPod/.test(UA);
  const isIos = isIphone || /iPad/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
  const isMobile = isIos || (/Android/.test(UA) && !/TV|BRAVIA|AFT/.test(UA));

  const KEY = 'sb-pantalla-completa';
  const wanted = {
    get() { try { return sessionStorage.getItem(KEY) === '1'; } catch (e) { return false; } },
    set(on) { try { if (on) sessionStorage.setItem(KEY, '1'); else sessionStorage.removeItem(KEY); } catch (e) {} },
  };

  const ICON_IN = 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5';
  const ICON_OUT = 'M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5';
  const ICON_ADD = 'M12 4v11M7.5 10.5 12 15l4.5-4.5M4 20h16';
  const icon = d => `<svg class="sb-full-i" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  let install = null; // lo que da el navegador cuando deja instalarla con un toque
  const paint = () => document.querySelectorAll('[data-fullscreen]').forEach(b => {
    const on = isFull(), app = isApp();
    b.classList.toggle('hide', supported ? appFull() : app || isIphone);
    b.innerHTML = `<span>${on ? 'Salir de pantalla completa' : 'Pantalla completa'}</span>${icon(on ? ICON_OUT : ICON_IN)}`;
    let add = b.nextElementSibling;
    if (!add?.matches('[data-instalar]')) {
      add = document.createElement('button');
      add.type = 'button'; add.className = b.className; add.dataset.instalar = '';
      b.after(add);
    }
    add.classList.toggle('hide', app || !(install || isMobile));
    add.innerHTML = `<span>${isMobile ? 'Añadir a pantalla de inicio' : 'Instalar como app'}</span>${icon(ICON_ADD)}`;
  });

  const SHARE = icon('M12 15V3M8 7l4-4 4 4M8 11H5v10h14V11h-3');
  const HELP_IOS = `<p>Así se abre como una app, sin las barras del navegador. ${isIphone ? 'El iPhone' : 'El iPad'} no deja hacerlo con un botón, pero son tres toques:</p>
 <ol><li>Toca <b>Compartir</b> ${SHARE} en el navegador. Si no lo ves, está dentro del botón <b>···</b>.</li>
 <li>Elige <b>Añadir a pantalla de inicio</b> y, si aparece, deja activado <b>Abrir como app web</b>.</li>
 <li>Abre <b>Marcadores</b> desde el icono nuevo.</li></ol>
 <p class="sb-full-n">La app guarda sus partidas aparte: una que tengas a medias aquí no aparecerá allí. Para entrar en una sala, hazlo desde la app con el código o su lector de QR.</p>`;
  const HELP_ANDROID = `<p>Así se abre como una app, sin las barras del navegador:</p>
 <ol><li>Abre el <b>menú</b> del navegador, casi siempre tres puntos o tres rayas.</li>
 <li>Elige <b>Añadir a pantalla de inicio</b> o <b>Instalar aplicación</b>.</li>
 <li>Abre <b>Marcadores</b> desde el icono nuevo.</li></ol>
 <p class="sb-full-n">Si no aparece esa opción, puede que ya la tengas instalada: busca Marcadores entre tus aplicaciones.</p>`;
  const HELP_OTHER = `<p>Este navegador no deja que la web se ponga a pantalla completa. Busca «Pantalla completa» en el menú del propio navegador, o abre la página en otro, como Chrome.</p>`;
  let dlg;
  const help = (title, html) => {
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.className = 'sb-full';
      dlg.setAttribute('aria-labelledby', 'sbFullT');
      dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('button')) dlg.close(); });
      document.body.append(dlg);
    }
    dlg.innerHTML = `<h2 id="sbFullT">${title}</h2>${html}<button autofocus>Entendido</button>`;
    dlg.showModal();
  };

  /* Devuelve si se ha podido entrar. En Safari antiguo la función no devuelve promesa. */
  const enter = async () => {
    try { await request.call(root, { navigationUI: 'hide' }); return true; } catch (e) { return false; }
  };
  const toggle = async () => {
    if (!supported) { help('Pantalla completa', HELP_OTHER); return; }
    if (isFull()) { wanted.set(false); exit.call(document); return; }
    wanted.set(true);
    if (!await enter()) { wanted.set(false); help('Pantalla completa', HELP_OTHER); }
  };

  /* Añadir a la pantalla de inicio: con un toque si el navegador lo da y, si no, los pasos. */
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); install = e; paint(); });
  addEventListener('appinstalled', () => { install = null; paint(); });
  const add = async () => {
    const e = install;
    if (!e) { help('Añadir a pantalla de inicio', isIos ? HELP_IOS : HELP_ANDROID); return; }
    install = null; // cada aviso del navegador vale para una vez
    try { await e.prompt(); await e.userChoice; } catch (x) { /* lo ha cerrado */ }
    paint();
  };

  const TEXT = 'input:not([type=range]):not([type=checkbox]):not([type=radio]):not([type=button]),textarea';
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-fullscreen]');
    if (b) { b.closest('dialog')?.close(); toggle(); return; }
    const i = e.target.closest('[data-instalar]');
    if (i) { i.closest('dialog')?.close(); add(); return; }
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
