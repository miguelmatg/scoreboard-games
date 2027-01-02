# scoreboard-games

Marcadores para juegos de mesa y de cartas, pensados para usarlos en el móvil durante la partida. Cada juego vive en su propia carpeta en la raíz (`/pili-pili/`, …) y la home (`/`) los lista todos. La web no usa dependencias y el código se abre tal cual, sin compilar (solo al publicar se traduce para navegadores antiguos): son páginas estáticas que guardan la partida en el propio navegador (`localStorage`) para recuperarla si se cierra la ventana.

## Juegos

| Juego | Carpeta | Qué hace |
| --- | --- | --- |
| Party | [en otra web](https://miguelmatg.github.io/party/) | Juego de tablero y minijuegos rápidos, con la pantalla en la tele y cada uno con su móvil. No tiene carpeta aquí: la home enlaza a él (`url` en `catalog.js`). |
| Pili Pili | [`pili-pili/`](pili-pili/) | Configura la mesa (jugadores, orden, sentido de giro, límite de chilis) y guía cada ronda: misión, apuestas jugador a jugador y bazas una a una. Calcula los chilis, incluidas las misiones que los cambian (Descarte de pilis, Primera y última, Números malditos y Pareja). |
| El Impostor | [`impostor/`](impostor/) | Juego de fiesta con un móvil o uno cada uno (QR o código) y pantalla de ayuda: cada uno hace su sospechoso, ve su papel, dice una palabra y vota en la rueda de reconocimiento. Con pista, varios impostores, última oportunidad, temporizadores y estadísticas. |
| Bingo | [`bingo/`](bingo/) | Una pantalla (la tele o un ordenador) hace de bombo: saca las bolas con un gancho de feria, las canta con voz y comprueba las líneas y los bingos número a número. Cada uno juega en su móvil (QR o código) con 1 a 3 cartones de 90 bolas. Modo con números o con dibujos para los peques (el 22 es siempre el pato). |
| Garabatos | [`garabatos/`](garabatos/) | Juego de dibujar con el móvil, con tele o sin ella (QR o código) y hasta dos jugadores por móvil. Clásico: todos dibujan la misma frase, se ponen notas sin saber de quién es cada dibujo y gana quien más suma. Teléfono roto: uno dibuja, el siguiente adivina el dibujo, otro dibuja lo adivinado, y al final se ve la cadena entera. Por equipos, todos parten de la misma palabra y puntúa el equipo al que le llega. También hay dibujo libre, que se ve en la tele según se hace. |
| Alicatado | [`alicatado/`](alicatado/) | Palabras cruzadas con las 100 fichas clásicas en español (CH, LL y RR incluidas), de 2 a 6 jugadores: el tablero en la tele y las fichas de cada uno en su móvil, o sin tele. Cada jugador elige su azulejo. El juego cuenta los puntos y avisa si una palabra no está en el diccionario; quien lleva la partida puede aceptarla. |

## Estructura

```
index.html              Home: listado de juegos
catalog.js              Catálogo de juegos que muestra la home
assets/                 Común a todos los juegos
  css/base.css          Reset, tokens neutros (colores, fuentes, radios) y utilidades
  css/home.css          Tema y estilos de la home
  img/palotes.svg       Icono de la home
  css/countdown.css     Estilos de la cuenta atrás
  css/temporizador.css  Estilos del temporizador en línea
  css/escaner.css       Estilos del lector de QR
  css/exit.css          Confirmación al salir al menú
  css/fullscreen.css    Botón y ayuda de pantalla completa
  css/menu.css          Menú por grupos, en columnas en pantallas anchas
  manifest.json         Nombre e icono al añadir la web a la pantalla de inicio (iconos en img/app-*.png)
  js/core.js            Utilidades (SB): $, esc, toast, guardado en localStorage, partidas a medias
  js/repintar.js        Repintar una zona cambiando solo lo distinto (SB.repintar)
  js/musica-fondo.js    Música de fondo en bucle sin acumular sonidos viejos (SB.musicaFondo)
  js/exit.js            Salir de un juego al menú (SB.exitToMenu)
  js/echar.js           Confirmación de «Echar a todos los jugadores» (juegos con tele)
  js/fullscreen.js      Pantalla completa (botones con data-fullscreen)
  js/menu.js            Menús en la tele: flechas del mando y botones «Subir» y «Bajar»
  js/tele.js            Volúmenes y pantalla encendida de la tele desde el móvil de quien lleva la partida
  js/countdown.js       Cuenta atrás a pantalla completa con sonidos
  js/temporizador.js    Temporizador en línea hacia una hora fija (sobrevive a recargar)
  js/sala.js            Sala de varios móviles con PeerJS: código, latidos y reconexión (con tests)
  js/reserva.js         Camino de reserva de la sala por un repetidor en internet (ver reserva/)
  js/escaner.js         Lector de QR dentro de la página (BarcodeDetector o jsQR)
  vendor/               Librerías de terceros con sus licencias (PeerJS, qrcode-generator, jsQR)
  js/home.js            Pinta el listado a partir del catálogo
pili-pili/              Un juego por carpeta, colgando de la raíz
  index.html            Página del juego
  icon.svg              Icono en la home
  css/theme.css         Su tema: paleta, fuentes y radios (solo tokens)
  css/pili-pili.css     Componentes propios
  js/rules.js           Puntuación, sin interfaz (probada con tests)
  js/icons.js           Dibujos SVG
  js/app.js             Pantallas y navegación
scripts/                Herramientas de desarrollo (no se publican): preparar la web, palabras y kit de dibujos del Impostor, dibujos, sonidos y textos de voz del Bingo, y diccionario de Alicatado
reserva/                Repetidor en Cloudflare para los móviles que no llegan directos a la tele (no va en la web)
_plantilla/             Punto de partida para un juego nuevo (no se publica)
tests/                  Tests de las reglas de cada juego (node --test)
```

Los scripts son clásicos (sin `import`), así que cualquier página funciona también abierta directamente desde el disco.

## Diseño y temas

La home y cada juego tienen su propio aspecto, pero comparten la misma base:

- `assets/css/base.css` no lleva colores ni fuentes de ningún juego: define **tokens** neutros (`--bg`, `--card`, `--ink`, `--mute`, `--line`, `--accent`, `--ok`, `--bad`, `--font-body`, `--font-display`, `--radius`…), el reset y las utilidades.
- Cada juego carga después su `css/theme.css`, que solo redefine esos tokens (con `light-dark()` para el modo claro y el oscuro) y sus fuentes. Sus componentes, en `css/<slug>.css`, usan siempre los tokens.
- El tema se inspira en el juego original (ambiente y paleta) sin copiar ilustraciones, logos ni marcas.
- La home es una libreta de puntos: papel crema, tinta azul marino y palotes. Cada juego sale como la tapa de su caja con los colores del campo `theme` de `catalog.js`.
- Pili Pili es una etiqueta de salsa picante: rojo chile, mostaza y crema, con Lilita One y Nunito. Los totales se calientan de mostaza a rojo según se acercan al límite de chilis.
- El Impostor es una rueda de reconocimiento de comisaría: pared gris con rayas de altura, placas blancas con franja negra, naranja de aviso y el sello rojo, con Anton y Barlow.
- El Bingo es una máquina de chicles retro: rosa chicle, tarjetas blancas de borde grueso, bolas de colores por decenas, menta para lo marcado y amarillo para los botones, con Bungee y DM Sans.
- Garabatos es la mesa de manualidades: una base de corte verde con folios y hojas de cuadrícula pegados con celo, el título recortado en cartulina, pegatinas de estrella para las notas y, en el Teléfono roto, dos vasos unidos por una cuerda. Cada jugador es una cera de un color, el mismo en la tele y en los móviles. Amarillo para los botones y celeste para lo elegido, con Grandstander. Los dibujos están en `garabatos/img/`.
- Alicatado es una pared de azulejos azules con placas de cerámica crema, letras en azul cobalto, cenefa de colores, amarillo para lo que toca hacer y terracota para los premios grandes, con Bree Serif. Los azulejos y la cenefa se dibujan en `alicatado/js/azulejos.js`.
- La música de Alicatado (`alicatado/musica/`, 12 canciones hechas con Suno) suena solo en la tele, en orden al azar y con el título, un disco girando y los minutos los 10 primeros y los 10 últimos segundos de cada una (`alicatado/js/musica.js`). El volumen, lo que suena y la lista («Canciones», para saltar o elegir) están en el menú de la tele y en el del móvil del máster. Están todas al mismo volumen (-18 LUFS), en MP3 de unos 145 kbps.

## Salir al menú

Todos los juegos tienen una salida clara al menú de juegos (la home), con el mismo comportamiento:

- En la cabecera hay un botón «‹ Juegos» y, si el juego tiene menú, una opción «Salir al menú de juegos». Ambos son enlaces a `../` marcados con `data-exit`.
- Si hay una partida empezada y sin terminar, se pide confirmación («Salir al menú» o «Seguir jugando»). La partida no se borra: sigue guardada en `localStorage` y al volver se retoma donde se dejó.
- La home marca los juegos con partida a medias («En curso · Ronda 3») y cambia «Jugar» por «Seguir partida».

Para usarlo en un juego, carga `assets/css/exit.css` y `assets/js/exit.js` (después de `core.js`), marca los enlaces con `data-exit` y llama una vez a:

```js
const syncExit = SB.exitToMenu({
  slug: 'mi-juego',                     // la carpeta, como en catalog.js
  inProgress: () => partidaEmpezada(),   // true si salir debe pedir confirmación
  status: () => `Ronda ${ronda}`,        // opcional: lo que se ve en la home
});
// y cada vez que guardes la partida: syncExit();
```

La plantilla ya viene así.

## Echar a todos los jugadores

Los juegos con tele (Bingo, El Impostor, Garabatos y Alicatado) tienen en su menú «Echar a todos los jugadores», en la tele y en el móvil de quien lleva la partida. Pide confirmación (`assets/js/echar.js`), acaba la partida que haya, conserva los ajustes y abre la sala con un código nuevo (`despedir()` en `assets/js/sala.js`). Con el código cambiado nadie vuelve solo, ni siquiera un móvil que estaba apagado; quien quiera volver escanea el QR nuevo.

## Menús en la tele

En muchas teles no se puede deslizar dentro de un cuadro, así que ningún menú puede depender de eso:

- El menú de cada juego va por grupos (Pantalla, Sonido, Partida…): `<dialog class="hoja sb-menu">` con un `.sb-grupos` y un `<section class="sb-grupo">` por grupo. En una pantalla ancha van en columnas y todo cabe en 960 × 470, que es lo que deja una tele con las barras del navegador; en el móvil van uno debajo de otro.
- `assets/js/menu.js` lleva las flechas del mando de un botón a otro y, si un cuadro no cabe en una pantalla ancha, le pone abajo «Subir» y «Bajar».

## Los ajustes de la tele, desde el móvil

Quien lleva la partida cambia desde el menú de su móvil lo mismo que se cambia en la tele: en Bingo y El Impostor los volúmenes y «Mantener la tele encendida» (`assets/js/tele.js`), y en Alicatado el volumen y las canciones. La tele le manda cómo está cada vez que algo cambia, así que los dos menús van a la par. La pantalla completa solo se puede poner en la propia tele: el navegador pide un toque allí.

## Pantalla completa

La home tiene un botón «Pantalla completa» y cada juego lo lleva en su menú. Basta cargar `assets/css/fullscreen.css` y `assets/js/fullscreen.js` (después de `core.js`) y poner un `<button data-fullscreen></button>`.

- Los navegadores solo dejan entrar tras un toque y salen al cambiar de página. Si se estaba a pantalla completa, la página nueva vuelve a entrar con el primer toque (que no sea un enlace ni un campo de texto). Al salir a propósito (botón, Esc o gesto) se olvida.
- **Tele:** al tocar «Esta es la tele» (o la pantalla del Bingo, o la de ayuda de El Impostor) se pone sola a pantalla completa. Por eso ese cambio se hace sin recargar la página: al recargar se saldría.
- **Pantalla de inicio:** junto a cada botón de pantalla completa, `fullscreen.js` pone otro para añadir la web a la pantalla de inicio, donde se abre como app gracias a `assets/manifest.json`. En Android, Chrome la instala con un toque (`beforeinstallprompt`); en los demás explica los pasos. Abierta como app, ese botón no sale.
- **iPhone:** Safari no permite pantalla completa para páginas, solo para vídeos, así que allí solo sale el botón de la pantalla de inicio, con los pasos. Esa app guarda sus partidas aparte de Safari.
- La app de la pantalla de inicio no usa service worker, así que sigue cargando siempre la última versión (ver «Versión visible y sin caché»).

## Navegadores antiguos (teles)

El navegador de una tele no se actualiza como el de un móvil: las Samsung de 2021 llevan un Chrome 76 y las LG de 2021, un 79. Al publicar, `scripts/preparar-web.mjs` traduce los scripts (esbuild) y los estilos (lightningcss) para Chrome 63 y posteriores. El código del repositorio no cambia y se puede abrir tal cual, pero en un navegador antiguo hay que probar lo publicado: `npm run preparar-web`.

Lo que no se traduce y hay que cuidar al escribir:

- **Funciones que faltan** (`Array.prototype.at`, `structuredClone`, `Object.hasOwn`…) y **selectores dentro de JS** (`:is()`, `:not()` con una lista): mejor no usarlos.
- **`color-mix()` con variables:** pon una alternativa en `@supports not (color:color-mix(in srgb,red,red))`.
- **`gap` en flex** (Chrome 84) y **`aspect-ratio`** (88): se ve más apretado, pero funciona.

## Usarlo

- **En línea:** se publica en GitHub Pages en cada push a `main`: `https://miguelmatg.github.io/scoreboard-games/`.
- **En local:** abre `index.html` en el navegador.
- **Tests:** `npm test` (hace falta Node 20 o superior). Con `npm ci` antes, prueban también la traducción para navegadores antiguos.

## Añadir un juego

1. Copia `_plantilla/` como `<slug>/` (minúsculas y guiones) y sigue su README.
2. Pon la puntuación en `js/rules.js` y sus tests en `tests/<slug>.test.js`.
3. Dale su tema en `css/theme.css` (ver «Diseño y temas»).
4. Añade una entrada en `catalog.js` (con su `theme`) y una fila en la tabla de arriba.
5. Haz commit con un mensaje tipo `feat(<slug>): marcador de <Juego>`.

## Versiones y publicación

Las versiones las gestiona [release-please](https://github.com/googleapis/release-please) con [Conventional Commits](https://www.conventionalcommits.org/es/):

- `feat: …` sube la versión menor y aparece en «Novedades».
- `fix: …` sube el parche y aparece en «Arreglos».
- `feat!: …` o `BREAKING CHANGE:` en el cuerpo indica un cambio incompatible.

Todo es automático con cada push a `main` (workflow `publicar`):

1. Pasan los tests.
2. Si hay commits `feat`/`fix`, release-please abre su PR de release con el `CHANGELOG.md` y el propio workflow lo fusiona al momento; después crea la etiqueta y la release.
3. Se despliega la web en GitHub Pages (en cada push, haya versión nueva o no).

### Versión visible y sin caché

La web no usa service worker ni guarda nada para funcionar sin conexión: siempre se carga la última versión publicada. Como GitHub Pages no deja cambiar las cabeceras de caché, al desplegar `scripts/preparar-web.mjs` (`node scripts/preparar-web.mjs _site` para probarlo en local):

- Pone en cada página la versión (`<meta name="sb-version">`, la de release-please) y el build (`<meta name="sb-build">`, versión + commit).
- Añade `?v=<build>` a los scripts, estilos e iconos propios, así que cada despliegue usa URLs nuevas.
- Escribe `version.json` con la última versión.

`assets/js/core.js` consulta `version.json` sin caché al abrir la página (y al volver a ella): si la página es de otra versión, la recarga con `?v=<nueva>` conservando el resto de la URL. Además muestra «Versión X.Y.Z» en el pie de la home y al final del menú (`<dialog id="menu">`) de cada juego, sin que el juego tenga que hacer nada; en cualquier otro sitio basta un elemento con `data-sb-version`. Abierta desde el disco pone «Versión local».

También se puede lanzar a mano desde **Actions → publicar → Run workflow**.

### Configuración necesaria del repo (una vez)

- **Settings → Pages → Build and deployment → Source:** `GitHub Actions`.
- **Settings → Actions → General → Workflow permissions:** `Read and write permissions` y marcar **Allow GitHub Actions to create and approve pull requests**.
