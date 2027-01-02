/*
 * Efectos y música del Impostor. Global: Sonido.
 * Depende de assets/js/countdown.js (Countdown.beep) para los pitidos de reserva y de
 * sonidos/lista.js (SONIDOS_DISPONIBLES): solo se cargan los archivos que ya existen. La música, con
 * assets/js/musica-fondo.js.
 *
 *   Sonido.efecto('turno')     un efecto (toque, entra, voto, turno, todos, tictac, redoble,
 *                              sello, inicio, ganan-inocentes, gana-impostor, acierta)
 *   Sonido.musica('debate')    música de fondo en bucle (sala, palabras, debate, votacion, final) o null
 *   Sonido.ajustes             volumen de cada canal, de 0 (apagado) a 1: { efectos, musica }
 *   Sonido.volumen('musica', .5)   cambia un volumen al momento y lo guarda
 *
 * El volumen va por Web Audio (un nodo de ganancia por canal), porque en iPhone el volumen de
 * un <audio> no se puede cambiar desde la página. Sin Web Audio se usa audio.volume.
 */
const Sonido = (() => {
  const DISPONIBLES = new Set(typeof SONIDOS_DISPONIBLES !== 'undefined' ? SONIDOS_DISPONIBLES : []);
  const STORE = SB.store('impostor-sonido');
  const guardado = STORE.load() || {};
  // Antes se guardaba encendido o apagado (true/false); ahora un volumen de 0 a 1.
  const nivel = (v, def) => v === true ? def : v === false ? 0 : Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : def;
  const ajustes = { efectos: nivel(guardado.efectos, 0.9), musica: nivel(guardado.musica, 0.7) };
  /* Ganancia real: curva cuadrática (el oído percibe así el volumen). La música va más baja que
     los efectos para no tapar a la gente. */
  const MAX = { efectos: 1, musica: 0.65 };
  const ganancia = que => MAX[que] * ajustes[que] ** 2;
  const MUSICA = { sala: 'musica-sala', palabras: 'musica-palabras', debate: 'musica-debate', votacion: 'musica-votacion', final: 'musica-final' };
  const b = (f, ms, v, tipo) => Countdown.beep(f, ms, v * ganancia('efectos'), tipo);
  const vib = p => navigator.vibrate?.(p);

  /* Reserva mientras no esté el archivo: pitidos cortos con Web Audio. */
  const RESERVA = {
    toque: () => b(880, 40, 0.08),
    entra: () => { b(660, 70, 0.14, 'triangle'); setTimeout(() => b(990, 90, 0.14, 'triangle'), 70); },
    voto: () => b(740, 80, 0.16, 'triangle'),
    turno: () => { b(587, 110, 0.2, 'triangle'); setTimeout(() => b(880, 160, 0.2, 'triangle'), 120); },
    todos: () => [523, 659, 784].forEach((f, i) => setTimeout(() => b(f, 150, 0.2, 'triangle'), i * 110)),
    tictac: () => b(1200, 35, 0.12, 'square'),
    redoble: () => { for (let i = 0; i < 18; i++) setTimeout(() => b(150 + (i % 2) * 20, 45, 0.05 + i * 0.008, 'square'), i * 60); },
    sello: () => { b(90, 220, 0.4, 'square'); b(60, 300, 0.3, 'sine'); },
    inicio: () => [392, 466, 587].forEach((f, i) => setTimeout(() => b(f, 180, 0.18, 'sawtooth'), i * 150)),
    'ganan-inocentes': () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => b(f, 200, 0.2, 'triangle'), i * 130)),
    'gana-impostor': () => [622, 523, 466, 349].forEach((f, i) => setTimeout(() => b(f, 220, 0.2, 'sawtooth'), i * 150)),
    acierta: () => [784, 988, 1318].forEach((f, i) => setTimeout(() => b(f, 120, 0.18, 'sine'), i * 80)),
  };

  /* Vibración que acompaña a algunos efectos, suene el archivo o el pitido. */
  const VIBRA = { voto: 30, turno: 40, sello: [60, 30, 90] };

  /* Web Audio: se crea con el primer sonido o el primer toque y se reanuda en cada toque. */
  let ctx = null;
  const nodo = {};
  function contexto() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC({ latencyHint: 'playback' }); // más margen para que el sonido no se corte si el aparato va justo
    for (const q of ['efectos', 'musica']) { nodo[q] = ctx.createGain(); nodo[q].gain.value = ganancia(q); nodo[q].connect(ctx.destination); }
    DISPONIBLES.forEach(n => { if (!n.startsWith('musica-')) cargar(n); });
    return ctx;
  }
  const despertar = () => {
    const c = contexto();
    if (c && c.state !== 'running') c.resume?.().catch(() => {});
    if (actual && !fondo.suena()) arrancar(); // la música que el navegador no dejó sonar sin un toque
  };
  ['pointerdown', 'keydown', 'touchend'].forEach(t => addEventListener(t, despertar, { capture: true, passive: true }));

  const buffers = {}, cargando = {};
  function cargar(nombre) {
    return (cargando[nombre] ||= fetch(`sonidos/${nombre}.mp3`).then(r => r.arrayBuffer())
      .then(d => new Promise((ok, ko) => ctx.decodeAudioData(d, ok, ko)))
      .then(buf => { buffers[nombre] = buf; }).catch(() => {}));
  }

  const html = {};
  function porHtml(nombre) {
    const a = (html[nombre] ||= Object.assign(new Audio(`sonidos/${nombre}.mp3`), { preload: 'auto' }));
    a.volume = ganancia('efectos');
    try { a.currentTime = 0; a.play().catch(() => RESERVA[nombre]?.()); } catch (e) { RESERVA[nombre]?.(); }
  }

  /* Efectos largos (redoble, sello, inicio, finales): mientras suenan, la música baja casi del
     todo y una música nueva espera a que terminen, para que no se pisen. */
  const LARGOS = new Set(['redoble', 'sello', 'inicio', 'ganan-inocentes', 'gana-impostor', 'acierta']);
  let calladoHasta = 0, volver = null;
  function callar(seg) {
    calladoHasta = Math.max(calladoHasta, Date.now() + seg * 1000);
    fondo.nivel(0.12, 0.05);
    clearTimeout(volver);
    volver = setTimeout(() => {
      fondo.nivel(1, 0.25);
      if (actual && !fondo.suena()) arrancar();
    }, calladoHasta - Date.now());
  }

  function efecto(nombre) {
    if (LARGOS.has(nombre) && ajustes.efectos > 0) callar(buffers[nombre]?.duration ?? 2.5);
    if (ajustes.efectos <= 0) return;
    if (VIBRA[nombre]) vib(VIBRA[nombre]);
    if (!DISPONIBLES.has(nombre)) { RESERVA[nombre]?.(); return; }
    const c = contexto();
    if (c && c.state === 'running' && buffers[nombre]) {
      const s = c.createBufferSource();
      s.buffer = buffers[nombre];
      s.connect(nodo.efectos);
      s.start();
    } else porHtml(nombre); // aún sin decodificar: el archivo tal cual
  }

  const fondo = SB.musicaFondo({ url: n => `sonidos/${n}.mp3`, contexto, salida: () => nodo.musica, volumen: () => ganancia('musica') });
  let actual = null;
  function musica(nombre) {
    if (nombre === actual) return;
    actual = nombre;
    fondo.quitar();
    arrancar();
  }
  function arrancar() {
    const f = MUSICA[actual];
    if (fondo.suena() || !f || !DISPONIBLES.has(f) || ajustes.musica <= 0) return;
    if (Date.now() < calladoHasta) return; // la arranca callar() al terminar el efecto
    fondo.poner(f);
  }

  function volumen(que, v) {
    ajustes[que] = Math.min(1, Math.max(0, v));
    STORE.save(ajustes);
    if (nodo[que]) nodo[que].gain.setTargetAtTime(ganancia(que), ctx.currentTime, 0.03);
    if (que === 'musica') {
      if (ajustes.musica <= 0) fondo.quitar();
      else { if (!ctx) fondo.nivel(1, 0); arrancar(); }
    }
    return ajustes[que];
  }

  return { efecto, musica, volumen, ajustes };
})();
