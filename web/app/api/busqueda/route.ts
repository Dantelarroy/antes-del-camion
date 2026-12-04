// POST /api/busqueda
// Entrada: JSON { q: string } (frase libre, máx. 200 caracteres).
// Salida: { filtro, latency_ms, model } o { error } con 4xx/5xx.
import OpenAI from "openai";
import {
  BARRIOS,
  BUSQUEDA_JSON_SCHEMA,
  CATEGORIA_NOMBRES,
  MAX_Q,
  parseFiltro,
  type BusquedaResponse,
  type FiltroBusqueda,
} from "@/lib/busqueda";

export const maxDuration = 15;

const PROMPT = `Eres el buscador de una app de Barcelona para rescatar muebles y trastos que la gente deja en la calle.
Convierte la frase del usuario en un filtro. Usa null en lo que no diga.
- categoria: una de [${CATEGORIA_NOMBRES.join(", ")}] o null. «mesa para estudiar» o «escritorio» = escritorio.
- personas_max: 1 si quiere algo que pueda cargar solo/a; 2 si dice que van dos; si no, null.
- size: "pequeno" o "grande" solo si lo pide explícitamente (p. ej. «sofá grande»); si no, null.
- barrio: el barrio exacto de la lista que mejor encaje con el lugar que nombra, o null. «Gràcia» = la Vila de Gràcia; «Poblenou» = el Poblenou; «Born» = Santa Caterina i la Ribera.
- radio_km: solo si da una distancia explícita («a 500 m» = 0.5) o dice «cerca de mí» sin distancia (= 1). «Cerca de <barrio>» sin distancia = null.
- texto: resumen muy corto en español de lo que busca, máximo 8 palabras.
Barrios válidos: ${BARRIOS.join("; ")}.`;

class BusquedaError extends Error {}

async function callModel(client: OpenAI, model: string, q: string): Promise<FiltroBusqueda> {
  const response = await client.responses.create({
    model,
    reasoning: { effort: "none" },
    instructions: PROMPT,
    input: q,
    text: {
      format: { type: "json_schema", name: "filtro_busqueda", strict: true, schema: BUSQUEDA_JSON_SCHEMA },
    },
  });

  if (response.status !== "completed") {
    throw new BusquedaError(`respuesta ${response.status}: ${response.incomplete_details?.reason ?? "sin detalle"}`);
  }
  const message = response.output.find((item) => item.type === "message");
  const refusal = message?.content.find((c) => c.type === "refusal");
  if (refusal) throw new BusquedaError(`el modelo se negó: ${refusal.refusal}`);

  let raw: unknown;
  try {
    raw = JSON.parse(response.output_text);
  } catch {
    throw new BusquedaError("salida no es JSON");
  }
  const filtro = parseFiltro(raw);
  if (!filtro) throw new BusquedaError("salida no cumple el esquema");
  return filtro;
}

const errorJson = (status: number, error: string) => Response.json({ error }, { status });

export async function POST(request: Request) {
  let q: unknown;
  try {
    q = ((await request.json()) as { q?: unknown })?.q;
  } catch {
    return errorJson(400, "Envía JSON con el campo `q`.");
  }
  if (typeof q !== "string" || q.trim().length === 0) {
    return errorJson(400, "Escribe qué buscas.");
  }
  if (q.length > MAX_Q) {
    return errorJson(400, `La búsqueda es demasiado larga (máximo ${MAX_Q} caracteres).`);
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return errorJson(500, "Falta OPENAI_API_KEY en las variables de entorno del servidor.");
  }

  const client = new OpenAI({ apiKey });
  const models = [
    process.env.OPENAI_BUSQUEDA_MODEL || "gpt-6-luna",
    process.env.OPENAI_BUSQUEDA_FALLBACK_MODEL || "gpt-6.2-sol",
  ];

  const start = Date.now();
  const errors: string[] = [];
  for (const model of models) {
    try {
      const filtro = await callModel(client, model, q.trim());
      const body: BusquedaResponse = { filtro, latency_ms: Date.now() - start, model };
      return Response.json(body);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`${model}: ${msg}`);
      console.error(`[api/busqueda] ${model} falló:`, msg);
    }
  }
  return errorJson(502, `No se pudo interpretar la búsqueda. ${errors.join(" | ")}`);
}
