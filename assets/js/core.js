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
  if (location.protocol === 'file:') {
    document.addEventListener('click', e => {
      const a = e.target.closest('a[href]');
      if (a && a.href.startsWith('file:') && a.href.endsWith('/')) { e.preventDefault(); location.href = a.href + 'index.html'; }
    });
  }

  return { $, esc, mod, reducedMotion, store, toast };
})();
