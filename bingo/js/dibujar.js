/*
 * Piezas que se pintan en la pantalla y en el móvil: bolas, el tablero de huecos del 1 al 90, la
 * bola abierta (la bola de color de dentro, o el dibujo) y los cartones. El bombo (el gancho de feria) está en js/gancho.js. Devuelven HTML. Global: Dibujar.
 * Depende de BingoFrases (js/frases.js) y BingoRules (js/rules.js).
 */
const Dibujar = (() => {
  const F = BingoFrases, R = BingoRules;
  /* Un color por decena. */
  const COLORES = ['#ff4d6d', '#2ec4a6', '#ffbe0b', '#3a86ff', '#8338ec', '#ff8c42', '#7cc243', '#4cc9f0', '#f72585'];
  const color = n => COLORES[R.columna(n)];
  const img = (n, cls = 'dib') => `<img class="${cls}" src="dibujos/${n}.svg" alt="${F.de(n).dibujo}" draggable="false">`;

  /* Bola: cara blanca con el número o, en una partida con dibujos, con el dibujo (nunca los dos). */
  function bola(n, { dibujo = false, cls = '' } = {}) {
    if (n == null) return `<span class="bola vacia ${cls}"><span class="cara"></span></span>`;
    return `<span class="bola ${cls}${dibujo ? ' con-dib' : ''}" style="--c:${color(n)}"><span class="cara">${dibujo ? img(n) : `<b>${n}</b>`}</span></span>`;
  }

  /* Bolita que se queda en su hueco del tablero. */
  const bolita = (n, dibujo) => `<span class="bolita" style="--c:${color(n)}"><span class="cara">${dibujo ? img(n) : `<b>${n}</b>`}</span></span>`;

  /* Tablero del 1 al 90: una bandeja con 90 huecos (9 filas de 10) donde se van dejando las bolas.
     Cada hueco lleva grabado su número o, con dibujos, la sombra de su dibujo. `fuera` es una bola
     que ya ha salido pero aún no se ha dejado en su sitio (va volando). */
  function tablero(sacadas, { dibujos = false, fuera = null } = {}) {
    const dentro = sacadas.filter(n => n !== fuera), s = new Set(dentro), ult = dentro[dentro.length - 1];
    let h = '';
    for (let n = 1; n <= 90; n++) {
      const ya = s.has(n);
      h += `<span class="tb${ya ? ' ya' : ''}${n === ult ? ' ult' : ''}" data-n="${n}"><span class="agujero">${dibujos ? img(n, 'tb-d') : `<small>${n}</small>`}${ya ? bolita(n, dibujos) : ''}</span></span>`;
    }
    return `<div class="tablero${dibujos ? ' con-dib' : ''}" aria-label="Han salido ${dentro.length} de 90">${h}</div>`;
  }

  /* La bola que acaba de salir, ya abierta: las dos mitades de la bola transparente y la bola de
     color de dentro, con el número (y su dicho); o, con dibujos, el dibujo en que se ha convertido
     la figura. */
  function premio(n, { dibujo = false } = {}) {
    const b = F.de(n), nombre = b.dibujo.charAt(0).toUpperCase() + b.dibujo.slice(1);
    if (dibujo) return `<div class="obj" style="--c:${color(n)}"><span class="obj-c">${img(n, 'obj-i')}</span><b class="obj-n${nombre.length > 14 ? ' largo' : ''}">¡${nombre}!</b></div>`;
    return `<div class="abierta" style="--c:${color(n)}"><span class="cap cap-a"></span><div class="interior">${bola(n, { cls: 'dentro' })}${b.apodo ? `<i>${b.apodo}</i>` : ''}</div><span class="cap cap-b"></span></div>`;
  }

  /*
   * Cartón de 3 × 9. Opciones:
   *   vista     'numeros' | 'dibujos' (el modo de la partida)
   *   marcadas  Set de números marcados
   *   senal     Set de números que han salido: con la ayuda, los que no estén marcados se señalan
   *   ult       última bola (si está señalada, además salta)
   *   fila      índice de fila ganadora a resaltar
   *   tocar     las casillas son botones (data-n)
   *   veto      fila => true si no se puede cantar hasta la siguiente bola (en el bingo, fila es null)
   *   elegir    'linea' | 'bingo': encima, botones para decir qué fila (o qué cartón) se canta
   */
  function carton(c, { vista = 'numeros', marcadas = new Set(), senal = null, ult = null, fila = -1, tocar = false, cabecera = '', elegir = null, veto = () => false } = {}) {
    const dib = vista === 'dibujos';
    const filas = c.filas.map((f, i) => f.map(n => {
      if (n == null) return `<span class="cas hueco"></span>`;
      const m = marcadas.has(n), cls = `cas${m ? ' marcada' : ''}${!m && senal?.has(n) ? (n === ult ? ' falta nueva' : ' falta') : ''}${i === fila ? ' gana' : ''}`;
      const dentro = dib ? img(n) : `<b>${n}</b>`;
      const nombre = dib ? F.de(n).dibujo : String(n);
      return tocar
        ? `<button type="button" class="${cls}" data-n="${n}" data-c="${c.id}" aria-pressed="${m}" aria-label="${nombre}">${dentro}<i aria-hidden="true"></i></button>`
        : `<span class="${cls}" data-n="${n}">${dentro}<i aria-hidden="true"></i></span>`;
    }).join('')).join('');
    const llena = f => f.every(n => n == null || marcadas.has(n));
    const capa = elegir === 'linea'
      ? `<div class="elige">${c.filas.map((f, i) => `<button type="button" class="elige-b${llena(f) ? ' llena' : ''}" data-a="cantarEn:linea" data-c="${c.id}" data-f="${i}"${veto(i) ? ' disabled' : ''} aria-label="Cantar la línea ${i + 1} del cartón ${c.id}"><span>${veto(i) ? 'Espera otra bola' : `Línea ${i + 1}`}</span></button>`).join('')}</div>`
      : elegir === 'bingo' ? `<div class="elige uno"><button type="button" class="elige-b${c.filas.every(llena) ? ' llena' : ''}" data-a="cantarEn:bingo" data-c="${c.id}"${veto(null) ? ' disabled' : ''} aria-label="Cantar bingo con el cartón ${c.id}"><span>${veto(null) ? 'Espera otra bola' : 'Bingo con este'}</span></button></div>` : '';
    return `<div class="carton${dib ? ' dibujos' : ''}${elegir ? ' eligiendo' : ''}"><div class="carton-c"><span>Bingo</span><span>${cabecera || `Nº ${c.id}`}</span></div><div class="carton-g">${filas}${capa}</div></div>`;
  }

  return { COLORES, color, img, bola, tablero, premio, carton };
})();
