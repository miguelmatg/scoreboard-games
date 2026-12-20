/*
 * Catálogo de juegos que muestra la home (index.html de la raíz).
 * Para añadir un juego: crea su carpeta en games/<slug>/ y añade aquí una entrada.
 *   slug     nombre de la carpeta (minúsculas y guiones)
 *   name     nombre visible
 *   tagline  una frase de qué hace el marcador
 *   players  jugadores, como texto
 *   type     'cartas', 'mesa', 'fiesta'…
 * El icono se lee de games/<slug>/icon.svg.
 */
const GAMES = [
  { slug: 'pili-pili', name: 'Pili Pili', tagline: 'Apuestas, bazas y chilis, ronda a ronda.', players: '2–8', type: 'cartas' },
];
