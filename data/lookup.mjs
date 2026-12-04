// Búsqueda del día de recogida a partir de data/out/segments.json.
// Funciones puras, sin dependencias: se pueden importar tal cual desde la app Next.js.

// Fila de un tramo: [from, to, suffix, dayIdx, sacarDayIdx, lat, lon, barrioIdx, calcid]
const FROM = 0;
const TO = 1;
const SUFFIX = 2;
const DAY = 3;
const SACAR = 4;
const LAT = 5;
const LON = 6;
const BARRIO = 7;
const CALCID = 8;

const DEFAULT_CALC_URL = 'https://ajuntament.barcelona.cat/cercador-de-residus/es/calcid/';

export const normalize = (s) =>
  String(s)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

function resolveStreet(segments, street) {
  if (segments.streets[street]) return street;
  const wanted = normalize(street);
  return Object.keys(segments.streets).find((name) => normalize(name) === wanted) ?? null;
}

// Distancia del número al tramo [from, to]; 0 si está dentro.
const distance = (row, n) => (n < row[FROM] ? row[FROM] - n : n > row[TO] ? n - row[TO] : 0);

function nearest(rows, n) {
  let best = null;
  let bestDist = Infinity;
  for (const row of rows) {
    const d = distance(row, n);
    if (d < bestDist) {
      best = row;
      bestDist = d;
    }
  }
  return best;
}

// Devuelve el tramo que corresponde a `street` + `number`, o null si la calle no existe.
// Regla: mismo lado de la calle (paridad) primero; dentro del rango o el más cercano.
// Si no hay tramos de esa paridad, se usa cualquiera.
export function findDay(segments, street, number) {
  const name = resolveStreet(segments, street);
  if (!name) return null;
  const n = Number.parseInt(number, 10);
  if (!Number.isFinite(n)) return null;
  const rows = segments.streets[name];
  const sameSide = rows.filter((r) => r[FROM] % 2 === n % 2);
  const row = nearest(sameSide.length ? sameSide : rows, n);
  if (!row) return null;
  return { ...describe(segments, row), matched: `${name} ${blockRange(rows, row)}` };
}

// Tramo visible: filas consecutivas de la calle (ambos lados) con el mismo día que la elegida.
// Ej.: Via Laietana 22 y 30 son jueves -> "22-30".
function blockRange(rows, row) {
  const same = (r) => r[DAY] === row[DAY] && r[SACAR] === row[SACAR];
  let lo = rows.indexOf(row);
  let hi = lo;
  while (lo > 0 && same(rows[lo - 1])) lo--;
  while (hi < rows.length - 1 && same(rows[hi + 1])) hi++;
  const from = rows[lo][FROM];
  const to = Math.max(...rows.slice(lo, hi + 1).map((r) => r[TO]));
  return from === to ? `${from}${row[SUFFIX] ?? ''}` : `${from}-${to}`;
}

function describe(segments, row) {
  const days = segments.days;
  const calcid = row[CALCID];
  return {
    day: days[row[DAY]],
    sacarDay: row[SACAR] === null ? null : days[row[SACAR]],
    lat: row[LAT],
    lon: row[LON],
    barrio: row[BARRIO] === null ? null : segments.barrios[row[BARRIO]],
    calcid,
    url: calcid ? `${segments.calcUrl ?? DEFAULT_CALC_URL}${calcid}` : null,
  };
}

// Autocompletado de calles: subcadena sin tildes ni mayúsculas; primero las que empiezan por la
// consulta (o alguna de sus palabras), luego el resto, en orden alfabético.
export function searchStreets(segments, query, limit = 8) {
  const q = normalize(query);
  if (!q) return [];
  const prefix = [];
  const other = [];
  for (const name of Object.keys(segments.streets)) {
    const n = normalize(name);
    const at = n.indexOf(q);
    if (at < 0) continue;
    if (at === 0) prefix.push([0, name]);
    else if (n[at - 1] === ' ') prefix.push([1, name]);
    else other.push([2, name]);
  }
  return [...prefix, ...other]
    .sort((a, b) => a[0] - b[0] || a[1].length - b[1].length || a[1].localeCompare(b[1], 'ca'))
    .slice(0, limit)
    .map(([, name]) => name);
}
