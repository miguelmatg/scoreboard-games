/*
 * Catálogo de juegos que muestra la home (index.html de la raíz).
 * Para añadir un juego: crea su carpeta en <slug>/ y añade aquí una entrada.
 *   slug     nombre de la carpeta (minúsculas y guiones)
 *   name     nombre visible
 *   tagline  una frase de qué hace el marcador
 *   players  jugadores, como texto
 *   type     'cartas', 'mesa', 'fiesta'…
 *   theme    colores de su tarjeta en la home, sacados de su css/theme.css:
 *            bg (fondo), ink (texto sobre bg) y accent (detalle)
 *   url      opcional: dirección completa, si el juego está en otra web (no lleva carpeta aquí)
 *   icon     opcional: ruta del icono; sin él se lee de <slug>/icon.svg
 */
const GAMES = [
  {
    slug: 'party', name: 'Party', tagline: 'Un tablero, minijuegos rápidos y una copa: la pantalla en la tele y cada uno con su móvil.', players: '2–12', type: 'fiesta',
    url: 'https://miguelmatg.github.io/party/', icon: 'assets/img/party.svg',
    theme: { bg: '#35bcd6', ink: '#17324d', accent: '#ffcf3f' },
  },
  {
    slug: 'pili-pili', name: 'Pili Pili', tagline: 'Apuestas, bazas y chilis, ronda a ronda.', players: '2–8', type: 'cartas',
    theme: { bg: '#c4261b', ink: '#fff6e8', accent: '#ffc53d' },
  },
  {
    slug: 'impostor', name: 'El Impostor', tagline: 'Todos saben la palabra menos uno. ¿Quién es?', players: '3–12', type: 'fiesta',
    theme: { bg: '#e3e4df', ink: '#141618', accent: '#ff5a1f' },
  },
  {
    slug: 'bingo', name: 'Bingo', tagline: 'La pantalla canta las bolas y cada uno juega en su móvil, con números o con dibujos.', players: '1–20', type: 'fiesta',
    theme: { bg: '#ffd3de', ink: '#1e1a1d', accent: '#ff4d6d' },
  },
  {
    slug: 'garabatos', name: 'Garabatos', tagline: 'Dibujar en el móvil: todos la misma frase y a ponerse nota, o al teléfono roto, de uno en uno o por equipos.', players: '2–12', type: 'dibujo',
    theme: { bg: '#17634f', ink: '#ffffff', accent: '#ffd23e' },
  },
  {
    slug: 'alicatado', name: 'Alicatado', tagline: 'Palabras cruzadas con fichas: el tablero en la tele y las tuyas en el móvil.', players: '2–6', type: 'palabras',
    theme: { bg: '#173a8c', ink: '#ffffff', accent: '#ffc72c' },
  },
];
