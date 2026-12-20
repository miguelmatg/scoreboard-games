# Sonidos del Impostor

Efectos y música del juego, sobre todo para la pantalla asistente (la guía). El juego solo carga los archivos que aparecen en [`lista.js`](lista.js): si falta uno, los efectos suenan con un pitido sintético y la música no suena. Formato: MP3 a 44,1 kHz y 128 kbps (mono los efectos y cortinillas, estéreo la música), con la sonoridad igualada. El volumen de efectos y de música se ajusta en el menú y en la pantalla de ajustes.

Todos están ya. Los efectos y cortinillas salen de dos sitios, y la música es de Suno:

- **BigSoundBank** (grabaciones reales, CC0: dominio público, sin atribución obligatoria).
- **Síntesis con código**: [`scripts/sonidos/generar.py`](../../scripts/sonidos/generar.py) los crea desde cero (y recorta y mezcla los de BigSoundBank). Al ser nuestros, no tienen licencia de terceros. Para cambiar uno, edita su función y vuelve a generarlo (ver el README de esa carpeta).

Para cambiar un archivo por otro: cópialo aquí con el mismo nombre. Para quitarlo, bórralo y sácalo de `SONIDOS_DISPONIBLES` en `lista.js`.

## Efectos de la interfaz

| Archivo | Cuándo suena | Duración | Origen |
| --- | --- | --- | --- |
| `toque.mp3` | Al tocar un botón en el móvil. | 0,1 s | Clic del trackpad de [MacBook Pro single click](https://bigsoundbank.com/macbook-pro-trackpad-single-click-s1738.html) (BigSoundBank, CC0), solo la pulsación. |
| `entra.mp3` | Aparece un avatar nuevo en la rueda. | 0,3 s | «Pop» de [Champagne cork #2](https://bigsoundbank.com/champagne-cork-2-s0648.html) (BigSoundBank, CC0) con dos notas de marimba sintética que suben. |
| `voto.mp3` | Al confirmar el voto (con vibración). | 0,3 s | Sintetizado: dos notas de marimba muy juntas. |
| `turno.mp3` | Anuncia de quién es el turno (con vibración). | 0,5 s | Sintetizado: aviso de vibráfono de dos notas, que sube una quinta. |
| `todos.mp3` | Ya están todos los votos. | 0,8 s | Sintetizado: arpegio mayor de vibráfono con un glockenspiel arriba. |

## Tensión y revelación

| Archivo | Cuándo suena | Duración | Origen |
| --- | --- | --- | --- |
| `tictac.mp3` | Cada segundo en los 5 últimos de cada temporizador. | 1 s | El primer segundo (4 tics) de [Chronograph #1](https://bigsoundbank.com/stopwatch-1-s2137.html), de Joseph Sardin (BigSoundBank, CC0), normalizado. |
| `redoble.mp3` | Mientras la placa del acusado da la vuelta. | 2,1 s | Los primeros 2,1 s de [Drum roll #1](https://bigsoundbank.com/drum-roll-1-l-s2402.html), de Joseph Sardin (BigSoundBank, CC0), con salida suave. |
| `sello.mp3` | Cae el sello IMPOSTOR o INOCENTE (con vibración). | 0,45 s | Golpe de [Punch #8](https://bigsoundbank.com/punch-8-s2463.html) (BigSoundBank, CC0) con un golpe grave, papel y madera sintéticos debajo. |

## Cortinillas

| Archivo | Cuándo suena | Duración | Origen |
| --- | --- | --- | --- |
| `inicio.mp3` | Al repartir los papeles. | 4,6 s | Sintetizado: contrabajo cromático (re, fa, sol#, la), trompeta con sordina y acorde final seco de cine negro. |
| `ganan-inocentes.mp3` | Pillan al impostor. | 3,9 s | Sintetizado: fanfarria de metales con redoble de caja y platillo, en si bemol. |
| `gana-impostor.mp3` | El impostor se escapa (o empate). | 3,8 s | Sintetizado: fagot y pizzicato que bajan a saltitos, como una risa, y un «buah» grave. |
| `acierta.mp3` | El impostor adivina la palabra. | 2,4 s | Glissando de vibráfono sintético y el «ba-dum-tss» de [Battery joke #2](https://bigsoundbank.com/battery-joke-2-s2409.html) (BigSoundBank, CC0). |

## Música de fondo (bucles)

Pistas hechas por Miguel Ángel en Suno con los prompts de abajo. [`scripts/sonidos/bucle.py`](../../scripts/sonidos/bucle.py) las prepara: busca un tramo de compases enteros cuyo final suene como su principio, deja fuera el final de la canción, funde 0,6 s del final sobre el principio y las iguala de volumen (-18 LUFS; la de palabras, -21 para que quede más de fondo). Los WAV originales están en los archivos del proyecto (`impostor/musica-suno/`). MP3 estéreo a 128 kbps.

| Archivo | Cuándo suena | Bucle | Tramo de la pista original |
| --- | --- | --- | --- |
| `musica-sala.mp3` | Mientras entran y se hacen el avatar. | 75,8 s | 2,7–78,5 s de 90 s (95 bpm) |
| `musica-palabras.mp3` | Mientras cada uno dice su palabra. | 52,8 s | 0,8–53,6 s de 60 s (100 bpm) |
| `musica-debate.mp3` | Mientras discuten quién es. | 80,8 s | 3,5–84,3 s de 89,5 s (110 bpm) |
| `musica-votacion.mp3` | Mientras votan. | 32 s | 3,2–35,2 s de 45,6 s (120 bpm) |
| `musica-final.mp3` | Estadísticas al terminar. | 182,6 s | 0,5–183,1 s de 209 s (117 bpm) |

Para cambiar una: `python3 -I scripts/sonidos/bucle.py <pista.wav> impostor/sonidos/musica-<nombre>.mp3 -18 <bpm>`.

## Prompts de Suno

Para «Style of Music», con «Instrumental» activado. Con el plan gratis de Suno el uso es no comercial.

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

