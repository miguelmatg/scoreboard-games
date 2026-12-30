# Voz del bingo

Frases grabadas que canta la pantalla. El juego solo carga las que aparecen en [`lista.js`](lista.js); las demás las dice la voz del navegador, así que se puede grabar todo, una parte o nada.

Cada frase tiene un id, que es el nombre del archivo (`<id>.mp3`):

- `n1` … `n90`: partida con números, deletreando las cifras y con su dicho si lo tiene («¡El veintidós! Dos, dos. Los dos patitos.»).
- `d1` … `d90`: partida con dibujos, sin números («¡El pato!»).
- `r1` … `r90`: el número solo («¡El veintidós!»), para repasar una línea. Son el principio de `n<n>`, recortado.
- `empezamos`, `no-vale`, `bien-linea`, `bien-bingo`, `alguna-linea`, `linea-cerrada`, `algun-bingo`, `recuento`, `campeon`: las de la partida.

La lista completa, con sus textos, sale de `js/frases.js`:

```sh
node scripts/bingo/textos-voz.mjs > textos.tsv     # id <TAB> texto, 298 frases (también las coletillas `c-…` y los avisos `canta-…`)
```

Para grabarlas, pasa esos textos a una voz de IA (texto a voz) en español de España, con tono de presentador de bingo alegre, y guarda cada una como `voz/<id>.mp3` (MP3 mono, 44,1 kHz). Después añade sus ids a `VOZ_DISPONIBLES` en `lista.js`.

## Grabación actual

Las frases están grabadas con [ElevenLabs](https://elevenlabs.io/text-to-speech): voz «Aaron Abad» (castellano, narrador) y modelo Eleven v4. Se generaron en cinco tandas de unas 40 frases, separadas por un párrafo en blanco. Después cada tanda se cortó en frases por sus silencios y se ajustó a los textos de `textos-voz.mjs`. Son MP3 mono a 44,1 kHz y 64 kbps, sin los silencios del principio y del final. Más tarde se grabaron igual `bien-linea` (con su texto nuevo), `alguna-linea` y `linea-cerrada`, y para el modo competitivo `algun-bingo`, `recuento` y `campeon`.

Están hechas con el plan gratuito, que es para uso no comercial y exige citar a ElevenLabs: el crédito aparece al final del menú del juego. Si cambia algún texto en `js/frases.js`, hay que volver a grabar esa frase con la misma voz, o quitar su id de `lista.js` para que la diga el navegador.
