/*
 * Lo que se dice y se ve de cada bola del bingo. Global: BingoFrases.
 *
 * Cada número del 1 al 90 tiene:
 *   dibujo  lo que lleva en el modo con dibujos (el cartón es el mismo: el 22 es siempre el pato)
 *   icono   nombre del dibujo de Fluent Emoji (scripts/bingo/dibujos.mjs lo copia a dibujos/<n>.svg)
 *   apodo   el dicho del bingo español, solo en los pocos que se oyen en cualquier sala
 *           (la niña bonita, los dos patitos, el abuelo…); el resto, sin dicho
 *
 * `voz(n, { dibujos })` da el texto que se canta y el nombre del audio pregrabado (voz/<id>.mp3).
 * Con números se dice el número y luego sus cifras, como en las salas de bingo:
 *   «¡El veintidós! Dos, dos. Los dos patitos.»   «¡El cuarenta y siete! Cuatro, siete.»
 *   «¡El cuarenta y cuatro! Cuatro, cuatro. Capicúa.»   «¡El cinco!»
 * Con dibujos, sin números: «¡El pato!»
 */
const BingoFrases = (() => {
  // [número, dibujo, icono, apodo]
  const T = [
    [1, 'el sol', 'sun-with-face', ''],
    [2, 'el pollito', 'hatching-chick', ''],
    [3, 'la mariquita', 'lady-beetle', ''],
    [4, 'la cama', 'bed', ''],
    [5, 'el gato', 'cat-face', ''],
    [6, 'el perro', 'dog-face', ''],
    [7, 'el conejo', 'rabbit-face', ''],
    [8, 'el muñeco de nieve', 'snowman', ''],
    [9, 'la zapatilla', 'running-shoe', ''],
    [10, 'la rosa', 'rose', ''],
    [11, 'la jirafa', 'giraffe', ''],
    [12, 'el unicornio', 'unicorn', ''],
    [13, 'el gato negro', 'black-cat', ''],
    [14, 'la tarta', 'birthday-cake', ''],
    [15, 'la mariposa', 'butterfly', 'la niña bonita'],
    [16, 'la guitarra', 'guitar', ''],
    [17, 'el velero', 'sailboat', ''],
    [18, 'el ramo de flores', 'bouquet', ''],
    [19, 'el cohete', 'rocket', ''],
    [20, 'el globo', 'balloon', ''],
    [21, 'el tulipán', 'tulip', ''],
    [22, 'el pato', 'duck', 'los dos patitos'],
    [23, 'el melón', 'melon', ''],
    [24, 'el caballo', 'horse-face', 'Nochebuena'],
    [25, 'el árbol de Navidad', 'christmas-tree', 'la Navidad'],
    [26, 'la gallina', 'chicken', ''],
    [27, 'el pájaro', 'bird', ''],
    [28, 'la seta', 'mushroom', ''],
    [29, 'el avión', 'airplane', ''],
    [30, 'el león', 'lion', ''],
    [31, 'la bombilla', 'light-bulb', ''],
    [32, 'la moneda', 'coin', ''],
    [33, 'la estrella', 'glowing-star', 'la edad de Cristo'],
    [34, 'el pingüino', 'penguin', ''],
    [35, 'el loro', 'parrot', ''],
    [36, 'la castaña', 'chestnut', ''],
    [37, 'el pulpo', 'octopus', ''],
    [38, 'el erizo', 'hedgehog', ''],
    [39, 'el paraguas', 'umbrella-with-rain-drops', ''],
    [40, 'el cerdito', 'pig-face', ''],
    [41, 'la zanahoria', 'carrot', ''],
    [42, 'los calcetines', 'socks', ''],
    [43, 'la corona', 'crown', ''],
    [44, 'la rana', 'frog', ''],
    [45, 'las uvas', 'grapes', ''],
    [46, 'el tomate', 'tomato', ''],
    [47, 'el dinosaurio', 't-rex', ''],
    [48, 'la oveja', 'ewe', ''],
    [49, 'el queso', 'cheese-wedge', ''],
    [50, 'el pan', 'bread', ''],
    [51, 'el martillo', 'hammer', ''],
    [52, 'el canguro', 'kangaroo', ''],
    [53, 'el barco', 'ship', ''],
    [54, 'la vaca', 'cow-face', ''],
    [55, 'el elefante', 'elephant', 'los guardias civiles'],
    [56, 'la hoja', 'fallen-leaf', ''],
    [57, 'el camello', 'two-hump-camel', ''],
    [58, 'la ballena', 'spouting-whale', ''],
    [59, 'el cactus', 'cactus', ''],
    [60, 'la luna', 'crescent-moon', ''],
    [61, 'la cometa', 'kite', ''],
    [62, 'el pez', 'fish', ''],
    [63, 'el anillo', 'ring', ''],
    [64, 'el osito', 'teddy-bear', ''],
    [65, 'el zorro', 'fox', ''],
    [66, 'el caracol', 'snail', ''],
    [67, 'el cocodrilo', 'crocodile', ''],
    [68, 'el tren', 'locomotive', ''],
    [69, 'el plátano', 'banana', ''],
    [70, 'el búho', 'owl', ''],
    [71, 'el lápiz', 'pencil', ''],
    [72, 'el regalo', 'wrapped-gift', ''],
    [73, 'la ambulancia', 'ambulance', ''],
    [74, 'la escalera', 'ladder', ''],
    [75, 'el corazón', 'red-heart', ''],
    [76, 'la llama', 'llama', ''],
    [77, 'el coche de carreras', 'racing-car', ''],
    [78, 'la abeja', 'honeybee', ''],
    [79, 'el mapache', 'raccoon', ''],
    [80, 'la pelota', 'soccer-ball', ''],
    [81, 'el girasol', 'sunflower', ''],
    [82, 'la tetera', 'teapot', ''],
    [83, 'la nube', 'cloud', ''],
    [84, 'la campana', 'bell', ''],
    [85, 'la linterna', 'flashlight', ''],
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
    const partes = [`¡El ${letras(n)}!`];
    if (n >= 10) partes.push(`${mayus(CIFRA[Math.floor(n / 10)])}, ${CIFRA[n % 10]}.`);
    if (b.apodo) partes.push(`${mayus(b.apodo)}.`);
    else if (n % 11 === 0) partes.push('Capicúa.');
    return { id: `n${n}`, texto: partes.join(' ') };
  }
  /* Lo que se dice al repasar un cartón, casilla a casilla: solo el número («¡El veintidós!»,
     voz/r22.mp3, el principio de n22) o el dibujo (el mismo audio que al salir). */
  function repaso(n, { dibujos = false } = {}) {
    if (dibujos) return voz(n, { dibujos: true });
    return { id: `r${n}`, texto: `¡El ${letras(n)}!` };
  }
  const CIFRA = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve'];

  /* Frases sueltas de la partida (voz/<id>.mp3). */
  const FRASES = {
    empezamos: '¡Empezamos! Mucha suerte a todos.',
    'no-vale': 'Uy… no es correcto. ¡Seguimos!',
    'bien-linea': '¡Línea correcta! ¡Enhorabuena!',
    'bien-bingo': '¡Bingo correcto! ¡Enhorabuena! ¡Tenemos ganador!',
    'alguna-linea': '¿Alguna línea más? Si la tenéis, ¡cantadla ya!',
    'linea-cerrada': '¡Línea cerrada! Seguimos jugando para bingo.',
    'algun-bingo': '¿Algún bingo más? Si lo tenéis, ¡cantadlo ya!',
    recuento: '¡Fin de la ronda! Vamos a contar los puntos.',
    campeon: '¡Se acabó la partida! ¡Enhorabuena, tenemos campeón!',
  };
  /* Cuando alguien canta: se elige una al azar. */
  const CANTAN = {
    linea: ['¡Han cantado línea!', '¡Atención, que han cantado línea!', '¡Alto, que hay línea! Vamos a comprobarla.', '¡Ojo, que cantan línea!', '¡Línea! ¡Que han cantado línea!'],
    bingo: ['¡Han cantado bingo!', '¡Atención, que han cantado bingo!', '¡Alto todo el mundo, que hay bingo!', '¡Bingo! ¡Que han cantado bingo! Vamos a comprobarlo.'],
  };

  /*
   * Coletillas de la sala de bingo, para que nadie se despiste. La pantalla dice una cada pocas
   * bolas. `cuando`: 'linea' (aún se juega la línea), 'bingo' (ya solo el bingo) o 'siempre'.
   */
  const COLETILLAS = [
    { id: 'c-atentos', cuando: 'siempre', texto: '¡Atentos a sus cartones!' },
    { id: 'c-escape', cuando: 'siempre', texto: '¡Que no se os escape ninguna!' },
    { id: 'c-ojos', cuando: 'siempre', texto: '¡Ojo al cartón, que no espero a nadie!' },
    { id: 'c-silencio', cuando: 'siempre', texto: '¡Silencio en la sala, que seguimos!' },
    { id: 'c-nadie', cuando: 'siempre', texto: '¿Nadie canta? ¡Pues seguimos!' },
    { id: 'c-suerte', cuando: 'siempre', texto: '¡Mucha suerte a todos!' },
    { id: 'c-para-linea', cuando: 'linea', texto: '¡Seguimos jugando para línea!' },
    { id: 'c-cae-linea', cuando: 'linea', texto: '¡Atentos, que la línea está al caer!' },
    { id: 'c-para-bingo', cuando: 'bingo', texto: '¡Seguimos jugando para bingo!' },
    { id: 'c-arde', cuando: 'bingo', texto: '¡Esto está que arde! ¿Quién cantará bingo?' },
  ];

  /* Iconos para la apuesta (Fluent Emoji, en apuestas/<id>.svg): id → nombre del icono. */
  const ICONOS_APUESTA = {
    moneda: 'coin', bolsa: 'money-bag', billete: 'euro-banknote', caramelo: 'candy',
    piruleta: 'lollipop', chocolate: 'chocolate-bar', galleta: 'cookie', estrella: 'glowing-star',
  };

  return { BOLAS, de, letras, voz, repaso, ICONOS_APUESTA, FRASES, CANTAN, COLETILLAS };
})();

if (typeof module !== 'undefined') module.exports = BingoFrases;
