/*
 * Efectos y música del Impostor. Global: Sonido.
 * Depende de assets/js/countdown.js (Countdown.beep) para los pitidos de reserva y de
 * sonidos/lista.js (SONIDOS_DISPONIBLES): solo se cargan los archivos que ya existen.
 *
 *   Sonido.efecto('turno')     un efecto (toque, entra, voto, turno, todos, tictac, redoble,
 *                              sello, inicio, ganan-inocentes, gana-impostor, acierta)
 *   Sonido.musica('debate')    música de fondo en bucle (sala, palabras, debate, votacion, final) o null
 *   Sonido.ajustes / Sonido.cambiar('efectos' | 'musica')   activar y silenciar por separado
 */
const Sonido = (() => {
  const DISPONIBLES = new Set(typeof SONIDOS_DISPONIBLES !== 'undefined' ? SONIDOS_DISPONIBLES : []);
  const STORE = SB.store('impostor-sonido');
  const ajustes = { efectos: true, musica: true, ...(STORE.load() || {}) };
  const MUSICA = { sala: 'musica-sala', palabras: 'musica-palabras', debate: 'musica-debate', votacion: 'musica-votacion', final: 'musica-final' };
  const b = (...a) => Countdown.beep(...a);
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

  const cache = {};
  const audio = nombre => (cache[nombre] ||= Object.assign(new Audio(`sonidos/${nombre}.mp3`), { preload: 'auto' }));

  function efecto(nombre) {
    if (!ajustes.efectos) return;
    if (VIBRA[nombre]) vib(VIBRA[nombre]);
    if (DISPONIBLES.has(nombre)) {
      const a = audio(nombre);
      try { a.currentTime = 0; a.play().catch(() => RESERVA[nombre]?.()); } catch (e) { RESERVA[nombre]?.(); }
    } else RESERVA[nombre]?.();
  }

  let actual = null, pista = null;
  function musica(nombre) {
    if (nombre === actual) return;
    actual = nombre;
    if (pista) { const p = pista; pista = null; desvanecer(p); }
    const f = MUSICA[nombre];
    if (!ajustes.musica || !f || !DISPONIBLES.has(f)) return;
    pista = new Audio(`sonidos/${f}.mp3`);
    pista.loop = true; pista.volume = 0.35;
    pista.play().catch(() => {}); // sin un toque antes, el navegador no deja: sonará en el siguiente cambio
  }
  function desvanecer(a) {
    const id = setInterval(() => { a.volume = Math.max(0, a.volume - 0.05); if (a.volume <= 0) { clearInterval(id); a.pause(); } }, 60);
  }

  function cambiar(que) {
    ajustes[que] = !ajustes[que];
    STORE.save(ajustes);
    if (que === 'musica') { const n = actual; actual = null; musica(ajustes.musica ? n : null); actual = n; }
    return ajustes[que];
  }

  return { efecto, musica, cambiar, ajustes };
})();
