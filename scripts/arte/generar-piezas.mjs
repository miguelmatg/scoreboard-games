/*
 * Genera impostor/js/piezas.js a partir del kit de dibujos (scripts/arte/kit/).
 *   node scripts/arte/generar-piezas.mjs
 * Lee cada SVG de kit/piezas y kit/escena (paredes y sello), se queda con su contenido
 * (sin la etiqueta <svg>), redondea los decimales largos y lo guarda en un objeto
 * PIEZAS por ruta («pelo/ovalada/afro/detras»), junto con kit/opciones.json como OPCIONES.
 * Vuelve a ejecutarlo cada vez que se retoque una pieza del kit.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const kit = path.join(aqui, 'kit');
const salida = path.join(aqui, '..', '..', 'impostor', 'js', 'piezas.js');

const redondear = s => s.replace(/-?\d+\.\d{3,}/g, m => String(+(+m).toFixed(2)));
const dentro = s => redondear(s.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, ''));

const P = {};
const recorrer = (dir, base) => {
  for (const f of fs.readdirSync(dir).sort()) {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) recorrer(p, base);
    else if (f.endsWith('.svg')) P[path.relative(base, p).split(path.sep).join('/').replace(/\.svg$/, '')] = dentro(fs.readFileSync(p, 'utf8'));
  }
};
recorrer(path.join(kit, 'piezas'), path.join(kit, 'piezas'));
for (const f of ['pared-dia', 'pared-noche', 'sello']) P['escena/' + f] = dentro(fs.readFileSync(path.join(kit, 'escena', f + '.svg'), 'utf8'));
const opciones = JSON.parse(fs.readFileSync(path.join(kit, 'opciones.json'), 'utf8'));

fs.writeFileSync(salida, `/* Piezas del kit de dibujos del Impostor. Generado por scripts/arte/generar-piezas.mjs: no editar a mano. */
const PIEZAS = ${JSON.stringify(P)};
const OPCIONES = ${JSON.stringify(opciones)};
if (typeof module !== 'undefined') module.exports = { PIEZAS, OPCIONES };
`);
console.log(`${Object.keys(P).length} piezas → ${path.relative(process.cwd(), salida)} (${fs.statSync(salida).size} bytes)`);
