/*
 * Los ajustes de la tele (volúmenes y pantalla encendida), desde el móvil de quien lleva la partida.
 * Depende de assets/js/core.js (SB). El aspecto de los controles es el del menú de cada juego.
 *
 * La tele manda cómo está, { vol: { voz: 80, efectos: 60… }, luz: true | false | null }, y el móvil
 * le pide cambios, { k: 'voz' | … | 'luz', v, fin }. `fin` es true al soltar el volumen. `luz` es
 * null si esa tele no sabe quedarse encendida.
 *
 *   SB.tele.html(t)          los controles, con lo que ha mandado la tele
 *   SB.tele.pintar(t)        pone al día los que estén a la vista, sin quitar el que se está moviendo
 *   SB.tele.escuchar(enviar) llama a enviar({ k, v, fin }) cuando se toca alguno
 *   SB.tele.espaciar(fn, ms) para no mandar un mensaje por cada paso del volumen
 */
SB.tele = (() => {
  const NOMBRES = { voz: 'Voz', efectos: 'Efectos de sonido', musica: 'Música' };
  const nivel = v => Math.min(100, Math.max(0, Math.round(+v) || 0));
  const texto = v => (v ? `${v} %` : 'Apagado');
  /* fn(…) como mucho una vez cada ms, y siempre con lo último que se haya pedido. */
  function espaciar(fn, ms = 120) {
    let t = null, ultima = 0, args;
    return (...a) => {
      args = a;
      if (t) return;
      t = setTimeout(() => { t = null; ultima = Date.now(); fn(...args); }, Math.max(0, ultima + ms - Date.now()));
    };
  }
  let movido = 0; // cuándo se ha movido un volumen aquí: lo que llegue justo después ya es viejo
  const html = t => Object.keys(NOMBRES).filter(k => t.vol?.[k] != null).map(k => { const v = nivel(t.vol[k]); return `<label class="vol"><span><b>${NOMBRES[k]}</b><output>${texto(v)}</output></span><input type="range" min="0" max="100" step="5" value="${v}" data-tele="${k}" style="--v:${v}%"></label>`; }).join('')
    + (t.luz == null ? '' : `<button type="button" data-tele="luz" role="switch" aria-checked="${!!t.luz}">Mantener la tele encendida <i></i></button>`);
  const escribir = (i, v) => { i.value = v; i.style.setProperty('--v', `${v}%`); i.parentElement.querySelector('output').textContent = texto(v); };
  function pintar(t) {
    if (Date.now() - movido < 1000) return;
    document.querySelectorAll('input[data-tele]').forEach(i => { if (t.vol?.[i.dataset.tele] != null) escribir(i, nivel(t.vol[i.dataset.tele])); });
    document.querySelectorAll('button[data-tele=luz]').forEach(b => b.setAttribute('aria-checked', !!t.luz));
  }
  function escuchar(enviar) {
    const poco = {}; // uno por volumen, para que no se pise el último de cada uno
    document.addEventListener('input', e => {
      const i = e.target.closest?.('input[data-tele]');
      if (!i) return;
      const k = i.dataset.tele;
      movido = Date.now(); escribir(i, +i.value);
      (poco[k] ||= espaciar(v => enviar({ k, v })))(+i.value);
    });
    document.addEventListener('change', e => { const i = e.target.closest?.('input[data-tele]'); if (i) setTimeout(() => enviar({ k: i.dataset.tele, v: +i.value, fin: true }), 130); });
    document.addEventListener('click', e => {
      const b = e.target.closest('button[data-tele=luz]');
      if (!b) return;
      const v = b.getAttribute('aria-checked') !== 'true';
      movido = Date.now(); b.setAttribute('aria-checked', v); enviar({ k: 'luz', v });
    });
  }
  return { html, pintar, escuchar, espaciar };
})();
