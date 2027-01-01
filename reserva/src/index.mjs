/*
 * Repetidor de reserva: pasa los mensajes entre la pantalla que lleva la partida (el anfitrión) y los
 * móviles que no consiguen hablar con ella directamente. Lo usa assets/js/reserva.js.
 *
 *   wss://…/<id de la sala>?k=<clave>   anfitrión: abre la sala, que dura lo que dure su conexión
 *   wss://…/<id de la sala>             invitado: solo entra si la sala está abierta
 *
 * Mensajes: al entrar, los dos reciben 'ok'. El invitado manda y recibe texto tal cual. El anfitrión:
 *   recibe '+n' (entra el invitado n), '-n' (se va) y 'n|texto'; manda 'n|texto' y '-n' (lo saca).
 *   'p' → 'P': pulso del anfitrión, que se contesta sin despertar a la sala.
 *
 * No guarda nada ni lee lo que pasa. Como la web es pública, todo tiene tope (ver TOPES), y en el plan
 * gratuito, si aun así se agota el cupo del día, Cloudflare corta hasta el día siguiente sin cobrar.
 */
export const TOPES = {
  invitados: 24,                            // por sala
  largo: 1024 * 1024,                       // de un mensaje
  invitado: { porSegundo: 30, golpe: 200 }, // mensajes: dibujar manda unos 20 por segundo
  anfitrion: { porSegundo: 200, golpe: 2000 },
  muda: 90000,                              // sin pulso tanto rato, otro puede abrir esa sala
};
const SALA = /^\/scoreboard-[a-z-]{3,30}-[BCDFGHJKMNPQRSTVWXZ2-9]{6}$/;
const CIERRE = { sinSala: 4404, sustituida: 4408, ocupada: 4409, llena: 4410, abuso: 4429, fuera: 4000 };

export default {
  async fetch(req, env) {
    const { pathname } = new URL(req.url);
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Repetidor de las salas en marcha.\n');
    if (!SALA.test(pathname)) return new Response(null, { status: 404 });
    if (!env.ORIGENES.split(' ').includes(req.headers.get('Origin'))) return new Response(null, { status: 403 });
    if (env.LIMITE && !(await env.LIMITE.limit({ key: req.headers.get('CF-Connecting-IP') || '' })).success) return new Response(null, { status: 429 });
    return env.SALAS.get(env.SALAS.idFromName(pathname)).fetch(req);
  },
};

/* Una sala. Usa la hibernación: mientras nadie habla no gasta, y lo que hay que recordar va pegado a
   cada conexión ({ n } el invitado, { k, desde } el anfitrión). */
export class Sala {
  constructor(ctx) {
    this.ctx = ctx;
    this.cubos = new Map(); // mensajes que le quedan a cada conexión; se pierde al hibernar, y da igual
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('p', 'P'));
  }
  vivos(tag, menos) { return this.ctx.getWebSockets(tag).filter(w => w !== menos && w.readyState === 1); }

  fetch(req) {
    const k = new URL(req.url).searchParams.get('k');
    const { 0: cliente, 1: ws } = new WebSocketPair();
    const [anf] = this.vivos('anfitrion');
    const rechazar = codigo => { ws.accept(); ws.close(codigo); };
    if (k) {
      if (anf) {
        const a = anf.deserializeAttachment(), pulso = this.ctx.getWebSocketAutoResponseTimestamp(anf);
        // La misma tele recargada, o una que se fue sin despedirse.
        if (a.k === k || Date.now() - Math.max(a.desde, +(pulso || 0)) > TOPES.muda) this.cerrarSala(anf, CIERRE.sustituida);
      }
      if (this.vivos('anfitrion').length) rechazar(CIERRE.ocupada);
      else {
        this.ctx.acceptWebSocket(ws, ['anfitrion']);
        ws.serializeAttachment({ k: k.slice(0, 64), desde: Date.now() });
        ws.send('ok');
      }
    } else if (!anf) rechazar(CIERRE.sinSala);
    else if (this.vivos('invitado').length >= TOPES.invitados) rechazar(CIERRE.llena);
    else {
      const n = crypto.randomUUID().slice(0, 8);
      this.ctx.acceptWebSocket(ws, ['invitado', n]);
      ws.serializeAttachment({ n });
      ws.send('ok');
      anf.send('+' + n);
    }
    return new Response(null, { status: 101, webSocket: cliente });
  }

  /* Un cubo que se va llenando: deja mandar a golpes, pero no seguir así mucho rato. */
  cabe(ws, { porSegundo, golpe }) {
    const ahora = Date.now(), c = this.cubos.get(ws) || { quedan: golpe, t: ahora };
    c.quedan = Math.min(golpe, c.quedan + (ahora - c.t) / 1000 * porSegundo) - 1;
    c.t = ahora;
    this.cubos.set(ws, c);
    return c.quedan >= 0;
  }

  webSocketMessage(ws, m) {
    const { n } = ws.deserializeAttachment();
    if (typeof m !== 'string' || m.length > TOPES.largo || !this.cabe(ws, n ? TOPES.invitado : TOPES.anfitrion)) {
      this.webSocketClose(ws);
      ws.close(CIERRE.abuso);
      return;
    }
    if (n) { this.vivos('anfitrion')[0]?.send(`${n}|${m}`); return; }
    const i = m.indexOf('|'), a = this.vivos(i < 0 ? m.slice(1) : m.slice(0, i)).find(w => w.deserializeAttachment().n);
    if (i >= 0) a?.send(m.slice(i + 1));
    else if (m[0] === '-') a?.close(CIERRE.fuera);
  }

  cerrarSala(anf, codigo) {
    this.vivos('invitado').forEach(w => w.close(CIERRE.sinSala));
    anf.close(codigo);
  }

  webSocketClose(ws) {
    this.cubos.delete(ws);
    const { n } = ws.deserializeAttachment(), otro = this.vivos('anfitrion', ws)[0];
    if (n) otro?.send('-' + n);
    else if (!otro) this.vivos('invitado').forEach(w => w.close(CIERRE.sinSala));
  }
  webSocketError(ws) { this.webSocketClose(ws); }
}
