/* Pinta el listado de juegos de games/catalog.js en la home. */
{
  const { $, esc } = SB;
  $('games').innerHTML = GAMES.map(g => `<li><a class="game" href="games/${esc(g.slug)}/">
    <img src="games/${esc(g.slug)}/icon.svg" alt="">
    <div><b>${esc(g.name)}</b><span>${esc(g.tagline)}</span><span class="meta">Juego de ${esc(g.type)} · ${esc(g.players)} jugadores</span></div>
  </a></li>`).join('');
}
