/*
 * Utilidades compartidas por la home y todos los juegos.
 * Script clásico (sin módulos) para que las páginas también funcionen abiertas
 * directamente desde el disco (file://). Expone un único global: SB.
 */
const SB = (() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const mod = (a, b) => ((a % b) + b) % b;
  const reducedMotion = matchMedia('(prefers-reduced-motion:reduce)').matches;

  /* Partida guardada en localStorage, una clave por juego. */
  const store = key => ({
    load() { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } },
    save(data) { try { localStorage.setItem(key, JSON.stringify(data)); } catch (e) {} },
  });

  /* Aviso breve arriba de la pantalla. Necesita un elemento #toast en la página. */
  let toastTimer;
  const toast = text => {
    const e = $('toast');
    if (!e) return;
    e.textContent = text;
    e.classList.remove('hide');
    e.style.animation = 'none'; e.offsetWidth; e.style.animation = '';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => e.classList.add('hide'), 2200);
  };

  /* Abierto desde el disco (file://) el navegador no abre index.html al seguir un enlace
     a una carpeta, así que se lo añadimos. En GitHub Pages los enlaces quedan como están. */
  const fileDir = url => url.startsWith('file:') && url.endsWith('/');
  const go = href => { const url = new URL(href, location.href).href; location.href = fileDir(url) ? url + 'index.html' : url; };
  if (location.protocol === 'file:') {
    document.addEventListener('click', e => {
      const a = e.target.closest('a[href]');
      if (a && fileDir(a.href)) { e.preventDefault(); go(a.href); }
    });
  }

  /* Partidas a medias de cada juego, para que la home ofrezca seguirlas.
     Cada juego lo mantiene al día con SB.exitToMenu (assets/js/exit.js). */
  const progressStore = store('sb-partidas');
  const progress = {
    get: slug => { const all = progressStore.load(); return all && typeof all[slug] === 'string' ? all[slug] : null; },
    set(slug, label) {
      const all = progressStore.load() || {};
      if ((all[slug] ?? null) === label) return;
      if (label) all[slug] = label; else delete all[slug];
      progressStore.save(all);
    },
  };

  /* Versión de la web. Al publicar, scripts/preparar-web.mjs pone en cada HTML
     <meta name="sb-version"> y <meta name="sb-build">; abierta en local no hay. */
  const meta = name => document.querySelector(`meta[name="${name}"]`);
  const version = meta('sb-version')?.content || '';
  const build = meta('sb-build')?.content || '';

  /* Sin caché: se pregunta a version.json (sin caché) cuál es la última publicada y, si esta
     página es de otra, se vuelve a cargar con ?v=<nueva>, una URL que el navegador no tiene
     guardada, así que baja el HTML nuevo y, con él, los scripts y estilos nuevos.
     Si ya se pidió esa misma ?v y sigue llegando la vieja (GitHub tarda un poco en
     publicarla) no se insiste, para no entrar en bucle. Se comprueba al abrir la página
     y al volver a ella tras un rato en segundo plano. */
  let lastCheck = 0;
  const checkUpdate = (href = location.href) => {
    if (!build || !location.protocol.startsWith('http') || Date.now() - lastCheck < 30000) return;
    lastCheck = Date.now();
    const root = meta('sb-build').dataset.raiz || '';
    fetch(new URL(`${root}version.json?t=${Date.now()}`, location.href), { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : null))
      .then(latest => {
        if (!latest?.build || latest.build === build) return;
        const url = new URL(href);
        if (url.searchParams.get('v') === latest.build) return;
        url.searchParams.set('v', latest.build);
        location.replace(url.href);
      })
      .catch(() => {});
  };
  checkUpdate(location.href); // la URL de entrada, antes de que el juego la limpie (p. ej. ?sala= del QR)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkUpdate(); });

  /* Muestra la versión en pequeño: en los elementos con data-sb-version y al final del menú
     (<dialog id="menu">) de cada juego, sin que el juego tenga que hacer nada. */
  const versionText = version ? `Versión ${version}` : 'Versión local';
  const showVersion = () => {
    const menu = $('menu');
    if (menu?.tagName === 'DIALOG' && !menu.querySelector('[data-sb-version]')) {
      const p = document.createElement('p');
      p.className = 'sb-version';
      p.dataset.sbVersion = '';
      menu.append(p);
    }
    document.querySelectorAll('[data-sb-version]').forEach(e => { e.textContent = versionText; if (build) e.title = build; });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', showVersion); else showVersion();

  return { $, esc, mod, reducedMotion, store, toast, go, progress, version, build, checkUpdate };
})();
