/*
 * Camino de reserva para las salas, cuando un móvil y la tele no consiguen hablarse directamente
 * (permisos del móvil, redes que separan a los aparatos, datos en vez de wifi…). Global: Reserva.
 *
 * Los mensajes pasan por un repetidor propio en internet (carpeta reserva/). Lo usa sala.js, que
 * siempre prueba antes el camino directo. Sin dirección no hay reserva y todo sigue como antes.
 *
 *   Reserva.activa()                        ¿hay repetidor?
 *   Reserva.conectar(destino)               conexión de un invitado, con la forma de las de PeerJS:
 *                                           on('open' | 'data' | 'close'), send(objeto), close(), open
 *   Reserva.escuchar(id, alConexion)        el anfitrión abre su sala: { abrir(), cerrar() }
 */
const Reserva = (() => {
  /* Dirección del repetidor. Aquí va vacía a propósito: la pone scripts/preparar-web.mjs al publicar, desde
     el secreto SALA_RESERVA de GitHub, para que no esté en el repositorio. Quien abra la web puede verla,
     porque el móvil la necesita; lo que protege al repetidor son sus topes. Para probar se puede definir antes globalThis.SALA_RESERVA. */
  const DIRECCION = '';
  const base = () => globalThis.SALA_RESERVA ?? DIRECCION;
  const T = { abrir: 15000, pulso: 25000, minEspera: 1000, maxEspera: 60000 };
  const SUSTITUIDA = 4408;

  function conexion(mandar, cerrar) {
    const oy = {};
    const c = {
      open: false,
      on(ev, f) { (oy[ev] ||= []).push(f); return c; },
      emitir(ev, x) { (oy[ev] || []).forEach(f => f(x)); },
      recibir(t) { let d; try { d = JSON.parse(t); } catch (e) { return; } c.emitir('data', d); },
      send(m) { if (c.open) mandar(JSON.stringify(m)); },
      close() { c.acabar(); cerrar(); },
      acabar() { if (c.acabada) return; c.acabada = true; c.open = false; c.emitir('close'); },
    };
    return c;
  }

  function conectar(destino) {
    const ws = new WebSocket(`${base()}/${destino}`);
    const c = conexion(t => ws.send(t), () => { clearTimeout(plazo); try { ws.close(); } catch (e) { /* ya cerrado */ } });
    const plazo = setTimeout(() => c.close(), T.abrir);
    ws.onmessage = ({ data }) => {
      if (c.acabada) return;
      if (c.open) { c.recibir(data); return; }
      if (data === 'ok') { clearTimeout(plazo); c.open = true; c.emitir('open'); } // está la sala
    };
    ws.onclose = () => { clearTimeout(plazo); c.acabar(); };
    return c;
  }

  /* La clave evita que otro ocupe la sala mientras está abierta; es la misma al recargar la página. */
  function clave() {
    const nueva = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), x => x.toString(36)).join('');
    try { return localStorage.getItem('sala-reserva') || (localStorage.setItem('sala-reserva', nueva()), localStorage.getItem('sala-reserva')); } catch (e) { return (clave.k ||= nueva()); }
  }

  function escuchar(id, alConexion) {
    let ws = null, n = 0, espera = null, pulso = null, parado = true;
    const moviles = new Map();
    function crear() {
      const w = ws = new WebSocket(`${base()}/${id}?k=${clave()}`);
      let vivo = true;
      const mandar = t => { if (w.readyState === 1) w.send(t); };
      const caer = codigo => {
        if (ws !== w) return;
        ws = null;
        clearInterval(pulso);
        [...moviles.values()].forEach(c => c.acabar());
        moviles.clear();
        if (codigo === SUSTITUIDA) parado = true; // la lleva otra pestaña
        if (!parado) espera = setTimeout(crear, Math.min(T.maxEspera, T.minEspera * 2 ** n++));
      };
      pulso = setInterval(() => {
        if (!vivo) { caer(); try { w.close(); } catch (e) { /* ya cerrado */ } return; }
        vivo = false;
        mandar('p');
      }, T.pulso);
      w.onmessage = ({ data }) => {
        if (ws !== w) return;
        vivo = true;
        if (data === 'ok') { n = 0; return; }
        if (data === 'P') return;
        const i = data.indexOf('|'), m = i < 0 ? data.slice(1) : data.slice(0, i);
        if (i >= 0) { moviles.get(m)?.recibir(data.slice(i + 1)); return; }
        if (data[0] === '-') { const c = moviles.get(m); moviles.delete(m); c?.acabar(); return; }
        const c = conexion(t => mandar(`${m}|${t}`), () => { if (moviles.delete(m)) mandar('-' + m); });
        c.open = true;
        moviles.set(m, c);
        alConexion(c);
      };
      w.onclose = e => caer(e.code);
    }
    const s = {
      abrir() { if (parado && base()) { parado = false; n = 0; crear(); } },
      cerrar() {
        parado = true;
        clearTimeout(espera); clearInterval(pulso);
        const w = ws;
        ws = null;
        moviles.clear();
        try { w?.close(); } catch (e) { /* ya cerrado */ }
      },
    };
    return s;
  }

  return { T, activa: () => !!base(), conectar, escuchar };
})();

if (typeof module !== 'undefined') module.exports = Reserva;
