// Día de recogida por calle y portal, a partir de /segments.json (copia de data/out/segments.json).
// Port tipado de data/lookup.mjs: mismas reglas de búsqueda. Funciones puras salvo loadSegments().

import type { FeatureCollection, Point } from "geojson";
import type { CalendarCellProps, CollectionDay } from "./types";

/** Fila de un tramo: [from, to, suffix, dayIdx, sacarDayIdx, lat, lon, barrioIdx, calcid]. */
export type SegmentRow = [
  from: number,
  to: number,
  suffix: string | null,
  dayIdx: number,
  sacarDayIdx: number | null,
  lat: number | null,
  lon: number | null,
  barrioIdx: number | null,
  calcid: string,
];

export interface Segments {
  source: string;
  license: string;
  generated: string;
  calcUrl: string;
  days: CollectionDay[];
  barrios: string[];
  streets: Record<string, SegmentRow[]>;
}

export interface DayMatch {
  day: CollectionDay;
  sacarDay: CollectionDay | null;
  lat: number | null;
  lon: number | null;
  barrio: string | null;
  calcid: string;
  url: string | null;
  /** Calle y bloque de portales con el mismo día, p. ej. "Via Laietana 22-30". */
  matched: string;
}

const FROM = 0;
const TO = 1;
const SUFFIX = 2;
const DAY = 3;
const SACAR = 4;
const LAT = 5;
const LON = 6;
const BARRIO = 7;
const CALCID = 8;

export const DEFAULT_CALC_URL = "https://ajuntament.barcelona.cat/cercador-de-residus/es/calcid/";

const COLLECTION_DAYS: readonly CollectionDay[] = [
  "lunes",
  "martes",
  "miercoles",
  "jueves",
  "viernes",
  "a_demanda",
];

export const normalize = (s: string): string =>
  String(s)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/** Convierte un nombre de día del JSON en CollectionDay (tolera tildes y mayúsculas). */
export function toCollectionDay(name: string): CollectionDay {
  const key = normalize(name).replace(/ /g, "_");
  const day = COLLECTION_DAYS.find((d) => d === key);
  if (!day) throw new Error(`Día desconocido en segments.json: ${name}`);
  return day;
}

/** Enlace de verificación oficial para un calcid. */
export const calcLink = (segments: Pick<Segments, "calcUrl">, calcid: string): string =>
  `${segments.calcUrl || DEFAULT_CALC_URL}${calcid}`;

function resolveStreet(segments: Segments, street: string): string | null {
  if (segments.streets[street]) return street;
  const wanted = normalize(street);
  return Object.keys(segments.streets).find((name) => normalize(name) === wanted) ?? null;
}

// Distancia del número al tramo [from, to]; 0 si está dentro.
const distance = (row: SegmentRow, n: number): number =>
  n < row[FROM] ? row[FROM] - n : n > row[TO] ? n - row[TO] : 0;

function nearest(rows: SegmentRow[], n: number): SegmentRow | null {
  let best: SegmentRow | null = null;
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

const sameBlock = (a: SegmentRow, b: SegmentRow) => a[DAY] === b[DAY] && a[SACAR] === b[SACAR];

// Rango visible de las filas lo..hi (ambos incluidos). Ej.: Via Laietana 22 y 30 -> "22-30".
function rangeLabel(rows: SegmentRow[], lo: number, hi: number, row: SegmentRow): string {
  const from = rows[lo][FROM];
  let to = rows[lo][TO];
  for (let i = lo + 1; i <= hi; i++) to = Math.max(to, rows[i][TO]);
  return from === to ? `${from}${row[SUFFIX] ?? ""}` : `${from}-${to}`;
}

// Tramo visible: filas consecutivas de la calle (ambos lados) con el mismo día que la elegida.
function blockRange(rows: SegmentRow[], row: SegmentRow): string {
  let lo = rows.indexOf(row);
  let hi = lo;
  while (lo > 0 && sameBlock(rows[lo - 1], row)) lo--;
  while (hi < rows.length - 1 && sameBlock(rows[hi + 1], row)) hi++;
  return rangeLabel(rows, lo, hi, row);
}

function describe(segments: Segments, row: SegmentRow): Omit<DayMatch, "matched"> {
  const days = segments.days;
  const calcid = row[CALCID];
  return {
    day: days[row[DAY]],
    sacarDay: row[SACAR] === null ? null : days[row[SACAR]],
    lat: row[LAT],
    lon: row[LON],
    barrio: row[BARRIO] === null ? null : segments.barrios[row[BARRIO]],
    calcid,
    url: calcid ? calcLink(segments, calcid) : null,
  };
}

/**
 * Tramo que corresponde a `street` + `number`, o null si la calle no existe.
 * Regla: mismo lado de la calle (paridad) primero; dentro del rango o el más cercano.
 * Si no hay tramos de esa paridad, se usa cualquiera.
 */
export function findDay(segments: Segments, street: string, number: number | string): DayMatch | null {
  const name = resolveStreet(segments, street);
  if (!name) return null;
  const n = typeof number === "number" ? Math.trunc(number) : Number.parseInt(number, 10);
  if (!Number.isFinite(n)) return null;
  const rows = segments.streets[name];
  const sameSide = rows.filter((r) => r[FROM] % 2 === n % 2);
  const row = nearest(sameSide.length ? sameSide : rows, n);
  if (!row) return null;
  return { ...describe(segments, row), matched: `${name} ${blockRange(rows, row)}` };
}

/**
 * Autocompletado de calles: subcadena sin tildes ni mayúsculas; primero las que empiezan por la
 * consulta (o alguna de sus palabras), luego el resto, en orden alfabético.
 */
export function searchStreets(segments: Segments, query: string, limit = 8): string[] {
  const q = normalize(query);
  if (!q) return [];
  const hits: [number, string][] = [];
  for (const name of Object.keys(segments.streets)) {
    const n = normalize(name);
    const at = n.indexOf(q);
    if (at < 0) continue;
    hits.push([at === 0 ? 0 : n[at - 1] === " " ? 1 : 2, name]);
  }
  return hits
    .sort((a, b) => a[0] - b[0] || a[1].length - b[1].length || a[1].localeCompare(b[1], "ca"))
    .slice(0, limit)
    .map(([, name]) => name);
}

/** Valida y normaliza el JSON crudo (los nombres de día pasan a CollectionDay). */
export function parseSegments(raw: Omit<Segments, "days"> & { days: string[] }): Segments {
  return { ...raw, days: raw.days.map(toCollectionDay) };
}

let cache: Promise<Segments> | null = null;

/** Descarga /segments.json una sola vez por sesión. */
export function loadSegments(url = "/segments.json"): Promise<Segments> {
  cache ??= fetch(url)
    .then((res) => {
      if (!res.ok) throw new Error(`No se pudo cargar ${url}: ${res.status}`);
      return res.json();
    })
    .then(parseSegments)
    .catch((err) => {
      cache = null; // permitir reintento
      throw err;
    });
  return cache;
}

/**
 * Un punto por tramo geocodificado, con las propiedades de CalendarCellProps.
 * `rango` es el bloque de tramos consecutivos de la calle con el mismo día (como en findDay).
 */
export function toPointsGeoJSON(segments: Segments): FeatureCollection<Point, CalendarCellProps> {
  const features: FeatureCollection<Point, CalendarCellProps>["features"] = [];
  for (const [calle, rows] of Object.entries(segments.streets)) {
    let lo = 0;
    while (lo < rows.length) {
      let hi = lo;
      while (hi < rows.length - 1 && sameBlock(rows[hi + 1], rows[lo])) hi++;
      for (let i = lo; i <= hi; i++) {
        const row = rows[i];
        const lat = row[LAT];
        const lon = row[LON];
        if (lat === null || lon === null) continue;
        features.push({
          type: "Feature",
          geometry: { type: "Point", coordinates: [lon, lat] },
          properties: {
            segment_id: row[CALCID],
            day: segments.days[row[DAY]],
            calle,
            rango: rangeLabel(rows, lo, hi, row),
          },
        });
      }
      lo = hi + 1;
    }
  }
  return { type: "FeatureCollection", features };
}
