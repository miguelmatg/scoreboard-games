/*
 * Repinta una zona cambiando solo lo que es distinto. Global: SB.repintar (necesita core.js).
 *
 *   SB.repintar(elemento, html)
 *
 * El resultado es el mismo que `elemento.innerHTML = html`, pero lo que no cambia sigue siendo el
 * mismo elemento: no se pierde un toque a medias, ni el foco, ni el desplazamiento, ni se
 * reinician las animaciones, y cuesta bastante menos en un móvil lento.
 *
 * Se compara con lo que hay en la página (no con el HTML anterior), así que da igual que el juego
 * haya cambiado clases o textos por su cuenta. Ojo: los `addEventListener` puestos en un elemento
 * de dentro siguen ahí si el elemento se conserva; mejor escuchar en `elemento`.
 */
{
  const ACCIONES = 'button,a,input,select,textarea';
  const datos = el => [...el.attributes].filter(a => a.name.startsWith('data-')).map(a => `${a.name}=${a.value}`).sort().join('|');
  /* ¿Puede `viejo` pasar a ser `nuevo`? Un botón nunca se recicla para otra acción: si cambiara con
     el dedo encima, el toque haría algo que no se ha pedido. */
  const sirve = (viejo, nuevo) => {
    if (viejo.nodeType !== nuevo.nodeType) return false;
    if (nuevo.nodeType !== 1) return true;
    if (viejo.nodeName !== nuevo.nodeName || viejo.id !== nuevo.id || viejo.classList[0] !== nuevo.classList[0]) return false;
    return !nuevo.matches(ACCIONES) || (viejo.getAttribute('type') === nuevo.getAttribute('type') && datos(viejo) === datos(nuevo));
  };
  function igualar(viejo, nuevo) {
    if (viejo.isEqualNode(nuevo)) return;
    if (nuevo.nodeType !== 1) { viejo.nodeValue = nuevo.nodeValue; return; }
    for (const a of [...viejo.attributes]) if (!nuevo.hasAttribute(a.name)) viejo.removeAttribute(a.name);
    for (const a of nuevo.attributes) if (viejo.getAttribute(a.name) !== a.value) viejo.setAttributeNS(a.namespaceURI, a.name, a.value);
    hijos(viejo, nuevo);
  }
  /* Empareja los hijos: primero los que coinciden por delante y por detrás (casi siempre todos) y,
     en lo que quede en medio, la combinación que conserva más. Lo que no tiene pareja entra o sale. */
  function hijos(viejo, nuevo) {
    const V = [...viejo.childNodes], N = [...nuevo.childNodes], pareja = new Map();
    let i = 0, fv = V.length, fn = N.length;
    while (i < fv && i < fn && sirve(V[i], N[i])) { pareja.set(N[i], V[i]); i++; }
    while (fv > i && fn > i && sirve(V[fv - 1], N[fn - 1])) { fv--; fn--; pareja.set(N[fn], V[fv]); }
    if (i < fv && i < fn) {
      const a = fv - i, b = fn - i, vale = Array.from({ length: a + 1 }, () => new Array(b + 1).fill(0)), casan = vale.map(() => []);
      for (let x = a - 1; x >= 0; x--) for (let y = b - 1; y >= 0; y--) {
        casan[x][y] = sirve(V[i + x], N[i + y]);
        const peso = V[i + x].nodeType === 1 ? 10 + V[i + x].childElementCount : 1;
        vale[x][y] = Math.max(vale[x + 1][y], vale[x][y + 1], casan[x][y] ? peso + vale[x + 1][y + 1] : 0);
      }
      for (let x = 0, y = 0; x < a && y < b;) {
        if (vale[x][y] === vale[x + 1][y]) x++;
        else if (vale[x][y] === vale[x][y + 1]) y++;
        else { pareja.set(N[i + y], V[i + x]); x++; y++; }
      }
    }
    const quedan = new Set(pareja.values());
    for (const v of V) if (!quedan.has(v)) v.remove();
    let sitio = viejo.firstChild;
    for (const n of N) {
      const v = pareja.get(n);
      if (v) { sitio = v.nextSibling; igualar(v, n); } else viejo.insertBefore(n, sitio);
    }
  }
  /* Los campos vuelven a lo que dice el HTML, como si se hubieran creado ahora. Menos el que se está usando. */
  function campos(el) {
    for (const c of el.querySelectorAll('input,textarea,select')) {
      if (c === document.activeElement) continue;
      if (c.nodeName === 'SELECT') {
        const i = Math.max(0, [...c.options].findIndex(o => o.defaultSelected));
        if (c.selectedIndex !== i) c.selectedIndex = i;
      } else {
        if (c.value !== c.defaultValue) c.value = c.defaultValue;
        if (c.checked !== c.defaultChecked) c.checked = c.defaultChecked;
      }
    }
  }
  SB.repintar = (el, html) => {
    const t = document.createElement('template');
    t.innerHTML = html;
    hijos(el, t.content);
    campos(el);
  };
}
