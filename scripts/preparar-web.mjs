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

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const version = JSON.parse(fs.readFileSync(path.join(RAIZ, '.release-please-manifest.json'), 'utf8'))['.'];
  let commit;
  try { commit = execSync('git rev-parse --short=7 HEAD', { cwd: RAIZ, encoding: 'utf8' }).trim(); }
  catch (e) { commit = Date.now().toString(36); }
  const destino = path.resolve(process.argv[2] || '_site');
  const build = process.argv[3] || `${version}-${commit}`;
  const juegos = prepararWeb(destino, { version, build });
  console.log(`Web ${build} en ${destino} (home + ${juegos.join(', ')})`);
}
