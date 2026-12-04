// Comprobaciones funcionales de data/out/segments.json y de data/lookup.mjs.
// Uso: node data/build-segments.mjs && node data/check.mjs  (sale con código 1 si algo falla)
import { readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findDay, searchStreets } from './lookup.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out', 'segments.json');
const segments = JSON.parse(readFileSync(OUT, 'utf8'));
let failures = 0;

function check(label, ok, detail = '') {
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${label}${detail ? ` (${detail})` : ''}`);
  if (!ok) failures++;
}

// 1. Tramos por día, ±1 % de las cifras verificadas en el CSV de origen.
const expected = { lunes: 5699, martes: 5408, miercoles: 5084, jueves: 5536, viernes: 5808, a_demanda: 1914 };
const counts = Object.fromEntries(segments.days.map((d) => [d, 0]));
for (const rows of Object.values(segments.streets)) for (const r of rows) counts[segments.days[r[3]]]++;
for (const [day, want] of Object.entries(expected)) {
  const got = counts[day];
  check(`tramos ${day}`, Math.abs(got - want) <= want * 0.01, `${got}, esperado ${want} ±1%`);
}

// 2. Via Laietana (venue, n.º 26 = Pier 07): 1-18 martes, 22-30 jueves, 35-63 miércoles.
for (const [n, want] of [[26, 'jueves'], [10, 'martes'], [45, 'miercoles'], [1, 'martes']]) {
  const r = findDay(segments, 'Via Laietana', n);
  check(`findDay Via Laietana ${n} = ${want}`, r?.day === want, r ? `${r.day}, ${r.matched}` : 'null');
}
const accentless = findDay(segments, 'via laietana', 26);
check('findDay sin mayúsculas ni tildes', accentless?.day === 'jueves', accentless?.matched ?? 'null');

// 3. Autocompletado.
const hits = searchStreets(segments, 'laietana');
check('searchStreets("laietana")[0] = Via Laietana', hits[0] === 'Via Laietana', hits.slice(0, 3).join(', '));

// 4. Tamaño de la salida.
const mb = statSync(OUT).size / 1024 / 1024;
check('segments.json < 3 MB', mb < 3, `${mb.toFixed(2)} MB`);

if (failures) {
  console.error(`${failures} comprobación(es) fallida(s)`);
  process.exit(1);
}
console.log('Todas las comprobaciones pasan');
