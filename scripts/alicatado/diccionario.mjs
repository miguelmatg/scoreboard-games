/*
 * Genera alicatado/js/diccionario-datos.js con la lista de palabras.
 *
 *   node scripts/alicatado/diccionario.mjs <es.txt>
 *
 * <es.txt> es la lista española de Letterpress (https://github.com/lorenbrichter/Words, CC0).
 * Se le suman las de anadidas.txt. El resultado es un grafo en el que las palabras comparten
 * principios y finales; el formato está explicado en alicatado/js/diccionario.js.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const { LETRAS, fichas } = createRequire(import.meta.url)('../../alicatado/js/diccionario.js');

const anadidas = fs.readFileSync(path.join(AQUI, 'anadidas.txt'), 'utf8').split('\n').map(l => l.trim()).filter(l => l && l[0] !== '#')
  .flatMap(l => { const [raiz, ...fin] = l.split(' '); return fin.length ? fin.map(f => raiz.replace('-', '') + f) : [raiz]; });
const vale = f => f && f.length >= 2 && f.length <= 15;
const orden = Object.fromEntries([...LETRAS].map((c, i) => [c, String.fromCharCode(65 + i)])); // para ordenar por LETRAS
const palabras = [...new Set([...fs.readFileSync(process.argv[2], 'utf8').split('\n'), ...anadidas].map(p => fichas(p.trim())).filter(vale))]
  .map(p => [[...p].map(c => orden[c]).join(''), p]).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(x => x[1]);

/* Autómata mínimo a partir de la lista ordenada. */
let ids = 0;
const nodo = () => ({ id: ids++, fin: false, h: [] });
const raiz = nodo(), vistos = new Map(), pila = [];
const cerrar = hasta => {
  while (pila.length > hasta) {
    const { de, a } = pila.pop(), clave = (a.fin ? '1' : '0') + a.h.map(([c, n]) => c + n.id).join();
    const igual = vistos.get(clave);
    if (igual) de.h[de.h.length - 1][1] = igual; else vistos.set(clave, a);
  }
};
let antes = '';
for (const p of palabras) {
  let i = 0;
  while (i < p.length && p[i] === antes[i]) i++;
  cerrar(i);
  let n = pila.length ? pila[pila.length - 1].a : raiz;
  for (const c of p.slice(i)) { const a = nodo(); n.h.push([c, a]); pila.push({ de: n, a }); n = a; }
  n.fin = true;
  antes = p;
}
cerrar(0);

const nodos = [raiz, ...[...vistos.values()].filter(n => n.h.length)], sitio = new Map();
let total = 1;
for (const n of nodos) { sitio.set(n, total); total += n.h.length; }
const datos = Buffer.alloc(total * 4);
for (const n of nodos) n.h.forEach(([c, a], i) => {
  datos.writeUInt32LE(((a.h.length ? sitio.get(a) : 0) * 128 + (i === n.h.length - 1 ? 64 : 0) + (a.fin ? 32 : 0) + LETRAS.indexOf(c)) >>> 0, (sitio.get(n) + i) * 4);
});
fs.writeFileSync(path.join(AQUI, '../../alicatado/js/diccionario-datos.js'),
  `/* Generado por scripts/alicatado/diccionario.mjs: ${palabras.length} palabras. No se edita a mano. */\nglobalThis.DICCIONARIO_DATOS = '${datos.toString('base64')}';\n`);
console.log(`${palabras.length} palabras, ${Math.round(datos.length / 1024)} KB`);
