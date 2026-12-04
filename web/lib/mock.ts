// Datos falsos para desarrollar la UI sin esperar a Supabase.
// Se usan solo si faltan NEXT_PUBLIC_SUPABASE_URL / _ANON_KEY.
import type { CollectionDay, Item, ItemSize, ItemStatus } from "./types";

const inHours = (h: number) => new Date(Date.now() + h * 3600_000).toISOString();

function mock(
  id: string,
  que_es: string,
  size: ItemSize,
  lat: number,
  lon: number,
  collection_day: CollectionDay,
  hours: number | null,
  status: ItemStatus = "anunciado",
  barrio = "el Gòtic",
): Item {
  return {
    id,
    owner: `u-${id}`,
    photo_url: null,
    ficha: {
      que_es,
      estado: "Buen estado",
      size,
      personas: size === "pequeno" ? 1 : 2,
      texto: { es: que_es, ca: que_es, en: que_es },
      publicable: true,
    },
    size,
    segment_id: `s-${id}`,
    lat,
    lon,
    barrio,
    collection_day,
    deadline_at: hours === null ? null : inHours(hours),
    status,
  };
}

export const MOCK_ITEMS: Item[] = [
  mock("m1", "Silla de madera", "pequeno", 41.3849, 2.1771, "jueves", 30),
  mock("m2", "Escritorio blanco", "grande", 41.3862, 2.1758, "martes", 10),
  mock("m3", "Estantería de pino", "grande", 41.3835, 2.1802, "viernes", -0.5, "en_la_acera"),
  mock("m4", "Lámpara de pie", "pequeno", 41.3876, 2.1712, "miercoles", 50, "anunciado", "Sant Pere, Santa Caterina i la Ribera"),
  mock("m5", "Sofá de dos plazas", "grande", 41.3903, 2.165, "lunes", 20, "reservado", "la Dreta de l'Eixample"),
  mock("m6", "Mesita de noche", "pequeno", 41.3858, 2.1785, "jueves", 6),
  mock("m7", "Cómoda con 4 cajones", "grande", 41.3821, 2.1745, "viernes", -1, "en_la_acera"),
  mock("m8", "Espejo de pared", "pequeno", 41.3955, 2.1612, "miercoles", 70, "anunciado", "la Dreta de l'Eixample"),
  mock("m9", "Silla de oficina", "pequeno", 41.4031, 2.1569, "martes", 15, "anunciado", "la Vila de Gràcia"),
  mock("m10", "Somier de 90", "grande", 41.4012, 2.1603, "lunes", null, "anunciado", "la Vila de Gràcia"),
  mock("m11", "Silla plegable", "pequeno", 41.3868, 2.1795, "viernes", -0.2, "en_la_acera", "Sant Pere, Santa Caterina i la Ribera"),
  mock("m12", "Mesa de comedor", "grande", 41.3829, 2.1712, "viernes", -0.8, "en_la_acera"),
];
