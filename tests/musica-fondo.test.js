/* Música de fondo: no acumula sonidos por muchas veces que cambie. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const CODIGO = fs.readFileSync(path.join(__dirname, '../assets/js/musica-fondo.js'), 'utf8');

function montar({ deja = () => true, web = true } = {}) {
  const n = { audios: [], fuentes: 0, puestas: new Set() };
  class Audio {
    constructor(src) { Object.assign(this, { src, paused: true, currentTime: 0, volume: 1, oy: {} }); n.audios.push(this); }
    addEventListener(ev, f) { this.oy[ev] = f; }
    play() { if (!deja()) return Promise.reject(new Error('sin toque')); this.paused = false; return Promise.resolve(); }
    pause() { this.paused = true; }
  }
  const ctx = {
    currentTime: 0,
    createGain() { const g = { gain: { objetivo: 1, setTargetAtTime(v) { this.objetivo = v; }, cancelScheduledValues() {} }, connect() { n.puestas.add(g); }, disconnect() { n.puestas.delete(g); } }; return g; },
    createMediaElementSource() { n.fuentes++; return { connect() {} }; },
  };
  const SB = {};
  new Function('SB', 'Audio', CODIGO)(SB, Audio);
  n.m = SB.musicaFondo({ url: x => x, contexto: () => (web ? ctx : null), salida: () => ({}) });
  n.suenan = () => n.audios.filter(a => !a.paused).map(a => a.src);
  return n;
}

test('cien cambios de música: un solo audio y un solo nodo por pista, y solo la que suena conectada', t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const n = montar(), nombres = ['sala', 'palabras', 'debate'];
  for (let i = 0; i < 100; i++) { n.m.poner(nombres[i % 3]); t.mock.timers.tick(5000); }
  assert.equal(n.audios.length, 3);
  assert.equal(n.fuentes, 3);
  assert.equal(n.puestas.size, 1);
  assert.deepEqual(n.suenan(), ['sala']);
  n.m.quitar(); t.mock.timers.tick(5000);
  assert.equal(n.puestas.size, 0);
  assert.deepEqual(n.suenan(), []);
});

test('si vuelve la misma antes de apagarse del todo, sigue sonando', t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const n = montar();
  n.m.poner('sala'); n.m.quitar(); t.mock.timers.tick(300); n.m.poner('sala'); t.mock.timers.tick(5000);
  assert.deepEqual(n.suenan(), ['sala']);
  assert.equal([...n.puestas][0].gain.objetivo, 1);
});

test('si el navegador no deja sonar sin un toque, se puede reintentar sin crear otro audio', async () => {
  let deja = false;
  const n = montar({ deja: () => deja });
  for (let i = 0; i < 5; i++) { n.m.poner('sala'); await null; await null; assert.equal(n.m.suena(), false); }
  deja = true; n.m.poner('sala'); await null; await null;
  assert.equal(n.m.suena(), true);
  assert.equal(n.audios.length, 1);
});

test('tras un fallo de red se usa un audio nuevo; sin Web Audio se apaga con el volumen', t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const n = montar();
  n.m.poner('sala'); n.audios[0].oy.error();
  assert.equal(n.m.suena(), false);
  assert.equal(n.puestas.size, 0);
  n.m.poner('sala');
  assert.equal(n.audios.length, 2);
  const s = montar({ web: false });
  s.m.poner('sala'); s.m.quitar(); t.mock.timers.tick(5000);
  assert.deepEqual(s.suenan(), []);
  s.m.poner('sala');
  assert.equal(s.audios[0].volume, 1);
});
