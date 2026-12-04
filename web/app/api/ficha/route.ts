// POST /api/ficha
// Entrada: multipart/form-data con el campo `photo` (imagen, idealmente JPEG ya
// comprimida a 1024 px en el cliente con lib/image.ts).
// Salida: { ficha, latency_ms, model } o { error } con 4xx/5xx.
import OpenAI from "openai";
import { FICHA_JSON_SCHEMA, parseFicha, type FichaIA, type FichaResponse } from "@/lib/ficha";

export const maxDuration = 30;

const MAX_BYTES = 8 * 1024 * 1024;

const PROMPT = `Eres un asistente que cataloga trastos y muebles que alguien va a dejar en la calle en Barcelona.
Mira la foto y rellena la ficha del objeto principal. Sé breve.
- categoria y titulo en español; titulo de máximo 5 palabras.
- estado: bueno, usable o roto.
- medidas_cm: estimación en centímetros; null si no se puede estimar.
- size: "pequeno" si lo carga 1 persona, "grande" si hacen falta 2. personas debe coincidir (1 o 2).
- kg: peso aproximado o null.
- textos: una línea que describa el objeto en español (es), catalán (ca) e inglés (en).
- no_recogible.valor = true si es una nevera o frigorífico, aire acondicionado, escombros de obra, inodoro u otro sanitario, o un aparato electrónico con gas; motivo: frase corta en español. Si no, valor = false y motivo = null.`;

class FichaError extends Error {}

async function callModel(client: OpenAI, model: string, dataUrl: string): Promise<FichaIA> {
  const response = await client.responses.create({
    model,
    reasoning: { effort: "none" },
    input: [
      {
        role: "user",
        content: [
          { type: "input_text", text: PROMPT },
          { type: "input_image", image_url: dataUrl, detail: "auto" },
        ],
      },
    ],
    text: {
      format: { type: "json_schema", name: "ficha", strict: true, schema: FICHA_JSON_SCHEMA },
    },
  });

  if (response.status !== "completed") {
    throw new FichaError(`respuesta ${response.status}: ${response.incomplete_details?.reason ?? "sin detalle"}`);
  }
  const message = response.output.find((item) => item.type === "message");
  const refusal = message?.content.find((c) => c.type === "refusal");
  if (refusal) throw new FichaError(`el modelo se negó: ${refusal.refusal}`);

  let raw: unknown;
  try {
    raw = JSON.parse(response.output_text);
  } catch {
    throw new FichaError("salida no es JSON");
  }
  const ficha = parseFicha(raw);
  if (!ficha) throw new FichaError("salida no cumple el esquema");
  return ficha;
}

const errorJson = (status: number, error: string) => Response.json({ error }, { status });

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return errorJson(500, "Falta OPENAI_API_KEY en las variables de entorno del servidor.");
  }

  let photo: FormDataEntryValue | null;
  try {
    photo = (await request.formData()).get("photo");
  } catch {
    return errorJson(400, "Envía multipart/form-data con el campo `photo`.");
  }
  if (!(photo instanceof Blob) || photo.size === 0) {
    return errorJson(400, "Falta la imagen en el campo `photo`.");
  }
  if (!photo.type.startsWith("image/")) {
    return errorJson(415, "El campo `photo` debe ser una imagen.");
  }
  if (photo.size > MAX_BYTES) {
    return errorJson(413, "La imagen pesa demasiado (máximo 8 MB).");
  }

  const base64 = Buffer.from(await photo.arrayBuffer()).toString("base64");
  const dataUrl = `data:${photo.type};base64,${base64}`;

  const client = new OpenAI({ apiKey });
  const models = [
    process.env.OPENAI_FICHA_MODEL || "gpt-6.1-terra",
    process.env.OPENAI_FICHA_FALLBACK_MODEL || "gpt-6.2-sol",
  ];

  const start = Date.now();
  const errors: string[] = [];
  for (const model of models) {
    try {
      const ficha = await callModel(client, model, dataUrl);
      const body: FichaResponse = { ficha, latency_ms: Date.now() - start, model };
      return Response.json(body);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`${model}: ${msg}`);
      console.error(`[api/ficha] ${model} falló:`, msg);
    }
  }
  return errorJson(502, `No se pudo generar la ficha. ${errors.join(" | ")}`);
}
