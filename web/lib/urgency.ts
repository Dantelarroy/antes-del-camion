import type { Item } from "./types";

export type Urgency = "tranquilo" | "pronto" | "acera" | "reservado";

/** Verde >24 h · ámbar <24 h · rojo pulsante en la acera (spec, capa «Muebles»). */
export const URGENCY_COLORS: Record<Urgency, string> = {
  tranquilo: "#22c55e",
  pronto: "#f59e0b",
  acera: "#ef4444",
  reservado: "#737373",
};

const HOUR = 3600_000;
/** Ventana que representa el anillo completo de cuenta atrás. */
const RING_WINDOW_H = 72;

export function hoursLeft(item: Item, now = Date.now()): number | null {
  if (!item.deadline_at) return null;
  return (new Date(item.deadline_at).getTime() - now) / HOUR;
}

export function urgencyOf(item: Item, now = Date.now()): Urgency {
  if (item.status === "reservado") return "reservado";
  if (item.status === "en_la_acera") return "acera";
  const h = hoursLeft(item, now);
  if (h === null) return "tranquilo";
  if (h <= 0) return "acera";
  return h < 24 ? "pronto" : "tranquilo";
}

/** Fracción 0..1 del anillo que queda por consumir. */
export function ringFraction(item: Item, now = Date.now()): number {
  if (item.status === "en_la_acera") return 1;
  const h = hoursLeft(item, now);
  if (h === null) return 1;
  return Math.max(0, Math.min(1, h / RING_WINDOW_H));
}

/** Cuenta atrás como clave de i18n + número (ver lib/i18n/strings.ts, «cd.*»). */
export function countdownParts(
  item: Item,
  now = Date.now(),
): { key: "cd.reserved" | "cd.sidewalk" | "cd.demanda" | "cd.min" | "cd.hours" | "cd.days"; n?: number } {
  if (item.status === "reservado") return { key: "cd.reserved" };
  if (item.status === "en_la_acera") return { key: "cd.sidewalk" };
  const h = hoursLeft(item, now);
  if (h === null) return { key: "cd.demanda" };
  if (h <= 0) return { key: "cd.sidewalk" };
  if (h < 1) return { key: "cd.min", n: Math.max(1, Math.round(h * 60)) };
  if (h < 48) return { key: "cd.hours", n: Math.floor(h) };
  return { key: "cd.days", n: Math.floor(h / 24) };
}

/** Texto corto de la cuenta atrás (castellano). */
export function countdownLabel(item: Item, now = Date.now()): string {
  if (item.status === "reservado") return "Reservado";
  if (item.status === "en_la_acera") return "En la acera hasta las 22 h";
  const h = hoursLeft(item, now);
  if (h === null) return "A demanda";
  if (h <= 0) return "En la acera hasta las 22 h";
  if (h < 1) return `Faltan ${Math.max(1, Math.round(h * 60))} min`;
  if (h < 48) return `Faltan ${Math.floor(h)} h`;
  return `Faltan ${Math.floor(h / 24)} días`;
}

/** Fase de la barra portal → acera → camión. */
export function phaseOf(item: Item, now = Date.now()): 0 | 1 | 2 {
  if (item.status === "camion") return 2;
  return urgencyOf(item, now) === "acera" ? 1 : 0;
}

export const VISIBLE_STATUSES = new Set(["anunciado", "reservado", "en_la_acera"]);

/** Orden del bottom sheet: primero lo más urgente. */
export function byUrgency(a: Item, b: Item, now = Date.now()): number {
  const rank = (i: Item) => ({ acera: 0, pronto: 1, tranquilo: 2, reservado: 3 })[urgencyOf(i, now)];
  const r = rank(a) - rank(b);
  if (r !== 0) return r;
  return (hoursLeft(a, now) ?? Infinity) - (hoursLeft(b, now) ?? Infinity);
}
