/*
 * Cuenta atrás a pantalla completa con sonidos, reutilizable por cualquier juego.
 * Necesita assets/css/countdown.css. Global: Countdown.
 *
 *   Countdown.start({
 *     seconds: 3,               // duración de la cuenta atrás
 *     delay: 1500,              // espera antes de empezar (ms), para coger las cartas
 *     ready: 'Preparados…',     // texto durante la espera
 *     go: '¡Mirad las cartas!', // texto mientras cuenta
 *     end: '¡Tiempo!',          // texto al acabar
 *     endSub: 'Cartas boca abajo',
 *     color: '#d7261e',         // opcional; si no, usa --cd-bg o --accent del tema
 *   }).then(completed => …)     // true si llegó a cero, false si se canceló tocando la pantalla
 */
const Countdown = (() => {
  let audio = null;

  /* Pitido corto. El AudioContext se crea en el primer toque, como exigen los navegadores. */
  function beep(freq, ms, vol = 0.25, type = 'sine') {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
      const t = audio.currentTime, o = audio.createOscillator(), g = audio.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
      o.connect(g).connect(audio.destination);
      o.start(t); o.stop(t + ms / 1000 + 0.05);
    } catch (e) {}
  }
  const vibrate = p => navigator.vibrate?.(p);

  const SOUND = {
    ready: () => { beep(520, 90, 0.15); },
    go: () => { beep(1046, 180, 0.3, 'triangle'); vibrate(60); },
    tick: () => { beep(784, 110, 0.22); vibrate(25); },
    end: () => { beep(392, 650, 0.35, 'square'); setTimeout(() => beep(262, 700, 0.3, 'square'), 180); vibrate([120, 60, 220]); },
  };

  const ALARM = '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="18" r="11" fill="none" stroke="currentColor" stroke-width="3"/><path d="M16 12v6l4 3M5 7l4-3M27 7l-4-3" stroke="currentColor" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function start(opts = {}) {
    const o = { seconds: 3, delay: 1500, ready: 'Preparados…', go: '¡Ya!', end: '¡Tiempo!', endSub: '', color: null, ...opts };
    const el = document.createElement('div');
    el.className = 'cd';
    el.setAttribute('role', 'alert');
    if (o.color) el.style.setProperty('--c', o.color);
    el.style.setProperty('--sec', o.seconds);
    document.body.appendChild(el);

    const timers = [];
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));
    const show = (cls, big, txt, sub = '') => {
      el.dataset.phase = cls;
      el.innerHTML = `<div class="cd-in"><div class="cd-big">${big}</div><p class="cd-txt">${txt}</p>${sub ? `<p class="cd-sub">${sub}</p>` : ''}<p class="cd-tap">Toca para ${cls === 'end' ? 'cerrar' : 'cancelar'}</p></div>`;
    };

    return new Promise(resolve => {
      let done = false;
      const close = ok => {
        if (done) return; done = true;
        timers.forEach(clearTimeout);
        el.remove();
        resolve(ok);
      };
      el.addEventListener('click', () => close(el.dataset.phase === 'end'));

      show('ready', '…', o.ready);
      SOUND.ready();
      at(o.delay, () => { show('count', o.seconds, o.go); SOUND.go(); });
      for (let k = 1; k < o.seconds; k++) at(o.delay + k * 1000, () => { show('count', o.seconds - k, o.go); SOUND.tick(); });
      at(o.delay + o.seconds * 1000, () => { show('end', ALARM, o.end, o.endSub); SOUND.end(); });
      at(o.delay + o.seconds * 1000 + 2500, () => close(true));
    });
  }

  return { start, beep };
})();
