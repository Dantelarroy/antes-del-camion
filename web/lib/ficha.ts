// Ficha que devuelve la IA en /api/ficha (frente A).
// Sin dependencias de servidor: lo usan tanto el route handler como la UI.
import type { Ficha, ItemSize } from "./types";

export type EstadoFicha = "bueno" | "usable" | "roto";

export interface MedidasCm {
  ancho: number | null;
  alto: number | null;
  fondo: number | null;
}

export interface FichaIA {
  categoria: string;
  titulo: string;
  estado: EstadoFicha;
  medidas_cm: MedidasCm;
  /** pequeno = 1 persona, grande = 2 personas. Define los puntos. */
  size: ItemSize;
  /** Solo informativo: no cuenta para nada. */
  kg: number | null;
  personas: 1 | 2;
  textos: { es: string; ca: string; en: string };
  no_recogible: { valor: boolean; motivo: string | null };
}

/** Respuesta completa de POST /api/ficha. */
export interface FichaResponse {
  ficha: FichaIA;
  latency_ms: number;
  model: string;
}

export const ESTADOS: readonly EstadoFicha[] = ["bueno", "usable", "roto"];

const nullableNumber = { type: ["number", "null"] } as const;

/** JSON Schema para Structured Outputs (strict: todo required, sin extras). */
export const FICHA_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "categoria",
    "titulo",
    "estado",
    "medidas_cm",
    "size",
    "kg",
    "personas",
    "textos",
    "no_recogible",
  ],
  properties: {
    categoria: { type: "string", description: "Categoría corta en español, p. ej. silla, sofá, mesa." },
    titulo: { type: "string", description: "Título corto en español, máximo 5 palabras." },
    estado: { type: "string", enum: ["bueno", "usable", "roto"] },
    medidas_cm: {
      type: "object",
      additionalProperties: false,
      required: ["ancho", "alto", "fondo"],
      properties: { ancho: nullableNumber, alto: nullableNumber, fondo: nullableNumber },
    },
    size: {
      type: "string",
      enum: ["pequeno", "grande"],
      description: "pequeno si lo carga 1 persona; grande si hacen falta 2.",
    },
    kg: nullableNumber,
    personas: { type: "integer", enum: [1, 2] },
    textos: {
      type: "object",
      additionalProperties: false,
      required: ["es", "ca", "en"],
      properties: {
        es: { type: "string" },
        ca: { type: "string" },
        en: { type: "string" },
      },
    },
    no_recogible: {
      type: "object",
      additionalProperties: false,
      required: ["valor", "motivo"],
      properties: {
        valor: { type: "boolean" },
        motivo: { type: ["string", "null"] },
      },
    },
  },
} as const;

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isNumOrNull = (v: unknown) => v === null || isNum(v);
const isStr = (v: unknown): v is string => typeof v === "string";

/**
 * Valida la salida del modelo. Devuelve null si no encaja.
 * Normaliza `personas` a partir de `size`, que es el dato que manda.
 */
export function parseFicha(raw: unknown): FichaIA | null {
  if (!raw || typeof raw !== "object") return null;
  const f = raw as Record<string, unknown>;
  const m = f.medidas_cm as Record<string, unknown> | undefined;
  const t = f.textos as Record<string, unknown> | undefined;
  const n = f.no_recogible as Record<string, unknown> | undefined;
  const ok =
    isStr(f.categoria) &&
    isStr(f.titulo) &&
    f.titulo.trim().length > 0 &&
    ESTADOS.includes(f.estado as EstadoFicha) &&
    (f.size === "pequeno" || f.size === "grande") &&
    isNumOrNull(f.kg) &&
    !!m && isNumOrNull(m.ancho) && isNumOrNull(m.alto) && isNumOrNull(m.fondo) &&
    !!t && isStr(t.es) && isStr(t.ca) && isStr(t.en) &&
    !!n && typeof n.valor === "boolean" && (n.motivo === null || isStr(n.motivo));
  if (!ok) return null;
  const ficha = raw as FichaIA;
  return { ...ficha, personas: ficha.size === "grande" ? 2 : 1 };
}

const fmtMedidas = ({ ancho, alto, fondo }: MedidasCm) => {
  const parts = [ancho, alto, fondo].filter(isNum);
  return parts.length ? `${parts.join(" × ")} cm` : undefined;
};

/** Convierte a la forma compartida `Ficha` de lib/types.ts (columna `items.ficha`). */
export function toSharedFicha(f: FichaIA): Ficha {
  return {
    que_es: f.titulo,
    estado: f.estado,
    medidas: fmtMedidas(f.medidas_cm),
    size: f.size,
    personas: f.size === "grande" ? 2 : 1,
    kg: f.kg ?? undefined,
    texto: f.textos,
    publicable: !f.no_recogible.valor,
    motivo_no_publicable: f.no_recogible.motivo ?? undefined,
  };
}
