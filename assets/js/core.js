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

  return { $, esc, mod, reducedMotion, store, toast, go, progress };
})();
