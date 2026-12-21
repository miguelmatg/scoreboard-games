/*
 * Copia los dibujos del bingo (bingo/dibujos/<n>.svg) y los iconos de la apuesta
 * (bingo/apuestas/<id>.svg) desde Fluent Emoji Flat de Microsoft (MIT),
 * tal como los publica Iconify en npm. Qué dibujo lleva cada número: bingo/js/frases.js.
 *
 *   npm pack @iconify-json/fluent-emoji-flat && tar xzf iconify-json-fluent-emoji-flat-*.tgz
 *   node scripts/bingo/dibujos.mjs package/icons.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const F = createRequire(import.meta.url)(path.join(RAIZ, 'bingo/js/frases.js'));
const origen = process.argv[2];
if (!origen) { console.error('Uso: node scripts/bingo/dibujos.mjs <icons.json de @iconify-json/fluent-emoji-flat>'); process.exit(1); }
const set = JSON.parse(fs.readFileSync(origen, 'utf8'));
const W = set.width || 16, H = set.height || 16;
const destino = path.join(RAIZ, 'bingo/dibujos');
fs.mkdirSync(destino, { recursive: true });
function svg(nombre) {
  let ic = set.icons[nombre];
  if (!ic && set.aliases?.[nombre]) ic = set.icons[set.aliases[nombre].parent];
  if (!ic) throw new Error(`No está el icono ${nombre}`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${ic.left || 0} ${ic.top || 0} ${ic.width || W} ${ic.height || H}">${ic.body}</svg>\n`;
}
for (const b of F.BOLAS) fs.writeFileSync(path.join(destino, `${b.n}.svg`), svg(b.icono));
console.log(`${F.BOLAS.length} dibujos en ${destino}`);
const apuestas = path.join(RAIZ, 'bingo/apuestas');
fs.mkdirSync(apuestas, { recursive: true });
for (const [id, nombre] of Object.entries(F.ICONOS_APUESTA)) fs.writeFileSync(path.join(apuestas, `${id}.svg`), svg(nombre));
console.log(`${Object.keys(F.ICONOS_APUESTA).length} iconos de apuesta en ${apuestas}`);
