# scoreboard-games

Marcadores para juegos de mesa y de cartas, pensados para usarlos en el móvil durante la partida. Cada juego vive en su propia carpeta dentro de `games/` y la home de la raíz los lista todos. No hay dependencias ni paso de compilación: son páginas estáticas que guardan la partida en el propio navegador (`localStorage`) para recuperarla si se cierra la ventana.

## Juegos

| Juego | Carpeta | Qué hace |
| --- | --- | --- |
| Pili Pili | [`games/pili-pili/`](games/pili-pili/) | Configura la mesa (jugadores, orden, sentido de giro, límite de chilis) y guía cada ronda: misión, apuestas jugador a jugador y bazas una a una. Calcula los chilis, incluidas las misiones que los cambian (Descarte de pilis, Primera y última, Números malditos y Pareja). |

## Estructura

```
index.html              Home: listado de juegos
assets/
  css/base.css          Colores, tipografía, reset y utilidades comunes
  css/home.css          Estilos de la home
  js/core.js            Utilidades comunes (SB): $, esc, toast, guardado en localStorage
  js/countdown.js       Cuenta atrás a pantalla completa con sonidos (+ css/countdown.css)
  js/home.js            Pinta el listado a partir del catálogo
games/
  catalog.js            Catálogo de juegos que muestra la home
  _plantilla/           Punto de partida para un juego nuevo (no se publica)
  pili-pili/
    index.html          Página del juego
    icon.svg            Icono en la home
    css/pili-pili.css   Estilos propios
    js/rules.js         Puntuación, sin interfaz (probada con tests)
    js/icons.js         Dibujos SVG
    js/app.js           Pantallas y navegación
tests/                  Tests de las reglas de cada juego (node --test)
```

Los scripts son clásicos (sin `import`), así que cualquier página funciona también abierta directamente desde el disco.

## Usarlo

- **En línea:** se publica en GitHub Pages con cada release: `https://miguelmatg.github.io/scoreboard-games/`.
- **En local:** abre `index.html` en el navegador.
- **Tests:** `npm test` (solo hace falta Node 18 o superior; no hay dependencias que instalar).

## Añadir un juego

1. Copia `games/_plantilla/` como `games/<slug>/` (minúsculas y guiones) y sigue su README.
2. Pon la puntuación en `js/rules.js` y sus tests en `tests/<slug>.test.js`.
3. Añade una entrada en `games/catalog.js` y una fila en la tabla de arriba.
4. Haz commit con un mensaje tipo `feat(<slug>): marcador de <Juego>`.

## Versiones y publicación

Las versiones las gestiona [release-please](https://github.com/googleapis/release-please) con [Conventional Commits](https://www.conventionalcommits.org/es/):

- `feat: …` sube la versión menor y aparece en «Novedades».
- `fix: …` sube el parche y aparece en «Arreglos».
- `feat!: …` o `BREAKING CHANGE:` en el cuerpo indica un cambio incompatible.

Todo es automático con cada push a `main` (workflow `publicar`):

1. Pasan los tests.
2. Si hay commits `feat`/`fix`, release-please abre su PR de release con el `CHANGELOG.md` y el propio workflow lo fusiona al momento; después crea la etiqueta y la release.
3. Se despliega la web en GitHub Pages (en cada push, haya versión nueva o no).

También se puede lanzar a mano desde **Actions → publicar → Run workflow**.

### Configuración necesaria del repo (una vez)

- **Settings → Pages → Build and deployment → Source:** `GitHub Actions`.
- **Settings → Actions → General → Workflow permissions:** `Read and write permissions` y marcar **Allow GitHub Actions to create and approve pull requests**.
