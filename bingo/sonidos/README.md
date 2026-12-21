# Sonidos del bingo

Efectos y música, sintetizados desde cero con [`scripts/bingo/sonidos.py`](../../scripts/bingo/sonidos.py) (usa el mismo sintetizador que el Impostor, `scripts/sonidos/sintes.py`). Al ser nuestros, no tienen licencia de terceros. El juego solo carga los archivos que aparecen en [`lista.js`](lista.js): si falta uno, el efecto suena con un pitido y la música no suena. MP3 mono a 44,1 kHz con la sonoridad igualada.

```sh
pip install numpy scipy pyloudnorm      # y ffmpeg en el PATH
python3 -I scripts/bingo/sonidos.py                 # todos
python3 -I scripts/bingo/sonidos.py bola bingo      # solo esos
```

| Archivo | Cuándo suena | Duración |
| --- | --- | --- |
| `toque.mp3` | Al tocar algo. | 0,1 s |
| `marca.mp3` | Al marcar una casilla en el móvil, y cuando la bola llega a su hueco. | 0,2 s |
| `entra.mp3` | Alguien se une a la partida. | 0,6 s |
| `motor.mp3` | El carro del gancho se mueve. | 0,9 s |
| `pinza.mp3` | La garra se cierra sobre la bola. | 0,25 s |
| `cae.mp3` | La bola cae por la rampa hasta la trampilla. | 0,9 s |
| `abre.mp3` | Se abre la bola (números). | 0,2 s |
| `papel.mp3` | Se desdobla la papeleta. | 0,4 s |
| `magia.mp3` | La figura se convierte en el dibujo. | 1 s |
| `bola.mp3` | Se ve la bola que ha salido. | 1,2 s |
| `tic.mp3` | Comprobando: esa casilla ha salido. | 0,2 s |
| `fallo.mp3` | Comprobando: esa no ha salido. | 0,3 s |
| `canto.mp3` | Alguien canta línea o bingo. | 1,3 s |
| `linea.mp3` | Línea correcta: fanfarria corta. | 2,3 s |
| `bingo.mp3` | Bingo correcto: fanfarria larga. | 4,2 s |
| `novale.mp3` | No vale: fagot que baja. | 1,9 s |
| `musica-sala.mp3` | Mientras se unen (bucle). | 37 s |
| `musica-juego.mp3` | Durante la partida, por debajo de la voz (bucle). | 40 s |
| `musica-fin.mp3` | Al terminar (bucle). | 30 s |

La música es una verbena tranquila en do mayor (vibráfono, marimba, contrabajo y escobillas). Para cambiarla por otra (por ejemplo, de Suno, como en el Impostor), copia aquí el MP3 con el mismo nombre; para que enlace bien en bucle, `python3 -I scripts/sonidos/bucle.py <pista.wav> bingo/sonidos/musica-<nombre>.mp3 -20 <bpm>`.
