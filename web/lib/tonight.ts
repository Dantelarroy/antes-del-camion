// Modo «esta noche» (spec: Rescatador, paso 5; capa «Esta noche»; avisos).
import type { Item } from "./types";
import { urgencyOf } from "./urgency";

/** Hora y minutos en Barcelona. */
function madridClock(now: number): { h: number; m: number } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Europe/Madrid",
  }).formatToParts(new Date(now));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return { h: get("hour"), m: get("minute") };
}

/** 19:30-22:00: las celdas de hoy brillan y aparece el aviso. */
export function isTonightWindow(now: number): boolean {
  const { h, m } = madridClock(now);
  const mins = h * 60 + m;
  return mins >= 19 * 60 + 30 && mins < 22 * 60;
}

/** Lo que está en la acera ahora mismo (y no reservado). */
export function onSidewalk(items: Item[], now: number): Item[] {
  return items.filter((i) => urgencyOf(i, now) === "acera");
}

type LngLat = [number, number];

/** Distancia en km (haversine). */
export function km(a: LngLat, b: LngLat): number {
  const rad = Math.PI / 180;
  const dLat = (b[1] - a[1]) * rad;
  const dLon = (b[0] - a[0]) * rad;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(s));
}

export interface RouteStop {
  item: Item;
  /** km desde la parada anterior (o desde el origen). */
  leg: number;
}

export interface TonightRoute {
  stops: RouteStop[];
  totalKm: number;
  minutes: number;
  path: LngLat[];
}

const WALK_KMH = 4.5;
/** Las calles no son rectas: factor sobre la distancia en línea recta. */
const DETOUR = 1.3;

/** Ruta a pie por vecino más cercano desde `origin`. */
export function walkingRoute(items: Item[], origin: LngLat): TonightRoute {
  const left = [...items];
  const stops: RouteStop[] = [];
  const path: LngLat[] = [origin];
  let here = origin;
  let total = 0;
  while (left.length) {
    let bi = 0;
    let bd = Infinity;
    left.forEach((it, i) => {
      const d = km(here, [it.lon, it.lat]);
      if (d < bd) {
        bd = d;
        bi = i;
      }
    });
    const [next] = left.splice(bi, 1);
    const leg = bd * DETOUR;
    total += leg;
    stops.push({ item: next, leg });
    here = [next.lon, next.lat];
    path.push(here);
  }
  return { stops, totalKm: total, minutes: Math.round((total / WALK_KMH) * 60), path };
}

export function formatKm(k: number): string {
  return k < 1 ? `${Math.round(k * 1000 / 10) * 10} m` : `${k.toFixed(1).replace(".", ",")} km`;
}
