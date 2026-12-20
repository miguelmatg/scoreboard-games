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
 * El icono se lee de <slug>/icon.svg.
 */
const GAMES = [
  {
    slug: 'pili-pili', name: 'Pili Pili', tagline: 'Apuestas, bazas y chilis, ronda a ronda.', players: '2–8', type: 'cartas',
    theme: { bg: '#c4261b', ink: '#fff6e8', accent: '#ffc53d' },
  },
];
