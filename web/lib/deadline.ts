// Día D a las 20:00 (hora de Barcelona) a partir del día de recogida del portal.
// Sin dependencias: la zona horaria y el cambio de hora salen de Intl.
import type { CollectionDay, Day, ItemStatus } from "./types";

const TZ = "Europe/Madrid";
const WEEKDAY: Record<Day, number> = { lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5 };
const SHORT_DAY = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const HOUR = 3600_000;

export interface Deadline {
  /** ISO con el desfase de Madrid, p. ej. "2026-12-10T20:00:00+01:00"; null en «a demanda». */
  deadline_at: string | null;
  status: Extract<ItemStatus, "anunciado" | "en_la_acera">;
}

/** Fecha y hora de pared en Madrid para un instante. */
function madridParts(t: number) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(new Date(t));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return { y: get("year"), m: get("month"), d: get("day"), h: get("hour"), min: get("minute"), s: get("second") };
}

/** Desfase de Madrid respecto de UTC en ese instante, en ms (+1 h invierno, +2 h verano). */
function offsetAt(t: number): number {
  const p = madridParts(t);
  return Date.UTC(p.y, p.m - 1, p.d, p.h, p.min, p.s) - Math.floor(t / 1000) * 1000;
}

/** Instante UTC de una hora de pared en Madrid (correcto también en los días de cambio de hora). */
function madridToUtc(y: number, m: number, d: number, h: number): number {
  const wall = Date.UTC(y, m - 1, d, h);
  const guess = wall - offsetAt(wall);
  return wall - offsetAt(guess);
}

function isoWithOffset(t: number): string {
  const off = offsetAt(t);
  const p = madridParts(t);
  const pad = (n: number) => String(n).padStart(2, "0");
  const sign = off >= 0 ? "+" : "-";
  const oh = Math.floor(Math.abs(off) / HOUR);
  const om = Math.round((Math.abs(off) % HOUR) / 60_000);
  return `${p.y}-${pad(p.m)}-${pad(p.d)}T${pad(p.h)}:${pad(p.min)}:${pad(p.s)}${sign}${pad(oh)}:${pad(om)}`;
}

/**
 * Próximo día D a las 20:00 en Madrid.
 * - D es hoy y aún no son las 20:00 → hoy a las 20:00.
 * - D es hoy entre las 20:00 y las 22:00 → entra directo «en la acera» (spec).
 * - D es hoy y ya pasó el camión (22:00) → el D de la semana que viene.
 * - «a demanda» → sin deadline.
 */
export function nextDeadline(day: CollectionDay, now: Date = new Date()): Deadline {
  if (day === "a_demanda") return { deadline_at: null, status: "anunciado" };
  const t = now.getTime();
  const p = madridParts(t);
  const today = new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay();
  let ahead = (WEEKDAY[day] - today + 7) % 7;
  if (ahead === 0 && p.h >= 22) ahead = 7;
  const target = new Date(Date.UTC(p.y, p.m - 1, p.d + ahead));
  const at = madridToUtc(target.getUTCFullYear(), target.getUTCMonth() + 1, target.getUTCDate(), 20);
  return { deadline_at: isoWithOffset(at), status: at <= t ? "en_la_acera" : "anunciado" };
}

/** «jue 20:00 · quedan 6 d» */
export function deadlineLabel(deadlineAt: string, now: number = Date.now()): string {
  const at = new Date(deadlineAt).getTime();
  const p = madridParts(at);
  const dow = new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay();
  const when = `${SHORT_DAY[dow]} ${String(p.h).padStart(2, "0")}:${String(p.min).padStart(2, "0")}`;
  const h = (at - now) / HOUR;
  if (h <= 0) return `${when} · en la acera`;
  if (h < 1) return `${when} · quedan ${Math.max(1, Math.round(h * 60))} min`;
  if (h < 24) return `${when} · quedan ${Math.floor(h)} h`;
  return `${when} · quedan ${Math.round(h / 24)} d`;
}
