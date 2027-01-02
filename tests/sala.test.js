/* Sala de varios móviles con un transporte en memoria que imita a PeerJS. */
const test = require('node:test');
const assert = require('node:assert');
const Sala = require('../assets/js/sala.js');

const T = { latido: 20, sinLatido: 120, ocupada: 40, abrir: 200, maxEspera: 60 };
const espera = ms => new Promise(r => setTimeout(r, ms));

function red() {
  const peers = new Map(), r = { caido: false };
  let n = 0;
  class Emisor {
    constructor() { this.oy = {}; }
    on(ev, fn) { (this.oy[ev] ||= []).push(fn); return this; }
    emit(ev, ...a) { (this.oy[ev] || []).forEach(f => f(...a)); }
  }
  class Conn extends Emisor {
    constructor() { super(); this.open = false; }
    send(m) { if (!this.open) return; const o = this.otro, d = JSON.parse(JSON.stringify(m)); setTimeout(() => o.open && o.emit('data', d), 1); }
    close() { if (!this.open) return; this.open = false; this.otro.open = false; this.emit('close'); this.otro.emit('close'); }
  }
  class P extends Emisor {
    constructor(id) {
      super();
      this.id = id || `anon${++n}`; this.open = false; this.destroyed = false; this.disconnected = false; this.conns = [];
      setTimeout(() => {
        if (peers.has(this.id)) { this.emit('error', { type: 'unavailable-id' }); return; }
        peers.set(this.id, this); this.open = true; this.emit('open', this.id);
      }, 2);
    }
    connect(destino) {
      const a = new Conn(), b = new Conn();
      a.otro = b; b.otro = a;
      setTimeout(() => {
        const t = peers.get(destino);
        if (r.sinPaso && t) { a.emit('error', { type: 'negotiation-failed' }); return; }
        if (!t || t.destroyed) { this.emit('error', { type: 'peer-unavailable' }); return; }
        a.open = b.open = true;
        this.conns.push(a); t.conns.push(b);
        t.emit('connection', b);
        a.emit('open'); b.emit('open');
      }, 2);
      return a;
    }
    /* Se corta con el servidor; vuelve al reconectar, si ya no está caído. */
    cortar() { this.open = false; this.disconnected = true; this.emit('error', { type: 'network' }); this.emit('disconnected'); }
    reconnect() {
      this.intentos = (this.intentos || 0) + 1; this.disconnected = false;
      setTimeout(() => { if (r.caido) this.cortar(); else { this.open = true; this.emit('open', this.id); } }, 1);
    }
    destroy() { this.destroyed = true; this.open = false; if (peers.get(this.id) === this) peers.delete(this.id); this.conns.forEach(c => c.close()); }
  }
  return Object.assign(r, { transporte: id => new P(id), peers, caer: id => peers.get(id)?.destroy() });
}

test('códigos: 6 caracteres sin vocales ni confusos y limpieza de lo escrito', () => {
  for (let i = 0; i < 50; i++) {
    const c = Sala.nuevoCodigo();
    assert.match(c, /^[BCDFGHJKMNPQRSTVWXZ2-9]{6}$/);
    assert.equal(Sala.limpiarCodigo(c.toLowerCase().replace(/(...)/, '$1 ')), c);
  }
  assert.equal(Sala.limpiarCodigo('ABCDEF'), ''); // A y E son vocales
  assert.equal(Sala.limpiarCodigo('BCD0FG'), ''); // 0 se confunde con O
  assert.equal(Sala.codigoDeUrl('https://x.es/impostor/?sala=bcd-fg2', 'sala'), 'BCDFG2');
  assert.equal(Sala.codigoDeUrl('no es una url', 'sala'), '');
});

test('un invitado entra, habla con el anfitrión y vuelve solo si se cae', async () => {
  const r = red(), vistos = [], mensajes = [], salidas = [], estados = [];
  const host = Sala.anfitrion({
    id: 'sala-X', transporte: r.transporte, tiempos: T,
    alHola: (c, h) => { vistos.push(h); host.enviar(c.id, { hola: h.nombre }); },
    alMensaje: (c, m) => mensajes.push([c.id, m]),
    alSalir: c => salidas.push(c.id),
  });
  const recibidos = [];
  const inv = Sala.invitado({ destino: 'sala-X', id: 'movil-1', hola: () => ({ nombre: 'Ana' }), transporte: r.transporte, tiempos: T, alMensaje: m => recibidos.push(m), alEstado: e => estados.push(e) });
  await espera(30);
  assert.deepEqual(vistos, [{ t: 'hola', id: 'movil-1', nombre: 'Ana' }]);
  assert.deepEqual(recibidos, [{ hola: 'Ana' }]);
  inv.enviar({ voto: 'j2' });
  await espera(10);
  assert.deepEqual(mensajes, [['movil-1', { voto: 'j2' }]]);
  assert.ok(estados.includes('conectado'));

  // Se cae la conexión (el móvil se bloquea, cambia de red…): vuelve a entrar con el mismo id.
  r.peers.get('sala-X').conns.forEach(c => c.close());
  await espera(150);
  assert.equal(vistos.length, 2);
  assert.equal(vistos[1].id, 'movil-1');
  assert.ok(inv.conectado());
  assert.equal(host.clientes().length, 1);
  inv.cerrar(); host.cerrar();
});

test('el anfitrión se recarga con el mismo código y los invitados vuelven', async () => {
  const r = red();
  let holas = 0;
  const abrir = () => Sala.anfitrion({ id: 'sala-Y', transporte: r.transporte, tiempos: T, alHola: () => holas++ });
  let host = abrir();
  const inv = Sala.invitado({ destino: 'sala-Y', id: 'm1', transporte: r.transporte, tiempos: T });
  await espera(30);
  assert.equal(holas, 1);
  host.cerrar();
  host = abrir();
  await espera(250);
  assert.equal(holas, 2);
  assert.ok(inv.conectado());
  inv.cerrar(); host.cerrar();
});

test('si el código está ocupado (otra pestaña), espera y lo reintenta', async () => {
  const r = red(), estados = [];
  const a = Sala.anfitrion({ id: 'sala-Z', transporte: r.transporte, tiempos: T });
  await espera(10);
  const b = Sala.anfitrion({ id: 'sala-Z', transporte: r.transporte, tiempos: T, alEstado: e => estados.push(e) });
  await espera(20);
  assert.ok(estados.includes('ocupada'));
  a.cerrar();
  await espera(80);
  assert.equal(estados.at(-1), 'lista');
  b.cerrar();
});

test('la misma id desde otra pestaña sustituye a la vieja, que se queda quieta', async () => {
  const r = red(), est1 = [];
  const host = Sala.anfitrion({ id: 'sala-W', transporte: r.transporte, tiempos: T });
  const p1 = Sala.invitado({ destino: 'sala-W', id: 'm1', transporte: r.transporte, tiempos: T, alEstado: e => est1.push(e) });
  await espera(30);
  const p2 = Sala.invitado({ destino: 'sala-W', id: 'm1', transporte: r.transporte, tiempos: T });
  await espera(60);
  assert.ok(est1.includes('fuera'));
  assert.equal(host.clientes().length, 1);
  await espera(150);
  assert.ok(p2.conectado());
  assert.ok(!p1.conectado());
  p1.cerrar(); p2.cerrar(); host.cerrar();
});

test('expulsar: el invitado no vuelve a entrar solo', async () => {
  const r = red(), est = [];
  let holas = 0;
  const host = Sala.anfitrion({ id: 'sala-V', transporte: r.transporte, tiempos: T, alHola: () => holas++ });
  const inv = Sala.invitado({ destino: 'sala-V', id: 'm1', transporte: r.transporte, tiempos: T, alEstado: e => est.push(e) });
  await espera(30);
  host.expulsar('m1');
  await espera(200);
  assert.equal(est.at(-1), 'expulsado');
  assert.equal(holas, 1);
  inv.cerrar(); host.cerrar();
});

test('invitado sin latidos del anfitrión: da la conexión por perdida y reintenta', async () => {
  const r = red();
  let holas = 0;
  const host = Sala.anfitrion({ id: 'sala-U', transporte: r.transporte, tiempos: { ...T, latido: 10000 }, alHola: () => holas++ });
  const inv = Sala.invitado({ destino: 'sala-U', id: 'm1', transporte: r.transporte, tiempos: T });
  await espera(30);
  assert.equal(holas, 1);
  await espera(250); // el anfitrión no late: el invitado se va y vuelve a entrar
  assert.ok(holas >= 2);
  inv.cerrar(); host.cerrar();
});

test('pantalla de ayuda: el anfitrión se conecta a ella y vuelve a hacerlo si se recarga', async () => {
  const r = red(), holas = [], salidas = [];
  const host = Sala.anfitrion({ id: 'sala-H', transporte: r.transporte, tiempos: T, alHola: (c, h) => { holas.push(h); host.enviar(c.id, { estado: 1 }); }, alSalir: c => salidas.push(c.id) });
  const abrir = (rec) => Sala.pantalla({ id: 'ayuda-Q', idDispositivo: 'tele', hola: () => ({ pantalla: true }), transporte: r.transporte, tiempos: T, alMensaje: m => rec.push(m) });
  let rec = [];
  let pan = abrir(rec);
  await espera(10);
  host.conectarA('ayuda-Q');
  await espera(40);
  assert.deepEqual(holas, [{ t: 'hola', id: 'tele', pantalla: true }]);
  assert.deepEqual(rec, [{ estado: 1 }]);

  // La pantalla se recarga: el anfitrión lo nota y se vuelve a conectar.
  pan.cerrar();
  await espera(30);
  assert.deepEqual(salidas, ['tele']);
  rec = [];
  pan = abrir(rec);
  await espera(250);
  assert.equal(holas.length, 2);
  assert.deepEqual(rec, [{ estado: 1 }]);

  // Soltarla: deja de intentarlo.
  host.soltar('ayuda-Q');
  await espera(20);
  pan.cerrar();
  await espera(150);
  assert.equal(holas.length, 2);
  host.cerrar();
});

test('pantalla de ayuda que aún no está abierta: el anfitrión espera a que aparezca', async () => {
  const r = red();
  let holas = 0;
  const host = Sala.anfitrion({ id: 'sala-G', transporte: r.transporte, tiempos: T, alHola: () => holas++ });
  host.conectarA('ayuda-G');
  await espera(80);
  assert.equal(holas, 0);
  const pan = Sala.pantalla({ id: 'ayuda-G', idDispositivo: 'tablet', transporte: r.transporte, tiempos: T });
  await espera(200);
  assert.equal(holas, 1);
  pan.cerrar(); host.cerrar();
});

test('invitado que entra antes de que se abra la sala: al conectar no se vuelve a dar por perdida', async () => {
  const r = red(), estados = [];
  const inv = Sala.invitado({ destino: 'tarde', id: 'm1', transporte: r.transporte, tiempos: T, alEstado: e => estados.push(e) });
  await espera(60);
  assert.ok(estados.includes('sin-anfitrion'));
  let holas = 0;
  const anf = Sala.anfitrion({ id: 'tarde', transporte: r.transporte, tiempos: T, alHola: () => holas++ });
  await espera(100);
  assert.equal(estados[estados.length - 1], 'conectado');
  await espera(T.abrir + 100); // vencen los plazos de los intentos fallidos
  assert.equal(estados[estados.length - 1], 'conectado');
  assert.equal(estados.filter(e => e === 'conectado').length, 1);
  assert.equal(holas, 1);
  inv.cerrar(); anf.cerrar();
});

test('despedir: salen todos, nadie vuelve solo y la pantalla de ayuda pasa a la sala nueva', async () => {
  const r = red(), estados = [], salidas = [], pan = [];
  const abrir = (id, holas) => { const h = Sala.anfitrion({ id, transporte: r.transporte, tiempos: T, alHola: c => holas.push(c.id), alSalir: c => salidas.push(c.id) }); h.conectarA('ayuda-Z'); return h; };
  const antes = [], despues = [];
  const tele = Sala.pantalla({ id: 'ayuda-Z', idDispositivo: 'tele', transporte: r.transporte, tiempos: T, alEstado: e => pan.push(e) });
  const vieja = abrir('sala-1', antes);
  const inv = Sala.invitado({ destino: 'sala-1', id: 'm1', transporte: r.transporte, tiempos: T, alEstado: (e, motivo) => estados.push(motivo ? `${e}:${motivo}` : e) });
  await espera(60);
  assert.deepEqual(antes.sort(), ['m1', 'tele']);

  vieja.despedir();
  const nueva = abrir('sala-2', despues);
  await espera(700);
  assert.equal(estados[estados.length - 1], 'expulsado:todos');
  assert.deepEqual(vieja.clientes().map(c => c.id), []);
  assert.equal(r.peers.has('sala-1'), false);
  assert.deepEqual(salidas, []); // la sala vieja ya no avisa de nada
  assert.deepEqual(despues, ['tele']);
  assert.equal(pan.includes('expulsado'), false);
  assert.equal(pan[pan.length - 1], 'conectado');

  // Quien quiere volver entra en la nueva con el mismo móvil.
  const otra = Sala.invitado({ destino: 'sala-2', id: 'm1', transporte: r.transporte, tiempos: T });
  await espera(40);
  assert.deepEqual(despues, ['tele', 'm1']);
  [inv, otra, tele, nueva].forEach(x => x.cerrar());
});

test('si se cae el servidor de presentarse, quien ya está dentro ni se entera', async () => {
  const r = red(), estados = [], recibidos = [];
  let holas = 0;
  const anf = Sala.anfitrion({ id: 'sala-S', transporte: r.transporte, tiempos: T, alHola: () => holas++ });
  const inv = Sala.invitado({ destino: 'sala-S', id: 'm1', transporte: r.transporte, tiempos: T, alEstado: e => estados.push(e), alMensaje: m => recibidos.push(m) });
  await espera(30);
  assert.deepEqual([holas, estados], [1, ['conectando', 'conectado']]);
  r.caido = true;
  const todos = [...r.peers.values()];
  todos.forEach(p => p.cortar());
  await espera(400);
  assert.ok(todos.every(p => p.intentos >= 2 && p.intentos <= 8), 'insiste, pero con esperas: ' + todos.map(p => p.intentos));
  r.caido = false;
  await espera(150);
  assert.ok(todos.every(p => p.open));
  anf.aTodos('sigue');
  await espera(10);
  assert.deepEqual([holas, estados, recibidos], [1, ['conectando', 'conectado'], ['sigue']]);
  inv.cerrar(); anf.cerrar();
});

test('si la red no deja pasar, se dice por qué, se sigue intentando y al permitirlo entra', async () => {
  const r = red(), estados = [];
  r.sinPaso = true;
  const anf = Sala.anfitrion({ id: 'sala-P', transporte: r.transporte, tiempos: T });
  await espera(10);
  const inv = Sala.invitado({ destino: 'sala-P', id: 'm1', transporte: r.transporte, tiempos: T, alEstado: e => estados.push(e) });
  await espera(150);
  assert.ok(estados.filter(e => e === 'sin-paso').length >= 2, 'reintenta: ' + estados);
  assert.ok(!estados.includes('sin-anfitrion'));
  assert.ok(Sala.ayuda('sin-paso').pasos.length);
  assert.equal(Sala.ayuda('conectado'), null);
  r.sinPaso = false;
  await espera(150);
  assert.equal(estados[estados.length - 1], 'conectado');
  inv.cerrar(); anf.cerrar();
});

test('un intento que no llega a abrirse se suelta también en la sala: no se queda uno por cada reintento', async () => {
  const r = red(), cerradas = [];
  const host = Sala.anfitrion({ id: 'sala-M', transporte: r.transporte, tiempos: { ...T, abrir: 20 } });
  await espera(10);
  const conn = nombre => ({ open: false, oy: {}, on(ev, f) { (this.oy[ev] ||= []).push(f); return this; }, close() { cerradas.push(nombre); }, send() {} });
  const muda = conn('muda'), buena = conn('buena');
  r.peers.get('sala-M').emit('connection', muda);
  r.peers.get('sala-M').emit('connection', buena);
  buena.open = true; buena.oy.open.forEach(f => f());
  await espera(60);
  assert.deepEqual(cerradas, ['muda']);
  host.cerrar();
});
