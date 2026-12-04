// Genera las imágenes del pitch y 6 propuestas de logo con la API de imágenes de OpenAI.
//
// Uso (desde la raíz del repo; la key nunca se imprime):
//   node --env-file=web/.env.local pitch/scripts/gen-images.mjs            # todo
//   node --env-file=web/.env.local pitch/scripts/gen-images.mjs logo-3     # solo esa pieza
//
// Necesita `npm ci` en web/ (usa el paquete `openai` de la app).
// Salida: pitch/img/<nombre>.png|svg. Las que ya existen se saltean (borralas para rehacerlas).
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");
const { default: OpenAI } = await import(join(root, "web/node_modules/openai/index.mjs"));

if (!process.env.OPENAI_API_KEY) {
  console.error("Falta OPENAI_API_KEY: corré con --env-file=web/.env.local");
  process.exit(1);
}

const client = new OpenAI();
const OUT = join(root, "pitch/img");
mkdirSync(OUT, { recursive: true });

// Modelos: el primero que funcione. Los 2.5 soportan fondo transparente sin preview.
const MODELS = ["gpt-image-2.5-sunburst", "gpt-image-2"];

const PALETTE = "#E69F00 (orange), #56B4E9 (sky blue), #009E73 (green), #F0E442 (yellow), #CC79A7 (pink)";
const NO_BRANDS = "No text, no letters, no logos, no brand names, no watermarks.";

const CUTOUT = (what) =>
  `Studio product photograph of ${what}, used and slightly worn, the kind of furniture left on a Barcelona sidewalk for the municipal junk collection. ` +
  `Isolated object, three-quarter view, soft natural daylight, crisp realistic detail, subtle contact shadow only. ` +
  `Transparent background. ${NO_BRANDS} No people.`;

const SCENE = (what) =>
  `Editorial documentary photograph, ${what}. Barcelona, natural late-afternoon light, warm tones, 35mm, shallow depth of field, ` +
  `realistic, magazine quality. ${NO_BRANDS} No recognisable faces.`;

const LOGO = (concept) =>
  `Logo mark for «Antes del camión», a civic app for Barcelona that works as a shared clock for old furniture: ` +
  `neighbours rescue chairs and sofas before the municipal truck takes them, and each street portal has its own collection day. ` +
  `Concept: ${concept}. ` +
  `Style: bold, modern, flat vector, geometric, award-winning creative agency identity (Pentagram, Collins, Koto level). ` +
  `Use 2 to 5 colours from this palette only: ${PALETTE}, plus near-black ink #111111. ` +
  `Must stay legible at 32 px. Centered on a transparent background. ${NO_BRANDS} Not similar to any existing brand.`;

const JOBS = [
  // Recortes de muebles (collage)
  { name: "cut-silla", prompt: CUTOUT("a wooden dining chair"), size: "1024x1024", bg: "transparent" },
  { name: "cut-sofa", prompt: CUTOUT("a three-seat fabric sofa"), size: "1536x1024", bg: "transparent" },
  { name: "cut-colchon", prompt: CUTOUT("a single mattress leaning upright"), size: "1024x1024", bg: "transparent" },
  { name: "cut-escritorio", prompt: CUTOUT("a small wooden desk with a drawer"), size: "1024x1024", bg: "transparent" },
  { name: "cut-lampara", prompt: CUTOUT("a floor lamp with a fabric shade"), size: "1024x1536", bg: "transparent" },
  { name: "cut-estanteria", prompt: CUTOUT("a white cube bookshelf"), size: "1024x1024", bg: "transparent" },
  { name: "cut-nevera", prompt: CUTOUT("an old white fridge"), size: "1024x1536", bg: "transparent" },
  // Fotos de ambiente
  { name: "scene-portal", prompt: SCENE("the doorway of a classic Eixample building at dusk with a single wooden chair left on the sidewalk next to the door, Barcelona hexagonal pavement tiles"), size: "1536x1024" },
  { name: "scene-mojados", prompt: SCENE("a pile of abandoned furniture soaked by rain on a narrow Barcelona street sidewalk the morning after, a sofa, a mattress and chairs"), size: "1536x1024" },
  { name: "scene-vecino", prompt: SCENE("a neighbour seen from behind carrying a wooden chair along a Barcelona street at sunset, happy body language"), size: "1536x1024" },
  { name: "scene-tapiceria", prompt: SCENE("the shopfront of a small neighbourhood upholstery workshop in Barcelona with a restored armchair in the window, no signage text"), size: "1536x1024" },
  // Logos (SVG vectorial)
  { name: "logo-1", prompt: LOGO("an arched Barcelona doorway that is also a clock face, built from five coloured stripes, one per weekday"), logo: true },
  { name: "logo-2", prompt: LOGO("a chair whose backrest is a clock with a single hand"), logo: true },
  { name: "logo-3", prompt: LOGO("a truck driving away drawn with one continuous line while a small chair is saved in front of it"), logo: true },
  { name: "logo-4", prompt: LOGO("a Barcelona panot flower pavement tile turned into a clock, five petals in the five colours"), logo: true },
  { name: "logo-5", prompt: LOGO("a monogram of the letters A and C built out of two pieces of furniture, a chair and a lamp"), logo: true },
  { name: "logo-6", prompt: LOGO("a map pin containing a chair, surrounded by a countdown ring"), logo: true },
];

const only = process.argv.slice(2);

// Logos: SVG si algún modelo 2.6 lo soporta; si no, PNG transparente.
const LOGO_TRIES = [
  { model: "gpt-image-2.6-sunburst", ext: "svg" },
  { model: "gpt-image-2.6-flare", ext: "svg" },
  { model: "gpt-image-2.6-sunburst", ext: "png" },
  { model: "gpt-image-2.5-sunburst", ext: "png" },
];

async function generate(job) {
  const tries = job.logo ? LOGO_TRIES : MODELS.map((model) => ({ model, ext: "png" }));
  if (tries.some((t) => existsSync(join(OUT, `${job.name}.${t.ext}`)))) return console.log(`= ${job.name} ya existe`);
  let lastError;
  for (const { model, ext } of tries) {
    const file = join(OUT, `${job.name}.${ext}`);
    try {
      const t0 = Date.now();
      const res = await client.images.generate({
        model,
        prompt: job.prompt,
        n: 1,
        size: job.logo ? "1024x1024" : job.size,
        quality: "high",
        background: job.bg ?? (job.logo ? "transparent" : "opaque"),
        output_format: ext,
      });
      const b64 = res.data?.[0]?.b64_json;
      if (!b64) throw new Error("respuesta sin imagen");
      writeFileSync(file, Buffer.from(b64, "base64"));
      return console.log(`✓ ${job.name}.${ext} · ${model} · ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    } catch (e) {
      lastError = e;
      console.log(`  ${job.name}: ${model} falló (${e.status ?? ""} ${e.message?.slice(0, 120)})`);
    }
  }
  console.log(`✗ ${job.name}: ${lastError?.message?.slice(0, 200)}`);
}

const jobs = only.length ? JOBS.filter((j) => only.includes(j.name)) : JOBS;
// De a 4 en paralelo para no chocar con el rate limit.
for (let i = 0; i < jobs.length; i += 4) {
  await Promise.all(jobs.slice(i, i + 4).map(generate));
}
console.log(`Listo: ${OUT}`);
