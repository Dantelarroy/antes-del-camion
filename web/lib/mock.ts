// Datos falsos para desarrollar la UI sin esperar a Supabase.
// Se reemplazan por la consulta real cuando se mergee feat/a-supabase.
import type { Item } from "./types";

const inHours = (h: number) => new Date(Date.now() + h * 3600_000).toISOString();

const ficha = (que_es: string, size: "pequeno" | "grande") => ({
  que_es,
  estado: "bueno",
  size,
  personas: size === "pequeno" ? (1 as const) : (2 as const),
  texto: { es: que_es, ca: que_es, en: que_es },
  publicable: true,
});

export const MOCK_ITEMS: Item[] = [
  { id: "m1", owner: "u1", photo_url: "", ficha: ficha("Silla de madera", "pequeno"), size: "pequeno", segment_id: "s1", lat: 41.3849, lon: 2.1771, collection_day: "jue", deadline_at: inHours(30), status: "anunciado" },
  { id: "m2", owner: "u2", photo_url: "", ficha: ficha("Escritorio blanco", "grande"), size: "grande", segment_id: "s2", lat: 41.3862, lon: 2.1758, collection_day: "mar", deadline_at: inHours(10), status: "anunciado" },
  { id: "m3", owner: "u3", photo_url: "", ficha: ficha("Estantería", "grande"), size: "grande", segment_id: "s3", lat: 41.3835, lon: 2.1802, collection_day: "vie", deadline_at: inHours(-0.5), status: "en_la_acera" },
  { id: "m4", owner: "u4", photo_url: "", ficha: ficha("Lámpara de pie", "pequeno"), size: "pequeno", segment_id: "s4", lat: 41.3876, lon: 2.1712, collection_day: "mie", deadline_at: inHours(50), status: "anunciado" },
  { id: "m5", owner: "u5", photo_url: "", ficha: ficha("Sofá de dos plazas", "grande"), size: "grande", segment_id: "s5", lat: 41.3903, lon: 2.1650, collection_day: "lun", deadline_at: inHours(20), status: "reservado" },
];
