# Voz del bingo

Frases grabadas que canta la pantalla. El juego solo carga las que aparecen en [`lista.js`](lista.js); las demás las dice la voz del navegador, así que se puede grabar todo, una parte o nada.

Cada frase tiene un id, que es el nombre del archivo (`<id>.mp3`):

- `n1` … `n90`: partida con números, deletreando las cifras y con su dicho si lo tiene («¡El veintidós! Dos, dos. Los dos patitos.»).
- `d1` … `d90`: partida con dibujos, sin números («¡El pato!»).
- `empezamos`, `comprobando`, `linea`, `bingo`, `no-vale`: las de la partida.

La lista completa, con sus textos, sale de `js/frases.js`:

```sh
node scripts/bingo/textos-voz.mjs > textos.tsv     # id <TAB> texto, 203 frases (también las coletillas `c-…` y los avisos `canta-…`)
```

Para grabarlas, pasa esos textos a una voz de IA (texto a voz) en español de España, con tono de presentador de bingo alegre, y guarda cada una como `voz/<id>.mp3` (MP3 mono, 44,1 kHz). Después añade sus ids a `VOZ_DISPONIBLES` en `lista.js`.
