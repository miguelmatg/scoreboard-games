# Plantilla de juego

Copia esta carpeta como `<slug>/` para empezar un marcador nuevo:

1. Renombra el título (`NOMBRE`), la clave de guardado (`juego-v1`) y el global `JuegoRules`.
2. Cambia `icon.svg` por el icono del juego (viewBox cuadrado).
3. Dale su propio aspecto en `css/theme.css`: paleta (claro y oscuro), fuentes (cárgalas en el `<head>`) y radios. Inspíralo en el juego original sin copiar su arte, logos ni marcas. Los componentes van en `css/juego.css` y solo usan los tokens.
4. Pon la puntuación en `js/rules.js` y sus pruebas en `tests/<slug>.test.js`.
5. Añade el juego a `catalog.js` con su `theme` (los mismos `bg`, `ink` y `accent` del tema) para que su tarjeta salga en la home con sus colores.

Esta carpeta no se publica ni aparece en la home.
