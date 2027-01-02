/*
 * Música de fondo de Alicatado: solo en la tele. Global: Musica.
 *
 *   Musica.empezar({ alSonar, alAcabar, alAvanzar })  empieza la lista. alSonar(canción) al empezar cada una y
 *                                          alAcabar(canción) unos segundos antes de que termine.
 *                                          alAvanzar() varias veces por segundo y al parar o seguir
 *   Musica.saltar(1) / saltar(-1)          siguiente y anterior
 *   Musica.poner(i)                        la que está en el puesto i de la lista
 *   Musica.lista()                         [{ archivo, titulo, version, suena }] en el orden en que van a sonar
 *   Musica.tiempo()                        { t, d, suena, titulo }: segundos que lleva y que dura la de ahora
 *   Musica.volumen(v)                      de 0 (parada) a 1; sin v, dice el que hay
 *
 * Las canciones están en musica/ y van en un orden al azar que se guarda, para que al recargar siga
 * por donde iba. Al acabar la lista se baraja otra vez. Se usa siempre el mismo <audio>: los
 * navegadores que piden un toque para sonar se lo dan a ese elemento, no a la página. El volumen va
 * por Web Audio porque en iPad el de un <audio> no se puede cambiar.
 */
const Musica = (() => {
  const CANCIONES = [
    ['patio-de-cal', 'Patio de cal'],
    ['salon-de-los-espejos', 'Salón de los espejos'],
    ['la-taberna-del-norte', 'La taberna del norte'],
    ['bajo-el-ararat', 'Bajo el Ararat'],
    ['compas-de-barrio', 'Compás de barrio'],
    ['todos-los-azulejos', 'Todos los azulejos'],
  ].flatMap(([archivo, titulo]) => [{ archivo, titulo, version: 1 }, { archivo: archivo + '-2', titulo, version: 2 }]);

  /* Orden al azar sin las dos versiones de una canción seguidas, ni al empalmar con la última que ha sonado. */
  function barajar(ultima = null, azar = Math.random) {
    for (;;) {
      const l = CANCIONES.map((_, i) => i);
      for (let i = l.length - 1; i > 0; i--) { const k = Math.floor(azar() * (i + 1)); [l[i], l[k]] = [l[k], l[i]]; }
      const titulos = [ultima, ...l].map(i => CANCIONES[i]?.titulo);
      if (titulos.every((t, i) => !i || t !== titulos[i - 1])) return l;
    }
  }
  if (typeof document === 'undefined') return { CANCIONES, barajar };

  const STORE = SB.store('alicatado-musica'), G = STORE.load() || {};
  const vale = Array.isArray(G.orden) && G.orden.length === CANCIONES.length && CANCIONES.every((_, i) => G.orden.includes(i));
  let orden = vale ? G.orden : barajar(), puesto = vale && orden[G.puesto] != null ? G.puesto : 0;
  let vol = Number.isFinite(G.vol) ? Math.min(1, Math.max(0, G.vol)) : 0.6;
  const guardar = () => STORE.save({ orden, puesto, vol });
  const MAX = 0.8, ganancia = () => MAX * vol ** 2; // de fondo, por debajo de las voces de la mesa
  const AVISO = 10, PAUSA = 1500;                   // segundos antes del final en que se avisa; silencio entre canciones (ms)

  let audio = null, ctx = null, nodo = null, avisos = {}, cargada = null, avisada = false, probando = false, fallos = 0, espera = null;
  const actual = () => CANCIONES[orden[puesto]];

  const luego = ms => { clearTimeout(espera); espera = setTimeout(() => saltar(1), ms); };

  function empezar(a) {
    avisos = a;
    audio = new Audio();
    ['timeupdate', 'playing', 'pause', 'durationchange'].forEach(t => audio.addEventListener(t, () => avisos.alAvanzar?.()));
    audio.addEventListener('timeupdate', () => {
      if (avisada || !(audio.duration - audio.currentTime < AVISO)) return;
      avisada = true; avisos.alAcabar?.(actual());
    });
    audio.addEventListener('ended', () => luego(PAUSA));
    // Una que no carga se salta; si no carga ninguna, no hay internet y se espera a un toque.
    audio.addEventListener('error', () => { cargada = null; if (++fallos < CANCIONES.length) luego(3000); });
    // Al recargar, el navegador puede no dejar que suene nada hasta el primer toque.
    ['pointerdown', 'keydown', 'touchend'].forEach(t => addEventListener(t, () => { if (audio.paused && !espera) sonar(); }, { capture: true, passive: true }));
    const ms = navigator.mediaSession;
    try { ms?.setActionHandler('nexttrack', () => saltar(1)); ms?.setActionHandler('previoustrack', () => saltar(-1)); } catch (e) { /* no los conoce */ }
    sonar();
  }
  async function permiso() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return true;
    if (!ctx) {
      ctx = new AC({ latencyHint: 'playback' }); nodo = ctx.createGain(); nodo.gain.value = ganancia();
      ctx.createMediaElementSource(audio).connect(nodo); nodo.connect(ctx.destination);
    }
    if (ctx.state !== 'running') await Promise.race([ctx.resume().catch(() => {}), new Promise(ok => setTimeout(ok, 400))]);
    return ctx.state === 'running';
  }
  async function sonar() {
    if (probando || vol <= 0) return;
    probando = true;
    try {
      if (!await permiso()) return;
      if (!nodo) audio.volume = ganancia();
      for (;;) {
        const c = actual(), nueva = cargada !== c;
        if (nueva) { cargada = c; avisada = false; audio.src = `musica/${c.archivo}.mp3`; }
        try { await audio.play(); } catch (e) { if (actual() !== c) continue; if (e.name === 'NotAllowedError') cargada = null; return; }
        if (vol <= 0) { audio.pause(); return; }
        if (actual() !== c) continue; // han elegido otra mientras cargaba
        fallos = 0;
        if (nueva) {
          if (navigator.mediaSession && window.MediaMetadata) navigator.mediaSession.metadata = new MediaMetadata({ title: c.titulo, artist: 'Alicatado' });
          avisos.alSonar?.(c);
        }
        return;
      }
    } finally { probando = false; }
  }
  function poner(i) {
    clearTimeout(espera); espera = null;
    puesto = i; guardar();
    if (cargada === actual()) { audio.currentTime = 0; avisada = false; }
    sonar();
  }
  function saltar(n) {
    if (puesto + n >= orden.length) { orden = barajar(orden[puesto]); poner(0); } else poner(Math.max(0, puesto + n));
  }
  function volumen(v) {
    if (v == null) return vol;
    vol = Math.min(1, Math.max(0, v)); guardar();
    if (nodo) nodo.gain.setTargetAtTime(ganancia(), ctx.currentTime, 0.03); else if (audio) audio.volume = ganancia();
    if (vol <= 0) audio?.pause(); else if (audio?.paused && !espera) sonar();
    return vol;
  }
  const lista = () => orden.map((c, i) => ({ ...CANCIONES[c], suena: i === puesto }));
  const tiempo = () => ({ t: audio?.currentTime || 0, d: Number.isFinite(audio?.duration) ? audio.duration : 0, suena: !!audio && !audio.paused && cargada === actual(), titulo: actual().titulo });
  return { CANCIONES, barajar, empezar, tiempo, saltar, poner, lista, volumen };
})();
if (typeof module !== 'undefined') module.exports = Musica;
