/*
 * Lo que se ve en la pantalla de ayuda (la tele). Global: ImpostorTele. Estilos: css/tele.css.
 *
 * Se mira desde el sofá: una idea por pantalla, cabe entera sin deslizar y nada va en pequeño.
 * Lo que no hace falta para jugar (quién votó a quién, las clasificaciones) está en los móviles.
 * Las medidas van en --u (css/tele.css): la pantalla mide 100 de alto y al menos 177 de ancho.
 *
 *   const T = ImpostorTele.crear({ A, E, ST, esc, plural, qr, conectado })
 *   T[pantalla](P, { codigo, enlace, sala, estado, animar })   HTML de cada pantalla
 */
const ImpostorTele = (() => {
  const vertical = typeof matchMedia === 'function' ? matchMedia('(max-aspect-ratio:1/1)') : { matches: false };
  const VISTO = '<svg class="tv-si" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

  /* Letra de un texto en mayúsculas de Anton para que quepa en `ancho` sin pasar de `max`. */
  const ANCHO = { I: 0.25, 'Í': 0.25, M: 0.67, W: 0.72, ' ': 0.22 };
  const letra = (txt, ancho, max) => Math.min(max, ancho / [...txt.toUpperCase()].reduce((t, c) => t + (ANCHO[c] || 0.49), 0.01)).toFixed(2);

  /* Reparto de `n` caras (con su nombre debajo) en un hueco de w × h: lado y columnas. Con el
     mismo tamaño, las menos columnas, para que no quede una cara sola en la última fila. */
  function reparto(n, w, h, max = 46) {
    let l = 0, col = 1;
    for (let c = 1; c <= n; c++) {
      const x = Math.min(max, w / c - 3, (h / Math.ceil(n / c) - 3) / 1.27);
      if (x > l + 0.01) { l = x; col = c; }
    }
    return { l, col };
  }

  function crear({ A, E, ST, esc, plural, qr, conectado }) {
    /* Quien se va con el resultado en pantalla sigue saliendo en él: se recuerda cómo era (y si se ha
       recargado entre medias, al menos su nombre, del historial). */
    const antes = new Map();
    const J = (P, id) => {
      const j = P.jugadores.find(x => x.id === id);
      if (j) { antes.set(id, j); return j; }
      const h = P.historial[P.historial.length - 1]?.jugadores.find(x => x.id === id);
      const a = antes.get(id);
      return a && (!h || a.nombre === h.nombre) ? a : { id, nombre: h?.nombre ?? '?', avatar: null };
    };
    const nom = (P, id) => esc(J(P, id).nombre);
    /* Cada cara se dibuja una vez: así, lo que no cambia no se vuelve a pintar. */
    const hechas = new Map();
    const dibujo = (a, clave, hacer) => {
      if (!a) return '';
      const k = clave + JSON.stringify(a);
      if (!hechas.has(k)) { if (hechas.size > 60) hechas.clear(); hechas.set(k, hacer(a)); }
      return hechas.get(k);
    };
    const cara = (P, id) => dibujo(J(P, id).avatar, '', a => A.cabeza(a));
    const cuerpo = (P, id) => { const j = J(P, id); return dibujo(j.avatar, `${j.nombre}|`, a => A.figura(a, { nombre: j.nombre })); };

    /* Las caras de la mesa. hueco: [ancho, alto] que tienen. hechos: a quién se le pone el visto.
       pie(id, i): un <i> encima de la foto (su número, sus votos, sus puntos). */
    function caras(P, ids, [w, h], { hechos = null, pie = null } = {}) {
      const { l, col } = vertical.matches ? reparto(ids.length, 90, 84) : reparto(ids.length, w, h);
      return `<ul class="tv-caras${hechos && ids.some(id => !hechos.includes(id)) ? ' tv-faltan' : ''}" style="--l:${l.toFixed(2)};--c:${col}">${ids.map((id, i) => {
        const j = J(P, id), si = hechos?.includes(id), fuera = hechos && !si && j.disp && !conectado(j.disp);
        return `<li class="tv-cara${si ? ' si' : ''}"><span class="tv-foto">${cara(P, id)}</span><b style="--f:${letra(j.nombre, l * 0.9, l * 0.2)}">${esc(j.nombre)}</b>${si ? VISTO : ''}${pie ? pie(id, i) : ''}${fuera ? '<small>Sin conexión</small>' : ''}</li>`;
      }).join('')}</ul>`;
    }
    const cab = (t, sub = '', reloj = false) => `<div class="tv-cab"><div><h1>${t}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${reloj ? '<div id="tmp"></div>' : ''}</div>`;
    const tv = (clase, html) => `<section class="tv ${clase}">${html}</section>`;
    /* En el modo competitivo, los puntos de cada uno en su foto. */
    const conPuntos = P => {
      if (!E.competitivo(P) || !P.historial.length) return null;
      const p = Object.fromEntries(ST.clasificar(P.historial, P.jugadores).map(j => [j.id, j.puntos]));
      return id => `<i class="pt">${p[id]} ${plural(p[id], 'punto', 'puntos')}</i>`;
    };
    const entrada = (enlace, codigo, t) => `<div class="tv-entra"><div class="qr">${qr(enlace)}</div><p>${t}</p><b>${codigo}</b></div>`;
    /* Alguien en grande a la izquierda y lo que pasa a la derecha. */
    const dos = (clase, foto, texto) => tv(`tv-dos ${clase}`, `<div class="tv-foto tv-g">${foto}</div><div class="tv-txt">${texto}</div>`);
    const grande = (txt, max = 30) => `<strong style="--f:${letra(txt, vertical.matches ? 88 : 96, max)}">${esc(txt)}</strong>`;
    /* Redoble: se ve solo la pregunta hasta que acaba (lo destapa animarRevelacion, en app.js). */
    const redoble = (x, animar, pregunta, html) => `<div class="rev${animar ? ' rev-espera' : ''}" ${x}><p class="rev-redoble" aria-hidden="true">${pregunta}</p>${html}</div>`;

    return {
      ayudaEspera: (P, { codigo, enlace, estado }) => tv('tv-sala', `${entrada(enlace, codigo, 'Código')}
        <div class="tv-txt"><h1>Conecta esta pantalla</h1><ol class="tv-pasos"><li>En el móvil de la partida, abre <b>Menú</b>.</li><li>Entra en <b>Móviles y pantalla de ayuda</b>.</li><li>Escanea este QR o escribe el código.</li></ol>
        ${estado === 'ocupada' ? '<p>Este código está en uso. ¿Hay otra pestaña abierta?</p>' : ''}</div>`),

      ayudaSala: (P, { sala, enlace }) => {
        const ids = P.jugadores.map(j => j.id), n = ids.length, otros = !!sala?.otros;
        const t = n ? `${n} ${plural(n, 'sospechoso', 'sospechosos')}` : 'El Impostor';
        return tv(otros ? 'tv-sala' : '', `${otros ? entrada(enlace, sala.codigo, 'Únete con tu móvil') : ''}
          <div class="tv-txt">${cab(t, n ? 'Cuando estéis todos, empezad la ronda.' : 'Esperando a los jugadores…')}${n ? caras(P, ids, otros ? [116, 70] : [164, 68], { pie: conPuntos(P) }) : ''}</div>`);
      },

      reparto: P => {
        const ids = P.jugadores.map(j => j.id), v = P.ronda.vistos;
        return tv('', `${cab('Mirad vuestra ficha', `${v.length} de ${ids.length} ya la han visto`)}${caras(P, ids, [164, 68], { hechos: v, pie: conPuntos(P) })}`);
      },

      palabras: P => {
        const r = P.ronda, vueltas = P.ajustes.vueltas;
        if (P.ajustes.turnos === false) return tv('', `${cab('Una palabra cada uno', vueltas > 1 ? `En este orden, ${vueltas} vueltas` : 'En este orden')}${caras(P, r.orden, [164, 68], { pie: (id, i) => `<i>${i + 1}</i>` })}`);
        const id = r.orden[r.turno], sig = r.orden[r.turno + 1] ?? (r.vuelta < vueltas ? r.orden[0] : null);
        return dos('tv-turno', cara(P, id), `<p>${r.turno === 0 && r.vuelta === 1 ? 'Empieza' : 'Le toca a'}${vueltas > 1 ? ` (vuelta ${r.vuelta} de ${vueltas})` : ''}</p>${grande(J(P, id).nombre)}
          ${r.finFase ? '<div id="tmp"></div>' : ''}<p class="tv-sig">${sig ? `<span class="tv-foto">${cara(P, sig)}</span><span>Después, <b>${nom(P, sig)}</b></span>` : 'Después, a debatir'}</p>`);
      },

      debate: P => {
        const ids = E.vivos(P);
        return tv('', `${cab('Debate', '¿Quién no sabía la palabra?', !!P.ronda.finFase)}${caras(P, ids, [164, 68])}`);
      },

      votacion: P => {
        const r = P.ronda, ids = E.vivos(P), h = ids.filter(x => x in r.votos);
        return tv('', `${cab(h.length === ids.length ? 'Ya están todos' : '¡A votar!', `${h.length} de ${ids.length} ${plural(h.length, 'ha', 'han')} votado`, !!r.finFase)}${caras(P, ids, [164, 68], { hechos: h })}`);
      },

      revelacion: (P, { animar }) => {
        const u = E.ultima(P.ronda);
        if (u.empate) {
          const max = Math.max(0, ...Object.values(u.conteo)), ids = max ? Object.keys(u.conteo).filter(id => u.conteo[id] === max) : [];
          return redoble('data-sello="no"', animar, 'Y el más votado es…', tv(ids.length ? '' : 'tv-solo', `${cab('¡Empate!', 'Nadie queda acusado: gana el impostor.')}${ids.length ? caras(P, ids, [164, 62], { pie: () => `<i>${max} ${plural(max, 'voto', 'votos')}</i>` }) : ''}`));
        }
        const id = u.acusado, n = u.conteo[id];
        const sub = u.adivina ? 'Dijo que era el impostor, pero no.' : `El más votado, con ${n} ${plural(n, 'voto', 'votos')}.`;
        const mas = u.resultado === 'sigue' ? `<p>${u.eraImpostor ? 'Aún quedan impostores.' : plural(P.ajustes.impostores, 'El impostor sigue', 'Los impostores siguen') + ' entre vosotros.'} Otra vuelta.</p>` : '';
        return redoble('', animar, u.adivina ? '¿Era el impostor…?' : 'Y el más votado es…',
          dos('tv-rev', cuerpo(P, id), `${grande(J(P, id).nombre, 24)}<p class="tv-sello ${u.eraImpostor ? 'imp' : 'ino'}">${u.eraImpostor ? 'Impostor' : 'Inocente'}</p><p>${sub}</p>${mas}`));
      },

      oportunidad: (P, { animar }) => {
        const u = E.ultima(P.ronda), id = u.acusado;
        // Si se ha descubierto él mismo, primero el redoble con su cara.
        if (animar && u.adivina) return `<div class="rev rev-espera tv-duda" data-sello="no" data-repintar="1">${dos('', cara(P, id), `<p>¿Es el impostor…?</p>${grande(J(P, id).nombre)}`)}</div>`;
        return dos('', cara(P, id), `<p>${u.adivina ? 'Dice que es el impostor… ¡y lo es!' : 'Última oportunidad'}</p>${grande(J(P, id).nombre)}<p>Di la palabra en voz alta. Si aciertas, ganas.</p>`);
      },

      /* Modo competitivo: sale sola unos segundos después del resultado y se queda hasta la ronda siguiente. */
      clasificacion: P => {
        const l = ST.clasificar(P.historial, P.jugadores), lid = l.filter(j => j.puesto === 1), n = lid.length;
        const sub = n === 1 ? `Va en cabeza ${esc(lid[0].nombre)}` : n <= 3 ? `Empatan ${lid.slice(0, -1).map(j => esc(j.nombre)).join(', ')} y ${esc(lid[n - 1].nombre)}` : `Empatan ${n} en cabeza`;
        const h = Math.min(vertical.matches ? 8 : 11, 66 / l.length), t = Math.min(h * 0.86, 8, ...l.map(j => letra(j.nombre, vertical.matches ? 24 : 34, 8))).toFixed(2);
        return tv('', `${cab('Clasificación', sub)}<table class="tv-tabla" style="--h:${h.toFixed(2)};--t:${t}">
          <thead><tr><th colspan="3"></th><th>Puntos</th><th>Ha sido impostor</th><th>Ganó siéndolo</th><th>Votos acertados</th></tr></thead>
          <tbody>${l.map(j => `<tr${j.puesto === 1 ? ' class="uno"' : ''}><td>${j.puesto}</td><td><span class="tv-foto">${cara(P, j.id)}</span></td><th scope="row">${esc(j.nombre)}</th><td><b>${j.puntos}</b><small>${j.ultima ? `+${j.ultima}` : ''}</small></td><td>${j.impostor}</td><td>${j.ganaImpostor}</td><td>${j.votosAcertados}</td></tr>`).join('')}</tbody></table>`);
      },

      fin: P => {
        const r = P.ronda, imp = r.impostores, gana = r.ganador === 'impostores', uno = imp.length === 1;
        const u = E.ultima(r), h = P.historial, gi = h.filter(x => x.ganador === 'impostores').length;
        const como = r.acerto ? ' y ha adivinado la palabra' : u?.adivina && u.eraImpostor ? ' y ha fallado la palabra' : '';
        const motivo = uno ? `<p>El impostor era <b>${nom(P, imp[0])}</b>${como}.${u?.empate ? ' Ha habido empate.' : ''}</p>` : r.acerto ? `<p>${nom(P, r.acerto)} ha adivinado la palabra.</p>` : u?.empate ? '<p>Ha habido empate.</p>' : '';
        const palabra = `<div class="tv-palabra"><p>La palabra era</p><b style="--f:${letra(r.palabra, 84, 20)}">${esc(r.palabra)}</b></div>`;
        const marca = h.length > 1 ? `<p class="tv-marca">Impostores <b>${gi}</b> Inocentes <b>${h.length - gi}</b></p>` : '';
        const t = `<h1>${gana ? (uno ? 'Gana el impostor' : 'Ganan los impostores') : 'Ganan los inocentes'}</h1>${motivo}${palabra}`;
        return uno
          ? dos('tv-rev tv-fin', cuerpo(P, imp[0]), `${t}${marca}`)
          : tv('tv-sala tv-fin', `<div class="tv-eran"><p>Los impostores eran</p>${caras(P, imp, [64, 74])}</div><div class="tv-txt">${t}${marca}</div>`);
      },
    };
  }
  return { crear, letra, reparto, vertical };
})();

if (typeof module !== 'undefined') module.exports = ImpostorTele;
