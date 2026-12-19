# scoreboard-games

Marcadores para juegos de mesa y de cartas, pensados para usarlos en el móvil durante la partida. Cada juego es una página HTML independiente, sin dependencias ni instalación, que guarda la partida en el propio navegador (`localStorage`) para recuperarla si se cierra la ventana.

## Juegos

| Juego | Carpeta | Qué hace |
| --- | --- | --- |
| Pili Pili | [`pili-pili/`](pili-pili/) | Configura la mesa (jugadores, orden, sentido de giro, límite de chilis) y guía cada ronda: misión, apuestas jugador a jugador y bazas una a una. Calcula los chilis, incluidas las misiones que los cambian (Descarte de pilis, Primera y última, Números malditos y Pareja). |

## Usarlo

- **En línea:** se publica en GitHub Pages con cada release: `https://miguelmatg.github.io/scoreboard-games/`.
- **En local:** abre `pili-pili/index.html` en el navegador.

## Añadir un juego

1. Crea una carpeta con el nombre del juego en minúsculas y guiones (`mi-juego/index.html`).
2. Añádelo a la tabla de arriba y a la lista de `index.html`.
3. Haz commit con un mensaje tipo `feat(mi-juego): marcador de Mi Juego`.

## Versiones y publicación

Las versiones las gestiona [release-please](https://github.com/googleapis/release-please) con [Conventional Commits](https://www.conventionalcommits.org/es/):

- `feat: …` sube la versión menor y aparece en «Novedades».
- `fix: …` sube el parche y aparece en «Arreglos».
- `feat!: …` o `BREAKING CHANGE:` en el cuerpo indica un cambio incompatible.

Cada push a `main` actualiza un pull request de release con el `CHANGELOG.md`. Al fusionarlo se crea la etiqueta y la release, y el mismo workflow despliega la web en GitHub Pages. También se puede desplegar a mano desde **Actions → release-please → Run workflow**.

### Configuración necesaria del repo (una vez)

- **Settings → Pages → Build and deployment → Source:** `GitHub Actions`.
- **Settings → Actions → General → Workflow permissions:** `Read and write permissions` y marcar **Allow GitHub Actions to create and approve pull requests**.
