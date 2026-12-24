/*
 * El lienzo de Garabatos: un dibujo es una lista de pasos, no una foto. Global: Lienzo.
 *
 *   trazo     { t: 'l', c: color, g: grosor, p: [x, y, x, y…] }
 *   relleno   { t: 'r', c: color, x, y }
 *
 * Así pesa poco, se manda mientras se dibuja, se deshace paso a paso y se puede volver a ver
 * cómo se hizo. El papel tiene la forma de la pantalla de quien dibuja (`medidas`), pero siempre
 * más o menos los mismos píxeles, y quien mira lo pinta con esas mismas medidas y lo estira con
 * CSS: por eso un relleno se para en los mismos bordes en todas partes.
 * La goma es un trazo blanco, el color del papel.
 *
 * Lo que no toca la página (limpiar, rellenar, puntos) se prueba en tests/garabatos-lienzo.test.js.
 */
const Lienzo = (() => {
  const AREA = 1e6;            // píxeles de cualquier papel, sea como sea de alargado
  const LADO_MIN = 500, LADO_MAX = 2000;
  const COLORES = [
    ['Negro', '#1e1c22'], ['Blanco', '#ffffff'], ['Rojo', '#e8403a'], ['Naranja', '#f28a30'], ['Amarillo', '#f7cd3b'], ['Verde', '#3c9a52'],
    ['Azul', '#3b7bdc'], ['Celeste', '#7cc6f2'], ['Morado', '#8a4fd3'], ['Rosa', '#f08fb8'], ['Marrón', '#a5622a'], ['Piel', '#f0c09a'],
  ].map(([nombre, hex]) => ({ nombre, hex }));
  const BLANCO = 1;
  const GROSORES = [6, 15, 42];
  const SEPARACION = 3;        // puntos más juntos que esto no aportan nada
  const MAX_PASOS = 3000, MAX_PUNTOS = 8000;
  const FUERA = 100;           // lo que un trazo puede salirse del papel

  /* ---------- Datos ---------- */
  const entero = v => typeof v === 'number' && Number.isFinite(v);
  const entre = (v, a, b) => Math.max(a, Math.min(b, Math.round(v)));
  const indice = (v, lista) => Number.isInteger(v) && v >= 0 && v < lista.length;

  /* Medidas del papel para un hueco de ancho × alto (en lo que sea: solo cuenta la proporción). */
  function medidas(ancho, alto) {
    const r = ancho > 0 && alto > 0 ? Math.max(0.4, Math.min(2.5, ancho / alto)) : 1;
    return { w: Math.round(Math.sqrt(AREA * r)), h: Math.round(Math.sqrt(AREA / r)) };
  }
  /* Medidas recibidas de otro aparato o guardadas; si no valen, un papel cuadrado. */
  function limpiarMedidas(m) {
    const vale = v => Number.isInteger(v) && v >= LADO_MIN && v <= LADO_MAX;
    return m && vale(m.w) && vale(m.h) && m.w * m.h <= AREA * 1.1 ? { w: m.w, h: m.h } : medidas(1, 1);
  }

  /* Coordenadas recibidas de otro aparato → enteros dentro del papel (o un poco fuera), por parejas. */
  function limpiarPuntos(p, { w, h }) {
    if (!Array.isArray(p)) return [];
    const r = [];
    for (let i = 0; i + 1 < p.length && r.length < MAX_PUNTOS; i += 2) {
      if (!entero(p[i]) || !entero(p[i + 1])) continue;
      r.push(entre(p[i], -FUERA, w + FUERA), entre(p[i + 1], -FUERA, h + FUERA));
    }
    return r;
  }
  /* Un paso recibido de otro aparato o guardado, o null si no vale. */
  function limpiar(o, med) {
    if (!o || !indice(o.c, COLORES)) return null;
    if (o.t === 'r') return entero(o.x) && entero(o.y) ? { t: 'r', c: o.c, x: entre(o.x, 0, med.w - 1), y: entre(o.y, 0, med.h - 1) } : null;
    if (o.t !== 'l' || !indice(o.g, GROSORES)) return null;
    const p = limpiarPuntos(o.p, med);
    return p.length ? { t: 'l', c: o.c, g: o.g, p } : null;
  }
  const limpiarTodo = (v, med) => (Array.isArray(v) ? v.slice(0, MAX_PASOS).map(o => limpiar(o, med)).filter(Boolean) : []);

  /* ¿Está (x, y) bastante lejos del último punto de p como para apuntarlo? */
  function lejos(p, x, y) {
    const n = p.length;
    return n < 2 || Math.hypot(x - p[n - 2], y - p[n - 1]) >= SEPARACION;
  }

  /*
   * Bote de pintura: rellena en `px` (RGBA de ancho × alto) la zona del color que hay en (x, y).
   * Devuelve false si ya era de ese color. Los bordes de un trazo están suavizados (mezclan su
   * color con el del fondo): el relleno entra un píxel en esa mezcla para no dejar un halo.
   */
  function rellenar(px, ancho, alto, x, y, [r, g, b]) {
    const i0 = (y * ancho + x) * 4, sr = px[i0], sg = px[i0 + 1], sb = px[i0 + 2];
    const TOL = 60;
    if (Math.abs(sr - r) + Math.abs(sg - g) + Math.abs(sb - b) < 12) return false;
    const hecho = new Uint8Array(ancho * alto);
    const vale = k => {
      if (hecho[k]) return false;
      const i = k * 4;
      return Math.abs(px[i] - sr) <= TOL && Math.abs(px[i + 1] - sg) <= TOL && Math.abs(px[i + 2] - sb) <= TOL;
    };
    // Por filas: cada tramo se rellena entero y se apuntan los que tocan arriba y abajo.
    const pila = [y * ancho + x];
    while (pila.length) {
      const k = pila.pop();
      if (!vale(k)) continue;
      const fila = k - (k % ancho);
      let a = k, z = k;
      while (a > fila && vale(a - 1)) a--;
      while (z < fila + ancho - 1 && vale(z + 1)) z++;
      for (let j = a; j <= z; j++) hecho[j] = 1;
      for (const otra of [fila - ancho, fila + ancho]) {
        if (otra < 0 || otra >= ancho * alto) continue;
        let dentro = false;
        for (let j = a; j <= z; j++) {
          const v = vale(j - fila + otra);
          if (v && !dentro) pila.push(j - fila + otra);
          dentro = v;
        }
      }
    }
    const poner = (k, m) => {
      const i = k * 4;
      px[i] += (r - px[i]) * m; px[i + 1] += (g - px[i + 1]) * m; px[i + 2] += (b - px[i + 2]) * m;
    };
    for (let k = 0; k < hecho.length; k++) {
      if (hecho[k]) { poner(k, 1); continue; }
      const cx = k % ancho;
      if ((cx && hecho[k - 1]) || (cx < ancho - 1 && hecho[k + 1]) || (k >= ancho && hecho[k - ancho]) || (k + ancho < hecho.length && hecho[k + ancho])) poner(k, 0.6);
    }
    return true;
  }
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

  /* ---------- Pintar ----------
     Los trazos se pintan siempre tramo a tramo, vayan llegando o estén ya enteros, para que el
     resultado sea el mismo píxel a píxel en quien dibuja y en quien mira. */
  function estilo(ctx, o) {
    ctx.strokeStyle = ctx.fillStyle = COLORES[o.c].hex;
    ctx.lineWidth = GROSORES[o.g];
    ctx.lineCap = ctx.lineJoin = 'round';
  }
  function punto(ctx, o) {
    ctx.beginPath();
    ctx.arc(o.p[0], o.p[1], GROSORES[o.g] / 2, 0, Math.PI * 2);
    ctx.fill();
  }
  /* Del punto k - 1 al k: una curva que pasa por los puntos medios, sin esquinas. */
  function tramo(ctx, p, k) {
    const x1 = p[2 * k - 2], y1 = p[2 * k - 1], mx = (x1 + p[2 * k]) / 2, my = (y1 + p[2 * k + 1]) / 2;
    ctx.beginPath();
    if (k === 1) { ctx.moveTo(x1, y1); ctx.lineTo(mx, my); }
    else { ctx.moveTo((p[2 * k - 4] + x1) / 2, (p[2 * k - 3] + y1) / 2); ctx.quadraticCurveTo(x1, y1, mx, my); }
    ctx.stroke();
  }
  function remate(ctx, p) {
    const n = p.length;
    if (n < 4) return;
    ctx.beginPath();
    ctx.moveTo((p[n - 4] + p[n - 2]) / 2, (p[n - 3] + p[n - 1]) / 2);
    ctx.lineTo(p[n - 2], p[n - 1]);
    ctx.stroke();
  }
  function pintarPaso(ctx, o) {
    if (o.t === 'r') {
      const { width, height } = ctx.canvas, im = ctx.getImageData(0, 0, width, height);
      if (rellenar(im.data, width, height, o.x, o.y, rgb(COLORES[o.c].hex))) ctx.putImageData(im, 0, 0);
      return;
    }
    estilo(ctx, o);
    punto(ctx, o);
    for (let k = 1; k < o.p.length / 2; k++) tramo(ctx, o.p, k);
    remate(ctx, o.p);
  }
  function papel(ctx) { ctx.fillStyle = COLORES[BLANCO].hex; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height); }

  /*
   * Un dibujo sobre un <canvas>. `pasos` es la lista; `vivo`, el trazo que se está haciendo.
   * Para deshacer rápido se guarda una copia del papel de hace unos pasos (desde la primera vez
   * que se deshace) y solo se repinta lo que va después: los rellenos cuestan.
   */
  function dibujo(canvas) {
    let med = medidas(1, 1);
    canvas.width = med.w; canvas.height = med.h;
    const ctx = canvas.getContext('2d');
    const MARGEN = 8;
    let pasos = [], vivo = null, copia = null; // copia = { canvas, ctx, n }
    papel(ctx);

    function copiar(hasta) {
      if (!copia) { const c = document.createElement('canvas'); c.width = med.w; c.height = med.h; copia = { canvas: c, ctx: c.getContext('2d'), n: 0 }; papel(copia.ctx); }
      if (copia.n > hasta) { papel(copia.ctx); copia.n = 0; }
      while (copia.n < hasta) pintarPaso(copia.ctx, pasos[copia.n++]);
    }
    function repintar() {
      copiar(Math.max(0, pasos.length - MARGEN));
      ctx.drawImage(copia.canvas, 0, 0);
      for (let i = copia.n; i < pasos.length; i++) pintarPaso(ctx, pasos[i]);
      if (vivo) pintarPaso(ctx, vivo);
    }
    return {
      canvas,
      medidas: () => med,
      pasos: () => pasos,
      vivo: () => vivo,
      anadir(o) { pasos.push(o); pintarPaso(ctx, o); },
      empezar(o) { vivo = { ...o, p: o.p.slice() }; estilo(ctx, vivo); punto(ctx, vivo); for (let k = 1; k < vivo.p.length / 2; k++) tramo(ctx, vivo.p, k); },
      seguir(p) {
        if (!vivo) return;
        estilo(ctx, vivo);
        for (let i = 0; i + 1 < p.length; i += 2) { vivo.p.push(p[i], p[i + 1]); tramo(ctx, vivo.p, vivo.p.length / 2 - 1); }
      },
      terminar() {
        if (!vivo) return null;
        const o = vivo;
        estilo(ctx, o); remate(ctx, o.p);
        pasos.push(o); vivo = null;
        return o;
      },
      /* Deja solo los n primeros pasos. */
      cortar(n) {
        if (n >= pasos.length && !vivo) return;
        vivo = null; pasos.length = Math.min(n, pasos.length);
        repintar();
      },
      /* Otro dibujo entero, en un papel de las medidas m (o como el que hay). */
      poner(lista, m = med) {
        med = m; canvas.width = med.w; canvas.height = med.h;
        pasos = lista.slice(); vivo = null; copia = null;
        papel(ctx);
        pasos.forEach(o => pintarPaso(ctx, o));
      },
    };
  }

  /*
   * El dedo (o el ratón o el lápiz) sobre el papel. Solo cuenta el primero que toca: la palma o un
   * segundo dedo no pintan. Avisa con coordenadas del papel:
   *   alEmpezar(x, y) · alSeguir([x, y, …]) · alAcabar()
   * punta(x, y, caja, tipo): dónde pinta, si no es justo debajo (en coordenadas de la ventana);
   * tipo: 'touch', 'pen' o 'mouse'.
   */
  function dedo(canvas, { alEmpezar, alSeguir, alAcabar, punta = (x, y) => [x, y] }) {
    let id = null, caja = null;
    const xy = e => {
      const [x, y] = punta(e.clientX, e.clientY, caja, e.pointerType);
      return [
        entre((x - caja.left) * canvas.width / caja.width, -FUERA, canvas.width + FUERA),
        entre((y - caja.top) * canvas.height / caja.height, -FUERA, canvas.height + FUERA),
      ];
    };
    canvas.addEventListener('pointerdown', e => {
      if (id !== null || e.button > 0) return;
      e.preventDefault();
      id = e.pointerId; caja = canvas.getBoundingClientRect();
      try { canvas.setPointerCapture(id); } catch (x) { /* ya se ha soltado */ }
      alEmpezar(...xy(e));
    });
    canvas.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return;
      e.preventDefault();
      const todos = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      alSeguir((todos.length ? todos : [e]).flatMap(xy));
    });
    const acabar = e => { if (e.pointerId === id) { id = null; alAcabar(); } };
    canvas.addEventListener('pointerup', acabar);
    canvas.addEventListener('pointercancel', acabar);
    canvas.addEventListener('lostpointercapture', acabar);
    // Safari en iPhone: sin esto, un trazo puede mover la página o sacar la lupa.
    ['touchstart', 'touchmove'].forEach(t => canvas.addEventListener(t, e => e.preventDefault(), { passive: false }));
  }

  /*
   * Con la punta separada, el trazo sale `sep` por encima del dedo para poder verlo. Cerca del
   * borde de abajo la separación se va cerrando, para que se llegue a todo el papel.
   */
  const SEPARADA = 60;
  function puntaSeparada(y, abajo, sep = SEPARADA) {
    return y - sep * Math.max(0, Math.min(1, (abajo - y) / (2 * sep)));
  }

  return { COLORES, BLANCO, GROSORES, SEPARACION, medidas, limpiarMedidas, limpiar, limpiarPuntos, limpiarTodo, lejos, rellenar, pintarPaso, dibujo, dedo, puntaSeparada };
})();

if (typeof module !== 'undefined') module.exports = Lienzo;
