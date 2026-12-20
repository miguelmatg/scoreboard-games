/*
 * Avatares del Impostor, montados con las piezas del kit (js/piezas.js: PIEZAS y OPCIONES,
 * generado desde scripts/arte/kit con scripts/arte/generar-piezas.mjs).
 * Global: Avatar.
 *
 *   Avatar.cabeza(a, fondo)   busto, viewBox 200×200
 *   Avatar.figura(a, opts)    cuerpo entero con placa, viewBox 200×470
 *                             opts: { num, nombre, cat, palabra, sello, recorte, fondo }
 *                             fondo: pinta detrás las rayas de la pared, desbordando el dibujo
 *                             sello: { t, c } (con t 'IMPOSTOR' usa el sello del kit)
 *   Avatar.rueda(lista, opts) rueda de reconocimiento entera sobre la pared del kit
 *                             lista: [{ a, num, sello }], opts: { noche, hueco }
 *   Avatar.pared(ancho, noche) pared con alturas de 1000 × 470 estirada al ancho
 *   Avatar.azar()             un avatar al azar
 *
 * Un avatar es un objeto pequeño que se guarda tal cual:
 *   { cara, piel, ojos, boca, pelo, colorPelo, barba, extra, cuerpo, altura, ropa, colorRopa, pantalon }
 * Montaje según Guia.md del kit: capas en orden, cabeza desplazada 25 en cuerpo entero,
 * altura escalada desde el ancla (100, 452) y colores de origen sustituidos a la vez.
 */
const Avatar = (() => {
  let uid = 0;
  const K = typeof PIEZAS !== 'undefined' ? { PIEZAS, OPCIONES } : require('./piezas.js');
  const O = K.OPCIONES, OR = O.coloresDeOrigen;
  const PIEL = O.paletas.piel.map((p) => [p.base, p.sombra]);
  const PELO_C = O.paletas.pelo, ROPA_C = O.paletas.ropa, PANT_C = O.paletas.pantalon;
  const op = O.opciones;
  const CAT = {
    cara: Object.keys(op.cara), ojos: Object.keys(op.ojos), boca: Object.keys(op.boca), pelo: Object.keys(op.pelo),
    barba: Object.keys(op.barba), extra: Object.keys(op.extras), cuerpo: Object.keys(op.cuerpo), altura: Object.keys(op.altura),
    ropa: Object.keys(op.prenda),
    piel: PIEL.map((_, i) => i), colorPelo: PELO_C.map((_, i) => i), colorRopa: ROPA_C.map((_, i) => i), pantalon: PANT_C.map((_, i) => i),
  };
  /* Los nombres visibles salen del kit; la barba "corta" y la prenda "lisa" se distinguen por grupo. */
  const NOMBRES = {};
  for (const g of ['cara', 'ojos', 'boca', 'pelo', 'barba', 'extras', 'cuerpo', 'altura', 'prenda']) Object.assign(NOMBRES, op[g]);

  const pz = (k) => K.PIEZAS[k] ?? '';
  const existe = (k) => k in K.PIEZAS;
  const mover = (y, s) => (s ? `<g transform="translate(0 ${y})">${s}</g>` : '');
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* Sustituye los cinco colores de origen de una vez y pone prefijo propio a los id. */
  function pintar(svg, a) {
    const [piel, sombra] = PIEL[a.piel] ?? PIEL[2];
    const mapa = {
      [OR.piel]: piel, [OR.sombra]: sombra, [OR.pelo]: PELO_C[a.colorPelo] ?? PELO_C[0],
      [OR.ropa]: ROPA_C[a.colorRopa] ?? ROPA_C[0], [OR.pantalon]: PANT_C[a.pantalon] ?? PANT_C[0],
    };
    const re = new RegExp(Object.keys(mapa).join('|'), 'gi'), p = `av${++uid}-`;
    /* Solo se conservan los id que se usan (recortes); los de grupo sobran y se repetirían. */
    const usados = new Set([...svg.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1]));
    return svg.replace(re, (m) => mapa[m.toLowerCase()])
      .replace(/ id="([^"]+)"/g, (_, id) => (usados.has(id) ? ` id="${p}${id}"` : ''))
      .replace(/url\(#([^)]+)\)/g, `url(#${p}$1)`);
  }

  const cubre = (a) => a.extra === 'gorra' || a.extra === 'gorro';
  const peloDetras = (a) => pz(`pelo/${a.cara}/${a.pelo}/${cubre(a) ? 'cubierto' : 'detras'}`);
  function caraSVG(a) {
    return [
      pz(`orejas/${a.cara}`), pz(`cara/${a.cara}`), pz('base/mejillas'), pz(`ojos/${a.ojos}`), pz(`cejas/${a.ojos}`),
      pz('base/nariz'), pz(`barba/${a.cara}/${a.barba}`), pz(`boca/${a.boca}`),
      cubre(a) ? '' : pz(`pelo/${a.cara}/${a.pelo}/delante`), pz(`extras/${a.cara}/${a.extra}`),
    ].join('');
  }
  const cuerpoSVG = (a) => pz(`torso/${a.cuerpo}`) + pz(`ropa/${a.cuerpo}/${a.ropa}`) + pz(`brazos/${a.cuerpo}/${a.ropa}`);

  /* Busto para la selección y listas: viewBox 0 0 200 200 */
  function cabeza(a, fondo) {
    const dentro = peloDetras(a) + mover(-25, cuerpoSVG(a) + pz(`cuello/${a.cuerpo}`)) + caraSVG(a);
    return `<svg viewBox="0 0 200 200" role="img" aria-label="Avatar">${fondo ? `<rect width="200" height="200" fill="${fondo}"/>` : ''}${pintar(dentro, a)}</svg>`;
  }

  function placa(o) {
    if (o.palabra != null) {
      const w = String(o.palabra), n = w.length, fs = n <= 5 ? 27 : n <= 7 ? 22 : n <= 9 ? 18 : 15;
      const largo = n * fs * 0.48 > 74 ? ' textLength="74" lengthAdjust="spacingAndGlyphs"' : '';
      return pz('placa-vacia') + `<rect x="51" y="235" width="98" height="15" fill="#14171a"/>`
        + `<text x="100" y="246" text-anchor="middle" font-family="Barlow,sans-serif" font-weight="700" font-size="8.5" letter-spacing=".6" fill="#fff">${esc(o.cat ?? '')}</text>`
        + `<text x="100" y="${277 - (27 - fs) / 3}" text-anchor="middle" font-family="Anton,sans-serif" font-size="${fs}" fill="#14171a"${largo}>${esc(w)}</text>`;
    }
    if (o.nombre) {
      // El nombre en lugar del número: más pequeño cuanto más largo y, si aun así no cabe, se estrecha.
      const w = String(o.nombre).toUpperCase(), n = [...w].length, fs = n <= 4 ? 30 : n <= 6 ? 24 : n <= 8 ? 19 : 16;
      // Las manos tapan los bordes de la placa: el texto cabe en unos 68 de ancho.
      const largo = n * fs * 0.5 > 68 ? ' textLength="68" lengthAdjust="spacingAndGlyphs"' : '';
      return pz('placa-vacia') + `<text x="100" y="${279 - (30 - fs) / 2.6}" text-anchor="middle" font-family="Anton,sans-serif" font-size="${fs}" fill="#14171a"${largo}>${esc(w)}</text>`;
    }
    if (o.num === '' || o.num == null) return pz('placa-vacia');
    const d = String(o.num).replace(/\D/g, '').padStart(4, '0').slice(-4);
    return pz('placa-vacia') + [-21, -7, 7, 21].map((dx, i) => `<g transform="translate(${dx} 0)">${pz(`digitos/${d[i]}`)}</g>`).join('');
  }

  function sello(s) {
    if (!s) return '';
    const dentro = s.t === 'IMPOSTOR' && (!s.c || s.c === '#e5361f') ? pz('escena/sello')
      : `<rect x="5" y="5" width="290" height="80" rx="7" fill="none" stroke="${s.c}" stroke-width="8"/><rect x="13" y="13" width="274" height="64" rx="3" fill="none" stroke="${s.c}" stroke-width="2"/><text x="150" y="69" text-anchor="middle" font-family="Anton,sans-serif" font-size="56" letter-spacing="2" fill="${s.c}">${esc(s.t)}</text>`;
    return `<g transform="rotate(-12 100 257) translate(10 230) scale(.6)">${dentro}</g>`;
  }

  /* Cuerpo entero sosteniendo la placa: viewBox 0 0 200 470 (o recortado a ficha policial) */
  function cuerpo(a, o = {}) {
    const k = O.escalas[a.altura] ?? 1, [ax, ay] = O.ancla;
    const dentro = pz(`pantalon/${a.cuerpo}`) + pz(`zapatos/${a.cuerpo}`) + cuerpoSVG(a)
      + mover(25, peloDetras(a)) + pz(`cuello/${a.cuerpo}`) + mover(25, caraSVG(a))
      + placa(o) + pz(`manos/${a.cuerpo}`);
    return `<g transform="translate(${ax} ${ay}) scale(${k}) translate(${-ax} ${-ay})">${pintar(dentro, a)}${sello(o.sello)}</g>`;
  }
  function figura(a, o = {}) {
    const vb = o.recorte ? '10 8 180 300' : '0 0 200 470';
    const fondo = o.fondo ? `<g transform="translate(-1500 0)">${pared(3200, false).replace(/<g transform="translate\([^"]*\) scale\(1\)">.*?<\/g>/g, '')}</g>` : '';
    return `<svg viewBox="${vb}"${o.fondo ? ' overflow="visible" style="overflow:visible"' : ''} role="img" aria-label="Sospechoso ${esc(o.nombre ?? o.num ?? '')}">${fondo}${cuerpo(a, o)}</svg>`;
  }

  /* Pared de la rueda (1000 × 470) estirada a cualquier ancho: rayas largas y alturas en los bordes.
     Los colores quedan como variables CSS (--pared-fondo, --pared-raya, --pared-suelo) con los del kit por defecto. */
  function pared(ancho = 1000, noche = false, x = 0) {
    const [f, l, su] = noche ? ['#1d2023', '#697077', '#101215'] : ['#e3e4df', '#24272a', '#303439'];
    let s = pz(noche ? 'escena/pared-noche' : 'escena/pared-dia').replace(/width="1000"/g, `width="${ancho}"`)
      .replace(/translate\((9\d\d(?:\.\d+)?) /g, (_, v) => `translate(${(+v + ancho - 1000).toFixed(2)} `)
      .replace(new RegExp(`fill="${f}"`, 'g'), `style="fill:var(--pared-fondo,${f})"`)
      .replace(new RegExp(`fill="${l}"`, 'g'), `style="fill:var(--pared-raya,${l})"`)
      .replace(new RegExp(`fill="${su}"`, 'g'), `style="fill:var(--pared-suelo,${su})"`);
    return x ? `<g transform="translate(${x} 0)">${s}</g>` : s;
  }
  /* Rueda entera: cuerpos cada 200 (el kit los pone en x 100, 300, 500, 700 con margen para las alturas).
     opts: { paso, margen, noche, llenar } (llenar: ocupa todo el hueco y recorta los lados).
     Cada sospechoso: { a, num, sello, atenuado }. Los atenuados se dibujan detrás y más claros. */
  function rueda(lista, o = {}) {
    const paso = o.paso ?? 200, m = o.margen ?? 100, ancho = m * 2 + paso * (lista.length - 1) + 200;
    const uno = (p, i) => `<g transform="translate(${m + i * paso} 0)"${p.atenuado ? ' opacity=".42"' : ''}>${cuerpo(p.a, { num: p.num, sello: p.sello })}</g>`;
    const orden = lista.map((p, i) => [p, i]).sort((x, y) => !!y[0].atenuado - !!x[0].atenuado);
    return `<svg viewBox="0 0 ${ancho} 470"${o.llenar ? ` preserveAspectRatio="xMidYMax slice" width="100%" height="100%"` : ''} role="img" aria-label="Rueda de reconocimiento">${pared(ancho, o.noche)}${orden.map(([p, i]) => uno(p, i)).join('')}</svg>`;
  }

  const pick = (l) => l[Math.floor(Math.random() * l.length)];
  function azar() {
    const a = {};
    for (const k in CAT) a[k] = pick(CAT[k]);
    if (Math.random() < 0.5) a.barba = 'ninguna';
    if (Math.random() < 0.45) a.extra = 'nada';
    if (Math.random() < 0.4) a.boca = 'picara';
    return a;
  }

  /* Rutas de piezas que usa un avatar (para comprobar en los tests que existen todas). */
  const rutas = (a) => [
    `pelo/${a.cara}/${a.pelo}/${cubre(a) ? 'cubierto' : 'detras'}`, cubre(a) ? null : `pelo/${a.cara}/${a.pelo}/delante`,
    `orejas/${a.cara}`, `cara/${a.cara}`, `ojos/${a.ojos}`, `cejas/${a.ojos}`, `barba/${a.cara}/${a.barba}`, `boca/${a.boca}`,
    `extras/${a.cara}/${a.extra}`, `torso/${a.cuerpo}`, `ropa/${a.cuerpo}/${a.ropa}`, `brazos/${a.cuerpo}/${a.ropa}`,
    `cuello/${a.cuerpo}`, `pantalon/${a.cuerpo}`, `zapatos/${a.cuerpo}`, `manos/${a.cuerpo}`, `altura/${a.altura}`,
  ].filter(Boolean);
  const valido = (a) => !!a && Object.keys(CAT).every((k) => CAT[k].includes(a[k]));

  return { cabeza, figura, rueda, pared, azar, rutas, existe, valido, CAT, NOMBRES, PIEL, PELO_C, ROPA_C, PANT_C };
})();

if (typeof module !== 'undefined') module.exports = Avatar;
