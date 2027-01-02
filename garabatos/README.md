# Garabatos

Juego de dibujar en familia. Tiene tres modos, **Clásico**, **Teléfono roto** y **Teléfono por equipos**, y el **Dibujo libre**.

## Cómo se juega

1. En la tele, **Esta es la tele**: sale un QR y un código. Sin tele, un móvil toca **Crear partida sin tele** y enseña él el QR.
2. Cada uno entra con su móvil y pone su nombre. Lo mejor es un móvil por persona, pero caben dos. El primero en entrar es el **máster** y lleva la partida desde su móvil: modo, frases (fáciles, normales o locas), tiempo por dibujo (30, 60, 90 segundos o sin límite) y rondas (de 1 a 5). También puede dar **Ayuda** a los peques: el móvil les lee la frase en voz alta y tienen el doble de tiempo.
3. **Clásico** (de 2 a 12 jugadores): sale la misma frase para todos y la dibujáis a la vez. Si dos comparten móvil, primero uno y luego el otro, con el tiempo completo cada uno. Después la tele traza los dibujos de uno en uno, sin decir de quién son, y cada jugador les pone una nota del 1 al 5, menos al suyo. Se descubren los autores con su nota media, que se suma a la clasificación.
4. **Teléfono roto** (de 3 a 12 jugadores): una sola frase y una persona cada vez. El primero la dibuja; el segundo ve solo ese dibujo y adivina, escribiendo o hablando; el tercero dibuja lo que ha entendido el segundo, y así hasta el último. Mientras, la tele y los demás móviles solo dicen a quién le toca. Al final se ve la cadena paso a paso, con los dibujos trazándose solos, y en qué ha acabado la frase. No hay puntos y cada ronda empieza otro. Quien no hace nada en su tiempo se salta y el siguiente recibe lo mismo. Para adivinar hay 30 segundos.
5. **Teléfono por equipos** (de 4 a 12 jugadores, de 2 a 6 equipos de 2 o más): todos los equipos salen de la misma palabra y se la pasan a la vez, cada uno en su cadena. El último siempre adivina, y es un punto para cada equipo al que le llega la palabra. Se responde escribiendo y eligiendo de una lista que se va filtrando, así que no hay dudas de si vale. Si en el equipo son impares, uno mira el dibujo 8 segundos, se le esconde y lo repite de memoria, para que nadie se quede sin jugar. Los equipos se hacen solos al entrar; el máster puede mezclarlos o cambiar a alguien. Dos que comparten móvil van siempre juntos. Al final de la ronda se ve la cadena de cada equipo y cómo van.
6. **Dibujo libre**: cada uno dibuja lo que quiere y se ve en la tele según lo hace.

### Dibujar

El papel ocupa toda la pantalla. El botón del pincel abre 12 colores, 3 grosores, goma, bote de pintura y cómo pinta el dedo, que lo recuerda cada móvil:

- **Separado** (el de fábrica): un poco por encima, con una marca en la punta, para ver lo que se hace. Abajo del todo la separación se cierra, para llegar a todo el papel. Al levantar el dedo queda marcado dónde acabó el trazo y, si se toca cerca, sigue desde ahí.
- **Puntero:** el dedo mueve un puntero sin pintar, desde cualquier parte de la pantalla, y pinta mientras se aprieta el botón **Pintar** con el otro pulgar. Con un toque corto se queda pintando hasta el siguiente, para usarlo con una mano. El puntero se queda donde se dejó.
- **Directo:** justo debajo del dedo. Con ratón o lápiz siempre es así, menos con el puntero.
- **Lupa:** debajo del dedo, y un círculo enseña ampliado lo que tapa.

El trazo va siempre un poco suavizado, para que no se note el temblor.

### Si algo falla

- La voz la entiende el propio navegador (según cuál, el audio puede pasar por Google o Apple). Donde no se puede, se escribe o se dicta con el micrófono del teclado.
- El dibujo a medias se guarda en el móvil: si se bloquea o se recarga, sigue donde estaba.
- Al acabarse el tiempo se entrega lo que haya. Si un móvil se va, se le espera un minuto; al votar, unos segundos.
- Quien llega tarde mira y entra en la ronda siguiente. Si se recarga la tele, la partida sigue.
- Si el máster se va más de un minuto, pasa a otro.
- **Echar a todos los jugadores**: en el menú de la tele (arriba a la derecha) y en el del máster cuando hay tele. Vuelve a la sala vacía con un código nuevo.

## Cómo funciona

- `js/juego.js`: las reglas, sin interfaz. La partida la guarda y la cambia solo quien abre la sala (la tele o un móvil), y a cada móvil le cuenta lo que le toca (`vista`): de quién es cada dibujo no se manda hasta el resultado.
- `js/frases.js`: la lista de frases y la de palabras por equipos, con su buscador.
- `js/lienzo.js`: un dibujo es una lista de trazos y rellenos, no una foto. Pesa poco, se deshace paso a paso y se puede repetir. El papel tiene la forma de la pantalla de quien dibuja y siempre cerca de un millón de píxeles; los demás lo pintan con esas mismas medidas, para que un relleno se pare en los mismos bordes en todas partes.
- `js/envio.js`: en el dibujo libre, manda los pasos mientras se dibuja y los pinta repartidos en varios fotogramas. También vuelve a trazar un dibujo entero.
- `js/papel.js`: el papel del móvil con sus botones.
- `js/app.js`: tele, móvil e inicio, sobre `assets/js/sala.js`.
- Tests: `tests/garabatos-lienzo.test.js` y `tests/garabatos-juego.test.js`.
