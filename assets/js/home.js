/* Pinta el listado de juegos de catalog.js en la home. */
{
  const { $, esc } = SB;
  $('games').innerHTML = GAMES.map(g => `<li><a class="game" href="${esc(g.slug)}/">
    <img src="${esc(g.slug)}/icon.svg" alt="">
    <div><b>${esc(g.name)}</b><span>${esc(g.tagline)}</span><span class="meta">Juego de ${esc(g.type)} · ${esc(g.players)} jugadores</span></div>
  </a></li>`).join('');
}
