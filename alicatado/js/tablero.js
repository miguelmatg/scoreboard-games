/*
 * El tablero en pantalla. Global: Tablero.
 *
 *   const t = Tablero.crear(caja)
 *   t.pintar({ tablero, mesa, azulejo, marca })
 *     mesa     fichas a medio poner [{ i, l, b }], con el azulejo de quien juega
 *     marca    casillas seguidas que se rodean (la última palabra)
 *
 * Todo mide en em: una casilla es 1em, así que el tamaño se cambia con font-size en `caja`.
 */
const Tablero = (() => {
  const N = Juego.N;
  function crear(caja) {
    caja.classList.add('tab');
    caja.setAttribute('role', 'img');
    caja.innerHTML = Array.from({ length: N * N }, (_, i) => `<div class="cel${Juego.PREMIOS[i] ? ' p' + Juego.PREMIOS[i] : ''}${i === Juego.CENTRO ? ' centro' : ''}">${Juego.PREMIOS[i] ? `<em>${i === Juego.CENTRO ? '★' : Juego.PREMIOS[i]}</em>` : ''}</div>`).join('') + '<div class="marca hide"></div>';
    const celdas = [...caja.children].slice(0, N * N), marcaEl = caja.lastChild, puesto = Array(N * N).fill('');
    let primera = true;
    function rodear(l) {
      marcaEl.classList.toggle('hide', !l?.length);
      if (!l?.length) return;
      const a = l[0], z = l[l.length - 1];
      Object.assign(marcaEl.style, { left: `${a % N}em`, top: `${Math.floor(a / N)}em`, width: `${z % N - a % N + 1}em`, height: `${Math.floor(z / N) - Math.floor(a / N) + 1}em` });
    }
    return {
      celdas,
      pintar({ tablero, mesa = [], azulejo = 0, marca = null }) {
        const sueltas = new Map(mesa.map(f => [f.i, f]));
        for (let i = 0; i < N * N; i++) {
          const f = tablero[i], s = f ? null : sueltas.get(i), k = f ? `${f.l}${f.a}${f.b ? 1 : 0}` : s ? `${s.l}${azulejo}${s.b ? 1 : 0}` : '';
          celdas[i].classList.toggle('suelta', !!s);
          if (puesto[i] === k) continue;
          celdas[i].querySelector('.fi')?.remove();
          if (k) celdas[i].insertAdjacentHTML('beforeend', Azulejos.ficha(f || { ...s, a: azulejo }));
          if (k && !primera) celdas[i].lastChild.classList.add('cae');
          puesto[i] = k;
        }
        primera = false;
        rodear(marca);
      },
    };
  }
  return { crear };
})();
