/*
 * Efectos, música y voz del bingo. Global: Sonido.
 * Depende de assets/js/countdown.js (Countdown.beep) para los pitidos de reserva, de
 * sonidos/lista.js (SONIDOS_DISPONIBLES) y de voz/lista.js (VOZ_DISPONIBLES): solo se cargan los
 * archivos que ya existen.
 *
 *   Sonido.efecto('bola')       un efecto (toque, entra, motor, pinza, cae, abre, magia, bola, marca, tic, fallo, canto, linea, bingo, novale)
 *   Sonido.musica('juego')      música de fondo en bucle (sala, juego, fin) o null
 *   Sonido.decir({ id, texto }) canta una frase: voz/<id>.mp3 si está grabada, y si no, la voz
 *                               del navegador. Devuelve una promesa que se cumple al terminar.
 *   Sonido.ajustes              volumen de cada canal, de 0 (apagado) a 1: { efectos, musica, voz }
 *   Sonido.volumen('voz', .5)   cambia un volumen al momento y lo guarda
 *
 * El volumen va por Web Audio (un nodo de ganancia por canal), porque en iPhone el volumen de
 * un <audio> no se puede cambiar desde la página. Mientras habla la voz, la música baja.
 */
const Sonido = (() => {
  const DISPONIBLES = new Set(typeof SONIDOS_DISPONIBLES !== 'undefined' ? SONIDOS_DISPONIBLES : []);
  const GRABADAS = new Set(typeof VOZ_DISPONIBLES !== 'undefined' ? VOZ_DISPONIBLES : []);
  const STORE = SB.store('bingo-sonido');
  const guardado = STORE.load() || {};
  const nivel = (v, def) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : def);
  const ajustes = { efectos: nivel(guardado.efectos, 0.8), musica: nivel(guardado.musica, 0.5), voz: nivel(guardado.voz, 1) };
  /* Ganancia real: curva cuadrática (el oído percibe así el volumen). */
  const MAX = { efectos: 1, musica: 0.6, voz: 1 };
  const ganancia = que => MAX[que] * ajustes[que] ** 2;
  const MUSICA = { sala: 'musica-sala', juego: 'musica-juego', fin: 'musica-fin' };
  const b = (f, ms, v, tipo) => Countdown.beep(f, ms, v * ganancia('efectos'), tipo);
  const vib = p => navigator.vibrate?.(p);

  /* Reserva mientras no esté el archivo: pitidos cortos con Web Audio. */
  const RESERVA = {
    toque: () => b(880, 40, 0.08),
    marca: () => b(1046, 60, 0.12, 'triangle'),
    entra: () => { b(660, 70, 0.14, 'triangle'); setTimeout(() => b(990, 90, 0.14, 'triangle'), 70); },
    motor: () => { for (let i = 0; i < 6; i++) setTimeout(() => b(140, 60, 0.05, 'sawtooth'), i * 120); },
    pinza: () => b(1600, 40, 0.15, 'square'),
    cae: () => { b(200, 80, 0.2, 'sine'); setTimeout(() => b(1800, 30, 0.1), 140); },
    abre: () => b(900, 50, 0.15, 'sine'),
    magia: () => [1046, 1318, 1568, 2093].forEach((f, i) => setTimeout(() => b(f, 90, 0.12, 'triangle'), i * 60)),
    tic: () => b(1318, 60, 0.14, 'triangle'),
    fallo: () => b(160, 220, 0.18, 'sawtooth'),
    bola: () => { b(520, 60, 0.2, 'sine'); setTimeout(() => b(780, 120, 0.2, 'sine'), 60); },
    canto: () => [880, 880, 880].forEach((f, i) => setTimeout(() => b(f, 90, 0.2, 'square'), i * 140)),
    linea: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => b(f, 160, 0.2, 'triangle'), i * 110)),
    bingo: () => [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => setTimeout(() => b(f, 200, 0.22, 'triangle'), i * 120)),
    novale: () => [392, 330, 262].forEach((f, i) => setTimeout(() => b(f, 220, 0.18, 'sawtooth'), i * 170)),
  };
  const VIBRA = { bola: 25, canto: [40, 40, 40], linea: [60, 30, 60], bingo: [80, 40, 80, 40, 160] };

  /* Web Audio: se crea con el primer sonido o el primer toque y se reanuda en cada toque. */
  let ctx = null;
  const nodo = {};
  function contexto() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    for (const q of ['efectos', 'musica', 'voz']) { nodo[q] = ctx.createGain(); nodo[q].gain.value = ganancia(q); nodo[q].connect(ctx.destination); }
    DISPONIBLES.forEach(n => { if (!n.startsWith('musica-')) cargar(`sonidos/${n}.mp3`); });
    return ctx;
  }
  const despertar = () => {
    const c = contexto();
    if (c && c.state !== 'running') c.resume?.().catch(() => {});
    if (actual && !pista) arrancar(); // la música que el navegador no dejó sonar sin un toque
  };
  ['pointerdown', 'keydown', 'touchend'].forEach(t => addEventListener(t, despertar, { capture: true, passive: true }));

  const buffers = {}, cargando = {};
  function cargar(url) {
    if (!contexto()) return Promise.resolve();
    return (cargando[url] ||= fetch(url).then(r => r.arrayBuffer())
      .then(d => new Promise((ok, ko) => ctx.decodeAudioData(d, ok, ko)))
      .then(buf => { buffers[url] = buf; }).catch(() => {}));
  }
  /* Toca un buffer por un canal y avisa al terminar. */
  function tocar(url, canal) {
    const c = contexto();
    if (!c || c.state !== 'running' || !buffers[url]) return null;
    const s = c.createBufferSource();
    s.buffer = buffers[url];
    s.connect(nodo[canal]);
    s.start();
    return new Promise(ok => { s.onended = ok; });
  }

  function efecto(nombre) {
    if (ajustes.efectos <= 0) return;
    if (VIBRA[nombre]) vib(VIBRA[nombre]);
    if (!DISPONIBLES.has(nombre)) { RESERVA[nombre]?.(); return; }
    const url = `sonidos/${nombre}.mp3`;
    if (!tocar(url, 'efectos')) {
      const a = new Audio(url); a.volume = ganancia('efectos');
      a.play().catch(() => RESERVA[nombre]?.());
    }
  }

  /* ---------- Música ---------- */
  let actual = null, pista = null, hablando = 0;
  function musica(nombre) {
    if (nombre === actual) return;
    actual = nombre;
    parar();
    arrancar();
  }
  function arrancar() {
    const f = MUSICA[actual];
    if (pista || !f || !DISPONIBLES.has(f) || ajustes.musica <= 0) return;
    const a = new Audio(`sonidos/${f}.mp3`);
    a.loop = true;
    const c = contexto();
    if (c) {
      a.gan = c.createGain();
      a.gan.gain.value = hablando ? 0.25 : 1;
      c.createMediaElementSource(a).connect(a.gan);
      a.gan.connect(nodo.musica);
    } else a.volume = ganancia('musica');
    pista = a;
    a.play().catch(() => { if (pista === a) pista = null; });
  }
  function parar() {
    const a = pista;
    if (!a) return;
    pista = null;
    if (a.gan) { a.gan.gain.setTargetAtTime(0, ctx.currentTime, 0.15); setTimeout(() => a.pause(), 900); return; }
    a.pause();
  }
  /* Mientras habla la voz, la música baja. */
  function bajar(si) {
    hablando = Math.max(0, hablando + (si ? 1 : -1));
    const g = hablando ? 0.25 : 1;
    if (pista?.gan) pista.gan.gain.setTargetAtTime(g, ctx.currentTime, 0.12);
    else if (pista) pista.volume = ganancia('musica') * g;
  }

  /* ---------- Voz ---------- */
  /* La voz del navegador en español. Se prefieren las neuronales («Natural», «Online», Google). */
  const sintesis = typeof speechSynthesis !== 'undefined' ? speechSynthesis : null;
  let vozElegida = null;
  function elegirVoz() {
    const vs = sintesis?.getVoices?.() || [];
    const es = vs.filter(v => /^es(-|_|$)/i.test(v.lang));
    const nota = v => (/natural|neural|online/i.test(v.name) ? 4 : 0) + (/google/i.test(v.name) ? 3 : 0) + (/es[-_]ES/i.test(v.lang) ? 2 : 0) + (v.localService ? 0 : 1);
    vozElegida = es.sort((a, b) => nota(b) - nota(a))[0] || null;
  }
  if (sintesis) { elegirVoz(); sintesis.addEventListener?.('voiceschanged', elegirVoz); }

  /* Dice los trozos seguidos, cada uno con su velocidad y su tono (la voz del navegador no
     entiende SSML: así se le da expresividad). */
  function porNavegador(partes) {
    if (!sintesis || typeof SpeechSynthesisUtterance === 'undefined' || !partes.length) return Promise.resolve();
    return new Promise(ok => {
      const largo = partes.reduce((n, p) => n + p.texto.length, 0);
      // Si el navegador no avisa del final (pasa), no se queda colgado.
      const plazo = setTimeout(ok, 1500 + largo * 110 + partes.length * 300);
      sintesis.cancel();
      partes.forEach((p, i) => {
        const u = new SpeechSynthesisUtterance(p.texto.replace(/…/g, '...'));
        u.lang = vozElegida?.lang || 'es-ES';
        if (vozElegida) u.voice = vozElegida;
        u.rate = 0.98 * (p.velocidad ?? 1); u.pitch = Math.min(2, 1.05 * (p.tono ?? 1)); u.volume = Math.min(1, ganancia('voz'));
        if (i === partes.length - 1) u.onend = u.onerror = () => { clearTimeout(plazo); ok(); };
        sintesis.speak(u);
      });
    });
  }

  /* Precarga las frases grabadas de una vez (para que la bola y su voz salgan juntas). */
  const precargar = ids => ids.forEach(id => { if (GRABADAS.has(id)) cargar(`voz/${id}.mp3`); });

  /* `partes` (opcional): [{ texto, velocidad, tono }]. Si no hay audio grabado, se dice así. */
  async function decir({ id, texto, partes }) {
    if (ajustes.voz <= 0) return;
    bajar(true);
    try {
      if (id && GRABADAS.has(id)) {
        const url = `voz/${id}.mp3`;
        await cargar(url);
        const p = tocar(url, 'voz');
        if (p) { await p; return; }
      }
      await porNavegador(partes?.length ? partes : [{ texto, tono: /¡/.test(texto) ? 1.12 : 1 }]);
    } finally { bajar(false); }
  }
  const callar = () => sintesis?.cancel();

  function volumen(que, v) {
    ajustes[que] = Math.min(1, Math.max(0, v));
    STORE.save(ajustes);
    if (nodo[que]) nodo[que].gain.setTargetAtTime(ganancia(que), ctx.currentTime, 0.03);
    if (que === 'musica') {
      if (ajustes.musica <= 0) parar();
      else if (pista && !pista.gan) pista.volume = ganancia('musica');
      else arrancar();
    }
    return ajustes[que];
  }

  return { efecto, musica, decir, callar, precargar, volumen, ajustes, vozNavegador: () => vozElegida?.name || null };
})();
