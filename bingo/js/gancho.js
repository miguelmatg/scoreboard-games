/*
 * El bombo del bingo: una máquina de gancho de feria. Dentro hay un montón de bolas (con números)
 * o de figuras sin forma de nada (con dibujos); el gancho baja, coge una, la lleva a la rampa y la
 * suelta por la trampilla de «Premio». Global: Gancho.
 *
 *   Gancho.html({ quedan, dibujos })     la máquina en SVG (también la quieta del inicio y del móvil)
 *   Gancho.rellenar(el, quedan)          deja dentro tantas piezas como bolas quedan (a escala)
 *   Gancho.sacar(el, { ms, dibujos, vale, sonido })
 *                                       mueve el gancho en `ms` milisegundos. `vale()` se consulta
 *                                       en cada tramo: si da false antes de soltar la pieza, el gancho
 *                                       vuelve a su sitio y la promesa da false. Si la suelta, da true.
 *
 * Todo se anima con la Web Animations API sobre grupos del SVG, sin volver a pintar la máquina:
 * por eso la pantalla la conserva entre bola y bola.
 */
const Gancho = (() => {
  const COLORES = ['#ff4d6d', '#2ec4a6', '#ffbe0b', '#3a86ff', '#8338ec', '#ff8c42', '#7cc243', '#4cc9f0', '#f72585'];
  const TINTA = '#1e1a1d';
  const CASA = 243; // x del gancho en reposo: encima de la rampa
  const AGARRE = 128; // y del centro de la pieza cuando la lleva el gancho

  /* Montón: filas de piezas desde el suelo, cada una un poco más estrecha. */
  const POS = [];
  for (let k = 0, y = 238; y > 150; k++, y -= 19) {
    for (let x = 42 + (k % 2) * 11 + k * 6; x <= 204 - k * 6; x += 22) POS.push([x, y]);
  }

  /* Formas abstractas (centradas en 0,0, unos 11 de radio) para la partida con dibujos. */
  const FORMAS = [
    'M0-12 3.5-4 12-3.7 5.4 2 7.4 10.5 0 6 -7.4 10.5 -5.4 2 -12-3.7 -3.5-4Z',
    'M0-11 11 9H-11Z',
    'M-9-9H9V9H-9Z',
    'M-6-10.4H6L12 0 6 10.4H-6L-12 0Z',
    'M0-11C8-11 11-4 9 2 7 9 0 12-5 9-11 6-12-2-8-7-6-10-3-11 0-11Z',
    'M-11 0C-11-7-4-11 0-6 4-11 11-7 11 0 11 7 4 11 0 6-4 11-11 7-11 0Z',
  ];
  function pieza(i, dibujos) {
    const c = COLORES[(i * 4 + Math.floor(i / 3)) % COLORES.length];
    if (dibujos) {
      const f = FORMAS[(i * 5 + Math.floor(i / 4)) % FORMAS.length], giro = (i * 47) % 360;
      return `<path d="${f}" transform="rotate(${giro})" fill="${c}" stroke="${TINTA}" stroke-width="2.6" stroke-linejoin="round"/><circle cx="-3" cy="-3" r="2.4" fill="#fff" opacity=".75"/>`;
    }
    // Bola de feria: media de color y media blanca, como las de las máquinas.
    return `<circle r="11" fill="${c}" stroke="${TINTA}" stroke-width="2.6"/><path d="M-11 0A11 11 0 0 0 11 0Z" fill="#fff" stroke="${TINTA}" stroke-width="2.6"/><circle cx="-4" cy="-4.5" r="2.8" fill="#fff" opacity=".75"/>`;
  }
  const visibles = quedan => Math.max(0, Math.min(POS.length, Math.ceil((quedan * POS.length) / 90)));

  function html({ quedan = 90, dibujos = false } = {}) {
    const n = visibles(quedan);
    const monton = POS.map(([x, y], i) => `<g class="pz${i < n ? '' : ' fuera'}" data-i="${i}" transform="translate(${x} ${y})">${pieza(i, dibujos)}</g>`).join('');
    const bombillas = [36, 58, 242, 264].map((x, i) => `<circle class="bombilla" style="--d:${i * 0.25}s" cx="${x}" cy="31" r="6" fill="#fff6d6" stroke="${TINTA}" stroke-width="2.5"/>`).join('');
    return `<div class="gancho" data-dibujos="${dibujos ? 1 : 0}">
 <svg viewBox="0 0 300 380" aria-hidden="true">
  <rect x="10" y="48" width="280" height="326" rx="16" fill="#ff4d6d" stroke="${TINTA}" stroke-width="6"/>
  <rect x="18" y="8" width="264" height="46" rx="12" fill="#ffbe0b" stroke="${TINTA}" stroke-width="6"/>
  ${bombillas}
  <text x="150" y="43" text-anchor="middle" font-family="Bungee, Impact, sans-serif" font-size="30" fill="${TINTA}">BINGO</text>
  <rect x="26" y="64" width="248" height="192" rx="8" fill="#e9f8ff" stroke="${TINTA}" stroke-width="5"/>
  <rect x="29" y="246" width="185" height="8" fill="#ffd3de"/>
  <g class="monton">${monton}</g>
  <path d="M214 255V180H272" fill="none" stroke="${TINTA}" stroke-width="4"/>
  <rect x="30" y="70" width="240" height="7" rx="3" fill="#b9c3cc" stroke="${TINTA}" stroke-width="2"/>
  <g class="carro" style="transform:translateX(${CASA}px)">
   <g transform="translate(0 78)"><rect class="cable" x="-1.5" y="0" width="3" height="24" fill="${TINTA}"/></g>
   <rect x="-17" y="64" width="34" height="16" rx="4" fill="#ffbe0b" stroke="${TINTA}" stroke-width="3"/>
   <g class="baja">
    <g class="llevada" transform="translate(0 ${AGARRE})"><g class="llevada-in"></g></g>
    <path d="M0 110V134" stroke="#8a96a1" stroke-width="4" stroke-linecap="round"/>
    <g transform="translate(-6 110)"><g class="dl"><path d="M0 0-12 15-5 28" fill="none" stroke="${TINTA}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></g></g>
    <g transform="translate(6 110)"><g class="dr"><path d="M0 0 12 15 5 28" fill="none" stroke="${TINTA}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></g></g>
    <rect x="-11" y="100" width="22" height="13" rx="5" fill="#b9c3cc" stroke="${TINTA}" stroke-width="3"/>
   </g>
  </g>
  <g class="cae"><g class="cae-in"></g></g>
  <rect x="216" y="182" width="56" height="73" fill="#ffd3de" opacity=".9" stroke="${TINTA}" stroke-width="3"/>
  <path d="M244 200v28m-9-9 9 9 9-9" fill="none" stroke="${TINTA}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" opacity=".5"/>
  <path d="M60 98Q74 80 98 76" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none" opacity=".9"/>
  <rect x="26" y="64" width="248" height="192" rx="8" fill="none" stroke="${TINTA}" stroke-width="5"/>
  <rect x="26" y="266" width="160" height="40" rx="8" fill="${TINTA}"/>
  <path d="M62 290 70 274" stroke="#b9c3cc" stroke-width="5" stroke-linecap="round"/>
  <circle cx="71" cy="272" r="9" fill="#ff4d6d" stroke="#fff" stroke-width="2.5"/>
  <circle cx="112" cy="286" r="10" fill="#ffbe0b" stroke="#fff" stroke-width="2.5"/>
  <rect x="144" y="274" width="24" height="24" rx="4" fill="#5e4b52"/><rect x="154" y="279" width="4" height="14" rx="2" fill="${TINTA}"/>
  <text x="236" y="296" text-anchor="middle" font-family="Bungee, Impact, sans-serif" font-size="13" fill="#fff">PREMIO</text>
  <rect x="200" y="304" width="72" height="56" rx="10" fill="${TINTA}"/>
  <rect class="trampilla" x="206" y="310" width="60" height="44" rx="7" fill="#5e4b52"/>
  <path d="M40 330h130M40 346h130" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 14" opacity=".7"/>
 </svg>
</div>`;
  }

  function rellenar(el, quedan) {
    const n = visibles(quedan);
    el.querySelectorAll('.pz').forEach(p => p.classList.toggle('fuera', +p.dataset.i >= n));
  }

  async function sacar(el, { ms = 6000, vale = () => true, sonido = () => {} } = {}) {
    const svg = el.querySelector('svg');
    if (!svg) return true;
    const $ = s => svg.querySelector(s);
    const carro = $('.carro'), baja = $('.baja'), cable = $('.cable'), dl = $('.dl'), dr = $('.dr');
    const llevada = $('.llevada-in'), cae = $('.cae'), caeIn = $('.cae-in'), trampilla = $('.trampilla');
    const libres = [...svg.querySelectorAll('.pz:not(.fuera)')];
    const anims = [];
    const an = (nodo, kf, dur, easing = 'ease-in-out') => { const a = nodo.animate(kf, { duration: Math.max(1, dur), easing, fill: 'forwards' }); anims.push(a); return a.finished; };
    const limpiar = () => { anims.forEach(a => a.cancel()); llevada.innerHTML = ''; caeIn.innerHTML = ''; };
    // Una de las de arriba del montón (o una cualquiera si está casi vacío).
    const arriba = libres.slice(-5);
    const elegida = arriba.length ? arriba[Math.floor(Math.random() * arriba.length)] : null;
    const [x, y] = elegida ? POS[+elegida.dataset.i] : [120, 238];
    const d = y - AGARRE;
    const t = f => ms * f;
    const mover = (de, a, f) => an(carro, [{ transform: `translateX(${de}px)` }, { transform: `translateX(${a}px)` }], t(f));
    const subirBajar = (de, a, f, easing) => Promise.all([
      an(baja, [{ transform: `translateY(${de}px)` }, { transform: `translateY(${a}px)` }], t(f), easing),
      an(cable, [{ transform: `scaleY(${(24 + de) / 24})` }, { transform: `scaleY(${(24 + a) / 24})` }], t(f), easing),
    ]);
    const pinza = (abierta, f) => Promise.all([
      an(dl, [{ transform: `rotate(${abierta ? -4 : 18}deg)` }, { transform: `rotate(${abierta ? 18 : -4}deg)` }], t(f)),
      an(dr, [{ transform: `rotate(${abierta ? 4 : -18}deg)` }, { transform: `rotate(${abierta ? -18 : 4}deg)` }], t(f)),
    ]);
    try {
      await pinza(true, 0.01);
      sonido('motor');
      await mover(CASA, x, 0.22);
      if (!vale()) throw 0;
      await subirBajar(0, d, 0.16, 'ease-in');
      if (!vale()) throw 0;
      sonido('pinza');
      await pinza(false, 0.07);
      if (elegida) { llevada.innerHTML = elegida.innerHTML; elegida.classList.add('fuera'); }
      await subirBajar(d, 0, 0.16, 'ease-out');
      if (!vale()) throw 0;
      sonido('motor');
      await mover(x, CASA, 0.22);
      if (!vale()) throw 0;
      // Suelta: la pieza cae por la rampa y sale por la trampilla.
      caeIn.innerHTML = llevada.innerHTML; llevada.innerHTML = '';
      await Promise.all([
        pinza(true, 0.05),
        an(cae, [{ transform: `translate(${CASA}px,${AGARRE}px)` }, { transform: `translate(${CASA}px,250px)` }], t(0.1), 'cubic-bezier(.5,0,1,1)'),
      ]);
      sonido('cae');
      await an(trampilla, [{ fill: '#5e4b52' }, { fill: '#ffbe0b' }, { fill: '#5e4b52' }], t(0.08));
      limpiar();
      return true;
    } catch (e) {
      // Se ha parado (alguien canta o pausa): el gancho vuelve a casa y la pieza al montón.
      limpiar();
      elegida?.classList.remove('fuera');
      return false;
    }
  }

  return { html, rellenar, sacar, FORMAS, COLORES };
})();
