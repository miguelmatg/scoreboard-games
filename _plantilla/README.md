# Plantilla de juego

Copia esta carpeta como `<slug>/` para empezar un marcador nuevo:

1. Renombra el título (`NOMBRE`), la clave de guardado (`juego-v1`), el `slug` de `SB.exitToMenu` y el global `JuegoRules`.
2. Cambia `icon.svg` por el icono del juego (viewBox cuadrado).
3. Dale su propio aspecto en `css/theme.css`: paleta (claro y oscuro), fuentes (cárgalas en el `<head>`) y radios. Inspíralo en el juego original sin copiar su arte, logos ni marcas. Los componentes van en `css/juego.css` y solo usan los tokens.
4. Pon la puntuación en `js/rules.js` y sus pruebas en `tests/<slug>.test.js`.
5. Mantén la salida al menú: el enlace `data-exit` de la cabecera y la llamada a `SB.exitToMenu` en `js/app.js` (ver «Salir al menú» en el README de la raíz). Ajusta `inProgress` a cuándo hay una partida empezada y sin terminar.
6. Añade el juego a `catalog.js` con su `theme` (los mismos `bg`, `ink` y `accent` del tema) para que su tarjeta salga en la home con sus colores.
7. Mantén el botón de pantalla completa (`data-fullscreen`); si el juego tiene menú, muévelo dentro.

Esta carpeta no se publica ni aparece en la home.
