/*
 * Todas las frases que canta el bingo, para grabarlas con una voz de IA (texto a voz).
 * Escribe una línea por frase, «id<TAB>texto». Cada audio se guarda como bingo/voz/<id>.mp3 y
 * su id se añade a VOZ_DISPONIBLES en bingo/voz/lista.js (ver bingo/voz/README.md).
 *
 *   node scripts/bingo/textos-voz.mjs > textos.tsv
 */
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const F = createRequire(import.meta.url)(path.join(RAIZ, 'bingo/js/frases.js'));
const lineas = [];
for (const b of F.BOLAS) lineas.push(F.voz(b.n), F.voz(b.n, { dibujos: true }));
for (const b of F.BOLAS) lineas.push(F.repaso(b.n)); // r<n>: el principio de n<n>, ya grabado
for (const [id, texto] of Object.entries(F.FRASES)) lineas.push({ id, texto });
for (const [tipo, l] of Object.entries(F.CANTAN)) l.forEach((texto, i) => lineas.push({ id: `canta-${tipo}-${i + 1}`, texto }));
for (const { id, texto } of F.COLETILLAS) lineas.push({ id, texto });
console.log(lineas.map(l => `${l.id}\t${l.texto}`).join('\n'));
