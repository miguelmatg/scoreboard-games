/*
 * Música de fondo en bucle, una pista cada vez. Uso: SB.musicaFondo({ url, contexto, salida, volumen })
 *
 *   url(nombre)   archivo de la pista
 *   contexto()    el AudioContext, o null si no hay Web Audio
 *   salida()      el nodo por el que suena
 *   volumen()     de 0 a 1, solo para cuando no hay Web Audio
 *
 *   m.poner('sala', 1)   empieza desde el principio (el 1 es el nivel, para arrancar más baja)
 *   m.quitar()           se apaga poco a poco
 *   m.nivel(0.25, 0.1)   la baja o la sube (segundos de transición aproximados)
 *   m.suena()            ¿hay una puesta?
 *
 * Cada pista tiene un solo <audio> y un solo nodo, que se reutilizan: un nodo por cada cambio de
 * música no se libera en muchos navegadores (Chrome 76 a 120, los de las teles), se sigue
 * calculando aunque esté callado y, tras unas horas, el sonido no llega a tiempo y sale entrecortado.
 * Por lo mismo, la que no suena se desconecta.
 */
SB.musicaFondo = ({ url, contexto, salida, volumen = () => 1 }) => {
  const FUNDIDO = 900; // ms hasta pararla del todo
  const pistas = {};
  let actual = null;

  function crear(nombre) {
    const a = new Audio(url(nombre)), c = contexto(), p = { a, c, gan: null, puesta: false, fin: null };
    a.loop = true;
    if (c) { p.gan = c.createGain(); p.fuente = c.createMediaElementSource(a); p.fuente.connect(p.gan); }
    // Un fallo de red deja el <audio> inservible: la próxima vez, otro nuevo.
    a.addEventListener('error', () => { if (pistas[nombre] === p) delete pistas[nombre]; if (actual === p) actual = null; parar(p); });
    return p;
  }
  function parar(p) {
    clearInterval(p.fin); p.fin = null;
    p.a.pause();
    if (p.gan && p.puesta) p.gan.disconnect();
    p.puesta = false;
  }
  function poner(nombre, nivel = 1) {
    quitar();
    const p = actual = (pistas[nombre] ||= crear(nombre));
    clearInterval(p.fin); p.fin = null; // aún se estaba apagando: sigue donde iba
    if (p.a.paused && p.a.currentTime) p.a.currentTime = 0;
    if (p.gan) {
      if (!p.puesta) p.gan.connect(salida());
      p.gan.gain.cancelScheduledValues(0);
      p.gan.gain.setTargetAtTime(nivel, p.c.currentTime, 0.02);
    } else p.a.volume = volumen() * nivel;
    p.puesta = true;
    const res = p.a.play();
    // Sin un toque antes, el navegador no deja: quien la puso lo intenta otra vez en el siguiente.
    res?.catch(() => { if (actual === p) { actual = null; parar(p); } });
  }
  function quitar() {
    const p = actual;
    if (!p) return;
    actual = null;
    if (p.gan) { p.gan.gain.setTargetAtTime(0, p.c.currentTime, 0.15); p.fin = setTimeout(() => parar(p), FUNDIDO); return; }
    p.fin = setInterval(() => { p.a.volume = Math.max(0, p.a.volume - 0.05); if (p.a.volume <= 0) parar(p); }, 60);
  }
  function nivel(v, seg) {
    if (actual?.gan) actual.gan.gain.setTargetAtTime(v, actual.c.currentTime, seg);
    else if (actual) actual.a.volume = volumen() * v;
  }
  return { poner, quitar, nivel, suena: () => !!actual };
};
