/*
 * El tablero y el atril de un móvil: arrastrar, tocar, ampliar y desplazar. Global: Mano.
 *
 *   const m = Mano.montar({ ventana, tab, atril, alCambiar, pedirLetra })
 *     alCambiar()          han cambiado las fichas puestas
 *     pedirLetra(luego)    abre el selector del comodín; luego(letra) o luego(null)
 *   m.poner({ clave, tablero, atril, azulejo, ajena, puedo, marca })   lo que manda la sala
 *   m.puestas() → [{ i, l, b }] · m.recoger() · m.mezclar() · m.alternarVista() · m.lejos()
 *
 * En un móvil las 225 casillas enteras no dan para acertar con el dedo, así que hay dos vistas:
 * el tablero entero, para mirar, y unas nueve casillas de ancho, para poner. Al parar una ficha
 * sobre el tablero se acerca solo, y cerca del borde se desplaza. La ficha va por encima del dedo
 * para que se vea dónde cae.
 */
const Mano = (() => {
  const N = Juego.N, UMBRAL = 8, ELEVADA = 58;

  function montar({ ventana, tab, atril, alCambiar, pedirLetra }) {
    const T = Tablero.crear(tab);
    let E = { tablero: Array(N * N).fill(null), atril: [], azulejo: 0, ajena: null, puedo: false, marca: null };
    let huecos = [], ids = 0;             // el atril, en mi orden: [{ id, l } | null]
    let puestas = [];                     // [{ i, l, b, id }]
    let cursor = null, elegida = null;    // cursor: { i, paso }. elegida: id de una ficha del atril
    let C = 40, esc = 1, x = 0, y = 0, ancho = 0, alto = 0; // C: casilla de cerca, en px. esc: 1 de cerca
    const meta = document.createElement('div'), cur = document.createElement('div');
    meta.className = 'meta hide'; cur.className = 'cursor hide';
    tab.append(meta, cur);

    /* ---------- Vista ---------- */
    const entera = () => Math.min(1, Math.min(ancho, alto) / (C * N));
    const lejos = () => esc < 0.99;
    function mover(suave) {
      const lado = C * N * esc, tope = (v, hueco) => (lado <= hueco ? (hueco - lado) / 2 : Math.min(0, Math.max(hueco - lado, v)));
      x = tope(x, ancho); y = tope(y, alto);
      tab.classList.toggle('suave', !!suave);
      tab.style.transform = `translate(${x}px,${y}px) scale(${esc})`;
      ventana.classList.toggle('lejos', C * esc < 34);
    }
    /* Cambia la escala dejando quieto el punto (px, py) de la ventana. */
    function escalar(e, px = ancho / 2, py = alto / 2, suave = true) {
      x = px - (px - x) * e / esc; y = py - (py - y) * e / esc; esc = e;
      mover(suave);
      alCambiar(true);
    }
    function centrar(i) { x = ancho / 2 - (i % N + .5) * C * esc; y = alto / 2 - (Math.floor(i / N) + .5) * C * esc; mover(true); }
    function medir() {
      const w = ventana.clientWidth, h = ventana.clientHeight;
      if (!w || !h || (w === ancho && h === alto)) return;
      const estaba = !ancho || lejos();
      ancho = w; alto = h;
      const todo = Math.min(w, h) / N;
      C = todo >= 36 ? todo : Math.min(50, Math.max(40, w / 9));
      tab.style.fontSize = `${C}px`;
      if (estaba) esc = entera();
      mover();
    }
    new ResizeObserver(medir).observe(ventana);
    const caben = () => entera() >= 0.99; // en una tableta el tablero entero ya vale
    /* La casilla que hay en un punto de la pantalla, o null. */
    function casilla(cx, cy) {
      const r = ventana.getBoundingClientRect();
      if (cx < r.left || cx > r.right || cy < r.top || cy > r.bottom) return null;
      const c = Math.floor((cx - r.left - x) / (C * esc)), f = Math.floor((cy - r.top - y) / (C * esc));
      return c < 0 || f < 0 || c >= N || f >= N ? null : f * N + c;
    }
    const libre = (i, menos) => i != null && !E.tablero[i] && !puestas.some(p => p.i === i && p.id !== menos);

    /* ---------- Pintar ---------- */
    let ultimoAtril = '';
    function pintar() {
      const mia = puestas.length > 0 || !E.ajena; // lo que pone otro, mientras yo no pruebe nada
      T.pintar({ tablero: E.tablero, mesa: mia ? puestas : E.ajena.fichas, azulejo: mia ? E.azulejo : E.ajena.azulejo, marca: E.marca });
      cur.classList.toggle('hide', !cursor);
      if (cursor) {
        Object.assign(cur.style, { left: `${cursor.i % N}em`, top: `${Math.floor(cursor.i / N)}em` });
        cur.innerHTML = `<b>${cursor.paso === 1 ? '→' : '↓'}</b>`;
      }
      const html = Array.from({ length: Juego.ATRIL }, (_, k) => {
        const f = huecos[k], fuera = !f || puestas.some(p => p.id === f.id);
        return fuera ? '<span class="sitio"></span>' : `<button class="sitio" data-id="${f.id}" aria-pressed="${elegida === f.id}" aria-label="Ficha ${f.l === '*' ? 'comodín' : Diccionario.letra(f.l)}">${Azulejos.ficha({ l: f.l, a: E.azulejo })}</button>`;
      }).join('');
      if (html !== ultimoAtril) { atril.innerHTML = html; ultimoAtril = html; }
    }
    const cambia = () => { pintar(); alCambiar(); };

    /* Lo que manda la sala. ajena: { fichas, azulejo }, lo que va poniendo quien juega si no soy yo.
       Devuelve si se me han caído fichas del tablero. */
    function poner(e) {
      if (e.clave !== E.clave) { cursor = null; elegida = null; }
      E = e;
      const quedan = e.atril.slice(), dentro = id => puestas.some(p => p.id === id);
      const sigue = new Set();
      for (const f of [...huecos.filter(f => f && !dentro(f.id)), ...huecos.filter(f => f && dentro(f.id))]) {
        const k = quedan.indexOf(f.l);
        if (k >= 0) { quedan.splice(k, 1); sigue.add(f.id); }
      }
      huecos = huecos.map(f => (f && sigue.has(f.id) ? f : null));
      while (huecos.length < Juego.ATRIL) huecos.push(null);
      for (const l of quedan) { const k = huecos.indexOf(null); huecos[k] = { id: ++ids, l }; }
      const antes = puestas.length;
      puestas = puestas.filter(p => sigue.has(p.id));
      if (puestas.some(p => E.tablero[p.i])) puestas = []; // alguien ha ocupado el sitio
      if (cursor && !libre(cursor.i)) cursor = null;
      if (!huecos.some(f => f?.id === elegida)) elegida = null;
      pintar();
      return antes !== puestas.length;
    }
    /* Al recargar, lo que ya había puesto y la sala recuerda. */
    function recuperar(lista) {
      puestas = [];
      for (const f of lista) {
        const h = huecos.find(q => q && q.l === (f.b ? '*' : f.l) && !puestas.some(p => p.id === q.id));
        if (h && libre(f.i)) puestas.push({ i: f.i, l: f.l, b: !!f.b, id: h.id });
      }
      pintar();
    }

    /* ---------- Poner y quitar ---------- */
    function dejar(id, i, luego) {
      const h = huecos.find(f => f?.id === id), ya = puestas.find(p => p.id === id);
      if (!h || !libre(i, id)) return;
      if (ya) { ya.i = i; cambia(); luego?.(); return; }
      if (h.l !== '*') { puestas.push({ i, l: h.l, b: false, id }); cambia(); luego?.(); return; }
      pedirLetra(l => {
        if (l && libre(i, id) && huecos.includes(h) && !puestas.some(p => p.id === id)) { puestas.push({ i, l, b: true, id }); luego?.(); }
        cambia();
      });
    }
    function recogerUna(id) { puestas = puestas.filter(p => p.id !== id); cambia(); }
    function tocarFicha(id) {
      if (!cursor) { elegida = elegida === id ? null : id; pintar(); return; }
      const { i, paso } = cursor;
      dejar(id, i, () => {
        let k = i;
        do { k = paso === 1 ? (k % N === N - 1 ? null : k + 1) : (k + N < N * N ? k + N : null); } while (k != null && !libre(k));
        cursor = k == null ? null : { i: k, paso };
        if (cursor && !lejos()) alcanzar(k);
        pintar();
      });
    }
    /* Que la casilla se vea, moviendo lo justo. */
    function alcanzar(i) {
      const lado = C * esc, cx = x + (i % N) * lado, cy = y + Math.floor(i / N) * lado;
      if (cx < 0) x -= cx; else if (cx + lado > ancho) x -= cx + lado - ancho;
      if (cy < 0) y -= cy; else if (cy + lado > alto) y -= cy + lado - alto;
      mover(true);
    }
    function tocarCasilla(i, cx, cy) {
      const mia = puestas.find(p => p.i === i);
      if (mia) { recogerUna(mia.id); return; }
      if (lejos() && !caben()) { esc = 1; centrar(i); alCambiar(true); }
      if (!libre(i)) return;
      if (elegida) { const id = elegida; elegida = null; dejar(id, i); return; }
      if (cursor?.i === i) cursor.paso = cursor.paso === 1 ? N : 1;
      else {
        const hay = k => k >= 0 && k < N * N && (E.tablero[k] || puestas.some(p => p.i === k));
        const lados = (i % N && hay(i - 1)) || (i % N < N - 1 && hay(i + 1));
        cursor = { i, paso: !lados && (hay(i - N) || hay(i + N)) ? N : 1 };
      }
      pintar();
    }

    /* ---------- Arrastrar ---------- */
    let gesto = null; // { tipo: 'ficha' | 'tablero' | 'pinza', … }
    const dedos = new Map();
    function levantar(g) {
      const f = huecos.find(h => h?.id === g.id), p = puestas.find(q => q.id === g.id);
      g.vuela = document.createElement('div');
      g.vuela.className = 'vuela';
      g.vuela.style.fontSize = `${Math.max(C, 44) * 1.12}px`;
      g.vuela.innerHTML = Azulejos.ficha({ l: p ? p.l : f.l, b: p?.b, a: E.azulejo });
      document.body.append(g.vuela);
      g.origen?.classList.add('ida');
      g.celda = p ? T.celdas[p.i] : null;
      g.celda?.classList.add('ida');
      cursor = null; elegida = null; cur.classList.add('hide');
      g.ultimo = performance.now();
      requestAnimationFrame(function paso(t) {
        if (gesto !== g) return;
        orilla(g, Math.min(40, t - g.ultimo)); g.ultimo = t;
        requestAnimationFrame(paso);
      });
      seguir(g);
    }
    function seguir(g) {
      const sube = g.dedo ? ELEVADA : 0;
      g.fx = g.cx; g.fy = g.cy - sube;
      g.vuela.style.transform = `translate(${g.fx}px,${g.fy}px) translate(-50%,-50%)`;
      if (!g.quieto || Math.hypot(g.fx - g.quieto.x, g.fy - g.quieto.y) > 14) g.quieto = { x: g.fx, y: g.fy, t: performance.now() };
      apuntar(g);
    }
    function apuntar(g) {
      const i = casilla(g.fx, g.fy), si = libre(i, g.id);
      g.i = si ? i : null;
      meta.classList.toggle('hide', !si);
      if (si) Object.assign(meta.style, { left: `${i % N}em`, top: `${Math.floor(i / N)}em` });
    }
    /* Cerca del borde, el tablero se desplaza. */
    function orilla(g, ms) {
      const r = ventana.getBoundingClientRect();
      if (lejos()) { // se acerca donde el dedo se para, no donde entra
        if (!caben() && performance.now() - g.quieto.t > 170 && casilla(g.fx, g.fy) != null) { escalar(1, g.fx - r.left, g.fy - r.top); apuntar(g); }
        return;
      }
      const M = 34, v = ms * .32;
      if (g.fx < r.left - M || g.fx > r.right + M || g.fy < r.top - M || g.fy > r.bottom) return;
      const dx = g.fx < r.left + M ? v : g.fx > r.right - M ? -v : 0, dy = g.fy < r.top + M ? v : g.fy > r.bottom - M ? -v : 0;
      if (!dx && !dy) return;
      x += dx; y += dy; mover(); apuntar(g);
    }
    function soltarFicha(g, vale) {
      g.vuela.remove(); g.origen?.classList.remove('ida'); g.celda?.classList.remove('ida'); meta.classList.add('hide');
      if (!vale) { pintar(); return; }
      if (g.i != null) { dejar(g.id, g.i); return; }
      const r = atril.getBoundingClientRect();
      if (g.cy > r.top - 30 && g.cy < r.bottom + 60) { // al atril: también sirve para ordenarlo
        const k = Math.max(0, Math.min(Juego.ATRIL - 1, Math.floor((g.cx - r.left) / (r.width / Juego.ATRIL)))), de = huecos.findIndex(f => f?.id === g.id);
        huecos.splice(k, 0, huecos.splice(de, 1)[0]);
        puestas = puestas.filter(p => p.id !== g.id);
        cambia();
      } else if (casilla(g.fx, g.fy) == null) recogerUna(g.id);
      else pintar();
    }
    const puede = () => E.puedo && !document.querySelector('dialog[open]');
    function baja(e) {
      if (e.button > 0) return;
      dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const enTab = ventana.contains(e.target);
      if (gesto && dedos.size === 2 && enTab && gesto.tipo === 'tablero') {
        const [a, b] = [...dedos.values()];
        gesto = { tipo: 'pinza', d: Math.hypot(a.x - b.x, a.y - b.y) };
        return;
      }
      if (gesto) return;
      const g = { id0: e.pointerId, cx: e.clientX, cy: e.clientY, x0: e.clientX, y0: e.clientY, dedo: e.pointerType !== 'mouse' };
      const s = e.target.closest?.('[data-id]');
      if (s && atril.contains(s)) { if (puede()) gesto = { ...g, tipo: 'ficha', id: +s.dataset.id, origen: s }; return; }
      if (!enTab) return;
      const i = casilla(e.clientX, e.clientY), mia = puede() && puestas.find(p => p.i === i);
      gesto = mia ? { ...g, tipo: 'ficha', id: mia.id } : { ...g, tipo: 'tablero', bx: x, by: y };
    }
    function mueve(e) {
      const d = dedos.get(e.pointerId);
      if (!d) return;
      d.x = e.clientX; d.y = e.clientY;
      const g = gesto;
      if (!g) return;
      if (g.tipo === 'pinza') {
        if (dedos.size < 2 || g.hecha) return;
        const [a, b] = [...dedos.values()], k = Math.hypot(a.x - b.x, a.y - b.y) / g.d, r = ventana.getBoundingClientRect();
        if (k > 1.15 && lejos()) { g.hecha = true; escalar(1, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top); }
        else if (k < .87 && !lejos()) { g.hecha = true; escalar(entera()); }
        return;
      }
      if (e.pointerId !== g.id0) return;
      g.cx = e.clientX; g.cy = e.clientY;
      if (!g.movido) {
        if (Math.hypot(g.cx - g.x0, g.cy - g.y0) < UMBRAL) return;
        g.movido = true;
        if (g.tipo === 'ficha') { levantar(g); return; }
      }
      if (g.tipo === 'ficha') seguir(g);
      else { x = g.bx + g.cx - g.x0; y = g.by + g.cy - g.y0; mover(); }
    }
    function sube(e) {
      dedos.delete(e.pointerId);
      const g = gesto, vale = e.type === 'pointerup';
      if (!g) return;
      if (g.tipo === 'pinza') { if (!dedos.size) gesto = null; return; }
      if (e.pointerId !== g.id0) return;
      gesto = null;
      if (g.tipo === 'ficha') {
        if (g.movido) soltarFicha(g, vale);
        else if (vale) { if (g.origen) tocarFicha(g.id); else recogerUna(g.id); }
      } else if (!g.movido && vale && puede()) { const i = casilla(g.cx, g.cy); if (i != null) tocarCasilla(i); }
    }
    document.addEventListener('pointerdown', baja);
    document.addEventListener('pointermove', mueve);
    document.addEventListener('pointerup', sube);
    document.addEventListener('pointercancel', sube);
    // Con el teclado los botones del atril mandan un click sin puntero.
    atril.addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b && e.detail === 0 && puede()) tocarFicha(+b.dataset.id); });
    // iOS: que no amplíe la página ni saque la lupa al arrastrar.
    [ventana, atril].forEach(el => el.addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault(); }, { passive: false }));

    medir();
    return {
      poner, recuperar, lejos, caben, medir,
      puestas: () => puestas.map(({ i, l, b }) => (b ? { i, l, b } : { i, l })),
      recoger() { puestas = []; cursor = null; cambia(); },
      mezclar() { for (let i = huecos.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [huecos[i], huecos[j]] = [huecos[j], huecos[i]]; } pintar(); },
      alternarVista() { if (lejos()) { const i = puestas[0]?.i ?? cursor?.i ?? E.marca?.[0]; esc = 1; centrar(i ?? Juego.CENTRO); alCambiar(true); } else escalar(entera()); },
      quitar() {
        ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'].forEach((t, k) => document.removeEventListener(t, [baja, mueve, sube, sube][k]));
        gesto?.vuela?.remove(); gesto = null;
      },
    };
  }
  return { montar };
})();
