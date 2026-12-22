/*
 * El bombo del bingo: una máquina de gancho de feria. Dentro están las 90 bolas desde el principio
 * (transparentes, sin color: la bola de color con el número va dentro de cada una) o, en la partida
 * con dibujos, 90 figuras sin forma de nada. El gancho baja, coge una, la lleva a la rampa y la suelta
 * por la trampilla de «Premio». Con cada bola que sale queda una menos. Global: Gancho.
 *
 *   Gancho.html({ quedan, dibujos })     la máquina en SVG (también la quieta del inicio y del móvil)
 *   Gancho.rellenar(el, quedan)          deja dentro tantas piezas como bolas quedan
 *   Gancho.sacar(el, { ms, vale, sonido })
 *                                       mueve el gancho en `ms` milisegundos. `vale()` se consulta
 *                                       en cada tramo: si da false antes de soltar la pieza, el gancho
 *                                       vuelve a su sitio y la promesa da false. Si la suelta, da true.
 *
 * Todo se anima con la Web Animations API sobre capas (transform y opacity), sin volver a pintar la
 * máquina: por eso la pantalla la conserva entre bola y bola.
 */
const Gancho = (() => {
  const COLORES = ['#ff4d6d', '#2ec4a6', '#ffbe0b', '#3a86ff', '#8338ec', '#ff8c42', '#7cc243', '#4cc9f0', '#f72585'];
  const TINTA = '#1e1a1d';
  const CASA = 244; // x del gancho en reposo: encima de la rampa
  const PIVOTE = 80; // y donde cuelga el cable del carro
  const AGARRE = 118; // y del centro de la pieza cuando la lleva el gancho (sin bajar)
  const R = 7.6; // radio de cada bola

  /* Montón de 90: filas desde el suelo (11 y 10 alternas), cada fila en un orden revuelto fijo para
     que la de arriba se vaya vaciando por sitios distintos. */
  const POS = [];
  for (let k = 0, semilla = 7; POS.length < 90; k++) {
    const fila = [];
    const n = k % 2 ? 10 : 11, x0 = k % 2 ? 47.7 : 40;
    for (let i = 0; i < n; i++) fila.push([x0 + i * 15.4, 258 - k * 13.2]);
    for (let i = fila.length - 1; i > 0; i--) { semilla = (semilla * 1103515245 + 12345) % 2147483648; const j = semilla % (i + 1); [fila[i], fila[j]] = [fila[j], fila[i]]; }
    POS.push(...fila.slice(0, 90 - POS.length));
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
  /* Bola de feria transparente, sin color (lo de dentro no se ve), o una figura de colores. */
  function pieza(i, dibujos) {
    if (dibujos) {
      const c = COLORES[(i * 4 + Math.floor(i / 3)) % COLORES.length];
      const f = FORMAS[(i * 5 + Math.floor(i / 4)) % FORMAS.length], giro = (i * 47) % 360;
      return `<path d="${f}" transform="rotate(${giro}) scale(.7)" fill="${c}" stroke="${TINTA}" stroke-width="2.6" stroke-linejoin="round"/>`;
    }
    return `<circle r="${R}" fill="url(#g-cristal)" stroke="${TINTA}" stroke-width="1.8"/><path d="M-${R} 0Q0 2.6 ${R} 0" fill="none" stroke="${TINTA}" stroke-width="1.1" opacity=".55"/><ellipse cx="-2.6" cy="-3.4" rx="2.4" ry="1.5" fill="#fff" transform="rotate(-30 -2.6 -3.4)"/>`;
  }
  const visibles = quedan => Math.max(0, Math.min(POS.length, quedan));

  /* La máquina va en capas, cada una un SVG con el mismo viewBox (300 × 400) encima del anterior:
     el fondo con el montón, las piezas que se mueven y el frente. Lo que se mueve (carro, péndulo,
     cable, garra, sombra, palanca, la pieza que cae) va en su propio <div> y se anima con transform u
     opacity, que el navegador mueve sin volver a pintar el montón de 90 bolas. Las bombillas son otra
     capa encendida que parpadea con opacity. Así va fluido también en teles y ordenadores lentos. */
  const capa = (cls, cont, extra = '') => `<div class="gc ${cls}"${extra}><svg viewBox="0 0 300 400" aria-hidden="true">${cont}</svg></div>`;
  /* SVG translate(x, y) en unidades del viewBox → transform de CSS en % de la capa (300 × 400). */
  const tr = (x, y) => `translate(${(x / 3).toFixed(3)}%,${(y / 4).toFixed(3)}%)`;
  const BOMBILLAS = [...[36, 58, 242, 264].map((x, i) => [x, 31, 6, i % 4]),
    ...Array.from({ length: 9 }, (_, i) => [[18, 80 + i * 34, 4, i % 3], [282, 80 + i * 34, 4, (i + 1) % 3]]).flat()];

  function html({ quedan = 90, dibujos = false } = {}) {
    const n = visibles(quedan);
    const monton = POS.map(([x, y], i) => `<g class="pz${i < n ? '' : ' fuera'}" data-i="${i}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><g class="pz-in">${pieza(i, dibujos)}</g></g>`).join('');
    const bombilla = ([x, y, r], fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${TINTA}" stroke-width="${r > 5 ? 2.5 : 2}"/>`;
    const encendidas = g => BOMBILLAS.filter(b => b[3] === g).map(b => bombilla(b, '#ffbe0b')).join('');
    const garra = lado => `<g transform="translate(${lado * 7} 20)"><g class="${lado < 0 ? 'dl' : 'dr'}"><path d="M0 0C${lado * 9} 4 ${lado * 15} 12 ${lado * 13} 22L${lado * 5} 31C${lado * 3} 32 ${lado * 2} 30 ${lado * 3} 28L${lado * 8} 21C${lado * 9} 14 ${lado * 5} 8 0 6Z" fill="url(#g-metal)" stroke="${TINTA}" stroke-width="2.4" stroke-linejoin="round"/></g></g>`;
    const defs = `<defs>
   <linearGradient id="g-metal" x1="0" x2="1"><stop offset="0" stop-color="#f4f7fa"/><stop offset=".55" stop-color="#b9c3cc"/><stop offset="1" stop-color="#7d8994"/></linearGradient>
   <radialGradient id="g-cristal" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".7" stop-color="#e8f3fa"/><stop offset="1" stop-color="#c9dce8"/></radialGradient>
   <linearGradient id="g-vidrio" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9f8ff"/><stop offset="1" stop-color="#cfeaf7"/></linearGradient>
  </defs>`;
    const fondo = `${defs}
  <rect x="10" y="48" width="280" height="346" rx="16" fill="#ff4d6d" stroke="${TINTA}" stroke-width="6"/>
  <rect x="18" y="8" width="264" height="46" rx="12" fill="#ffbe0b" stroke="${TINTA}" stroke-width="6"/>
  ${BOMBILLAS.map(b => bombilla(b, '#fff6d6')).join('')}
  <text x="150" y="43" text-anchor="middle" font-family="Bungee, Impact, sans-serif" font-size="30" fill="${TINTA}">BINGO</text>
  <rect x="26" y="64" width="248" height="212" rx="8" fill="url(#g-vidrio)" stroke="${TINTA}" stroke-width="5"/>
  <rect x="29" y="266" width="187" height="8" fill="#ffd3de"/>`;
    const monton2 = `<g class="monton">${monton}</g>
  <path d="M214 275V196H272" fill="none" stroke="${TINTA}" stroke-width="4"/>
  <rect x="30" y="70" width="240" height="7" rx="3" fill="url(#g-metal)" stroke="${TINTA}" stroke-width="2"/>`;
    const frente = `
  <rect x="216" y="198" width="56" height="77" fill="#ffd3de" opacity=".92" stroke="${TINTA}" stroke-width="3"/>
  <path d="M244 214v30m-9-9 9 9 9-9" fill="none" stroke="${TINTA}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" opacity=".5"/>
  <path d="M60 98Q74 80 98 76M48 118Q52 108 58 102" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none" opacity=".9"/>
  <rect x="26" y="64" width="248" height="212" rx="8" fill="none" stroke="${TINTA}" stroke-width="5"/>
  <rect x="26" y="286" width="160" height="42" rx="8" fill="${TINTA}"/>
  <g class="boton"><circle cx="112" cy="307" r="10" fill="#ffbe0b" stroke="#fff" stroke-width="2.5"/></g>
  <rect x="144" y="295" width="24" height="24" rx="4" fill="#5e4b52"/><rect x="154" y="300" width="4" height="14" rx="2" fill="${TINTA}"/>
  <text x="236" y="317" text-anchor="middle" font-family="Bungee, Impact, sans-serif" font-size="13" fill="#fff">PREMIO</text>
  <rect x="200" y="324" width="72" height="56" rx="10" fill="${TINTA}"/>
  <rect class="trampilla" x="206" y="330" width="60" height="44" rx="7" fill="#5e4b52"/>
  <path d="M40 348h130M40 364h130" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 14" opacity=".7"/>`;
    const casa = ` style="transform:${tr(CASA, 0)}"`;
    return `<div class="gancho" data-dibujos="${dibujos ? 1 : 0}">
 ${capa('g-fondo', fondo)}
 ${[0, 1, 2, 3].map(g => capa('g-luz', encendidas(g), ` style="--d:${g * 0.25}s"`)).join('')}
 <div class="gc g-sombra"${casa}><div class="gc g-sombra-in"><svg viewBox="0 0 300 400" aria-hidden="true"><ellipse cx="0" cy="268" rx="16" ry="3" fill="${TINTA}"/></svg></div></div>
 ${capa('g-monton', monton2)}
 <div class="gc g-carro"${casa}>
  <div class="gc g-pendulo">
   ${capa('g-cable', `<rect x="-1.5" y="${PIVOTE}" width="3" height="12" fill="${TINTA}"/>`)}
   ${capa('g-baja', `<g transform="translate(0 ${PIVOTE})">
     <g class="llevada" transform="translate(0 ${AGARRE - PIVOTE})"><g class="llevada-in"></g></g>
     ${garra(-1)}${garra(1)}
     <path d="M0 22V46" stroke="#7d8994" stroke-width="4" stroke-linecap="round"/>
     <rect x="-12" y="10" width="24" height="14" rx="6" fill="url(#g-metal)" stroke="${TINTA}" stroke-width="3"/>
     <circle cx="0" cy="17" r="3" fill="${TINTA}"/></g>`)}
  </div>
  ${capa('g-cuerpo', `<rect x="-18" y="63" width="36" height="17" rx="5" fill="#ffbe0b" stroke="${TINTA}" stroke-width="3"/>
   <circle cx="-9" cy="71.5" r="2.5" fill="${TINTA}"/><circle cx="9" cy="71.5" r="2.5" fill="${TINTA}"/>`)}
 </div>
 ${capa('g-cae', '<g class="cae-in"></g>')}
 ${capa('g-frente', frente)}
 ${capa('g-palanca', `<path d="M66 318V298" stroke="#b9c3cc" stroke-width="5" stroke-linecap="round"/><circle cx="66" cy="296" r="9" fill="#ff4d6d" stroke="#fff" stroke-width="2.5"/>`)}
</div>`;
  }

  function rellenar(el, quedan) {
    const n = visibles(quedan);
    el.querySelectorAll('.pz').forEach(p => p.classList.toggle('fuera', +p.dataset.i >= n));
  }

  async function sacar(el, { ms = 6000, vale = () => true, sonido = () => {} } = {}) {
    const g = el.querySelector('.gancho');
    if (!g || !g.querySelector('.g-carro')) return true;
    const $ = s => g.querySelector(s);
    const carro = $('.g-carro'), sombraX = $('.g-sombra'), sombra = $('.g-sombra-in'), pendulo = $('.g-pendulo'), baja = $('.g-baja'), cable = $('.g-cable');
    const dl = $('.dl'), dr = $('.dr'), palanca = $('.g-palanca'), boton = $('.boton');
    const llevada = $('.llevada-in'), cae = $('.g-cae'), caeIn = $('.cae-in'), trampilla = $('.trampilla');
    // La de más arriba del montón: así, con cada bola, queda justo una menos.
    const libres = [...g.querySelectorAll('.pz:not(.fuera)')];
    const elegida = libres[libres.length - 1] || null;
    const [x, y] = elegida ? POS[+elegida.dataset.i] : [120, 258];
    const d = y - AGARRE;
    const anims = [];
    const an = (nodo, kf, dur, easing = 'ease-in-out') => { const a = nodo.animate(kf, { duration: Math.max(1, dur), easing, fill: 'forwards' }); anims.push(a); return a.finished; };
    const limpiar = () => { anims.forEach(a => a.cancel()); llevada.innerHTML = ''; caeIn.innerHTML = ''; cae.style.visibility = 'hidden'; };
    const t = f => ms * f;
    // El carro va y viene; la garra se queda un poco atrás y al parar se balancea; la palanca se inclina.
    const mover = (de, a, f) => {
      const dir = Math.sign(a - de) || 1, dur = t(f);
      return Promise.all([
        an(carro, [{ transform: tr(de, 0) }, { transform: tr(a, 0) }], dur),
        an(sombraX, [{ transform: tr(de, 0) }, { transform: tr(a, 0) }], dur),
        an(pendulo, [{ transform: 'rotate(0)' }, { transform: `rotate(${-dir * 7}deg)`, offset: 0.25 }, { transform: `rotate(${-dir * 5}deg)`, offset: 0.75 }, { transform: `rotate(${dir * 6}deg)`, offset: 0.88 }, { transform: 'rotate(0)' }], dur, 'linear'),
        an(palanca, [{ transform: 'rotate(0)' }, { transform: `rotate(${dir * 22}deg)`, offset: 0.12 }, { transform: `rotate(${dir * 22}deg)`, offset: 0.85 }, { transform: 'rotate(0)' }], dur, 'linear'),
      ]);
    };
    const subirBajar = (de, a, f, easing) => Promise.all([
      an(baja, [{ transform: tr(0, de) }, { transform: tr(0, a) }], t(f), easing),
      an(cable, [{ transform: `scaleY(${(12 + de) / 12})` }, { transform: `scaleY(${(12 + a) / 12})` }], t(f), easing),
      an(sombra, [{ opacity: 0.18 + de / 600 }, { opacity: 0.18 + a / 600 }], t(f), easing),
    ]);
    const pinza = (abierta, f) => Promise.all([
      an(dl, [{ transform: `rotate(${abierta ? -6 : 16}deg)` }, { transform: `rotate(${abierta ? 16 : -6}deg)` }], t(f)),
      an(dr, [{ transform: `rotate(${abierta ? 6 : -16}deg)` }, { transform: `rotate(${abierta ? -16 : 6}deg)` }], t(f)),
    ]);
    const empujar = () => libres.forEach(p => {
      const [px, py] = POS[+p.dataset.i];
      if (p !== elegida && Math.hypot(px - x, py - y) < 30) an(p.firstElementChild, [{ transform: 'none' }, { transform: `translate(${px < x ? -1.5 : 1.5}px,-2px)` }, { transform: 'none' }], 260);
    });
    try {
      await pinza(true, 0.01);
      sonido('motor');
      await mover(CASA, x, 0.24);
      if (!vale()) throw 0;
      an(boton, [{ transform: 'none' }, { transform: 'translateY(2px)' }, { transform: 'none' }], 220);
      await subirBajar(0, d, 0.15, 'ease-in');
      if (!vale()) throw 0;
      sonido('pinza');
      empujar();
      await pinza(false, 0.07);
      if (elegida) { llevada.innerHTML = elegida.firstElementChild.innerHTML; elegida.classList.add('fuera'); }
      // Sube con la bola, que se tambalea un poco en la garra.
      an(llevada, [{ transform: 'rotate(0)' }, { transform: 'rotate(-12deg)' }, { transform: 'rotate(8deg)' }, { transform: 'rotate(0)' }], t(0.15));
      await subirBajar(d, 0, 0.15, 'ease-out');
      if (!vale()) throw 0;
      sonido('motor');
      await mover(x, CASA, 0.24);
      if (!vale()) throw 0;
      // Suelta: la pieza cae por la rampa y sale por la trampilla.
      caeIn.innerHTML = llevada.innerHTML; llevada.innerHTML = '';
      cae.style.visibility = 'visible';
      await Promise.all([
        pinza(true, 0.05),
        an(cae, [{ transform: tr(CASA, AGARRE) }, { transform: tr(CASA, 272) }], t(0.08), 'cubic-bezier(.5,0,1,1)'),
      ]);
      sonido('cae');
      await an(trampilla, [{ fill: '#5e4b52' }, { fill: '#ffbe0b' }, { fill: '#5e4b52' }], t(0.07));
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
