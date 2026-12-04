// Día de recogida por portal a partir de /segments.json (frente C, data/out/segments.json).
// Port a TypeScript de data/lookup.mjs (findDay, searchStreets) + búsqueda por ubicación.
import type { FeatureCollection, Point } from "geojson";
import type { CalendarCellProps, CollectionDay, Day } from "./types";

// Fila de un tramo: [from, to, suffix, dayIdx, sacarDayIdx, lat, lon, barrioIdx, calcid]
type Row = [number, number, string | null, number, number | null, number | null, number | null, number | null, string | null];

export interface Segments {
  source: string;
  license: string;
  calcUrl: string;
  days: CollectionDay[];
  barrios: string[];
  streets: Record<string, Row[]>;
}

export interface PortalDay {
  street: string;
  number: number;
  day: CollectionDay;
  /** En tramos «a demanda»: día en que se sacan los trastos, si se conoce. */
  sacarDay: Day | null;
  lat: number | null;
  lon: number | null;
  barrio: string | null;
  url: string | null;
  /** calcid del Ajuntament (= items.segment_id). Opcional: portales guardados antes no lo tienen. */
  calcid?: string | null;
  /** Bloque visible, p. ej. "Via Laietana 22-30". */
  matched: string;
}

const [FROM, TO, SUFFIX, DAY, SACAR, LAT, LON, BARRIO, CALCID] = [0, 1, 2, 3, 4, 5, 6, 7, 8] as const;
const DEFAULT_CALC_URL = "https://ajuntament.barcelona.cat/cercador-de-residus/es/calcid/";

let cache: Promise<Segments> | null = null;

/** Carga /segments.json una sola vez (≈390 KB gzip). */
export function loadSegments(): Promise<Segments> {
  cache ??= fetch("/segments.json").then((r) => {
    if (!r.ok) throw new Error(`segments.json: ${r.status}`);
    return r.json() as Promise<Segments>;
  });
  cache.catch(() => (cache = null));
  return cache;
}

export const normalize = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

function resolveStreet(seg: Segments, street: string): string | null {
  if (seg.streets[street]) return street;
  const wanted = normalize(street);
  return Object.keys(seg.streets).find((n) => normalize(n) === wanted) ?? null;
}

const distance = (row: Row, n: number) => (n < row[FROM] ? row[FROM] - n : n > row[TO] ? n - row[TO] : 0);

function nearest(rows: Row[], n: number): Row | null {
  let best: Row | null = null;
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

function blockRange(rows: Row[], row: Row): string {
  const same = (r: Row) => r[DAY] === row[DAY] && r[SACAR] === row[SACAR];
  let lo = rows.indexOf(row);
  let hi = lo;
  while (lo > 0 && same(rows[lo - 1])) lo--;
  while (hi < rows.length - 1 && same(rows[hi + 1])) hi++;
  const from = rows[lo][FROM];
  const to = Math.max(...rows.slice(lo, hi + 1).map((r) => r[TO]));
  return from === to ? `${from}${row[SUFFIX] ?? ""}` : `${from}-${to}`;
}

function describe(seg: Segments, name: string, rows: Row[], row: Row, number: number): PortalDay {
  const calcid = row[CALCID];
  return {
    street: name,
    number,
    day: seg.days[row[DAY]],
    sacarDay: row[SACAR] === null ? null : (seg.days[row[SACAR]] as Day),
    lat: row[LAT],
    lon: row[LON],
    barrio: row[BARRIO] === null ? null : seg.barrios[row[BARRIO]],
    url: calcid ? `${seg.calcUrl ?? DEFAULT_CALC_URL}${calcid}` : null,
    calcid,
    matched: `${name} ${blockRange(rows, row)}`,
  };
}

/** Tramo de `street` + `number`: misma paridad primero; dentro del rango o el más cercano. */
export function findDay(seg: Segments, street: string, number: number): PortalDay | null {
  const name = resolveStreet(seg, street);
  if (!name || !Number.isFinite(number)) return null;
  const rows = seg.streets[name];
  const sameSide = rows.filter((r) => r[FROM] % 2 === number % 2);
  const row = nearest(sameSide.length ? sameSide : rows, number);
  return row ? describe(seg, name, rows, row, number) : null;
}

/** Autocompletado: primero las calles que empiezan por la consulta (o alguna palabra). */
export function searchStreets(seg: Segments, query: string, limit = 8): string[] {
  const q = normalize(query);
  if (!q) return [];
  const hits: [number, string][] = [];
  for (const name of Object.keys(seg.streets)) {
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

/** Portal geocodificado más cercano a una ubicación («usar mi ubicación»). */
export function findNearest(seg: Segments, lat: number, lon: number): PortalDay | null {
  const kx = Math.cos((lat * Math.PI) / 180);
  let best: { name: string; row: Row } | null = null;
  let bestD = Infinity;
  for (const [name, rows] of Object.entries(seg.streets)) {
    for (const row of rows) {
      if (row[LAT] === null || row[LON] === null) continue;
      const dx = (row[LON] - lon) * kx;
      const dy = row[LAT] - lat;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = { name, row };
      }
    }
  }
  if (!best) return null;
  return describe(seg, best.name, seg.streets[best.name], best.row, best.row[FROM]);
}

/** Link oficial de verificación del tramo en barcelona.cat. */
export const calcLink = (seg: Pick<Segments, "calcUrl">, calcid: string): string =>
  `${seg.calcUrl ?? DEFAULT_CALC_URL}${calcid}`;

/**
 * Un punto por tramo geocodificado, para la capa del mosaico (components/map/mosaico.ts).
 * `rango` es el mismo bloque que muestra findDay (tramos consecutivos con el mismo día).
 */
export function toPointsGeoJSON(seg: Segments): FeatureCollection<Point, CalendarCellProps> {
  const features: FeatureCollection<Point, CalendarCellProps>["features"] = [];
  for (const [calle, rows] of Object.entries(seg.streets)) {
    let lo = 0;
    while (lo < rows.length) {
      const first = rows[lo];
      let hi = lo;
      while (hi < rows.length - 1 && rows[hi + 1][DAY] === first[DAY] && rows[hi + 1][SACAR] === first[SACAR]) hi++;
      const rango = blockRange(rows, first);
      for (let i = lo; i <= hi; i++) {
        const row = rows[i];
        if (row[LAT] === null || row[LON] === null || row[CALCID] === null) continue;
        features.push({
          type: "Feature",
          geometry: { type: "Point", coordinates: [row[LON], row[LAT]] },
          properties: { segment_id: row[CALCID], day: seg.days[row[DAY]], calle, rango },
        });
      }
      lo = hi + 1;
    }
  }
  return { type: "FeatureCollection", features };
}
