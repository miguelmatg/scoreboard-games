const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const cargar = () => import('../scripts/preparar-web.mjs');

test('sellarHtml añade las metas de versión y ?v= solo a los recursos propios', async () => {
  const { sellarHtml } = await cargar();
  const html = `<!DOCTYPE html>
<html><head>
<link rel="icon" href="icon.svg" type="image/svg+xml">
<link href="https://fonts.googleapis.com/css2?family=Anton&display=swap" rel="stylesheet">
<link rel="stylesheet" href="../assets/css/base.css">
</head><body>
<a href="../" data-exit>Juegos</a><a href="#x">x</a>
<script src="js/app.js"></script>
</body></html>`;
  const out = sellarHtml(html, { version: '1.2.3', build: '1.2.3-abc', raiz: '../' });
  assert.match(out, /<meta name="sb-version" content="1.2.3">/);
  assert.match(out, /<meta name="sb-build" content="1.2.3-abc" data-raiz="..\/">/);
  assert.match(out, /href="icon.svg\?v=1.2.3-abc"/);
  assert.match(out, /href="..\/assets\/css\/base.css\?v=1.2.3-abc"/);
  assert.match(out, /src="js\/app.js\?v=1.2.3-abc"/);
  assert.match(out, /href="https:\/\/fonts.googleapis.com\/css2\?family=Anton&display=swap"/);
  assert.match(out, /href="..\/" data-exit/);
  assert.match(out, /href="#x"/);
});

test('prepararWeb publica la home y los juegos, no la plantilla, y escribe version.json', async () => {
  const { prepararWeb } = await cargar();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'web-'));
  try {
    const juegos = prepararWeb(dir, { version: '9.9.9', build: '9.9.9-test' });
    assert.ok(juegos.includes('pili-pili') && juegos.includes('impostor'));
    assert.ok(!fs.existsSync(path.join(dir, '_plantilla')));
    assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(dir, 'version.json'), 'utf8')), { version: '9.9.9', build: '9.9.9-test' });
    assert.match(fs.readFileSync(path.join(dir, 'index.html'), 'utf8'), /data-raiz="".*\n[\s\S]*core\.js\?v=9\.9\.9-test/);
    for (const j of juegos) {
      const html = fs.readFileSync(path.join(dir, j, 'index.html'), 'utf8');
      assert.match(html, /data-raiz="..\/"/);
      assert.match(html, /..\/assets\/js\/core\.js\?v=9\.9\.9-test/);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('sinClamp deja un valor aproximado para navegadores sin clamp(), min() ni max()', async () => {
  const { sinClamp } = await cargar();
  const css = '.a {\n  color: red;\n  font: 400 clamp(10px, 3vw + 2px, 40px)/1 var(--f);\n  width: min(94vw, 400px);\n}\n';
  assert.strictEqual(sinClamp(css), `.a {\n  color: red;\n  font: 400 calc(3vw + 2px)/1 var(--f);\n  width: 400px;\n}\n@supports (width: min(1px, 1px)) {\n${css.trim()}\n}\n`);
  const igual = '.b {\n  grid-template-columns: repeat(2, minmax(0, 1fr));\n  min-width: 0;\n}\n';
  assert.strictEqual(sinClamp(igual), igual);
});

const instalado = fs.existsSync(path.join(__dirname, '..', 'node_modules', 'esbuild')) && fs.existsSync(path.join(__dirname, '..', 'node_modules', 'lightningcss'));
test('traducir quita lo que no entienden los navegadores antiguos', { skip: !instalado && 'hace falta npm ci' }, async () => {
  const { prepararWeb, traducir } = await cargar();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'web-'));
  try {
    prepararWeb(dir, { version: '9.9.9', build: '9.9.9-test' });
    await traducir(dir);
    const leer = f => fs.readFileSync(path.join(dir, f), 'utf8');
    for (const f of ['assets/js/core.js', 'assets/js/sala.js', 'bingo/js/app.js', 'assets/vendor/peerjs.min.js']) assert.doesNotMatch(leer(f), /[\w)\]]\?\.[a-zA-Z([]|\?\?[^?]/, f);
    for (const f of ['assets/css/base.css', 'pili-pili/css/theme.css', 'impostor/css/theme.css']) assert.doesNotMatch(leer(f), /light-dark\(|^\s*inset:/m, f);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('ponerReserva mete la dirección del repetidor solo al publicar y solo si lo parece', async () => {
  const { ponerReserva } = await cargar();
  const origen = path.join(__dirname, '../assets/js/reserva.js'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'web-')), f = path.join(dir, 'assets/js/reserva.js');
  assert.match(fs.readFileSync(origen, 'utf8'), /const DIRECCION = '';/); // en el repositorio, nunca
  fs.mkdirSync(path.dirname(f), { recursive: true });
  try {
    for (const v of ['salas.ejemplo.workers.dev', 'https://salas.ejemplo.workers.dev/', ' wss://Salas.ejemplo.workers.dev\n']) {
      fs.copyFileSync(origen, f);
      assert.ok(ponerReserva(dir, v));
      assert.match(fs.readFileSync(f, 'utf8'), /const DIRECCION = 'wss:\/\/salas\.ejemplo\.workers\.dev';/);
    }
    fs.copyFileSync(origen, f);
    for (const v of [undefined, '', 'hola', "x.dev';alert(1)//"]) assert.equal(ponerReserva(dir, v), false);
    assert.equal(fs.readFileSync(f, 'utf8'), fs.readFileSync(origen, 'utf8'));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
