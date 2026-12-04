// Contrato compartido entre frente A (backend), B (UI) y C (datos).
// Cambios aquí: avisar al equipo y mergear solos.

// Mismos valores que items.collection_day y data/out/segments.json.
export type Day = "lunes" | "martes" | "miercoles" | "jueves" | "viernes";
export type CollectionDay = Day | "a_demanda";

export type ItemStatus =
  | "anunciado"
  | "reservado"
  | "rescatado"
  | "en_la_acera"
  | "camion";

export type ItemSize = "pequeno" | "grande";

/**
 * Ficha guardada en `items.ficha` y que lee la UI.
 * `/api/ficha` devuelve `FichaIA` (lib/ficha.ts, sigue docs/spec.md);
 * `toSharedFicha()` la convierte a esta forma al publicar.
 */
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
  photo_url: string | null;
  ficha: Ficha;
  size: ItemSize;
  kg?: number | null; // solo informativo
  segment_id: string; // calcid del Ajuntament (data/out/segments.json), único por tramo
  lat: number;
  lon: number;
  barrio?: string | null;
  collection_day: CollectionDay;
  deadline_at: string | null; // ISO, día D a las 20:00; null en «a demanda»
  status: ItemStatus;
  created_at?: string;
  // Identidad (no son columnas de `items`: los añade useItems con Supabase; undefined en modo demo).
  owner_alias?: string | null; // alias de quien lo publicó (null si no puso nombre)
  collector_alias?: string | null; // alias de quien lo tiene reservado (solo si status = reservado)
  reserved_by_me?: boolean; // la reserva activa es mía
}

/** Propiedades de cada polígono de data/calendar.geojson (frente C). */
export interface CalendarCellProps {
  segment_id: string; // calcid del Ajuntament, igual que items.segment_id
  day: CollectionDay;
  calle: string;
  rango: string; // p. ej. "22-30"
}
