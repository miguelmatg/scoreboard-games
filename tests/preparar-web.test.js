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
