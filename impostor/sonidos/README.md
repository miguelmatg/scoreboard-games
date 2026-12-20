# Sonidos del Impostor

Efectos y música del juego, sobre todo para la pantalla asistente (la guía). El juego solo carga los archivos que aparecen en [`lista.js`](lista.js): mientras falte uno, los efectos suenan con un pitido sintético y la música no suena. Formato: MP3 a 128–192 kbps, con el volumen normalizado.

Al añadir un archivo: cópialo aquí con el nombre de la tabla y añade ese nombre (sin `.mp3`) a `SONIDOS_DISPONIBLES` en `lista.js`.

- **Librería CC0** (dominio público, sin atribución obligatoria): elige el sonido en el pack enlazado.
- **Suno**: pega el prompt en «Style of Music», con «Instrumental» activado y sin letra. Recorta los bucles a un tramo que enlace bien y las cortinillas a los segundos indicados. Con el plan gratis el uso es no comercial.

## Ya están

| Archivo | Origen |
| --- | --- |
| `tictac.mp3` | El primer segundo (4 tics) de [Chronograph #1](https://bigsoundbank.com/stopwatch-1-s2137.html), de Joseph Sardin en BigSoundBank (CC0), normalizado. Suena cada segundo en los 5 últimos de cada temporizador. |
| `redoble.mp3` | Los primeros 2,1 s de [Drum roll #1](https://bigsoundbank.com/drum-roll-1-l-s2402.html), de Joseph Sardin en BigSoundBank (CC0), normalizado y con salida suave. |

Los packs de Kenney se descargan desde su web (botón «Download» → «Continue without donating»); elige los sonidos que dice la tabla y renómbralos.

## Efectos de la interfaz

| Archivo | Cuándo suena | Duración | De dónde sale |
| --- | --- | --- | --- |
| `toque.mp3` | Al tocar cualquier botón en el móvil. Muy corto y suave. | 0,1 s | [Kenney · Interface Sounds (100 sonidos, CC0)](https://kenney.nl/assets/interface-sounds): Busca un «click» corto y seco. |
| `entra.mp3` | En la sala, cuando aparece un avatar nuevo en la rueda. | 0,3 s | [Kenney · UI Audio (50 sonidos, CC0)](https://www.kenney.nl/assets/ui-audio): Un «pop» o «switch» alegre. |
| `voto.mp3` | En el móvil al confirmar el voto, junto con una vibración corta. | 0,3 s | [Kenney · Interface Sounds (CC0)](https://kenney.nl/assets/interface-sounds): Un «confirmation» discreto. |
| `turno.mp3` | La guía anuncia de quién es el turno de decir su palabra. | 0,5 s | [Kenney · Interface Sounds (CC0)](https://kenney.nl/assets/interface-sounds): Un aviso de dos notas («question» o «select»). |
| `todos.mp3` | La guía avisa de que ya están todos los votos. | 0,8 s | [Kenney · Interface Sounds (CC0)](https://kenney.nl/assets/interface-sounds): Un «confirmation» más largo, de cierre. |

## Tensión y revelación

| Archivo | Cuándo suena | Duración | De dónde sale |
| --- | --- | --- | --- |
| `tictac.mp3` | Últimos 10 segundos de cada temporizador (turno, debate y votación). Se repite en bucle. | bucle de 1 s | [BigSoundBank · Chronograph #1 (CC0)](https://bigsoundbank.com/stopwatch-1-s2137.html): 4 tics por segundo, pensado para hacer bucle. |
| `redoble.mp3` | Antes de revelar al acusado, mientras la placa da la vuelta. | 3–5 s | [BigSoundBank · Drum roll #1 (CC0)](https://bigsoundbank.com/drum-roll-1-l-s2402.html): Redoble de caja de 5 s. |
| `sello.mp3` | Cuando el sello IMPOSTOR (o INOCENTE) cae sobre la placa. | 0,5 s | Suno (abajo) |

## Cortinillas

| Archivo | Cuándo suena | Duración | De dónde sale |
| --- | --- | --- | --- |
| `inicio.mp3` | Al repartir los papeles. Abre cada ronda. | 4–5 s | Suno (abajo) |
| `ganan-inocentes.mp3` | Revelación cuando pillan al impostor. | 3–4 s | [Kenney · Music Jingles (85 jingles, CC0)](https://kenney.nl/assets/music-jingles): Un jingle corto ascendente y alegre. O bien Suno (abajo). |
| `gana-impostor.mp3` | Revelación cuando el impostor se escapa (o empate). | 3–4 s | [Kenney · Music Jingles (CC0)](https://kenney.nl/assets/music-jingles): Un jingle corto descendente y travieso. O bien Suno (abajo). |
| `acierta.mp3` | Última oportunidad: el impostor adivina la palabra. | 2–3 s | Suno (abajo) |

## Música de fondo (bucles)

| Archivo | Cuándo suena | Duración | De dónde sale |
| --- | --- | --- | --- |
| `musica-sala.mp3` | Mientras los jugadores entran y se hacen el avatar. Bucle tranquilo. | bucle de 60–90 s | Suno (abajo) |
| `musica-palabras.mp3` | Mientras cada uno dice su palabra. Muy de fondo para no distraer. | bucle de 60 s | Suno (abajo) |
| `musica-debate.mp3` | Cuando todos discuten quién es el impostor. La tensión sube poco a poco. | bucle de 60–90 s | Suno (abajo) |
| `musica-votacion.mp3` | Mientras votan desde el móvil. Cuenta atrás con pulso marcado. | bucle de 30–45 s | Suno (abajo) |
| `musica-final.mp3` | Pantalla de estadísticas al terminar la partida. | bucle de 60 s | Suno (abajo) |

## Prompts para Suno

**sello.mp3** (0,5 s)

```
Single short rubber stamp slam on paper, heavy thud with a tiny wooden knock, dry studio foley, no music, no reverb tail, one hit only, 1 second
```

**inicio.mp3** (4–5 s)

```
Short comedic film noir sting, muted trumpet and upright bass, suspicious detective mood, playful, ends on a sharp hit, instrumental, 5 seconds
```

**ganan-inocentes.mp3** (3–4 s)

```
Triumphant short jingle, brass fanfare with snare hits, cartoon police comedy, bright and celebratory, instrumental, 4 seconds
```

**gana-impostor.mp3** (3–4 s)

```
Sneaky villain short jingle, pizzicato strings and bassoon, mischievous cartoon heist, descending laugh-like melody, instrumental, 4 seconds
```

**acierta.mp3** (2–3 s)

```
Quick cheeky plot twist sting, vibraphone glissando and rimshot, comedy surprise, instrumental, 3 seconds
```

**musica-sala.mp3** (bucle de 60–90 s)

```
Laid-back lounge jazz noir loop, brushed drums, walking upright bass, soft vibraphone, sly and curious mood like a cartoon detective waiting room, steady tempo 95 bpm, no big changes, seamless loop, instrumental
```

**musica-palabras.mp3** (bucle de 60 s)

```
Minimal suspenseful pulse, low pizzicato strings and soft ticking hi-hat, sparse marimba notes, quiet background for conversation, mysterious but light, 100 bpm, seamless loop, instrumental
```

**musica-debate.mp3** (bucle de 60–90 s)

```
Comedic tension building interrogation music, staccato strings, plucky bass, tense percussion, slowly rising intensity, playful thriller like a cartoon whodunit, 110 bpm, seamless loop, instrumental
```

**musica-votacion.mp3** (bucle de 30–45 s)

```
Countdown suspense loop, driving low drum pulse, ticking percussion, staccato brass stabs, urgent but fun game show tension, 120 bpm, seamless loop, instrumental
```

**musica-final.mp3** (bucle de 60 s)

```
Upbeat swing jazz outro, walking bass, brushed drums, muted trumpet melody, satisfied case closed feeling, cheerful detective comedy ending, 120 bpm, seamless loop, instrumental
```

