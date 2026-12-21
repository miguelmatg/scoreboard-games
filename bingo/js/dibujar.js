/*
 * Piezas que se pintan en la pantalla y en el móvil: bolas, la máquina de chicles (el bombo),
 * el tablero del 1 al 90 y los cartones. Devuelven HTML. Global: Dibujar.
 * Depende de BingoFrases (js/frases.js) y BingoRules (js/rules.js).
 */
const Dibujar = (() => {
  const F = BingoFrases, R = BingoRules;
  /* Un color por decena, como las bolas de una máquina de chicles. */
  const COLORES = ['#ff4d6d', '#2ec4a6', '#ffbe0b', '#3a86ff', '#8338ec', '#ff8c42', '#7cc243', '#4cc9f0', '#f72585'];
  const color = n => COLORES[R.columna(n)];
  const img = (n, cls = 'dib') => `<img class="${cls}" src="dibujos/${n}.svg" alt="${F.de(n).dibujo}" draggable="false">`;

  /* Bola: cara blanca con el número o, en una partida con dibujos, con el dibujo (nunca los dos). */
  function bola(n, { dibujo = false, cls = '' } = {}) {
    if (n == null) return `<span class="bola vacia ${cls}"><span class="cara"></span></span>`;
    return `<span class="bola ${cls}${dibujo ? ' con-dib' : ''}" style="--c:${color(n)}"><span class="cara">${dibujo ? img(n) : `<b>${n}</b>`}</span></span>`;
  }

  /* La máquina de chicles: globo de cristal con bolas dentro, base roja y boquilla.
     `quedan` dice cuántas bolas pintar dentro (el globo se va vaciando). */
  function maquina({ quedan = 90, mezcla = false, saliendo = null } = {}) {
    const dentro = Math.max(0, Math.min(30, Math.ceil(quedan / 3)));
    // Bolas apiladas desde abajo, en un círculo de radio 96 centrado en (150,120).
    const pos = [];
    for (let fila = 0, y = 196; pos.length < 30 && y > 40; fila++, y -= 26) {
      const media = Math.sqrt(Math.max(0, 96 ** 2 - (y - 120) ** 2)) - 14;
      for (let x = 150 - media + (fila % 2) * 13; x <= 150 + media && pos.length < 30; x += 27) pos.push([x, y]);
    }
    const bolas = pos.slice(0, dentro).map(([x, y], i) => {
      const c = COLORES[(i * 4 + Math.floor(i / 3)) % COLORES.length];
      return `<g class="mb" style="--d:${(i % 5) * 0.07}s"><circle cx="${x.toFixed(1)}" cy="${y}" r="12.5" fill="${c}" stroke="#1e1a1d" stroke-width="3"/><circle cx="${(x - 4).toFixed(1)}" cy="${y - 4}" r="3.2" fill="#fff" opacity=".7"/></g>`;
    }).join('');
    return `<div class="maquina${mezcla ? ' mezcla' : ''}">
 <svg viewBox="0 0 300 320" aria-hidden="true">
  <path d="M120 8 L180 8 L186 26 L114 26Z" fill="#ff4d6d" stroke="#1e1a1d" stroke-width="6" stroke-linejoin="round"/>
  <path d="M76 214 L224 214 L248 312 L52 312Z" fill="#ff4d6d" stroke="#1e1a1d" stroke-width="6" stroke-linejoin="round"/>
  <rect x="64" y="300" width="172" height="12" rx="4" fill="#1e1a1d"/>
  <g class="manivela"><circle cx="150" cy="252" r="22" fill="#ffd3de" stroke="#1e1a1d" stroke-width="6"/><path d="M136 252 L164 252" stroke="#1e1a1d" stroke-width="7" stroke-linecap="round"/></g>
  <path d="M196 270 L228 270 L230 296 L196 296Z" fill="#1e1a1d"/>
  <circle cx="150" cy="120" r="108" fill="#e9f8ff" stroke="#1e1a1d" stroke-width="6"/>
  <g class="dentro">${bolas}</g>
  <path d="M80 70 Q100 42 134 34" stroke="#fff" stroke-width="11" stroke-linecap="round" fill="none" opacity=".9"/>
  <circle cx="150" cy="120" r="108" fill="none" stroke="#1e1a1d" stroke-width="6"/>
 </svg>
 ${saliendo != null ? `<span class="sale" style="--c:${color(saliendo)}"></span>` : ''}
</div>`;
  }

  /* Tablero del 1 al 90: 9 filas de 10, como el de los bingos. Con dibujos, los 90 dibujos (los
     que no han salido, apagados). */
  function tablero(sacadas, { dibujos = false } = {}) {
    const s = new Set(sacadas), ult = sacadas[sacadas.length - 1];
    let h = '';
    for (let n = 1; n <= 90; n++) {
      const cls = n === ult ? 'ya ult' : s.has(n) ? 'ya' : '';
      h += `<span class="tb ${cls}" style="--c:${color(n)}">${dibujos ? img(n, 'tb-d') : `<b>${n}</b>`}</span>`;
    }
    return `<div class="tablero${dibujos ? ' con-dib' : ''}" aria-label="Han salido ${sacadas.length} de 90">${h}</div>`;
  }

  /*
   * Cartón de 3 × 9. Opciones:
   *   vista     'numeros' | 'dibujos' (el modo de la partida)
   *   marcadas  Set de números marcados
   *   sacadas   Set de números que han salido: los que no estén marcados se resaltan (ayuda para peques)
   *   ult       última bola (la casilla salta si la tienes)
   *   fila      índice de fila ganadora a resaltar
   *   tocar     las casillas son botones (data-n)
   */
  function carton(c, { vista = 'numeros', marcadas = new Set(), sacadas = null, ult = null, fila = -1, tocar = false, cabecera = '' } = {}) {
    const dib = vista === 'dibujos';
    const filas = c.filas.map((f, i) => f.map(n => {
      if (n == null) return `<span class="cas hueco"></span>`;
      const m = marcadas.has(n), cls = `cas${m ? ' marcada' : ''}${n === ult && !m ? ' nueva' : !m && sacadas?.has(n) ? ' falta' : ''}${i === fila ? ' gana' : ''}`;
      const dentro = dib ? img(n) : `<b>${n}</b>`;
      const nombre = dib ? F.de(n).dibujo : String(n);
      return tocar
        ? `<button type="button" class="${cls}" data-n="${n}" data-c="${c.id}" aria-pressed="${m}" aria-label="${nombre}">${dentro}<i aria-hidden="true"></i></button>`
        : `<span class="${cls}">${dentro}<i aria-hidden="true"></i></span>`;
    }).join('')).join('');
    return `<div class="carton${dib ? ' dibujos' : ''}"><div class="carton-c"><span>Bingo</span><span>${cabecera || `Nº ${c.id}`}</span></div><div class="carton-g">${filas}</div></div>`;
  }

  return { COLORES, color, img, bola, maquina, tablero, carton };
})();
