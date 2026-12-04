// Copia data/out/segments.json a web/public/segments.json para que la app lo sirva en /segments.json.
// Uso: node data/copy-to-web.mjs (después de build-segments.mjs).
import { copyFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const src = fileURLToPath(new URL('./out/segments.json', import.meta.url));
const dest = fileURLToPath(new URL('../web/public/segments.json', import.meta.url));
copyFileSync(src, dest);
console.log(`segments.json -> web/public/ (${(statSync(dest).size / 1e6).toFixed(2)} MB)`);
