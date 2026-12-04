// Puntos verdes de Barcelona (Open Data BCN, CC BY 4.0) en /puntos-verdes.json.
import { km } from "./tonight";

export interface PuntoVerde {
  nombre: string;
  direccion: string;
  barrio: string | null;
  lat: number;
  lon: number;
}

export const PAID_PICKUP_URL =
  "https://ajuntament.barcelona.cat/neteja-i-residus/en/household-waste-collection/other-types-waste-collection-system/old-furniture-and-junk-collection";
export const FINDER_URL = "https://w33.bcn.cat/planolBCN/";

let cache: Promise<PuntoVerde[] | null> | null = null;

/** null si el archivo no existe todavía. */
export function loadPuntosVerdes(): Promise<PuntoVerde[] | null> {
  cache ??= fetch("/puntos-verdes.json")
    .then((r) => (r.ok ? (r.json() as Promise<PuntoVerde[]>) : null))
    .catch(() => null);
  return cache;
}

export function nearestPuntoVerde(list: PuntoVerde[], origin: [number, number]) {
  let best: PuntoVerde | null = null;
  let bestKm = Infinity;
  for (const p of list) {
    const d = km(origin, [p.lon, p.lat]);
    if (d < bestKm) {
      bestKm = d;
      best = p;
    }
  }
  return best ? { punto: best, km: bestKm } : null;
}
