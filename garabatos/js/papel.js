/*
 * El papel del móvil, a pantalla completa, con sus botones flotando encima. Global: Papel.
 * Depende de core.js (SB), lienzo.js y los estilos de garabatos.css.
 *
 *   const p = Papel.montar(caja, {
 *     guardado: { med, pasos },   lo que ya había dibujado (tras recargar)
 *     frase, quien,               lo que hay que dibujar y quién (sin frase, dibujo libre)
 *     leer,                       función para leer la frase en voz alta
 *     fin,                        hora a la que se acaba el tiempo (Date.now()), o null
 *     alGuardar({ med, pasos })   tras cada paso
 *     alPaso(m)                   mensajes de envio.js mientras se dibuja
 *     alAcabar({ med, pasos })    al pulsar «Listo» o acabarse el tiempo (una vez)
 *     alRepetir, alMenu
 *   });
 *
 * Cómo se dibuja con el dedo (se elige en el panel del pincel y lo recuerda el móvil):
 *   directo    pinta justo debajo del dedo
 *   separado   pinta un poco por encima, con una marca en la punta, para ver lo que se hace. Al
 *              levantar el dedo queda marcado dónde acabó el trazo, y tocando cerca se sigue desde ahí
 *   puntero    el dedo mueve un puntero, desde cualquier sitio y sin pintar; pinta mientras se
 *              aprieta el botón «Pintar» con otro dedo. Un toque corto lo deja puesto hasta el siguiente.
 *              (Las pantallas no miden la fuerza del dedo, así que no se puede pintar apretando más)
 *   lupa       pinta debajo del dedo y lo enseña ampliado en un círculo al lado
 *
 *   p.entero()    el dibujo completo, como mensaje de envio.js
 *   p.fin(hora)   cambia el tiempo que queda
 *   p.quitar()
 */
const Papel = (() => {
  const { esc } = SB, L = Lienzo;
  const ICO = {
    goma: '<path d="M7 20h13M4.6 13.4l8.8-8.8a2 2 0 0 1 2.8 0l3.2 3.2a2 2 0 0 1 0 2.8L10.8 19H8l-3.4-3.4a1.6 1.6 0 0 1 0-2.2zM9 9l6 6"/>',
    bote: '<path d="M11 4l8 8-7 7a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8zM8 7L5.5 4.5M4 12.5h14.5"/><path d="M21 15.5c1 1.5 1.5 2.3 1.5 3a1.5 1.5 0 0 1-3 0c0-.7.5-1.5 1.5-3z" fill="currentColor"/>',
    atras: '<path d="M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10H9"/>',
    pincel: '<path d="M20.5 3.5c-4 1.5-8.5 5.5-11 9.5l2.5 2.5c4-2.5 7-8 8.5-12zM9 13.5c-2.5 0-4 1.5-4 3.5 0 1.5-1 2.5-2 3 4 1 8.5 0 8.5-4z"/>',
    micro: '<path d="M12 3.5a3 3 0 0 1 3 3V11a3 3 0 0 1-6 0V6.5a3 3 0 0 1 3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    voz: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
  };
  const ico = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICO[k]}</svg>`;

  /* Estira un papel hasta llenar un hueco de W × H sin deformarlo. */
  function encajar(canvas, { w, h }, W, H) {
    const k = Math.min(W / w, H / h);
    canvas.style.width = `${w * k}px`; canvas.style.height = `${h * k}px`;
  }
  const DEDO = SB.store('garabatos-dedo'), DEDOS = { directo: 'Directo', separado: 'Separado', puntero: 'Puntero', lupa: 'Lupa' };
  const LUPA = 124, AUMENTO = 1.8; // diámetro en px y cuánto amplía
  const CERCA = 20, TOQUE = 250;   // px para seguir el último trazo; ms de un toque corto en «Pintar»
  const PULSO = 0.5;               // cuánto sigue el trazo al dedo en cada punto: menos es más suave

  /* Botones que piden un segundo toque: borran o entregan, y no hay vuelta atrás. */
  function seguro(b, pregunta) {
    if (b.dataset.seguro) { clearTimeout(+b.dataset.seguro); delete b.dataset.seguro; b.textContent = b.dataset.antes; return true; }
    b.dataset.antes = b.textContent; b.textContent = pregunta;
    b.dataset.seguro = setTimeout(() => { delete b.dataset.seguro; b.textContent = b.dataset.antes; }, 3000);
    return false;
  }

  function montar(caja, { guardado, frase = '', quien = '', leer, fin = null, alGuardar = () => {}, alPaso = () => {}, alAcabar, alRepetir, alMenu }) {
    document.body.classList.add('dibujando');
    caja.innerHTML = `<div class="dib">
  <canvas aria-label="Papel para dibujar"></canvas>
  ${frase ? `<div class="encargo flota-t"><span class="reloj num hide" role="timer"></span><p><small>${esc(quien)}, dibuja</small><b>${esc(frase)}</b></p>${leer ? `<button class="ctl" data-p="leer" aria-label="Escuchar la frase">${ico('voz')}</button>` : ''}</div>` : ''}
  <i class="punta hide" aria-hidden="true"></i><canvas class="lupa hide" aria-hidden="true"></canvas>
  <button class="pintar hide" data-p="pintar" aria-pressed="false">Pintar</button>
  <button class="ctl flota arriba" data-p="menu" aria-label="Menú" aria-haspopup="dialog">${ico('menu')}</button>
  ${alAcabar ? '<button class="pri flota-t listo" data-p="listo">Listo</button>' : ''}
  <button class="ctl flota atras" data-p="atras" aria-label="Deshacer">${ico('atras')}</button>
  <button class="flota pincel" data-p="pincel" aria-label="Colores y herramientas" aria-expanded="false"></button>
  <div class="util hide">
   <div class="colores" role="group" aria-label="Color">${L.COLORES.map((c, i) => `<button data-c="${i}" style="--c:${c.hex}" aria-label="${c.nombre}"></button>`).join('')}</div>
   <div class="tools" role="group" aria-label="Herramientas">
    ${['fino', 'medio', 'gordo'].map((n, i) => `<button class="ctl" data-g="${i}" aria-label="Trazo ${n}"><i style="--g:${[7, 13, 22][i]}px"></i></button>`).join('')}
    <button class="ctl" data-h="goma" aria-label="Goma">${ico('goma')}</button><button class="ctl" data-h="bote" aria-label="Rellenar">${ico('bote')}</button>
   </div>
   <fieldset class="modo-dedo"><legend>Al pintar con el dedo</legend><div class="opc">${Object.entries(DEDOS).map(([k, n]) => `<button data-d="${k}">${n}</button>`).join('')}</div></fieldset>
   <div class="pie${alRepetir ? '' : ' uno'}"><button class="sec" data-p="nuevo">Papel nuevo</button>${alRepetir ? '<button class="pri" data-p="repetir">Repetir en la tele</button>' : ''}</div>
  </div>
 </div>`;
    const dib = caja.firstElementChild, uno = s => dib.querySelector(s), todos = s => dib.querySelectorAll(s);
    const D = L.dibujo(uno('canvas'));
    const deLaPantalla = () => L.medidas(dib.clientWidth, dib.clientHeight);
    const ajustar = () => encajar(D.canvas, D.medidas(), dib.clientWidth, dib.clientHeight);
    if (guardado?.med && guardado.pasos?.length) { const med = L.limpiarMedidas(guardado.med); D.poner(L.limpiarTodo(guardado.pasos, med), med); }
    else D.poner([], deLaPantalla());
    ajustar();
    let color = 0, grosor = 1, util = 'pincel', pendientes = [], envio = null, acabado = false;
    let dedo = DEDO.load(), sx = 0, sy = 0, ux = 0, uy = 0; // s: el trazo suavizado; u: último punto del dedo
    let ox = 0, oy = 0;           // separado: lo que se corrige este trazo para seguir el anterior
    let px = null, py = 0, rx = 0, ry = 0, apretado = 0, fijo = false; // puntero: dónde está, el dedo que lo mueve y el botón
    if (!DEDOS[dedo]) dedo = 'separado';

    const dibujo = () => ({ med: D.medidas(), pasos: D.pasos() });
    const entero = () => { pendientes = []; return { t: 'entero', ...dibujo(), vivo: D.vivo() }; };
    /* Al girar el móvil o entrar en pantalla completa, un papel en blanco toma la forma nueva; uno
       ya empezado se queda como es y se ve entero. */
    function girar() {
      if (!D.pasos().length && !D.vivo()) { D.poner([], deLaPantalla()); alPaso(entero()); }
      ajustar();
      pedirGuia();
    }
    addEventListener('resize', girar);

    function opciones(si) { uno('.util').classList.toggle('hide', !si); uno('.pincel').setAttribute('aria-expanded', si); }
    const guardar = () => { alGuardar(dibujo()); botones(); };
    function soltar() {
      clearTimeout(envio); envio = null;
      if (pendientes.length) alPaso({ t: 'sigue', i: D.pasos().length, p: pendientes });
      pendientes = [];
    }
    /* La marca de la punta o la lupa, junto al punto (x, y) del papel. */
    const punta = uno('.punta'), lupa = uno('.lupa'), densidad = Math.min(3, devicePixelRatio || 1);
    lupa.width = lupa.height = LUPA * densidad;
    function marca(x, y, k) {
      const g = Math.max(8, L.GROSORES[grosor] * k);
      punta.style.width = punta.style.height = `${g}px`;
      punta.style.transform = `translate(${D.canvas.offsetLeft + x * k - g / 2}px,${D.canvas.offsetTop + y * k - g / 2}px)`;
    }
    /* El puntero empieza en el centro y no sale del papel. */
    function situar() {
      const { w, h } = D.medidas();
      if (px === null) { px = w / 2; py = h / 2; }
      px = Math.max(0, Math.min(w, px)); py = Math.max(0, Math.min(h, py));
    }
    /* Dónde acabó el último trazo; un punto o un relleno no se siguen. */
    function ultimo() {
      const o = D.pasos()[D.pasos().length - 1];
      return o?.t === 'l' && o.p.length > 6 ? o.p.slice(-2) : null;
    }
    let pedida = 0;
    function guia() {
      pedida = 0;
      const si = dib.classList.contains('trazando'), c = D.canvas, k = c.clientWidth / c.width;
      const fin = !si && dedo === 'separado' ? ultimo() : null;
      punta.classList.toggle('hide', dedo === 'puntero' ? false : dedo !== 'separado' || !(si || fin));
      punta.classList.toggle('mira', dedo === 'puntero');
      punta.classList.toggle('quieta', !!fin);
      if (dedo === 'puntero') { situar(); marca(px, py, k); return; }
      if (fin) { marca(fin[0], fin[1], k); return; }
      lupa.classList.toggle('hide', !si || dedo !== 'lupa');
      if (!si || dedo === 'directo') return;
      if (dedo === 'separado') { marca(sx, sy, k); return; }
      const x = c.offsetLeft + sx * k, y = c.offsetTop + sy * k;
      // Encima del dedo; si no cabe, al lado contrario del borde más cercano.
      const arriba = y > LUPA + 70, lado = x < dib.clientWidth / 2 ? 1 : -1;
      const lx = arriba ? Math.max(6, Math.min(dib.clientWidth - LUPA - 6, x - LUPA / 2)) : x + lado * (LUPA / 2 + 60) - LUPA / 2;
      lupa.style.transform = `translate(${lx}px,${arriba ? y - LUPA - 56 : Math.max(6, y - LUPA / 2)}px)`;
      const ctx = lupa.getContext('2d'), z = k * AUMENTO * densidad, m = lupa.width / 2;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#4a1c2f'; ctx.fillRect(0, 0, lupa.width, lupa.height);
      ctx.setTransform(z, 0, 0, z, m - sx * z, m - sy * z);
      ctx.drawImage(c, 0, 0);
    }
    const pedirGuia = () => { if (!pedida) pedida = requestAnimationFrame(guia); };
    function terminarTrazo() {
      dib.classList.remove('trazando');
      fijo = false; botonPintar();
      pedirGuia();
      if (!D.vivo()) return;
      // El trazo suavizado va un poco por detrás: que llegue a donde se ha levantado el dedo.
      ux = Math.round(ux); uy = Math.round(uy);
      if (L.lejos(D.vivo().p, ux, uy)) { D.seguir([ux, uy]); pendientes.push(ux, uy); }
      soltar();
      alPaso({ t: 'fin', i: D.pasos().length });
      D.terminar();
      guardar();
    }
    function empezarTrazo(x, y) {
      opciones(false);
      const i = D.pasos().length;
      if (util === 'bote') {
        const o = L.limpiar({ t: 'r', c: color, x, y }, D.medidas());
        D.anadir(o); alPaso({ ...o, t: 'relleno', i });
        guardar();
        return;
      }
      const o = { t: 'l', c: util === 'goma' ? L.BLANCO : color, g: grosor, p: [x, y] };
      dib.classList.add('trazando');
      sx = ux = x; sy = uy = y;
      D.empezar(o); alPaso({ ...o, t: 'trazo', i });
      pedirGuia();
    }
    function seguirTrazo(x0, y0) {
      ux = x0; uy = y0;
      sx += (ux - sx) * PULSO; sy += (uy - sy) * PULSO;
      const x = Math.round(sx), y = Math.round(sy);
      if (L.lejos(D.vivo().p, x, y)) { D.seguir([x, y]); pendientes.push(x, y); }
    }
    const pintar = uno('.pintar');
    function botonPintar() {
      const si = !!D.vivo();
      pintar.setAttribute('aria-pressed', si);
      pintar.textContent = si && fijo ? 'Parar' : util === 'bote' ? 'Rellenar' : util === 'goma' ? 'Borrar' : 'Pintar';
    }
    pintar.addEventListener('pointerdown', e => {
      if (e.button > 0 || acabado) return;
      e.preventDefault();
      if (D.vivo()) { if (fijo) terminarTrazo(); return; }
      try { pintar.setPointerCapture(e.pointerId); } catch (x) { /* ya se ha soltado */ }
      situar();
      apretado = Date.now();
      empezarTrazo(Math.round(px), Math.round(py));
      botonPintar();
    });
    const soltarPintar = e => {
      if (!apretado) return;
      const corto = e.type === 'pointerup' && Date.now() - apretado < TOQUE;
      apretado = 0;
      if (!D.vivo()) return;
      if (corto) { fijo = true; botonPintar(); } else terminarTrazo();
    };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => pintar.addEventListener(t, soltarPintar));
    pintar.addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    pintar.addEventListener('contextmenu', e => e.preventDefault());
    // Con el teclado, cada pulsación hace de toque corto.
    pintar.addEventListener('keydown', e => {
      if (e.repeat || acabado || (e.key !== ' ' && e.key !== 'Enter')) return;
      e.preventDefault();
      if (D.vivo()) { terminarTrazo(); return; }
      situar(); empezarTrazo(Math.round(px), Math.round(py)); fijo = !!D.vivo(); botonPintar();
    });
    function acabar() {
      if (acabado || !alAcabar) return;
      terminarTrazo();
      acabado = true;
      alAcabar(dibujo());
    }
    function botones() {
      todos('[data-c]').forEach(b => b.setAttribute('aria-pressed', util !== 'goma' && +b.dataset.c === color));
      todos('[data-g]').forEach(b => b.setAttribute('aria-pressed', util !== 'bote' && +b.dataset.g === grosor));
      todos('[data-h]').forEach(b => b.setAttribute('aria-pressed', b.dataset.h === util));
      todos('[data-d]').forEach(b => b.setAttribute('aria-pressed', b.dataset.d === dedo));
      pintar.classList.toggle('hide', dedo !== 'puntero');
      botonPintar();
      pedirGuia();
      const pb = uno('.pincel');
      pb.innerHTML = ico(util);
      pb.style.setProperty('--c', util === 'goma' ? '#fff' : L.COLORES[color].hex);
      pb.classList.toggle('claro', util === 'goma' || [1, 4, 7, 9, 11].includes(color));
      ['atras', 'nuevo', 'repetir', 'listo'].forEach(p => { const b = uno(`[data-p="${p}"]`); if (b) b.disabled = !D.pasos().length; });
    }
    L.dedo(D.canvas, {
      // El ratón y el lápiz no tapan lo que pintan: sin separar.
      punta: (x, y, caja, tipo) => [x, dedo === 'separado' && util !== 'bote' && tipo === 'touch' ? L.puntaSeparada(y, caja.bottom) : y],
      alEmpezar(x, y) {
        if (acabado) return;
        if (dedo === 'puntero') { opciones(false); situar(); rx = x; ry = y; return; }
        const fin = dedo === 'separado' && util !== 'bote' ? ultimo() : null, k = D.canvas.clientWidth / D.canvas.width;
        const sigue = fin && Math.hypot(fin[0] - x, fin[1] - y) * k <= CERCA;
        ox = sigue ? fin[0] - x : 0; oy = sigue ? fin[1] - y : 0;
        empezarTrazo(x + ox, y + oy);
      },
      alSeguir(xy) {
        if (dedo !== 'puntero' && !D.vivo()) return;
        for (let k = 0; k < xy.length; k += 2) {
          if (dedo !== 'puntero') { seguirTrazo(xy[k] + ox, xy[k + 1] + oy); continue; }
          px += xy[k] - rx; py += xy[k + 1] - ry; rx = xy[k]; ry = xy[k + 1];
          situar();
          if (D.vivo()) seguirTrazo(px, py);
        }
        pedirGuia();
        if (pendientes.length && !envio) envio = setTimeout(soltar, 50);
      },
      alAcabar: () => { if (dedo !== 'puntero') terminarTrazo(); }, // el puntero se queda donde está
    });
    dib.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b || D.vivo() || acabado) return;
      const p = b.dataset.p;
      if (b.dataset.c) { color = +b.dataset.c; if (util === 'goma') util = 'pincel'; opciones(false); }
      else if (b.dataset.g) { grosor = +b.dataset.g; if (util === 'bote') util = 'pincel'; }
      else if (b.dataset.h) { util = util === b.dataset.h ? 'pincel' : b.dataset.h; opciones(false); }
      else if (b.dataset.d) { dedo = b.dataset.d; DEDO.save(dedo); }
      else if (p === 'pincel') opciones(uno('.util').classList.contains('hide'));
      else if (p === 'atras') { const n = D.pasos().length - 1; D.cortar(n); alPaso({ t: 'quita', n }); guardar(); }
      else if (p === 'nuevo') { if (seguro(b, '¿Borrar todo?')) { D.poner([], deLaPantalla()); ajustar(); alPaso(entero()); guardar(); opciones(false); } }
      else if (p === 'repetir') { opciones(false); alRepetir(); }
      else if (p === 'listo') { if (seguro(b, '¿Seguro?')) acabar(); }
      else if (p === 'leer') leer();
      else if (p === 'menu') alMenu();
      if (!p) botones();
    });
    botones();

    const reloj = uno('.reloj');
    function tic() {
      if (!reloj) return;
      reloj.classList.toggle('hide', !fin);
      if (!fin) return;
      const s = Math.max(0, Math.ceil((fin - Date.now()) / 1000));
      reloj.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      reloj.classList.toggle('poco', s <= 10);
      if (!s) acabar();
    }
    const cada = setInterval(tic, 250);
    tic();

    return {
      entero, dibujo,
      fin(h) { fin = h; tic(); },
      quitar() { clearInterval(cada); clearTimeout(envio); cancelAnimationFrame(pedida); removeEventListener('resize', girar); acabado = true; document.body.classList.remove('dibujando'); caja.innerHTML = ''; },
    };
  }
  return { montar, encajar, seguro, ico };
})();
