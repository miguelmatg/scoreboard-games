/*
 * Prepara la carpeta que se publica en GitHub Pages (la usa el workflow «publicar»).
 *
 *   node scripts/preparar-web.mjs [destino] [build]
 *
 * Copia la home, lo común y cada juego (las carpetas con index.html que no empiezan por _)
 * y deja la web lista para que nadie se quede con una versión vieja en caché:
 *  - Cada HTML lleva <meta name="sb-version"> (la versión de release-please) y
 *    <meta name="sb-build"> (versión + commit), que core.js usa para mostrarla y comprobarla.
 *  - Los scripts, hojas de estilo e iconos propios se piden con ?v=<build>, así que cada
 *    despliegue usa URLs nuevas y el navegador no mezcla archivos de versiones distintas.
 *  - version.json dice cuál es la última; core.js lo consulta sin caché al abrir la página.
 * GitHub Pages no deja cambiar las cabeceras de caché, por eso se hace así.
 *
 * Además traduce lo que se publica para navegadores antiguos (ver `traducir`), los de muchas teles.
 * Es lo único que necesita dependencias (npm ci): el código del repositorio no se toca y se sigue
 * pudiendo abrir y probar tal cual.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/* Añade las metas de versión y ?v=<build> a los recursos locales de un HTML.
   `raiz` es la ruta relativa de la página a la raíz de la web ('' o '../'). */
export function sellarHtml(html, { version, build, raiz }) {
  const metas = `<meta name="sb-version" content="${version}">\n<meta name="sb-build" content="${build}" data-raiz="${raiz}">\n`;
  return html
    .replace(/<head>\n?/, m => m + metas)
    .replace(/\b(src|href)="(?![a-z]+:|\/\/|#)([^"?#]+\.(?:js|css|svg|png|webp|json))"/gi,
      (_, attr, url) => `${attr}="${url}?v=${encodeURIComponent(build)}"`);
}

export function prepararWeb(destino, { version, build }) {
  fs.rmSync(destino, { recursive: true, force: true });
  fs.mkdirSync(destino, { recursive: true });
  const copiar = nombre => fs.cpSync(path.join(RAIZ, nombre), path.join(destino, nombre), { recursive: true });
  ['index.html', '.nojekyll', 'catalog.js', 'assets'].forEach(copiar);
  const juegos = fs.readdirSync(RAIZ, { withFileTypes: true })
    .filter(d => d.isDirectory() && !d.name.startsWith('_') && !d.name.startsWith('.')
      && fs.existsSync(path.join(RAIZ, d.name, 'index.html')))
    .map(d => d.name);
  juegos.forEach(copiar);

  for (const [pagina, raiz] of [['index.html', ''], ...juegos.map(j => [path.join(j, 'index.html'), '../'])]) {
    const archivo = path.join(destino, pagina);
    fs.writeFileSync(archivo, sellarHtml(fs.readFileSync(archivo, 'utf8'), { version, build, raiz }));
  }
  fs.writeFileSync(path.join(destino, 'version.json'), JSON.stringify({ version, build }) + '\n');
  return juegos;
}

/* Dirección del repetidor de las salas (ver reserva/README.md): viene del entorno y no está en el
   repositorio. Vale con https://, con wss:// o sin nada. Devuelve si la ha puesto; los avisos no la enseñan. */
export function ponerReserva(destino, valor) {
  const m = /^(?:(?:https|wss):\/\/)?([a-z0-9-]+(?:\.[a-z0-9-]+)+)\/?$/i.exec((valor || '').trim());
  if (!m) return false;
  const f = path.join(destino, 'assets/js/reserva.js'), antes = fs.readFileSync(f, 'utf8');
  const despues = antes.replace("const DIRECCION = '';", `const DIRECCION = 'wss://${m[1].toLowerCase()}';`);
  fs.writeFileSync(f, despues);
  return despues !== antes;
}

/* Chrome 63, Safari 12… Con esto entran las teles Samsung y LG desde 2019-2020. */
const MOTORES = { js: 'chrome63', css: { chrome: 63 << 16, safari: 12 << 16, ios_saf: 12 << 16, firefox: 68 << 16 } };
/* clamp(), min() y max() no existen antes de Chrome 79. Cada regla que los usa se queda con un valor
   aproximado (el del medio, o el que no depende de la pantalla) y la original va detrás, dentro de
   un @supports. Espera el CSS tal como lo escribe lightningcss: una declaración por línea. */
export function sinClamp(css) {
  const partes = s => { const r = ['']; let n = 0; for (const c of s) { if (c === '(') n++; if (c === ')') n--; if (c === ',' && !n) r.push(''); else r[r.length - 1] += c; } return r.map(x => x.trim()); };
  const aprox = v => {
    const m = /(^|[^\w-])(clamp|min|max)\(/.exec(v);
    if (!m) return v;
    const ini = m.index + m[1].length, abre = m.index + m[0].length;
    let n = 1, fin = abre;
    while (fin < v.length && n) { if (v[fin] === '(') n++; if (v[fin] === ')') n--; fin++; }
    const p = partes(v.slice(abre, fin - 1)), x = m[2] === 'clamp' ? p[1] : p.find(y => /^[\d.]+px$/.test(y)) || p[0];
    return aprox(`${v.slice(0, ini)}${/[+*/]| - /.test(x) ? `calc(${x})` : x}${v.slice(fin)}`);
  };
  return css.replace(/^( *)([^\s@{}][^{}]*) \{\n((?:[^{}]*;\n)+)\1\}/gm, (regla, sangria, selector, cuerpo) => {
    if (!/[^\w-](clamp|min|max)\(/.test(cuerpo) || /^(from|to|[\d.]+%)/.test(selector)) return regla;
    return `${sangria}${selector} {\n${aprox(cuerpo)}${sangria}}\n${sangria}@supports (width: min(1px, 1px)) {\n${regla}\n${sangria}}`;
  });
}

/* Reescribe en `destino` los scripts y los estilos sin lo que esos navegadores no entienden
   (?. y ??, light-dark(), inset…). No añade funciones que falten ni arregla maquetación. */
export async function traducir(destino) {
  const [{ transform }, css] = await Promise.all([import('esbuild'), import('lightningcss')]);
  const archivos = fs.readdirSync(destino, { recursive: true }).map(f => path.join(destino, f));
  await Promise.all(archivos.map(async f => {
    if (f.endsWith('.js')) {
      const { code } = await transform(fs.readFileSync(f, 'utf8'), { target: MOTORES.js, charset: 'utf8', legalComments: 'inline' });
      fs.writeFileSync(f, code);
    } else if (f.endsWith('.css')) {
      const { code } = css.transform({ filename: f, code: fs.readFileSync(f), targets: MOTORES.css });
      fs.writeFileSync(f, sinClamp(code.toString()));
    }
  }));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const version = JSON.parse(fs.readFileSync(path.join(RAIZ, '.release-please-manifest.json'), 'utf8'))['.'];
  let commit;
  try { commit = execSync('git rev-parse --short=7 HEAD', { cwd: RAIZ, encoding: 'utf8' }).trim(); }
  catch (e) { commit = Date.now().toString(36); }
  const destino = path.resolve(process.argv[2] || '_site');
  const build = process.argv[3] || `${version}-${commit}`;
  const juegos = prepararWeb(destino, { version, build });
  const valor = process.env.SALA_RESERVA;
  if (ponerReserva(destino, valor)) console.log('Conexión de reserva encendida.');
  else console.log(valor ? '::warning::SALA_RESERVA no parece una dirección: la web sale sin conexión de reserva.' : 'Sin SALA_RESERVA: la web sale sin conexión de reserva.');
  await traducir(destino);
  console.log(`Web ${build} en ${destino} (home + ${juegos.join(', ')})`);
}
