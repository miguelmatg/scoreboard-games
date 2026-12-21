# Bingo

Bingo para jugar en casa. Una pantalla que veáis todos (la tele, un ordenador o una tablet) hace de bombo: saca las bolas, las canta en voz alta y lleva el tablero. Cada jugador juega en su móvil con su cartón.

## Cómo se juega

1. En la pantalla, **Esta es la pantalla (el bombo)**. Sale un QR y un código de 6 letras.
2. Cada uno lo escanea con la cámara del móvil (se abre el Bingo ya dentro de la partida) o abre el Bingo, toca **Entrar** y escribe el código. Pone su nombre y cuántos cartones quiere (de 1 a 3).
3. En la pantalla se elige el modo de la partida, que vale para todos:
   - **Números**: el bingo de siempre, del 1 al 90.
   - **Dibujos**: para los peques. Cada número tiene siempre el mismo dibujo (el 22 es el pato, el 5 el gato…), así que el cartón y las reglas son exactamente los mismos; solo que no se ve ningún número, ni en la tele, ni en los cartones, ni en la voz («¡El pato!»).
   También si se canta línea y el tiempo entre bolas (de 4 a 15 segundos, después de cantar cada una).
4. **Empezar**. La máquina de chicles gira, sale la bola y se canta con su frase típica («¡El veintidós! Los dos patitos»). Se puede pausar, seguir y sacar una bola ya.
5. Cada uno marca tocando su cartón (o activa **Marcar solo** en el menú). La casilla de la última bola salta si la tienes; con dibujos, además, se resaltan las que han salido y aún no has marcado.
6. **¡Línea!** (una fila entera) y **¡Bingo!** (el cartón entero) se cantan desde el móvil. La pantalla se para, comprueba con las bolas que han salido (no con lo marcado) y lo anuncia con el cartón ganador. Si dos lo cantan con la misma bola, ganan los dos. Con el bingo se acaba la partida y se puede jugar otra con los mismos jugadores.

### Cartones

Cartón español de 90 bolas: 3 filas y 9 columnas con 15 números, 5 por fila. La primera columna lleva del 1 al 9, la segunda del 10 al 19… y la última del 80 al 90. Cada columna tiene de 1 a 3 números, ordenados de arriba abajo, y en una partida no se repite ningún cartón.

### Azar

El orden de las bolas y los cartones salen del generador criptográfico del navegador (`crypto.getRandomValues`), sin sesgo: ninguna bola ni cartón tiene más probabilidad que otro.

## Pantalla y móviles

- La pantalla es quien manda: guarda la partida, saca las bolas y decide si una línea o un bingo valen. A cada móvil solo le cuenta sus cartones, nunca lo que va a salir.
- Conexión con PeerJS (`assets/js/sala.js`), como el Impostor: latidos cada 3 s y, si un móvil se cae o se recarga, vuelve a entrar solo y conserva sus cartones y lo marcado. Si se recarga la pantalla, la partida sigue donde estaba (en pausa, hasta que se toque **Seguir**).
- Quien llega con la partida empezada recibe sus cartones al momento.
- La pantalla se mantiene encendida (Menú → Mantener la pantalla encendida), en la pantalla y en los móviles.
- En el menú de la pantalla: volumen de la voz, los efectos y la música, cambiar el código y terminar la partida. En el del móvil: efectos, marcar solo, nombre y cartones, y salir.

## Voz

Cada bola se canta con su frase. Si la frase está grabada (`voz/<id>.mp3`, ver [voz/README.md](voz/README.md)) suena esa; si no, la dice la voz del navegador en español (se elige la más natural que haya: en Edge, las «Natural»; en Chrome, las de Google). Mientras habla, la música baja.

## Archivos

```
index.html              Página del juego
icon.svg                Icono en la home (la máquina de chicles)
css/theme.css           Tema «máquina de chicles»: rosa chicle, menta y amarillo, Bungee y DM Sans (solo tokens)
css/bingo.css           Componentes
js/rules.js             Cartones, sorteo, línea y bingo, y lo que se cuenta a cada móvil (con tests)
js/frases.js            Dibujo y frase típica de cada número, y las frases que se cantan (con tests)
js/sonido.js            Efectos, música y voz (grabada o del navegador)
js/dibujar.js           Bolas, máquina de chicles, tablero y cartones
js/app.js               Pantallas y red
dibujos/                Un dibujo por número (1.svg … 90.svg), de Fluent Emoji (ver créditos)
sonidos/                Efectos y música (ver su README)
voz/                    Frases grabadas (ver su README)
```

Guarda en `localStorage` la partida de la pantalla (`bingo-v1`), lo del móvil (`bingo-movil-v1`: código y lo marcado), el jugador (`bingo-perfil`), el id fijo del móvil (`bingo-dispositivo`) y los volúmenes (`bingo-sonido`).

## Créditos

- Dibujos: [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) (estilo plano) de Microsoft, licencia MIT, copiados con `scripts/bingo/dibujos.mjs`.
- Frases típicas del bingo: tradición popular, solo las que sirven para toda la familia.
- Sonidos y música: sintetizados en `scripts/bingo/sonidos.py` (ver `sonidos/README.md`).
