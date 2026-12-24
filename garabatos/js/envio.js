/*
 * Mandar un dibujo mientras se hace, y verlo en otra pantalla. Global: Envio.
 *
 * Mensajes de quien dibuja (i = número de paso; sirve para saber si se ha perdido algo):
 *   entero { med, pasos, vivo }  el dibujo completo y las medidas del papel: al conectarse, al volver o al empezar otro
 *   trazo { i, c, g, p }     empieza un trazo · sigue { i, p } más puntos · fin { i } se levanta el dedo
 *   relleno { i, c, x, y }   el bote
 *   quita { n }              deshacer: quedan n pasos
 * Si a quien mira no le cuadra el número de paso, `recibir` devuelve false y tiene que pedir el entero.
 *
 * Los puntos llegan a golpes (uno cada 50 ms): `Receptor` los guarda en una cola y los va pintando
 * poco a poco en cada fotograma, para que en la tele el trazo salga seguido.
 */
const Envio = (() => {
  const L = typeof Lienzo !== 'undefined' ? Lienzo : require('./lienzo.js');

  function receptor(dibujo) {
    let cola = [], n = 0, abierto = false; // n = pasos que habrá cuando se vacíe la cola
    const meter = m => { cola.push(m); return true; };
    function recibir(m) {
      if (!m || typeof m !== 'object') return true;
      if (m.t === 'entero') {
        cola = [];
        const med = L.limpiarMedidas(m.med);
        dibujo.poner(L.limpiarTodo(m.pasos, med), med);
        n = dibujo.pasos().length;
        const v = m.vivo && L.limpiar(m.vivo, med);
        abierto = !!v;
        if (v) dibujo.empezar(v);
        return true;
      }
      if (m.t === 'trazo') {
        const o = L.limpiar({ t: 'l', c: m.c, g: m.g, p: m.p }, dibujo.medidas());
        if (m.i !== n || abierto || !o) return false;
        abierto = true;
        return meter({ t: 'trazo', o });
      }
      if (m.t === 'sigue') return m.i === n && abierto && meter({ t: 'sigue', p: L.limpiarPuntos(m.p, dibujo.medidas()), k: 0 });
      if (m.t === 'fin') { if (m.i !== n || !abierto) return false; n++; abierto = false; return meter({ t: 'fin' }); }
      if (m.t === 'relleno') {
        const o = L.limpiar({ t: 'r', c: m.c, x: m.x, y: m.y }, dibujo.medidas());
        if (m.i !== n || abierto || !o) return false;
        n++;
        return meter({ t: 'paso', o });
      }
      if (m.t === 'quita') {
        if (!Number.isInteger(m.n) || m.n < 0 || m.n > n) return false;
        n = m.n; abierto = false;
        return meter({ t: 'quita', n });
      }
      return true;
    }
    /* Pinta lo que toca en este fotograma: una parte de lo que espera, para no ir ni a saltos ni
       con retraso. Devuelve true si aún queda algo. */
    function fotograma() {
      let puntos = 0;
      for (const m of cola) if (m.t === 'sigue') puntos += m.p.length / 2 - m.k;
      let cupo = Math.max(2, Math.ceil(puntos / 4));
      while (cola.length) {
        const m = cola[0];
        if (m.t === 'sigue') {
          if (cupo <= 0) break;
          const van = Math.min(cupo, m.p.length / 2 - m.k);
          dibujo.seguir(m.p.slice(2 * m.k, 2 * (m.k + van)));
          m.k += van; cupo -= van;
          if (m.k < m.p.length / 2) break;
        } else if (m.t === 'trazo') dibujo.empezar(m.o);
        else if (m.t === 'fin') dibujo.terminar();
        else if (m.t === 'paso') dibujo.anadir(m.o);
        else dibujo.cortar(m.n);
        cola.shift();
      }
      return cola.length > 0;
    }
    return { recibir, fotograma };
  }

  /* Volver a ver cómo se hizo: reparte los pasos en `ms`. Devuelve una función avanzar(t) que
     pinta hasta el momento t y dice si ha terminado. Un trazo pesa según sus puntos. */
  function repeticion(dibujo, pasos, ms) {
    const pesos = pasos.map(o => (o.t === 'l' ? 6 + o.p.length / 2 : 14));
    const total = pesos.reduce((a, b) => a + b, 0) || 1;
    let i = 0, antes = 0;
    return t => {
      const meta = Math.min(1, t / ms) * total;
      while (i < pasos.length) {
        const o = pasos[i];
        if (o.t !== 'l') { if (meta < antes + pesos[i]) return false; dibujo.anadir(o); }
        else {
          const num = o.p.length / 2;
          if (!dibujo.vivo()) { if (meta <= antes) return false; dibujo.empezar({ ...o, p: o.p.slice(0, 2) }); }
          const van = dibujo.vivo().p.length / 2, hasta = Math.min(num, Math.max(1, Math.floor(meta - antes)));
          if (hasta > van) dibujo.seguir(o.p.slice(2 * van, 2 * hasta));
          if (meta < antes + pesos[i]) return false;
          dibujo.terminar();
        }
        antes += pesos[i++];
      }
      return true;
    };
  }

  return { receptor, repeticion };
})();

if (typeof module !== 'undefined') module.exports = Envio;
