/*
 * Menús y cuadros que se puedan usar desde la tele, con puntero o con las flechas del mando.
 * Depende de assets/css/menu.css. Basta con cargarlo: vale para todos los <dialog> de la página.
 *
 *  - Muchas teles no dejan deslizar dentro de un cuadro. Los menús van por grupos en columnas para
 *    caber enteros (clases sb-menu, sb-grupos y sb-grupo); si aun así un cuadro no cabe en una
 *    pantalla ancha, aquí se le ponen abajo los botones «Subir» y «Bajar».
 *  - Las flechas llevan de un botón a otro. En un volumen, izquierda y derecha lo cambian y arriba y
 *    abajo pasan al siguiente (el navegador lo cambiaría también, y no se podría salir de él).
 */
{
  const ancha = matchMedia('(min-width:600px)');
  const abierto = () => [...document.querySelectorAll('dialog[open]')].pop();

  /* ---------- Subir y bajar ---------- */
  const marcar = dlg => {
    const [sube, baja] = dlg.querySelectorAll('.sb-sube button');
    if (!sube) return;
    sube.setAttribute('aria-disabled', dlg.scrollTop < 2);
    baja.setAttribute('aria-disabled', dlg.scrollTop + dlg.clientHeight > dlg.scrollHeight - 2);
  };
  const ajustar = dlg => {
    let barra = dlg.querySelector('.sb-sube');
    const foco = barra?.contains(document.activeElement);
    // Se mide sin la barra: si no, su propio alto haría que siguiera haciendo falta.
    if (barra) barra.hidden = true;
    const largo = dlg.open && ancha.matches && dlg.scrollHeight > dlg.clientHeight + 2;
    dlg.classList.toggle('sb-largo', largo);
    if (!largo) { barra?.remove(); return; }
    if (!barra) {
      barra = document.createElement('div');
      barra.className = 'sb-sube';
      barra.innerHTML = '<button type="button">Subir</button><button type="button">Bajar</button>';
      barra.addEventListener('click', e => {
        e.stopPropagation(); // hay cuadros que se cierran con cualquier botón
        const b = e.target.closest('button');
        if (b) { dlg.scrollTop += (b === barra.firstChild ? -1 : 1) * dlg.clientHeight * .6; marcar(dlg); }
      });
      dlg.addEventListener('scroll', () => marcar(dlg), { passive: true });
    }
    barra.hidden = false;
    if (dlg.lastElementChild !== barra) dlg.append(barra);
    if (foco && !barra.contains(document.activeElement)) barra.lastChild.focus({ preventScroll: true });
    marcar(dlg);
  };
  const ajustarAbierto = () => { const d = abierto(); if (d) ajustar(d); };
  new MutationObserver(l => l.forEach(m => { if (m.target.tagName === 'DIALOG' && m.target.open) ajustar(m.target); }))
    .observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['open'] });
  addEventListener('resize', ajustarAbierto);
  // Un toque puede cambiar lo que hay dentro.
  document.addEventListener('click', e => { if (!e.target.closest('.sb-sube')) requestAnimationFrame(ajustarAbierto); });

  /* ---------- Flechas del mando ---------- */
  const DIR = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  const centro = r => [(r.left + r.right) / 2, (r.top + r.bottom) / 2];
  document.addEventListener('keydown', e => {
    const d = DIR[e.key], dlg = abierto();
    if (!d || !dlg || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const de = dlg.contains(document.activeElement) && document.activeElement !== dlg ? document.activeElement : null;
    if (de?.matches('textarea,select,input:not([type=range])') || (de?.type === 'range' && d[0])) return;
    const l = [...dlg.querySelectorAll('button:not(:disabled),a[href],input,select,textarea')].filter(x => x !== de && x.getClientRects().length);
    e.preventDefault();
    if (!de) { l[0]?.focus(); return; }
    const a = de.getBoundingClientRect(), [ax, ay] = centro(a);
    let mejor = null, min = Infinity;
    for (const x of l) {
      const r = x.getBoundingClientRect(), [bx, by] = centro(r);
      const lejos = (bx - ax) * d[0] + (by - ay) * d[1];
      // Hueco de lado: 0 si se solapan. Pesa más que la distancia, para no cambiar de columna sin querer.
      const lado = d[0] ? Math.max(0, r.top - a.bottom, a.top - r.bottom) : Math.max(0, r.left - a.right, a.left - r.right);
      if (lejos < 4) continue;
      const p = lejos + lado * 4 + Math.abs(d[0] ? by - ay : bx - ax) * .1;
      if (p < min) { min = p; mejor = x; }
    }
    if (mejor) { mejor.focus(); mejor.scrollIntoView({ block: 'nearest' }); } else dlg.scrollTop += d[1] * 80;
  });
}
