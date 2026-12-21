/*
 * Lo que se dice y se ve de cada bola del bingo. Global: BingoFrases.
 *
 * Cada número del 1 al 90 tiene:
 *   dibujo  lo que lleva en el modo con dibujos (el cartón es el mismo: el 22 es siempre el pato)
 *   icono   nombre del dibujo de Fluent Emoji (scripts/bingo/dibujos.mjs lo copia a dibujos/<n>.svg)
 *   apodo   la frase típica del bingo, si tiene una que sirva para toda la familia
 *
 * `voz(n, { dibujos })` da el texto que se canta y el nombre del audio pregrabado (voz/<id>.mp3):
 *   «¡El veintidós! Los dos patitos.»   (partida con números)
 *   «¡El pato!»                         (partida con dibujos: sin números)
 */
const BingoFrases = (() => {
  // [número, dibujo, icono, apodo]
  const T = [
    [1, 'el sol', 'sun-with-face', 'el galán'],
    [2, 'el pollito', 'hatching-chick', 'el patito'],
    [3, 'la mariquita', 'lady-beetle', ''],
    [4, 'la cama', 'bed', 'la cama'],
    [5, 'el gato', 'cat-face', 'el gato'],
    [6, 'el perro', 'dog-face', 'el perro'],
    [7, 'el conejo', 'rabbit-face', ''],
    [8, 'el muñeco de nieve', 'snowman', ''],
    [9, 'la zapatilla', 'running-shoe', 'el zapato'],
    [10, 'la rosa', 'rose', 'la rosa'],
    [11, 'la jirafa', 'giraffe', 'los dos palitos'],
    [12, 'el unicornio', 'unicorn', ''],
    [13, 'el gato negro', 'black-cat', 'la mala suerte'],
    [14, 'la tarta', 'birthday-cake', ''],
    [15, 'la mariposa', 'butterfly', 'la niña bonita'],
    [16, 'la guitarra', 'guitar', 'la guitarra'],
    [17, 'el velero', 'sailboat', 'el barco de vela'],
    [18, 'el ramo de flores', 'bouquet', ''],
    [19, 'el cohete', 'rocket', ''],
    [20, 'el globo', 'balloon', 'la fiesta'],
    [21, 'el tulipán', 'tulip', 'la primavera'],
    [22, 'el pato', 'duck', 'los dos patitos'],
    [23, 'el melón', 'melon', 'el melón'],
    [24, 'el caballo', 'horse-face', 'Nochebuena'],
    [25, 'el árbol de Navidad', 'christmas-tree', 'la Navidad'],
    [26, 'la gallina', 'chicken', ''],
    [27, 'el pájaro', 'bird', ''],
    [28, 'la seta', 'mushroom', ''],
    [29, 'el avión', 'airplane', 'el viaje'],
    [30, 'el león', 'lion', ''],
    [31, 'la bombilla', 'light-bulb', 'la luz'],
    [32, 'la moneda', 'coin', 'el dinero'],
    [33, 'la estrella', 'glowing-star', 'la edad de Cristo'],
    [34, 'el pingüino', 'penguin', ''],
    [35, 'el loro', 'parrot', 'el pajarito'],
    [36, 'la castaña', 'chestnut', 'la castaña'],
    [37, 'el pulpo', 'octopus', ''],
    [38, 'el erizo', 'hedgehog', ''],
    [39, 'el paraguas', 'umbrella-with-rain-drops', 'la lluvia'],
    [40, 'el cerdito', 'pig-face', ''],
    [41, 'la zanahoria', 'carrot', ''],
    [42, 'los calcetines', 'socks', ''],
    [43, 'la corona', 'crown', 'la corona'],
    [44, 'la rana', 'frog', ''],
    [45, 'las uvas', 'grapes', ''],
    [46, 'el tomate', 'tomato', 'el tomate'],
    [47, 'el dinosaurio', 't-rex', ''],
    [48, 'la oveja', 'ewe', 'el borrego'],
    [49, 'el queso', 'cheese-wedge', ''],
    [50, 'el pan', 'bread', 'medio siglo'],
    [51, 'el martillo', 'hammer', ''],
    [52, 'el canguro', 'kangaroo', 'la madre con el hijo'],
    [53, 'el barco', 'ship', 'el barco'],
    [54, 'la vaca', 'cow-face', 'la vaca'],
    [55, 'el elefante', 'elephant', ''],
    [56, 'la hoja', 'fallen-leaf', ''],
    [57, 'el camello', 'two-hump-camel', 'el jorobado'],
    [58, 'la ballena', 'spouting-whale', ''],
    [59, 'el cactus', 'cactus', 'las plantas'],
    [60, 'la luna', 'crescent-moon', ''],
    [61, 'la cometa', 'kite', ''],
    [62, 'el pez', 'fish', ''],
    [63, 'el anillo', 'ring', 'la boda'],
    [64, 'el osito', 'teddy-bear', ''],
    [65, 'el zorro', 'fox', ''],
    [66, 'el caracol', 'snail', ''],
    [67, 'el cocodrilo', 'crocodile', ''],
    [68, 'el tren', 'locomotive', ''],
    [69, 'el plátano', 'banana', ''],
    [70, 'el búho', 'owl', 'el sueño'],
    [71, 'el lápiz', 'pencil', 'el maestro'],
    [72, 'el regalo', 'wrapped-gift', 'la sorpresa'],
    [73, 'la ambulancia', 'ambulance', ''],
    [74, 'la escalera', 'ladder', 'la escalera'],
    [75, 'el corazón', 'red-heart', 'los besos'],
    [76, 'la llama', 'llama', ''],
    [77, 'el coche de carreras', 'racing-car', 'las dos banderitas'],
    [78, 'la abeja', 'honeybee', ''],
    [79, 'el mapache', 'raccoon', 'el ladrón'],
    [80, 'la pelota', 'soccer-ball', ''],
    [81, 'el girasol', 'sunflower', 'las flores'],
    [82, 'la tetera', 'teapot', ''],
    [83, 'la nube', 'cloud', 'el mal tiempo'],
    [84, 'la campana', 'bell', ''],
    [85, 'la linterna', 'flashlight', 'la linterna'],
    [86, 'el volcán', 'volcano', ''],
    [87, 'el mono', 'monkey-face', ''],
    [88, 'la calabaza', 'jack-o-lantern', 'las calabazas'],
    [89, 'el ratón', 'mouse-face', ''],
    [90, 'el abuelo', 'old-man', 'el abuelo'],
  ];
  const BOLAS = T.map(([n, dibujo, icono, apodo]) => ({ n, dibujo, icono, apodo }));
  const de = n => BOLAS[n - 1];

  /* Números en letras (1 a 90), para la voz pregrabada. */
  const U = ['', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece',
    'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós', 'veintitrés',
    'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'];
  const D = { 3: 'treinta', 4: 'cuarenta', 5: 'cincuenta', 6: 'sesenta', 7: 'setenta', 8: 'ochenta', 9: 'noventa' };
  const letras = n => (n < 30 ? U[n] : D[Math.floor(n / 10)] + (n % 10 ? ' y ' + U[n % 10] : ''));

  const mayus = s => s.charAt(0).toUpperCase() + s.slice(1);
  /* Lo que se canta al salir la bola. `id` es el audio pregrabado (voz/<id>.mp3). */
  function voz(n, { dibujos = false } = {}) {
    const b = de(n);
    if (dibujos) return { id: `d${n}`, texto: `¡${mayus(b.dibujo)}!` };
    const cabeza = `¡El ${n === 1 ? 'uno' : letras(n)}!`;
    return { id: `n${n}`, texto: b.apodo ? `${cabeza} ${mayus(b.apodo)}.` : cabeza };
  }

  /* Frases sueltas de la partida (voz/<id>.mp3). */
  const FRASES = {
    empezamos: '¡Empezamos! Mucha suerte a todos.',
    comprobando: '¡Alto! Vamos a comprobarlo…',
    linea: '¡Línea! ¡Enhorabuena!',
    bingo: '¡Bingo! ¡Bingo! ¡Tenemos ganador!',
    'no-vale': 'Uy… no es correcto. ¡Seguimos!',
  };

  return { BOLAS, de, letras, voz, FRASES };
})();

if (typeof module !== 'undefined') module.exports = BingoFrases;
