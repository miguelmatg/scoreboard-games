/* Pinta el listado de juegos de catalog.js en la home. Cada tarjeta lleva los colores de su juego. */
{
  const { $, esc } = SB;
  const color = v => /^#[0-9a-f]{3,8}$/i.test(v || '') ? v : '';
  $('games').innerHTML = GAMES.map((g, k) => {
    const t = g.theme || {};
    const style = [['--g-bg', t.bg], ['--g-ink', t.ink], ['--g-accent', t.accent]]
      .filter(([, v]) => color(v)).map(([p, v]) => `${p}:${v}`).concat(`--k:${k}`).join(';');
    return `<li><a class="game" href="${esc(g.slug)}/" style="${style}">
    <span class="art"><img src="${esc(g.slug)}/icon.svg" alt="" width="88" height="88"></span>
    <span class="txt"><b>${esc(g.name)}</b><span class="tag">${esc(g.tagline)}</span>
     <span class="meta"><span>Juego de ${esc(g.type)}</span><span>${esc(g.players)} jugadores</span></span></span>
    <span class="go">Jugar<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg></span>
  </a></li>`;
  }).join('');
}
