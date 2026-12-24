# Garabatos

Juego de dibujar en familia, en construcción. De momento se dibuja en el móvil y se ve en la tele según se hace; faltan los modos de juego (Teléfono roto y Clásico).

## Cómo va

1. En la tele, **Esta es la tele**. Sale un QR y un código.
2. Cada uno lo escanea con su móvil, pone su nombre y dibuja. El papel ocupa toda la pantalla del móvil, en vertical o en horizontal; el botón del pincel abre los 12 colores, los 3 grosores, la goma y el bote de pintura, y al lado está el de deshacer. Los botones se apartan mientras se traza. El dibujo se guarda en el móvil.
3. **Repetir en la tele** vuelve a enseñar a pantalla completa cómo se hizo.

Arriba a la derecha, la tele dice cuántas imágenes por segundo pinta mientras se dibuja y, en cada papel, lo que tarda en llegar lo de ese móvil.

## Cómo funciona

- `js/lienzo.js`: un dibujo es una lista de trazos y rellenos, no una foto. Pesa poco, se deshace paso a paso y se puede repetir. El papel tiene la forma de la pantalla de quien dibuja y siempre cerca de un millón de píxeles; la tele lo pinta con esas mismas medidas, para que un relleno se pare en los mismos bordes en el móvil y en la tele.
- `js/envio.js`: manda los pasos mientras se dibuja y los pinta repartidos en varios fotogramas, para que el trazo salga seguido. Si se pierde algo, quien mira pide el dibujo entero.
- `js/app.js`: la página (tele, móvil e inicio), sobre `assets/js/sala.js`.
- Tests: `tests/garabatos-lienzo.test.js`.
