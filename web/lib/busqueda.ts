// Búsqueda en lenguaje natural (frente A, issue #11).
// El modelo traduce la frase a un `FiltroBusqueda` en /api/busqueda; aquí está el
// esquema, la validación y el filtrado (puro), compartidos por servidor y cliente.
import type { Segments } from "./calendar";
import { normalize } from "./calendar";
import { km } from "./tonight";
import type { Item, ItemSize } from "./types";

/**
 * Categorías que entiende la búsqueda. Son las que suele producir
 * `FichaIA.categoria` (lib/ficha.ts: sustantivo corto en español, «silla, sofá, mesa»).
 * Como `items.ficha` no guarda la categoría, se casa por palabras clave
 * contra `ficha.que_es` y `ficha.texto.es`.
 */
export const CATEGORIAS: Record<string, string[]> = {
  silla: ["silla", "taburete", "banqueta"],
  sillón: ["sillon", "butaca"],
  sofá: ["sofa", "chaise longue"],
  mesa: ["mesa", "mesita"],
  escritorio: ["escritorio", "mesa de estudio"],
  estantería: ["estanteria", "libreria", "estante", "balda"],
  armario: ["armario", "ropero"],
  cómoda: ["comoda", "cajonera"],
  cama: ["cama", "somier", "litera", "cuna"],
  colchón: ["colchon"],
  lámpara: ["lampara", "flexo"],
  espejo: ["espejo"],
  mueble: ["mueble", "aparador", "zapatero", "mueble tv"],
  electrodoméstico: ["lavadora", "microondas", "horno", "televisor", "tele", "secadora"],
};
export const CATEGORIA_NOMBRES = Object.keys(CATEGORIAS);

/** Barrios de public/segments.json (`barrios`), en el mismo orden. */
export const BARRIOS = [
  "el Carmel", "el Coll", "Vallcarca i els Penitents", "Sants-Badal", "el Camp de l'Arpa del Clot",
  "les Tres Torres", "Sarrià", "el Poble-sec", "el Putxet i el Farró", "el Tibidabo i les Planes",
  "Sant Gervasi - Galvany", "el Baix Guinardó", "la Vila Olímpica del Poblenou", "Sant Andreu de Palomar",
  "el Bon Pastor", "Vallbona", "la Vila de Gràcia", "Horta", "Torre Baró", "Canyelles", "el Besòs i el Maresme",
  "el Congrés i els Indians", "Vilapicina i la Torre Llobeta", "el Gòtic", "Sants", "la Verneda i la Pau",
  "el Raval", "la Prosperitat", "la Sagrera", "la Font de la Guatlla", "Santa Caterina i la Ribera",
  "la Marina de Port", "el Parc i la Llacuna del Poblenou", "la Teixonera", "la Barceloneta",
  "la Nova Esquerra de l'Eixample", "l'Antiga Esquerra de l'Eixample", "Verdun", "Montbau", "les Roquetes",
  "Can Baró", "el Camp d'en Grassot i Gràcia Nova", "Zona Franca-Port", "la Marina del Prat Vermell",
  "Sant Gervasi - la Bonanova", "el Guinardó", "Sant Martí de Provençals", "Hostafrancs", "Can Peguera",
  "el Turó de la Peira", "la Guineueta", "Diagonal Mar i el Front Marítim del Poblenou", "Pedralbes",
  "la Dreta de l'Eixample", "Provençals del Poblenou", "el Poblenou", "la Sagrada Família", "Navas",
  "la Font d'en Fargues", "Porta", "la Maternitat i Sant Ramon", "el Fort Pienc", "el Clot",
  "Sant Genís dels Agudells", "la Trinitat Vella", "la Salut", "la Bordeta", "la Vall d'Hebron",
  "Baró de Viver", "Ciutat Meridiana", "la Clota", "Sant Antoni", "la Trinitat Nova", "la Maternitat",
] as const;

/** Radio por defecto alrededor del centro de un barrio. */
export const RADIO_BARRIO_KM = 1.5;
export const MAX_Q = 200;

export interface FiltroBusqueda {
  categoria: string | null;
  personas_max: 1 | 2 | null;
  size: ItemSize | null;
  barrio: string | null;
  radio_km: number | null;
  /** Resumen corto en español de lo que se entendió. */
  texto: string;
}

/** Respuesta de POST /api/busqueda. */
export interface BusquedaResponse {
  filtro: FiltroBusqueda;
  latency_ms: number;
  model: string;
}

const nullable = (schema: Record<string, unknown>) => ({ anyOf: [schema, { type: "null" }] });

/** JSON Schema para Structured Outputs (strict). */
export const BUSQUEDA_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["categoria", "personas_max", "size", "barrio", "radio_km", "texto"],
  properties: {
    categoria: nullable({ type: "string", enum: CATEGORIA_NOMBRES }),
    personas_max: nullable({ type: "integer", enum: [1, 2] }),
    size: nullable({ type: "string", enum: ["pequeno", "grande"] }),
    barrio: nullable({ type: "string", enum: [...BARRIOS] }),
    radio_km: { type: ["number", "null"] },
    texto: { type: "string" },
  },
} as const;

/** Valida y normaliza la salida del modelo. null si no encaja. */
export function parseFiltro(raw: unknown): FiltroBusqueda | null {
  if (!raw || typeof raw !== "object") return null;
  const f = raw as Record<string, unknown>;
  const categoria = f.categoria === null || CATEGORIA_NOMBRES.includes(f.categoria as string) ? f.categoria : undefined;
  const personas = f.personas_max === null || f.personas_max === 1 || f.personas_max === 2 ? f.personas_max : undefined;
  const size = f.size === null || f.size === "pequeno" || f.size === "grande" ? f.size : undefined;
  const barrio = f.barrio === null || (BARRIOS as readonly string[]).includes(f.barrio as string) ? f.barrio : undefined;
  const radio = f.radio_km === null || (typeof f.radio_km === "number" && f.radio_km > 0) ? f.radio_km : undefined;
  if ([categoria, personas, size, barrio, radio].includes(undefined) || typeof f.texto !== "string") return null;
  return {
    categoria: categoria as string | null,
    personas_max: personas as 1 | 2 | null,
    size: size as ItemSize | null,
    barrio: barrio as string | null,
    radio_km: radio === null ? null : Math.min(radio as number, 10),
    texto: f.texto.trim(),
  };
}

type LngLat = [number, number];

/** Centro de un barrio: media de los portales de segments.json con ese barrio. */
export function centroBarrio(seg: Pick<Segments, "barrios" | "streets">, barrio: string): LngLat | null {
  const idx = seg.barrios.findIndex((b) => normalize(b) === normalize(barrio));
  if (idx < 0) return null;
  let lat = 0;
  let lon = 0;
  let n = 0;
  for (const rows of Object.values(seg.streets)) {
    for (const r of rows) {
      if (r[7] === idx && r[5] !== null && r[6] !== null) {
        lat += r[5];
        lon += r[6];
        n++;
      }
    }
  }
  return n ? [lon / n, lat / n] : null;
}

function casaCategoria(item: Item, categoria: string): boolean {
  const claves = CATEGORIAS[categoria] ?? [normalize(categoria)];
  const texto = normalize(`${item.ficha.que_es} ${item.ficha.texto?.es ?? ""}`);
  return claves.some((k) => new RegExp(`\\b${k}`).test(texto));
}

/**
 * Filtra los muebles con el filtro. Puro.
 * `centro` (lon, lat) activa el filtro por distancia: `radio_km` o, si hay barrio,
 * RADIO_BARRIO_KM. Sin centro pero con barrio, casa por `item.barrio`.
 */
export function aplicarFiltro(items: Item[], filtro: FiltroBusqueda, centro?: LngLat | null): Item[] {
  const radio = filtro.radio_km ?? (filtro.barrio ? RADIO_BARRIO_KM : null);
  return items.filter((it) => {
    if (filtro.categoria && !casaCategoria(it, filtro.categoria)) return false;
    if (filtro.personas_max === 1 && it.size !== "pequeno") return false;
    if (filtro.size && it.size !== filtro.size) return false;
    if (centro && radio !== null) return km(centro, [it.lon, it.lat]) <= radio;
    if (filtro.barrio) return !!it.barrio && normalize(it.barrio) === normalize(filtro.barrio);
    return true;
  });
}

/** Chips visibles del filtro: clave (para quitarla) y etiqueta. */
export function chipsDe(f: FiltroBusqueda): { key: keyof FiltroBusqueda; label: string }[] {
  const chips: { key: keyof FiltroBusqueda; label: string }[] = [];
  if (f.categoria) chips.push({ key: "categoria", label: f.categoria });
  if (f.personas_max) chips.push({ key: "personas_max", label: f.personas_max === 1 ? "1 persona" : "hasta 2 personas" });
  if (f.size) chips.push({ key: "size", label: f.size === "pequeno" ? "pequeño" : "grande" });
  if (f.barrio) chips.push({ key: "barrio", label: `cerca de ${f.barrio}` });
  if (f.radio_km) chips.push({ key: "radio_km", label: `${String(f.radio_km).replace(".", ",")} km` });
  return chips;
}
