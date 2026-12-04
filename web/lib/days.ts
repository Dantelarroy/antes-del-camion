import type { CollectionDay } from "./types";

// Paleta Okabe-Ito (apta para daltonismo), una por día.
export const DAY_COLORS: Record<CollectionDay, string> = {
  lunes: "#E69F00",
  martes: "#56B4E9",
  miercoles: "#009E73",
  jueves: "#F0E442",
  viernes: "#CC79A7",
  a_demanda: "#8a8a8a",
};

export const DAY_LABELS: Record<CollectionDay, string> = {
  lunes: "Lunes",
  martes: "Martes",
  miercoles: "Miércoles",
  jueves: "Jueves",
  viernes: "Viernes",
  a_demanda: "A demanda",
};

export const DAYS = ["lunes", "martes", "miercoles", "jueves", "viernes"] as const;
