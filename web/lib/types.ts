// Contrato compartido entre frente A (backend), B (UI) y C (datos).
// Cambios aquí: avisar al equipo y mergear solos.

export type Day = "lun" | "mar" | "mie" | "jue" | "vie";
export type CollectionDay = Day | "demanda";

export type ItemStatus =
  | "anunciado"
  | "reservado"
  | "rescatado"
  | "en_la_acera"
  | "camion";

export type ItemSize = "pequeno" | "grande";

/** Respuesta de /api/ficha (frente A). */
export interface Ficha {
  que_es: string;
  estado: string;
  medidas?: string;
  size: ItemSize;
  personas: 1 | 2;
  kg?: number;
  texto: { es: string; ca: string; en: string };
  publicable: boolean;
  motivo_no_publicable?: string;
}

/** Fila de la tabla `items` (supabase/schema.sql). */
export interface Item {
  id: string;
  owner: string;
  photo_url: string;
  ficha: Ficha;
  size: ItemSize;
  segment_id: string;
  lat: number;
  lon: number;
  collection_day: CollectionDay;
  deadline_at: string; // ISO
  status: ItemStatus;
}

/** Propiedades de cada polígono de data/calendar.geojson (frente C). */
export interface CalendarCellProps {
  segment_id: string;
  day: CollectionDay;
  calle: string;
  rango: string; // p. ej. "22-30"
}
