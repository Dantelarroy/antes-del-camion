// Reglas de incentivos (docs/spec.md, «Incentivos» y «Reputación»).
// Se premia el rescate, nunca el tirar: solo puntúa un rescate verificado con el código.
import type { Item } from "./types";

export const POINTS_BY_SIZE = { pequeno: 1, grande: 3 } as const;
export const SIDEWALK_BONUS = 1; // rescatado «en la acera» (20-22 h)
export const ZERO_TRUCK_BONUS = 2; // al donante al ganar «Cero camión»
export const MAX_RESCUES_PER_DAY = 5; // antifraude (N de la spec)

/** Puntos de un rescate verificado. Donante y rescatador ganan lo mismo. */
export function pointsForRescue(item: Item, onSidewalk: boolean): number {
  return POINTS_BY_SIZE[item.size] + (onSidewalk ? SIDEWALK_BONUS : 0);
}

/** Fiabilidad = retiros completados / reservas (1 si aún no reservó). */
export function reliability(pickupsOk: number, pickupsTotal: number): number {
  return pickupsTotal === 0 ? 1 : pickupsOk / pickupsTotal;
}

/** Cuenta nueva: 1 reserva activa; fiabilidad ≥ 80 %: hasta 3. */
export function maxActiveReservations(pickupsOk: number, pickupsTotal: number): number {
  return pickupsTotal > 0 && reliability(pickupsOk, pickupsTotal) >= 0.8 ? 3 : 1;
}

export interface Badge {
  id: "nocturno" | "jueves" | "cero_camion";
  name: string;
  emoji: string;
  how: string;
}

export const BADGES: Badge[] = [
  { id: "nocturno", name: "Rescatador nocturno", emoji: "🌙", how: "Rescata algo en la acera entre las 20 y las 22 h." },
  { id: "jueves", name: "Vecino del jueves", emoji: "📅", how: "Rescata algo en tu propio día de recogida." },
  { id: "cero_camion", name: "Cero camión", emoji: "🚫🚛", how: `Que todo lo que publiques se rescate. +${ZERO_TRUCK_BONUS} puntos.` },
];
