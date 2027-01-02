# El Impostor

Juego de fiesta con un solo móvil que se va pasando o con un móvil cada uno. Todos reciben la misma palabra secreta menos el impostor, que solo sabe la categoría (y una pista, si está activada). Cada uno dice una palabra relacionada, se debate y se vota en secreto en la rueda de reconocimiento.

## Cómo se juega

Al empezar se elige **Nueva partida**, **Continuar partida** (si hay una guardada), **Unirme a una partida** o **Usar como pantalla de ayuda**. En una partida nueva, quien la crea dice cuántos juegan en su móvil y si se unen más jugadores con su propio móvil y una pantalla de ayuda.

1. **Sospechosos.** De 3 a 12 jugadores. Se colocan en círculo como en la mesa y se cambian de sitio tocando a dos; tocando el centro se cambia el sentido de los turnos. Cada uno hace su ficha: cara, piel, ojos, boca, peinado, barba, gafas o gorro, cuerpo, altura y ropa (o «Al azar»).
2. **Ajustes.** Impostores (1 por defecto, hasta jugadores − 2), pista y categoría para el impostor (sí o no), seguir si acusáis a un inocente, cuándo puede adivinar la palabra el impostor, vueltas de palabras, pasar el turno con «Hecho» (si se quita, se dice la palabra en orden y se pasa al debate con un solo toque), tiempos (turno, debate y votación) y categorías. Se pueden cambiar antes de cada ronda.
3. **Reparto.** Cada móvil enseña la ficha de sus jugadores (si en uno juegan varios, se lo pasan); cada uno mantiene pulsado para verla y al soltar se tapa. Sale la palabra, con la categoría encima si la hay; el impostor ve «Eres el impostor».
4. **Palabras.** Empieza cualquiera al azar (también puede ser el impostor) y se sigue la mesa en el sentido elegido. Todo el sorteo (impostores, quién empieza y palabra) usa el generador criptográfico del navegador (`crypto.getRandomValues`), no `Math.random`: cada ronda es independiente y nadie tiene más probabilidad que otro.
5. **Debate** y **votación**: cada uno vota en secreto desde su móvil (o pasa). Cada sospechoso lleva su nombre en el cartel; quien vota sale en gris, porque no puede votarse.
6. **Revelación** con redoble y sello. Empate: gana el impostor. Si acusáis a un inocente, sale de la rueda y se sigue con la misma palabra (otra tanda de vueltas) hasta que caen todos los impostores, adivinan la palabra o quedan tantos impostores como inocentes. Se puede desactivar: entonces, con un impostor, acusar a un inocente le da la victoria.
7. **Adivinar la palabra.** No hay reglas oficiales (es un juego popular; Spyfall, el más parecido con reglamento, deja al espía descubrirse en cualquier momento), así que es un ajuste: solo si le pillan (última oportunidad, por defecto), en su turno, en cualquier momento de las palabras o el debate, o nunca. Si se descubre él mismo y falla, pierde; si quien dice serlo era inocente, sale de la rueda.

**Modo competitivo** (ajuste, activado por defecto): cada ronda suma puntos. Votar a un impostor, 2; ganar como inocente, 1; ganar como impostor, 3; ser impostor y que no te acusen en una votación, 1, y 1 más si nadie te ha votado. En la tele, la clasificación sale sola 10 segundos después del resultado y se queda hasta la ronda siguiente; en los móviles está en la pantalla final y en Estadísticas. Los puntos se calculan de las rondas guardadas (`ImpostorStats.puntos`) y van con cada jugador, no con su nombre: cada ficha lleva un identificador secreto que guarda su móvil. Si se cambia de nombre, se desconecta o sale y vuelve, sigue con los suyos. Quien vuelve desde otro móvil los recupera si usa el mismo nombre y ya no estaba en la partida. Empezar o terminar la partida, o echar a todos, los pone a cero.

Las estadísticas (esta partida y todas las del móvil) cuentan rondas, victorias de cada bando y cinco clasificaciones: más veces impostor, más victorias como impostor y como inocente, más votos acertados y más palabras acertadas en la última oportunidad.

## Varios móviles

- Como mucho un móvil por jugador (un móvil puede llevar a uno o a varios), como mucho una pantalla de ayuda y como poco un móvil para todos, que se van pasando. Hasta 12 jugadores en total.
- El móvil que crea la partida enseña un **QR y un código** de 6 caracteres. Al escanear el QR con la cámara se abre El Impostor ya dentro de la partida; también se puede tocar «Unirme a una partida» y escribir el código o escanearlo ahí.
- La **pantalla de ayuda** (otro móvil, una tablet o un ordenador) enseña su propio QR y código; el móvil de la partida la acepta escaneándolo o escribiéndolo (Menú → Móviles y pantalla de ayuda). Enseña una cosa cada vez, en grande y sin deslizar: a quién le toca, el tiempo, quién falta por mirar su ficha o por votar, la revelación y el resultado, con la música; nunca la palabra ni quién es el impostor hasta que se revela. Las demás clasificaciones y quién votó a quién se ven en los móviles. Con ella conectada, la música suena ahí y no en el móvil de la partida.
- **Echar a todos los jugadores**: en el menú de la pantalla de ayuda y en el del móvil de la partida cuando hay otros móviles o pantalla. Salen todos, también los del móvil de la partida, que se queda abierto con un código nuevo. Si ese móvil ya no contesta, la pantalla de ayuda lo suelta y espera otra partida con un código nuevo.
- El móvil de la partida manda: guarda la partida, decide y cuenta a cada móvil solo lo que puede saber (`js/red.js`). Los demás piden (ya lo he visto, hecho, mi voto) y él lo acepta si toca y si el jugador es de ese móvil.
- Conexión con PeerJS (WebRTC) y su servidor público solo para presentarse (`assets/js/sala.js`), como en games-boards: latidos cada 3 s y, tras 20 s sin respuesta, el móvil vuelve a entrar solo. Si se recarga cualquiera de ellos, la partida sigue: cada móvil guarda lo suyo y el anfitrión lo reconoce por su id fijo. Lo que es cada pestaña (anfitrión, invitado o pantalla de ayuda) se guarda por pestaña, así que dos pestañas del mismo navegador no se pisan.
- La pantalla se mantiene encendida mientras se juega (Menú → Mantener la pantalla encendida).
- Si un móvil se queda sin conexión a mitad de ronda, el anfitrión puede **hacerlo aquí**: ver su papel o votar por ese jugador pasando su móvil. Quien se une con una ronda empezada entra en la siguiente.

## Archivos

```
index.html              Página del juego
icon.svg                Icono en la home (un sospechoso del kit)
css/theme.css           Tema «fiesta de cartón»: un color por fase, Anton y Barlow (solo tokens)
css/impostor.css        Componentes
css/tele.css            La pantalla de ayuda (medidas en --u, la centésima parte del alto)
js/rules.js             Reparto, turnos, votos y resultado (con tests)
js/estado.js            Máquina de estados de la partida (con tests)
js/stats.js             Estadísticas (con tests)
js/red.js               Qué se cuenta a cada móvil y qué se acepta de él (con tests)
js/words.js             Palabras y pistas en 9 categorías (ver scripts/palabras)
js/fuente-palabras.js   Elige la palabra de cada ronda sin repetir
js/piezas.js            Piezas del kit de dibujos (generado: scripts/arte/generar-piezas.mjs)
js/avatar.js            Monta los avatares, la placa, el sello y la rueda
js/sonido.js            Efectos y música, con pitidos de reserva
js/tele.js              Las pantallas de la tele (pantalla de ayuda)
js/app.js               Pantallas de los móviles, red y acciones
sonidos/                Archivos de sonido y lista de los que faltan (ver su README)
```

Guarda en `localStorage` la partida del anfitrión (`impostor-v1`), lo del móvil invitado (`impostor-movil-v1`: código, fichas y papel de la ronda), la pantalla de ayuda (`impostor-ayuda-v1`), el id fijo del móvil (`impostor-dispositivo`), el histórico del móvil (`impostor-historial`) y los ajustes de sonido (`impostor-sonido`). Al recargar nunca se ve un papel destapado.

## Créditos

- Palabras: candidatos de WordNet en español del Multilingual Central Repository 3.0 (Gonzalez-Agirre, Laparra y Rigau, 2012), CC BY 3.0, revisados a mano.
- Dibujos: kit propio de piezas SVG (`scripts/arte/kit`).
- Sonidos: ver `sonidos/README.md`.
- Conexión: [PeerJS](https://peerjs.com) 1.5.5 (MIT), [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 1.4.4 (MIT) y [jsQR](https://github.com/cozmo/jsQR) 1.4.0 (Apache 2.0), en `assets/vendor/`.
