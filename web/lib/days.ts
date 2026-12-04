import type { CollectionDay } from "./types";

// Paleta Okabe-Ito (apta para daltonismo), una por día.
export const DAY_COLORS: Record<CollectionDay, string> = {
  lun: "#E69F00",
  mar: "#56B4E9",
  mie: "#009E73",
  jue: "#F0E442",
  vie: "#CC79A7",
  demanda: "#8a8a8a",
};

export const DAY_LABELS: Record<CollectionDay, string> = {
  lun: "Lunes",
  mar: "Martes",
  mie: "Miércoles",
  jue: "Jueves",
  vie: "Viernes",
  demanda: "A demanda",
};

export const DAYS = ["lun", "mar", "mie", "jue", "vie"] as const;
