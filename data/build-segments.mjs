// Construye data/out/segments.json a partir del CSV de jruizcabrejos/barcelona_trastos_eng.
// Uso: node data/build-segments.mjs
// El CSV es dato no confiable: solo se parsea, nunca se ejecuta nada de él.
import { existsSync, mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const RAW = join(HERE, 'raw', 'geocoded.csv');
const OUT = join(HERE, 'out', 'segments.json');
const SOURCE_URL =
  'https://raw.githubusercontent.com/jruizcabrejos/barcelona_trastos_eng/main/outdata/geocoded_scrapped_data20260408.csv';
const CALC_URL = 'https://ajuntament.barcelona.cat/cercador-de-residus/es/calcid/';
const DAYS = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'a_demanda'];
const BBOX = { latMin: 41.31, latMax: 41.47, lonMin: 2.05, lonMax: 2.24 };

// Parser RFC 4180: campos entre comillas, comillas escapadas (""), comas y saltos de línea
// dentro de comillas, CRLF o LF, y BOM inicial.
export function parseCsv(text) {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        field += c;
      }
    } else if (c === '"') {
      quoted = true;
    } else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += c;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

const stripAccents = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// "Lunes, de 20.00 a 22.00 h." -> 0; textos «a demanda» -> 5, con el día para sacarlos si lo dicen.
export function parseTime(time) {
  const t = stripAccents(time.trim());
  const weekly = /^(lunes|martes|miercoles|jueves|viernes),/.exec(t);
  if (weekly) return { day: DAYS.indexOf(weekly[1]), sacar: null };
  const sacar = /sacarlos el (lunes|martes|miercoles|jueves|viernes)/.exec(t);
  return { day: 5, sacar: sacar ? DAYS.indexOf(sacar[1]) : null };
}

// "Via Laietana 8B" -> {from:8,to:8,suffix:"B"}; "Carrer X 78 - 88" -> {from:78,to:88}.
export function parsePortal(specific) {
  const m = /(\d+)([A-Z])?(?:\s*-\s*(\d+)([A-Z])?)?\s*$/.exec(specific.trim());
  if (!m) return null;
  const from = Number(m[1]);
  const to = m[3] ? Number(m[3]) : from;
  return { from: Math.min(from, to), to: Math.max(from, to), suffix: m[2] || m[4] || null };
}

// "1, Carrer de Feijoo, el Carmel, Horta-Guinardó, Barcelona, Barcelonès, ..." -> barrio "el Carmel".
// Solo acepta direcciones del municipio de Barcelona (el primer "Barcelona" va seguido de
// "Barcelonès"); si el geocodificador no dio barrio (el elemento es una calle, un número o un
// distrito), devuelve null.
const DISTRICTS = new Set([
  'ciutat vella', "l'eixample", 'eixample', 'sants-montjuic', 'les corts', 'sarria - sant gervasi',
  'sarria-sant gervasi', 'gracia', 'horta-guinardo', 'nou barris', 'sant andreu', 'sant marti',
]);
const STREET_LIKE = /^(Carrer|Passatge|Plaça|Placeta|Avinguda|Via|Ronda|Passeig|Gran Via|Travessera|Camí|Baixada|Rambla|Moll|Jardins?|Parc|Carretera|Pujada|Riera|Escales|Torrent|Terminals?)(\s|$)/;
export function parseBarrio(displayName) {
  if (!displayName || displayName === 'NA') return null;
  const parts = displayName.split(',').map((p) => p.trim());
  const i = parts.indexOf('Barcelona');
  if (i < 2 || parts[i + 1] !== 'Barcelonès') return null;
  const barrio = parts[i - 2];
  if (DISTRICTS.has(stripAccents(barrio)) || STREET_LIKE.test(barrio) || /^\d/.test(barrio)) return null;
  return barrio;
}

const num = (s) => {
  if (s === undefined || s === '' || s === 'NA') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};
const round5 = (n) => Math.round(n * 1e5) / 1e5;

async function loadCsv() {
  if (!existsSync(RAW)) {
    console.log(`Descargando ${SOURCE_URL}`);
    const res = await fetch(SOURCE_URL);
    if (!res.ok) throw new Error(`Descarga fallida: HTTP ${res.status}`);
    mkdirSync(dirname(RAW), { recursive: true });
    writeFileSync(RAW, Buffer.from(await res.arrayBuffer()));
  }
  return readFileSync(RAW, 'utf8');
}

async function main() {
  const [header, ...rows] = parseCsv(await loadCsv());
  const col = (name) => {
    const i = header.indexOf(name);
    if (i < 0) throw new Error(`Falta la columna ${name}`);
    return i;
  };
  const C = {
    name: col('df_name'),
    specific: col('df_name_specific'),
    time: col('Time'),
    url: col('CalendarURL'),
    lat: col('lat'),
    lon: col('lon'),
    display: col('display_name'),
  };

  const barrios = [];
  const barrioIdx = new Map();
  const streets = {};
  const counts = Object.fromEntries(DAYS.map((d) => [d, 0]));
  let outOfBbox = 0;
  let noPortal = 0;

  for (const r of rows) {
    if (r.length < header.length) continue; // línea vacía o truncada
    // El geocodificado a veces cae en otro municipio (homónimos en Badalona, Rubí...). El horario
    // sigue siendo válido (viene del buscador oficial): se conserva la fila, pero sin coordenadas
    // ni barrio, para no perder tramos de calles reales de Barcelona.
    let lat = num(r[C.lat]);
    let lon = num(r[C.lon]);
    let inBbox = false;
    if (lat !== null && lon !== null) {
      inBbox = lat >= BBOX.latMin && lat <= BBOX.latMax && lon >= BBOX.lonMin && lon <= BBOX.lonMax;
      if (!inBbox) outOfBbox++;
    }
    lat = inBbox ? round5(lat) : null;
    lon = inBbox ? round5(lon) : null;
    const portal = parsePortal(r[C.specific]);
    if (!portal) {
      noPortal++;
      continue;
    }
    const { day, sacar } = parseTime(r[C.time]);
    const barrio = inBbox ? parseBarrio(r[C.display]) : null;
    let bi = null;
    if (barrio) {
      if (!barrioIdx.has(barrio)) {
        barrioIdx.set(barrio, barrios.length);
        barrios.push(barrio);
      }
      bi = barrioIdx.get(barrio);
    }
    const calcid = r[C.url].split('/').pop() || null;
    (streets[r[C.name]] ??= []).push([portal.from, portal.to, portal.suffix, day, sacar, lat, lon, bi, calcid]);
    counts[DAYS[day]]++;
  }
  for (const list of Object.values(streets)) list.sort((a, b) => a[0] - b[0] || a[1] - b[1]);

  const out = {
    source: 'https://github.com/jruizcabrejos/barcelona_trastos_eng (outdata/geocoded_scrapped_data20260408.csv)',
    license: 'GPL-3.0',
    generated: new Date().toISOString(),
    calcUrl: CALC_URL,
    days: DAYS,
    barrios,
    streets,
  };
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(out));

  console.log(`Filas CSV: ${rows.length}`);
  console.log(`Fuera del bbox (coords y barrio a null): ${outOfBbox}; descartadas sin número de portal: ${noPortal}`);
  console.log(`Calles: ${Object.keys(streets).length}; barrios: ${barrios.length}`);
  console.log('Tramos por día:', counts);
  console.log(`Salida: ${OUT} (${(statSync(OUT).size / 1024 / 1024).toFixed(2)} MB)`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
