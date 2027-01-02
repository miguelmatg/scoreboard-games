# Bingo

Bingo para jugar en casa. Una pantalla que veáis todos (la tele, un ordenador o una tablet) hace de bombo: saca las bolas, las canta en voz alta y lleva el tablero. Cada jugador juega en su móvil con su cartón.

## Cómo se juega

1. En la pantalla, **Esta es la pantalla (el bombo)**. Sale un QR y un código de 6 letras. La pantalla solo enseña la partida: no tiene botones ni ajustes, todo lo lleva el master desde su móvil. Si el navegador no deja sonar nada sin un toque, sale el aviso «Toca la pantalla para activar el sonido».
2. Cada uno lo escanea con la cámara del móvil (se abre el Bingo ya dentro de la partida) o abre el Bingo, toca **Entrar** y escribe el código. Pone su nombre y cuántos cartones quiere (de 1 a 3).
3. El primero que entra es el **master**, y desde su móvil elige el modo de la partida, que vale para todos:
   - **Números**: el bingo de siempre, del 1 al 90.
   - **Dibujos**: para los peques. Cada número tiene siempre el mismo dibujo (el 22 es el pato, el 5 el gato…), así que el cartón y las reglas son exactamente los mismos; solo que no se ve ningún número, ni en la tele, ni en los cartones, ni en la voz («¡El pato!»).
   También si se canta línea y el tiempo de cada bola (de 4 a 15 segundos): lo que dura la animación de sacarla.
4. El master toca **Empezar la partida**. El bombo es una máquina de gancho de feria: el gancho baja, coge una bola del montón, la suelta por la trampilla de «Premio» y la bola se abre. Con números, las bolas del montón son transparentes y sin color, y al abrirse sale la bola de color con el número, que solo se ve entonces; con dibujos, sale una figura sin forma de nada que da vueltas y se convierte en el dibujo. Se canta deletreando las cifras («¡El veintidós! Dos, dos. Los dos patitos») y la bola vuela a su hueco del tablero, una bandeja con 90 huecos. Cada pocas bolas la pantalla suelta una coletilla de sala de bingo («¡Seguimos jugando para línea!», «¡Atentos a sus cartones!»). El master puede pausar, seguir, sacar una bola ya o terminar la partida.
5. Al empezar, la pantalla y los móviles se ponen a pantalla completa si el navegador lo deja (si no, con el primer toque; el iPhone no lo permite). Con el botón de la cuadrícula, al lado de cantar, el móvil enseña solo los cartones, más grandes; la × vuelve a la vista normal. Cada uno marca tocando su cartón: si se te pasa una, te aguantas. El master puede dar la **Ayuda** a quien quiera, con números o con dibujos: señala en el cartón lo que ha salido y aún no has marcado y el botón de cantar brilla cuando ya puedes, pero marcas tú.
6. **¡Línea!** (una fila entera) y **¡Bingo!** (el cartón entero) se cantan desde el móvil, con un solo botón: mientras se juega la línea solo está **¡Línea!**, y después **¡Bingo!**. Al cantar se elige qué línea (o, en el bingo con varios cartones, qué cartón), y la pantalla comprueba solo esa. Tras la primera línea buena, la pantalla pregunta «¿Alguna línea más?» y deja 10 segundos para que otro que también la tenga la cante (los reglamentos de bingo hablan de «un tiempo prudencial», sin cifra); después dice «¡Línea cerrada!», el botón pasa a **¡Bingo!** en todos los móviles a la vez y sigue la partida. La pantalla lo anuncia de varias formas («¡Han cantado línea!») y felicita al ganador («¡Línea correcta! ¡Enhorabuena!»). La voz no dice nombres, para que todo se pueda grabar con antelación. La pantalla se para y repasa el cartón casilla a casilla, como en una sala: en la línea dice cada número; se para en el primero que no ha salido. Comprueba con las bolas que han salido (no con lo marcado) y lo anuncia con el cartón ganador. Si dos lo cantan con la misma bola, ganan los dos y se reparten el premio. Con el bingo se acaba la partida y se puede jugar otra con los mismos jugadores.

Quien canta sin tenerlo no puede repetir hasta que salga otra bola: se bloquea el bingo de ese cartón o esa misma línea (las otras sí se pueden cantar). Quien ya ha cantado bien, tampoco. Y cuando la línea o el bingo se cierran, el botón deja de cantarlos en todos los móviles.

Con el bingo pasa igual que con la línea: si alguien más lo tiene con la misma bola, la pantalla pregunta «¿Algún bingo más?» y deja 10 segundos para cantarlo.

### Clásico o competitivo

El master elige el tipo de partida antes de empezar. En el **clásico**, el bingo acaba la partida. En el **competitivo** se juegan 3, 5 o 10 rondas, con un cartón por persona, y gana quien más puntos suma:

- **Cada número del cartón** que ha salido vale más cuanto antes salió: 90 puntos la primera bola, 89 la segunda, 88 la tercera…
- **Línea**: 500. **Bingo**: 1500. Si lo cantan varios con la misma bola, cada uno se lleva los puntos enteros.
- **Casi**: cuando otro canta bingo, 500 a quien le falta 1 número y 250 a quien le faltan 2.
- **Cantar en falso**: cada vez, −100 por la línea y −300 por el bingo. Se ve en el momento, y se resta en el recuento (en una ronda nadie baja de 0). No se le resta a quien juega con la **Ayuda**, ni a quien tenía una línea y señaló otra fila. Para no cantar sin querer, el bingo se confirma tocando el cartón.

Se cuenta con las bolas que han salido, no con lo marcado en el móvil. Durante la ronda no se ve ningún punto, para no dar pistas. Al cerrarse el bingo, la pantalla hace el **recuento**: enseña los cartones uno a uno, del que menos puntos ha sacado al que más, y la clasificación se va moviendo. Los móviles reciben los puntos cuando termina. El master puede saltarse el recuento y empieza la siguiente ronda desde su móvil. Con apuesta, el bote entero es para quien gane al final (a repartir si empatan).

Los valores están en `PUNTOS`, en `js/rules.js`.

### Cartones

Cartón español de 90 bolas: 3 filas y 9 columnas con 15 números, 5 por fila. La primera columna lleva del 1 al 9, la segunda del 10 al 19… y la última del 80 al 90. Cada columna tiene de 1 a 3 números, ordenados de arriba abajo, y en una partida no se repite ningún cartón.

### Azar

El orden de las bolas y los cartones salen del generador criptográfico del navegador (`crypto.getRandomValues`), sin sesgo: ninguna bola ni cartón tiene más probabilidad que otro.

## Pantalla y móviles

- La pantalla es quien manda: guarda la partida, saca las bolas y decide si una línea o un bingo valen. A cada móvil solo le cuenta sus cartones, nunca lo que va a salir.
- Conexión con PeerJS (`assets/js/sala.js`), como el Impostor: latidos cada 3 s y, si un móvil se cae o se recarga, vuelve a entrar solo y conserva sus cartones y lo marcado. Si se recarga la pantalla, la partida sigue donde estaba (en pausa, hasta que el master toque **Seguir**).
- Quien llega con la partida empezada recibe sus cartones al momento. Al entrar cada uno pide cuántos cartones quiere; luego los decide el master y, con la partida empezada, ya no se cambian.
- **Apuesta** (opcional, en la sala): qué se apuesta (euros, chuches… lo que queráis) con un icono, el precio de cada cartón y qué parte del bote se lleva la línea; el resto, el bingo. Si ganan varios con la misma bola, se reparte. La pantalla y los móviles enseñan el bote, y al ganar, lo que se lleva.
- Mientras escribes o eliges algo en un campo, la pantalla no se repinta: así no se cierra el teclado.
- **Master**: el primer móvil que entra es el master. Juega como los demás y además lleva la partida desde su móvil: modo, línea, tiempo de cada bola, apuesta, los cartones de cada uno (antes de empezar) y su ayuda, quitar a alguien, probar el sonido de la pantalla, empezar, pausar, sacar ya, terminar y otra partida. Con la corona pasa el master a otro. Si su móvil se desconecta, y no vuelve en 60 segundos, el master pasa a otro jugador conectado. Un móvil que se cae y vuelve enseguida no sale como desconectado. La pantalla enseña el QR, quién juega y un resumen de la partida (modo, premios, tiempo y bote), y durante el juego el bombo, el tablero y el estado.
- **Echar a todos**: en la sala y en el menú de la pantalla, y en el menú del master. Salen todos, se conservan los ajustes y la pantalla enseña un código nuevo.
- La pantalla se mantiene encendida (Menú → Mantener la pantalla encendida), en la pantalla y en los móviles.
- En el menú de la pantalla, solo lo de ese aparato: volumen de la voz, los efectos y la música, y dejar de usarla como pantalla. En el del móvil: efectos, nombre y cartones, y salir.

## Voz

Cada bola se canta con su frase. Si la frase está grabada (`voz/<id>.mp3`, ver [voz/README.md](voz/README.md)) suena esa; si no, la dice la voz del navegador en español (se elige la más natural que haya: en Edge, las «Natural»; en Chrome, las de Google). Mientras habla, la música baja.


## Archivos

```
index.html              Página del juego
icon.svg                Icono en la home (la máquina de chicles)
css/theme.css           Tema «máquina de chicles»: rosa chicle, menta y amarillo, Bungee y DM Sans (solo tokens)
css/bingo.css           Componentes
js/rules.js             Cartones, sorteo, línea y bingo, y lo que se cuenta a cada móvil (con tests)
js/frases.js            Dibujo y frase típica de cada número, las frases que se cantan y los iconos de la apuesta (con tests)
apuestas/<id>.svg       Iconos de la apuesta (Fluent Emoji Flat, MIT; los copia scripts/bingo/dibujos.mjs)
js/sonido.js            Efectos, música y voz (grabada o del navegador)
js/dibujar.js           Bolas, tablero de huecos, bola abierta (bola de color o dibujo) y cartones
js/gancho.js            El bombo: la máquina de gancho de feria y su animación
js/app.js               Pantallas y red
dibujos/                Un dibujo por número (1.svg … 90.svg), de Fluent Emoji (ver créditos)
sonidos/                Efectos y música (ver su README)
voz/                    Frases grabadas (ver su README)
```

Guarda en `localStorage` la partida de la pantalla (`bingo-v1`), lo del móvil (`bingo-movil-v1`: código y lo marcado), el jugador (`bingo-perfil`), el id fijo del móvil (`bingo-dispositivo`) y los volúmenes (`bingo-sonido`).

## Créditos

- Dibujos: [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) (estilo plano) de Microsoft, licencia MIT, copiados con `scripts/bingo/dibujos.mjs`.
- Frases típicas del bingo: tradición popular, solo las que sirven para toda la familia.
- Voz del bombo: generada con [ElevenLabs](https://elevenlabs.io/text-to-speech) (voz «Aaron Abad», modelo Eleven v4), ver `voz/README.md`.
- Sonidos y música: sintetizados en `scripts/bingo/sonidos.py` (ver `sonidos/README.md`).
