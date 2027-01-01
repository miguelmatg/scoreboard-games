/* El camino de reserva entero en memoria: sala.js y reserva.js hablando con el repetidor de verdad
   (reserva/src/index.mjs) sobre unos WebSocket de mentira. */
const test = require('node:test');
const assert = require('node:assert');
const Sala = require('../assets/js/sala.js');
const Reserva = require('../assets/js/reserva.js');

const T = { latido: 20, sinLatido: 200, ocupada: 40, reserva: 30, avisar: 60, abrir: 100, maxEspera: 60 };
const ID = 'scoreboard-bingo-BCDF23', AYUDA = 'scoreboard-impostor-ayuda-BCDF23';
const espera = ms => new Promise(r => setTimeout(r, ms));
Object.assign(Reserva.T, { minEspera: 20, maxEspera: 40 });

class Extremo {
  constructor() { this.readyState = 1; }
  send(m) { if (this.readyState === 1) setTimeout(() => this.otro.llega(m), 1); }
  close(code = 1000) { if (this.readyState === 3) return; this.readyState = 3; setTimeout(() => this.otro.cierra(code), 1); }
  serializeAttachment(a) { this.nota = structuredClone(a); }
  deserializeAttachment() { return this.nota; }
  accept() {}
}
async function repetidor() {
  const { default: worker, Sala: Objeto, TOPES } = await import('../reserva/src/index.mjs');
  const r = { caido: false, conexiones: 0, mensajes: 0, origen: 'https://x.es', permitidas: Infinity, TOPES, abiertos: [] };
  const salas = new Map();
  globalThis.WebSocketRequestResponsePair = class {};
  globalThis.WebSocketPair = class { constructor() { const a = this[0] = new Extremo(), b = this[1] = new Extremo(); a.otro = b; b.otro = a; } };
  const Resp = globalThis.Response;
  globalThis.Response = class { constructor(c, o = {}) { Object.assign(this, { status: 200 }, o); } };
  const env = {
    ORIGENES: 'https://x.es', LIMITE: { limit: async () => ({ success: r.permitidas-- > 0 }) },
    SALAS: { idFromName: n => n, get: n => {
      if (!salas.has(n)) {
        const ws = [], o = new Objeto({
          setWebSocketAutoResponse() {}, getWebSocketAutoResponseTimestamp: () => null,
          getWebSockets: tag => ws.filter(w => w.tags.includes(tag) && w.readyState === 1),
          acceptWebSocket(w, tags) {
            w.tags = tags; ws.push(w);
            w.llega = m => { r.mensajes++; if (m === 'p') w.send('P'); else if (w.readyState === 1) o.webSocketMessage(w, m); };
            w.cierra = () => { w.readyState = 3; o.webSocketClose(w); };
          },
        });
        salas.set(n, o);
      }
      return salas.get(n);
    } },
  };
  globalThis.SALA_RESERVA = 'wss://r';
  globalThis.WebSocket = class {
    constructor(url) {
      this.readyState = 0; r.conexiones++; r.abiertos.push(this);
      const req = { url, headers: { get: h => ({ Upgrade: 'websocket', Origin: r.origen })[h] } };
      setTimeout(async () => {
        const res = r.caido ? {} : await worker.fetch(req, env);
        if (res.status !== 101) { this.readyState = 3; this.estado = res.status; this.onclose?.({ code: 1006 }); return; }
        const c = this.c = res.webSocket, cerro = c.readyState === 3;
        this.readyState = 1;
        c.llega = data => { if (this.readyState === 1) this.onmessage?.({ data }); };
        c.cierra = code => { if (this.readyState === 3) return; this.readyState = 3; c.readyState = 3; this.onclose?.({ code }); };
        if (cerro) c.cierra(1006);
      }, 1);
    }
    send(m) { this.c?.send(m); }
    close() { if (this.readyState === 3) return; this.readyState = 3; this.c?.close(); setTimeout(() => this.onclose?.({ code: 1000 }), 1); }
  };
  r.fin = () => { delete globalThis.SALA_RESERVA; globalThis.Response = Resp; };
  return r;
}
/* Un PeerJS que se presenta pero cuyos móviles nunca consiguen abrir la conexión directa. */
function sinDirecto({ servidor = true } = {}) {
  return id => {
    const oy = {}, p = { id, open: false, destroyed: false, on(e, f) { (oy[e] ||= []).push(f); return p; }, reconnect() {}, destroy() { p.destroyed = true; p.open = false; },
      connect: () => ({ open: false, on() {}, close() {} }) };
    setTimeout(() => { if (servidor) { p.open = true; (oy.open || []).forEach(f => f()); } else { p.disconnected = true; (oy.error || []).forEach(f => f({ type: 'network' })); (oy.disconnected || []).forEach(f => f()); } }, 1);
    return p;
  };
}

for (const servidor of [true, false]) test(`sin camino directo se entra por el repetidor ${servidor ? '' : '(ni servidor de presentarse) '}y se habla en los dos sentidos`, async () => {
  const r = await repetidor(), transporte = sinDirecto({ servidor }), estados = [], pedidos = [], recibidos = [], salidas = [];
  const host = Sala.anfitrion({ id: ID, transporte, tiempos: T, alHola: (c, h) => host.enviar(c.id, { hola: h.nombre }), alMensaje: (c, m) => pedidos.push([c.id, m]), alSalir: c => salidas.push(c.id) });
  await espera(15);
  const moviles = ['ana', 'leo'].map(id => Sala.invitado({ destino: ID, id, hola: () => ({ nombre: id }), transporte, tiempos: T, alEstado: e => id === 'ana' && estados.push(e), alMensaje: m => recibidos.push([id, m]) }));
  await espera(100);
  assert.deepEqual(estados, ['conectando', 'conectado']); // sin asustar con avisos
  assert.deepEqual(recibidos.sort(), [['ana', { hola: 'ana' }], ['leo', { hola: 'leo' }]]);
  moviles[1].enviar({ voto: 'a|b' });
  await espera(20);
  assert.deepEqual(pedidos, [['leo', { voto: 'a|b' }]]);
  await espera(250); // los latidos también van por ahí: nadie se da por ido
  assert.equal(host.clientes().length, 2);
  moviles[0].cerrar();
  await espera(20);
  assert.deepEqual(salidas, ['ana']);
  host.expulsar('leo');
  await espera(400);
  assert.equal(host.clientes().length, 0);
  moviles[1].cerrar(); host.cerrar(); r.fin();
});

test('si se corta el repetidor, la pantalla y el móvil vuelven solos', async () => {
  const r = await repetidor(), transporte = sinDirecto(), holas = [];
  const host = Sala.anfitrion({ id: ID, transporte, tiempos: T, alHola: c => holas.push(c.id) });
  await espera(15);
  const inv = Sala.invitado({ destino: ID, id: 'ana', transporte, tiempos: T });
  await espera(80);
  r.caido = true;
  r.abiertos.forEach(w => w.c?.cierra(1006));
  await espera(50);
  r.caido = false;
  await espera(2500); // los intentos se van espaciando
  assert.ok(inv.conectado());
  assert.deepEqual(holas, ['ana', 'ana']);
  inv.cerrar(); host.cerrar(); r.fin();
});

test('la pantalla de ayuda también: es el anfitrión quien llama', async () => {
  const r = await repetidor(), transporte = sinDirecto(), estados = [], recibidos = [];
  const tele = Sala.pantalla({ id: AYUDA, idDispositivo: 'tele', transporte, tiempos: T, alEstado: e => estados.push(e), alMensaje: m => recibidos.push(m) });
  const host = Sala.anfitrion({ id: ID, transporte, tiempos: T, alHola: c => host.enviar(c.id, 'hola') });
  host.conectarA(AYUDA);
  await espera(120);
  assert.deepEqual(recibidos, ['hola']);
  assert.equal(estados[estados.length - 1], 'conectado');
  host.soltar(AYUDA);
  await espera(20);
  assert.equal(estados[estados.length - 1], 'expulsado');
  host.cerrar(); tele.cerrar(); r.fin();
});

test('si el repetidor tampoco va, se explica qué probar y no se le insiste sin parar', async () => {
  const r = await repetidor(), estados = [];
  r.caido = true;
  const inv = Sala.invitado({ destino: ID, id: 'ana', transporte: sinDirecto(), tiempos: T, alEstado: e => estados.push(e) });
  await espera(1500);
  assert.ok(estados.includes('sin-paso'), String(estados));
  assert.ok(r.conexiones <= 3, r.conexiones + ' conexiones en 1,5 s');
  inv.cerrar(); r.fin();
});

test('repetidor: solo entra quien toca y con topes', async () => {
  const r = await repetidor(), abrir = (ruta, origen = 'https://x.es') => { r.origen = origen; const w = new WebSocket('wss://r/' + ruta); w.oye = []; w.onmessage = e => w.oye.push(e.data); w.onclose = e => { w.codigo = e.code; }; return w; };
  const ver = async (...a) => { const w = abrir(...a); await espera(10); return w; };
  assert.equal((await ver(ID + '?k=a', 'https://otra.es')).estado, 403);
  assert.equal((await ver('otra-cosa')).estado, 404);
  assert.equal((await ver(ID)).codigo, 4404); // sin sala abierta
  const tele = await ver(ID + '?k=a');
  assert.deepEqual(tele.oye, ['ok']);
  assert.equal((await ver(ID + '?k=b')).codigo, 4409); // otro no puede quedarse la sala
  const otra = await ver(ID + '?k=a'); // la misma tele recargada sí
  assert.equal(tele.codigo, 4408);
  assert.deepEqual(otra.oye, ['ok']);

  const pesado = await ver(ID), normal = await ver(ID);
  for (let i = 0; i < r.TOPES.invitado.golpe + 50; i++) pesado.send('1');
  normal.send('x'.repeat(5000));
  await espera(30);
  assert.equal(pesado.codigo, 4429);
  assert.equal(normal.codigo, undefined);
  assert.ok(otra.oye.filter(m => m.endsWith('|1')).length <= r.TOPES.invitado.golpe + 2);
  assert.ok(otra.oye.some(m => m.endsWith('xxx')));
  normal.send('x'.repeat(r.TOPES.largo + 1));
  await espera(10);
  assert.equal(normal.codigo, 4429);

  const muchos = Array.from({ length: r.TOPES.invitados + 1 }, () => abrir(ID));
  await espera(30);
  assert.deepEqual(muchos.map(w => w.codigo).filter(Boolean), [4410]);
  otra.close(); // se va la tele: se acaba la sala
  await espera(20);
  assert.ok(muchos.every(w => w.codigo));
  r.permitidas = 0;
  assert.equal((await ver(ID + '?k=a')).estado, 429);
  r.fin();
});
