/* Pinta el listado de juegos de catalog.js en la home. Cada tarjeta lleva los colores de su juego
   y, si ese juego tiene una partida a medias (SB.progress), lo dice y ofrece seguirla. */
{
  const { $, esc } = SB;
  const color = v => /^#[0-9a-f]{3,8}$/i.test(v || '') ? v : '';
  const paint = () => $('games').innerHTML = GAMES.map((g, k) => {
    const t = g.theme || {};
    const style = [['--g-bg', t.bg], ['--g-ink', t.ink], ['--g-accent', t.accent]]
      .filter(([, v]) => color(v)).map(([p, v]) => `${p}:${v}`).concat(`--k:${k}`).join(';');
    const live = SB.progress.get(g.slug);
    return `<li><a class="game" href="${esc(g.url || `${g.slug}/`)}" style="${style}">
    <span class="art"><img src="${esc(g.icon || `${g.slug}/icon.svg`)}" alt="" width="88" height="88"></span>
    <span class="txt"><b>${esc(g.name)}</b><span class="tag">${esc(g.tagline)}</span>
     <span class="meta">${live ? `<span class="live">En curso · ${esc(live)}</span>` : ''}<span>Juego de ${esc(g.type)}</span><span>${esc(g.players)} jugadores</span></span></span>
    <span class="go">${live ? 'Seguir partida' : 'Jugar'}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg></span>
  </a></li>`;
  }).join('');
  paint();
  // Al volver con «Atrás» el navegador puede enseñar la home de su caché: repintar por si cambió alguna partida.
  addEventListener('pageshow', e => { if (e.persisted) paint(); });
}
