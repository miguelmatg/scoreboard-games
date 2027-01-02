/*
 * Sala para jugar con varios móviles, sin servidor propio. Global: Sala.
 *
 * Usa PeerJS (assets/vendor/peerjs.min.js) y su servidor público solo para presentarse; después
 * los móviles hablan directamente por WebRTC. Es la misma idea que games-boards:
 *
 *   - Quien crea la partida (el anfitrión) abre una sala con un código de 6 letras y números
 *     (sin vocales ni caracteres que se confundan) y lo enseña con un QR.
 *   - Cada móvil invitado tiene un id fijo (localStorage) y, al entrar, manda `hola` con él: si
 *     se le cae la conexión o recarga, vuelve a entrar solo y el anfitrión lo reconoce.
 *   - Latidos cada 3 s en los dos sentidos; tras 20 s sin oír al otro, se da por ido y el
 *     invitado reintenta con esperas cada vez más largas.
 *   - El anfitrión manda: los invitados solo piden cosas y él decide.
 *
 * Una pantalla de ayuda funciona al revés para conectarse: abre su propia sala con su código y
 * es el anfitrión quien se conecta a ella (`conectarA`). Una vez abierta la conexión, se
 * presenta con `hola` como cualquier invitado.
 *
 * Mensajes de la sala: hola, latido, fuera (ese móvil ha entrado desde otra pestaña), adios
 * (el anfitrión lo saca; con `motivo: 'todos'` si ha vaciado la sala). Los del juego van dentro de { t: 'juego', m }.
 *
 * Si el camino directo no se abre en unos segundos, el invitado lo intenta a la vez por un repetidor en
 * internet (reserva.js), y se queda con el primero que funcione. Lo mismo el anfitrión con la pantalla.
 *
 * El transporte se inyecta (por defecto, PeerJS) para poder probarlo en Node sin red:
 *   transporte(id | null) → objeto con la forma de un Peer de PeerJS. La reserva también.
 */
const Sala = (() => {
  const RESERVA = typeof Reserva !== 'undefined' ? Reserva : typeof require !== 'undefined' ? require('./reserva.js') : null;
  const LETRAS = 'BCDFGHJKMNPQRSTVWXZ23456789', LARGO = 6;
  /* sinLatido: con la pantalla apagada o la pestaña en segundo plano, el navegador retrasa los
     temporizadores; 20 s dan margen antes de dar a alguien por ido. abrir: lo que se espera a
     que se abra una conexión (en redes lentas, WebRTC puede tardar). avisar: a partir de ahí ya se
     cuenta qué probar, aunque se siga esperando. reserva: lo que se le da al camino directo antes de
     probar también por el repetidor. */
  const TIEMPOS = { latido: 3000, sinLatido: 20000, ocupada: 4000, reserva: 4000, avisar: 10000, abrir: 20000, maxEspera: 10000 };

  function nuevoCodigo() {
    const n = new Uint32Array(LARGO);
    if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(n);
    else for (let i = 0; i < LARGO; i++) n[i] = Math.floor(Math.random() * 2 ** 32);
    return Array.from(n, x => LETRAS[x % LETRAS.length]).join('');
  }
  /* ' bc4 df9 ' → 'BC4DF9', o '' si no es un código válido. */
  function limpiarCodigo(v) {
    const c = String(v ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    return c.length === LARGO && [...c].every(x => LETRAS.includes(x)) ? c : '';
  }
  /* Código que lleva una dirección (…?sala=BCDF23 → 'BCDF23'), o ''. */
  function codigoDeUrl(texto, param) {
    try { return limpiarCodigo(new URL(texto).searchParams.get(param)); } catch (e) { return ''; }
  }

  /* Servidor de PeerJS: el público por defecto. Para probar sin internet se puede definir antes
     globalThis.SALA_PEER = { host: 'localhost', port: 9000, path: '/', secure: false }. */
  const peerjs = id => { const o = { debug: 0, ...globalThis.SALA_PEER }; return id ? new Peer(id, o) : new Peer(o); };
  const mandar = (conn, m) => { if (conn && conn.open) try { conn.send(m); } catch (e) { /* se cerró */ } };
  const nada = () => {};
  const SIN_SERVIDOR = ['network', 'server-error', 'socket-error', 'socket-closed'];

  /* Si se corta con el servidor de presentarse, vuelve a él con esperas cada vez más largas: sin
     ellas se intenta decenas de veces por segundo. Las conversaciones ya abiertas no pasan por él
     y siguen igual; solo hace falta para las nuevas. */
  function seguirEnServidor(peer, T, parado) {
    let n = 0, espera = null;
    peer.on('open', () => { n = 0; });
    peer.on('disconnected', () => {
      if (parado() || peer.destroyed) return;
      clearTimeout(espera);
      espera = setTimeout(() => {
        if (!parado() && !peer.destroyed && peer.disconnected) try { peer.reconnect(); } catch (e) { /* ya está en ello */ }
      }, Math.min(T.maxEspera, 500 * 2 ** n++));
    });
  }

  /* Intentos por el repetidor, de uno en uno y cada vez más espaciados para no gastar su cupo. */
  function suplente(reserva, destino, alAbrir, alFallar = nada) {
    let c = null, n = 0, desde = 0;
    return {
      probar() {
        if (!reserva?.activa() || c || Date.now() < desde) return;
        desde = Date.now() + Math.min(30000, 500 * 2 ** n++);
        const esta = c = reserva.conectar(destino);
        esta.on('open', () => { if (c !== esta) return; c = null; n = desde = 0; alAbrir(esta); });
        esta.on('close', () => { if (c === esta) { c = null; alFallar(); } });
      },
      enMarcha: () => !!c,
      soltar() { const x = c; c = null; x?.close(); },
    };
  }

  /*
   * Por qué no se entra y qué puede hacer la persona: { titulo, pasos } o null.
   *   'sin-paso'      la sala existe, pero este móvil y ella no consiguen hablarse. Van directos por la
   *                   wifi, así que suele ser un permiso o una red que separa a los aparatos.
   *   'sin-servidor'  ni siquiera se llega al servidor que los presenta.
   * Desde Android 17 un navegador no ve la red local sin el permiso «Dispositivos cercanos», y ni lo
   * pide ni avisa: https://developer.android.com/privacy-and-security/local-network-permission
   */
  const nav = globalThis.navigator;
  let android = /Android/.test(nav?.userAgent || '') ? 1 : 0; // 1: no se sabe cuál
  // Chrome dice «Android 10» en todos los móviles; la versión de verdad hay que pedírsela.
  if (android) nav.userAgentData?.getHighEntropyValues?.(['platformVersion']).then(v => { android = parseInt(v.platformVersion, 10) || 1; }).catch(nada);
  const iOS = /iPhone|iPad/.test(nav?.userAgent || ''), safari = iOS && !/CriOS|FxiOS|EdgiOS|GSA/.test(nav.userAgent);
  function ayuda(estado) {
    if (estado === 'sin-servidor') return { titulo: 'No llego a internet', pasos: ['Comprueba que el móvil tiene conexión.', 'Si usas VPN o un bloqueador de anuncios, apágalo un momento.'] };
    if (estado !== 'sin-paso') return null;
    return {
      titulo: 'No puedo conectar con la partida',
      pasos: [
        ...(android === 1 || android >= 17 ? ['En los ajustes de Android, entra en Aplicaciones, Chrome (o tu navegador), Permisos, Dispositivos cercanos y elige Permitir. Luego cierra el navegador del todo y vuelve a entrar.'] : []),
        ...(iOS && !safari ? ['En los ajustes del iPhone, entra en Privacidad y seguridad, Red local y activa tu navegador. O abre el juego con Safari.'] : []),
        'Pon el móvil en la misma wifi que la partida, sin VPN y que no sea la de invitados.',
        'Si sigue igual, prueba con otro navegador.',
      ],
    };
  }
  /* Lo mismo como HTML, para ponerlo en la página (solo lleva textos de aquí). */
  function ayudaHtml(estado) {
    const a = ayuda(estado);
    return a ? `<p>Sigo intentándolo. Mientras, prueba esto:</p><ol class="sala-ayuda">${a.pasos.map(p => `<li>${p}</li>`).join('')}</ol>` : '';
  }

  /* Abre un Peer con id fijo y lo reintenta si ese id aún está ocupado (la misma página recién
     recargada o abierta en otra pestaña). */
  function abrirFijo(id, transporte, reserva, T, { alAbrir, alConexion, alEstado }) {
    let peer = null, ocupada = 0, cerrado = false, espera = null;
    // También por el repetidor, salvo que la sala la tenga otra pestaña.
    const porReserva = reserva?.activa() ? reserva.escuchar(id, alConexion) : null;
    const crear = () => {
      if (cerrado) return;
      const p = (peer = transporte(id));
      p.on('open', () => { ocupada = 0; porReserva?.abrir(); alEstado('lista'); alAbrir?.(); });
      p.on('connection', conn => {
        // Si el camino directo no se abre, quien llama lo suelta y prueba otra vez, pero aquí no llega ningún aviso:
        // sin esto se queda una conexión a medias por cada intento, para siempre.
        const plazo = setTimeout(() => { if (!conn.open) try { conn.close(); } catch (e) { /* nada */ } }, T.abrir * 1.5);
        conn.on('open', () => clearTimeout(plazo));
        alConexion(conn);
      });
      p.on('disconnected', () => { if (!cerrado && !p.destroyed) { porReserva?.abrir(); alEstado('sin-servidor'); } });
      seguirEnServidor(p, T, () => cerrado);
      p.on('error', e => {
        if (e?.type === 'unavailable-id') {
          try { p.destroy(); } catch (x) { /* ya cerrado */ }
          porReserva?.cerrar();
          alEstado('ocupada', ++ocupada);
          espera = setTimeout(crear, T.ocupada);
        } else if (e?.type !== 'peer-unavailable') alEstado('error', e?.type);
      });
    };
    crear();
    return {
      peer: () => peer,
      cerrar() { cerrado = true; clearTimeout(espera); porReserva?.cerrar(); try { peer?.destroy(); } catch (e) { /* ya cerrado */ } },
    };
  }

  /*
   * Anfitrión. `id`: id completo de su sala en el servidor. Avisa con:
   *   alHola(cliente, hola)   un móvil entra o vuelve (cliente = { id, hola, destino? })
   *   alMensaje(cliente, m)   mensaje del juego
   *   alSalir(cliente)        se ha ido (se cerró o dejó de latir)
   *   alEstado(estado, n)     'lista' | 'ocupada' | 'sin-servidor' | 'error'
   */
  function anfitrion({ id, transporte = peerjs, reserva = RESERVA, tiempos, alHola = nada, alMensaje = nada, alSalir = nada, alEstado = nada }) {
    const T = { ...TIEMPOS, ...tiempos };
    const clientes = new Map(), salientes = new Map();
    let cerrado = false;

    function atender(conn, destino) {
      let c = null;
      conn.on('data', d => {
        if (cerrado || !d || typeof d !== 'object') return;
        if (c) c.visto = Date.now();
        if (d.t === 'hola') { c = hola(conn, d, destino) || c; return; }
        if (!c || clientes.get(c.id)?.conn !== conn) return; // pestaña sustituida por otra
        if (d.t === 'juego') alMensaje(c, d.m);
      });
      const cerrar = () => { if (cerrado) return; if (c && clientes.get(c.id)?.conn === conn) salir(c); else if (!c && destino) reintentar(destino); };
      conn.on('close', cerrar);
      conn.on('error', cerrar);
    }

    function hola(conn, m, destino) {
      const idc = String(m.id || '').slice(0, 40);
      if (!idc) return null;
      let c = clientes.get(idc);
      if (c && c.conn !== conn) {
        const vieja = c.conn;
        mandar(vieja, { t: 'fuera' });
        setTimeout(() => { try { vieja.close(); } catch (e) { /* ya cerrada */ } }, 1500);
      }
      if (!c) c = { id: idc };
      Object.assign(c, { conn, visto: Date.now(), hola: m, destino: destino || c.destino });
      clientes.set(idc, c);
      alHola(c, m);
      return c;
    }

    function salir(c) {
      clientes.delete(c.id);
      try { c.conn.close(); } catch (e) { /* ya cerrada */ }
      alSalir(c);
      if (c.destino) reintentar(c.destino);
    }

    const sala = abrirFijo(id, transporte, reserva, T, { alConexion: conn => atender(conn), alEstado, alAbrir: () => salientes.forEach((s, d) => { if (!s.conn) intentar(d); }) });

    /* Conexiones que abre el anfitrión hacia una pantalla de ayuda; se reintentan solas. */
    function intentar(destino) {
      const s = salientes.get(destino), peer = sala.peer();
      if (!s || cerrado || s.conn?.open) return;
      clearTimeout(s.espera);
      if (s.directo === false) s.suplente.probar();
      else if (!s.turno) s.turno = setTimeout(() => { s.turno = null; if (!s.conn?.open && salientes.get(destino) === s) s.suplente.probar(); }, T.reserva);
      if (!peer || !peer.open) { s.espera = setTimeout(() => intentar(destino), 1000); return; }
      const conn = peer.connect(destino, { reliable: true });
      s.conn = conn;
      const plazo = setTimeout(() => { if (!conn.open) { try { conn.close(); } catch (e) { /* nada */ } if (s.conn === conn) { s.conn = null; reintentar(destino); } } }, T.abrir);
      conn.on('open', () => {
        clearTimeout(plazo);
        if (s.conn !== conn) { conn.close(); return; } // ya se ha entrado por el repetidor
        s.suplente.soltar(); s.directo = true;
        s.intentos = 0; atender(conn, destino);
      });
      conn.on('error', () => { clearTimeout(plazo); if (s.conn === conn && !conn.open) { s.conn = null; reintentar(destino); } });
    }
    function porRepetidor(destino, conn) {
      const s = salientes.get(destino);
      if (!s || cerrado || s.conn?.open) { conn.close(); return; }
      const directa = s.conn;
      s.conn = conn; s.directo = false; s.intentos = 0;
      clearTimeout(s.espera);
      try { directa?.close(); } catch (e) { /* no llegó a abrirse */ }
      atender(conn, destino);
    }
    function reintentar(destino) {
      const s = salientes.get(destino);
      if (!s || cerrado) return;
      s.conn = null;
      clearTimeout(s.espera);
      s.espera = setTimeout(() => intentar(destino), Math.min(T.maxEspera, 500 * 2 ** s.intentos++));
    }

    const olvidar = s => { clearTimeout(s.espera); clearTimeout(s.turno); s.suplente.soltar(); };

    const latido = setInterval(() => {
      const ahora = Date.now();
      for (const c of [...clientes.values()]) {
        if (ahora - c.visto > T.sinLatido) salir(c);
        else mandar(c.conn, { t: 'latido' });
      }
    }, T.latido);

    return {
      clientes: () => [...clientes.values()],
      enviar(idc, m) { mandar(clientes.get(idc)?.conn, { t: 'juego', m }); },
      aTodos(m) { clientes.forEach(c => mandar(c.conn, { t: 'juego', m })); },
      /* Lo saca de la sala: no vuelve a entrar solo. */
      expulsar(idc) {
        const c = clientes.get(idc);
        if (!c) return;
        mandar(c.conn, { t: 'adios' });
        clientes.delete(idc);
        if (c.destino) { const s = salientes.get(c.destino); if (s) olvidar(s); salientes.delete(c.destino); }
        setTimeout(() => { try { c.conn.close(); } catch (e) { /* ya cerrada */ } }, 300);
        alSalir(c);
      },
      conectarA(destino) { if (!salientes.has(destino)) { salientes.set(destino, { conn: null, intentos: 0, suplente: suplente(reserva, destino, c => porRepetidor(destino, c)) }); intentar(destino); } },
      soltar(destino) {
        const s = salientes.get(destino);
        if (!s) return;
        salientes.delete(destino);
        olvidar(s);
        const c = [...clientes.values()].find(x => x.destino === destino);
        if (c) { mandar(c.conn, { t: 'adios' }); clientes.delete(c.id); alSalir(c); }
        setTimeout(() => { try { s.conn?.close(); } catch (e) { /* ya cerrada */ } }, 300);
      },
      /* Vacía la sala y la cierra: avisa a todos los móviles y espera un poco a que les llegue. Para
         seguir se abre otra con un código nuevo: así tampoco vuelve solo el que estaba apagado y no
         se ha enterado. A la pantalla de ayuda no la echa: la sala nueva se conecta otra vez a ella. */
      despedir() {
        clientes.forEach(c => { if (!c.destino) mandar(c.conn, { t: 'adios', motivo: 'todos' }); });
        cerrado = true;
        clearInterval(latido);
        setTimeout(this.cerrar, 500);
      },
      cerrar() {
        cerrado = true;
        clearInterval(latido);
        salientes.forEach(olvidar);
        clientes.forEach(c => { try { c.conn.close(); } catch (e) { /* nada */ } });
        clientes.clear(); salientes.clear();
        sala.cerrar();
      },
    };
  }

  /* Parte común de invitado y pantalla: una conexión con el anfitrión que se presenta y late. */
  function enlace({ id, hola, alMensaje, alEstado, T, alCaer }) {
    let conn = null, oido = 0, fuera = false;
    const usar = c => {
      if (conn && conn !== c) { try { conn.close(); } catch (e) { /* nada */ } }
      conn = c; oido = Date.now(); fuera = false;
      mandar(c, { t: 'hola', id, ...hola() });
      alEstado('conectado');
    };
    const escuchar = c => {
      c.on('data', d => {
        if (c !== conn || !d || typeof d !== 'object') return;
        oido = Date.now();
        if (d.t === 'fuera') { fuera = true; conn = null; alEstado('fuera'); try { c.close(); } catch (e) { /* nada */ } }
        else if (d.t === 'adios') { fuera = true; conn = null; alEstado('expulsado', d.motivo); try { c.close(); } catch (e) { /* nada */ } }
        else if (d.t === 'juego') alMensaje(d.m);
      });
      const caer = () => { if (c === conn) { conn = null; if (!fuera) alCaer(); } };
      c.on('close', caer);
      c.on('error', caer);
    };
    const latido = setInterval(() => {
      if (!conn) return;
      if (Date.now() - oido > T.sinLatido) { const c = conn; conn = null; try { c.close(); } catch (e) { /* nada */ } if (!fuera) alCaer(); return; }
      mandar(conn, { t: 'latido' });
    }, T.latido);
    return {
      usar, escuchar,
      conectado: () => !!conn?.open,
      fuera: () => fuera,
      enviar: m => mandar(conn, { t: 'juego', m }),
      presentarse: () => conn && mandar(conn, { t: 'hola', id, ...hola() }),
      parar() { clearInterval(latido); fuera = true; try { conn?.close(); } catch (e) { /* nada */ } conn = null; },
    };
  }

  /*
   * Invitado: se conecta a la sala `destino` y se presenta con { id, ...hola() }.
   * alEstado: 'conectando' | 'conectado' | 'sin-anfitrion' (no hay sala con ese código) |
   * 'sin-paso' | 'sin-servidor' (ver ayuda()) | 'fuera' | 'expulsado' (con el motivo:
   * 'todos' si se ha vaciado la sala)
   */
  function invitado({ destino, id, hola = () => ({}), transporte = peerjs, reserva = RESERVA, tiempos, alMensaje = nada, alEstado = nada }) {
    const T = { ...TIEMPOS, ...tiempos };
    let peer = null, intentos = 0, espera = null, plazo = null, aviso = null, parado = false; // plazo y aviso: los del intento en marcha
    let directa = null, porReserva = false, turno = null, callado = null, fallo = false; // callado: el aviso que espera a ver qué pasa con el repetidor
    const e = enlace({ id, hola, alMensaje, alEstado, T, alCaer: () => reintentar('conectando') });
    const s = suplente(reserva, destino, c => {
      if (parado || e.fuera() || e.conectado()) { c.close(); return; }
      entrar(c);
      porReserva = true;
      const d = directa;
      directa = null;
      try { d?.close(); } catch (x) { /* no llegó a abrirse */ }
    }, () => { fallo = true; if (callado && !e.conectado() && !parado) alEstado(callado); callado = null; });
    function entrar(c) {
      clearTimeout(espera); clearTimeout(plazo); clearTimeout(aviso); clearTimeout(turno);
      turno = callado = null; intentos = 0; fallo = false;
      e.escuchar(c); e.usar(c);
    }
    /* No se dice que algo va mal mientras el repetidor aún puede arreglarlo. */
    function avisar(estado) {
      if (!fallo && s.enMarcha() && (estado === 'sin-paso' || estado === 'sin-servidor')) callado = estado;
      else alEstado(estado);
    }
    function crearPeer() {
      peer = transporte(null);
      peer.on('open', conectar);
      seguirEnServidor(peer, T, () => parado);
      // Si ya se habla con el anfitrión, un fallo del servidor no es motivo para volver a entrar.
      peer.on('error', x => { if (!e.conectado()) reintentar(x?.type === 'peer-unavailable' ? 'sin-anfitrion' : SIN_SERVIDOR.includes(x?.type) ? 'sin-servidor' : 'conectando'); });
    }
    function conectar() {
      if (parado || e.fuera() || e.conectado()) return; // 'open' también salta al volver al servidor
      clearTimeout(espera); clearTimeout(plazo); clearTimeout(aviso);
      if (porReserva) s.probar(); // la última vez fue por ahí: no hace falta esperar
      else turno ||= setTimeout(() => { turno = null; if (!parado && !e.conectado() && !e.fuera()) s.probar(); }, T.reserva);
      if (!peer || peer.destroyed) { crearPeer(); return; }
      if (!peer.open) { espera = setTimeout(conectar, 1000); return; }
      const c = directa = peer.connect(destino, { reliable: true });
      aviso = setTimeout(() => { if (!c.open && !e.conectado()) avisar('sin-paso'); }, T.avisar);
      const este = plazo = setTimeout(() => { if (!c.open) { try { c.close(); } catch (x) { /* nada */ } reintentar('sin-paso'); } }, T.abrir);
      c.on('open', () => {
        clearTimeout(este);
        if (parado || e.conectado()) { c.close(); return; } // ya se ha entrado por el repetidor
        s.soltar(); porReserva = false;
        entrar(c);
      });
      // La red no deja pasar: PeerJS lo dice aquí y no avisa de nada más, así que hay que reintentarlo.
      c.on('error', () => { if (este === plazo && !c.open && !e.conectado()) reintentar('sin-paso'); });
    }
    function reintentar(estado) {
      if (parado || e.fuera()) return;
      if (estado === 'sin-paso' || estado === 'sin-servidor') s.probar();
      avisar(estado);
      clearTimeout(espera); clearTimeout(plazo); clearTimeout(aviso);
      espera = setTimeout(conectar, Math.min(T.maxEspera, 500 * 2 ** intentos++));
    }
    alEstado('conectando');
    turno = setTimeout(() => { turno = null; if (!parado && !e.conectado()) s.probar(); }, T.reserva);
    crearPeer();
    return {
      enviar: e.enviar, conectado: e.conectado, presentarse: e.presentarse,
      cerrar() { parado = true; clearTimeout(espera); clearTimeout(plazo); clearTimeout(aviso); clearTimeout(turno); s.soltar(); e.parar(); try { peer?.destroy(); } catch (x) { /* nada */ } },
    };
  }

  /*
   * Pantalla de ayuda: abre su sala `id` y espera a que el anfitrión se conecte a ella.
   * alEstado: 'lista' (esperando) | 'conectado' | 'esperando' (se fue el anfitrión) | 'ocupada' | 'expulsado'
   */
  function pantalla({ id, idDispositivo, hola = () => ({}), transporte = peerjs, reserva = RESERVA, tiempos, alMensaje = nada, alEstado = nada }) {
    const T = { ...TIEMPOS, ...tiempos };
    const e = enlace({ id: idDispositivo, hola, alMensaje, alEstado, T, alCaer: () => alEstado('esperando') });
    const sala = abrirFijo(id, transporte, reserva, T, {
      alEstado,
      alConexion: conn => {
        e.escuchar(conn);
        const abrir = () => e.usar(conn);
        if (conn.open) abrir(); else conn.on('open', abrir);
      },
    });
    return { enviar: e.enviar, conectado: e.conectado, cerrar() { e.parar(); sala.cerrar(); } };
  }

  return { ayuda, ayudaHtml, LETRAS, LARGO, TIEMPOS, nuevoCodigo, limpiarCodigo, codigoDeUrl, anfitrion, invitado, pantalla };
})();

if (typeof module !== 'undefined') module.exports = Sala;
