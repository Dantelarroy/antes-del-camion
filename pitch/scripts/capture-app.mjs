// Captura pantallas reales de la app en producción para el pitch.
//
// Uso (desde la raíz del repo):
//   PW=/ruta/a/node_modules/playwright-core node pitch/scripts/capture-app.mjs [mapa|ficha|codigo|noche ...]
//
// - Necesita `playwright-core` (no está en el repo: instalalo en una carpeta temporal y pasá su ruta en PW)
//   y Google Chrome instalado en /Applications.
// - Viewport de iPhone: 390×844 a escala 3. Salida: pitch/img/app-<nombre>.png
// - Usa la base remota de Supabase. «codigo» crea una reserva real: al final imprime el id del usuario
//   anónimo para borrarlo después. «ficha» llama a /api/ficha (IA real) pero NO publica.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");
const OUT = join(root, "pitch/img");
const DEBUG = process.env.DEBUG_DIR; // opcional: capturas de cada paso
const URL = process.env.APP_URL ?? "https://antes-del-camion.vercel.app";
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const pwPath = process.env.PW;
if (!pwPath) {
  console.error("Falta PW=<ruta a node_modules/playwright-core>");
  process.exit(1);
}
const { chromium } = await import(pathToFileURL(join(pwPath, "index.mjs")).href);

const want = process.argv.slice(2);
const shots = want.length ? want : ["mapa", "ficha", "codigo", "noche"];
mkdirSync(OUT, { recursive: true });
if (DEBUG) mkdirSync(DEBUG, { recursive: true });

// Foto de la silla para la ficha: el recorte con fondo blanco, en JPEG.
const scratch = process.env.TMPDIR ?? "/tmp";
const chairJpg = join(scratch, "silla-ficha.jpg");
if (!existsSync(chairJpg)) {
  execFileSync("ffmpeg", [
    "-y", "-loglevel", "error",
    "-f", "lavfi", "-i", "color=white:s=1024x1024",
    "-i", join(OUT, "cut-silla.png"),
    "-filter_complex", "[0][1]overlay=0:0", "-frames:v", "1", "-q:v", "3", chairJpg,
  ]);
}

const browser = await chromium.launch({ executablePath: CHROME });
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
  locale: "es-ES",
  timezoneId: "Europe/Madrid",
  geolocation: { latitude: 41.3851, longitude: 2.1774 },
  permissions: [],
});
const page = await ctx.newPage();
let step = 0;
const dbg = async (name) => {
  if (DEBUG) await page.screenshot({ path: join(DEBUG, `${String(++step).padStart(2, "0")}-${name}.png`) });
};
const shot = async (name) => {
  await page.waitForTimeout(600);
  await page.screenshot({ path: join(OUT, `app-${name}.png`) });
  console.log(`ok app-${name}.png`);
};

async function onboarding() {
  await page.goto(URL, { waitUntil: "networkidle" });
  const street = page.getByRole("textbox", { name: "Calle" });
  await street.waitFor();
  await page.waitForFunction(() => !document.querySelector('input[aria-label="Calle"]')?.disabled);
  await street.fill("Via Laietana");
  await page.getByRole("button", { name: /^Via Laietana$/ }).first().click().catch(() => {});
  await page.getByRole("textbox", { name: "Número de portal" }).fill("26");
  await dbg("onb-filled");
  await page.getByRole("button", { name: "Ver mi día" }).click();
  await dbg("onb-result");
  await page.getByRole("button", { name: "Ver qué hay cerca" }).click();
  await page.waitForTimeout(3500); // mosaico de días + pines
  await dbg("map");
}

async function closeSheets() {
  await page.keyboard.press("Escape").catch(() => {});
  await page.waitForTimeout(300);
}

await onboarding();

for (const s of shots) {
  if (s === "mapa") {
    await shot("mapa");
  } else if (s === "ficha") {
    await page.getByRole("button", { name: "Publicar un trasto" }).first().click();
    const sheet = page.getByRole("dialog", { name: "Publicar un trasto" });
    await sheet.waitFor();
    const chooser = page.waitForEvent("filechooser");
    await sheet.getByRole("button", { name: /Haz una foto/ }).click();
    await (await chooser).setFiles(chairJpg);
    await dbg("ficha-loading");
    await page.waitForSelector('[aria-label="Generando ficha"]', { state: "detached", timeout: 30000 });
    await page.waitForTimeout(800);
    await dbg("ficha");
    await shot("ficha");
    await sheet.getByRole("button", { name: "Cerrar" }).click();
    await page.waitForTimeout(500);
  } else if (s === "codigo") {
    const item = process.env.ITEM ?? "Cuatro sillas de madera";
    await page.getByText(item, { exact: false }).first().click();
    await page.waitForTimeout(800);
    await dbg("item");
    await page.getByRole("button", { name: "Lo quiero" }).click();
    await page.waitForSelector('[aria-label^="Código "]', { timeout: 15000 });
    await dbg("codigo");
    await shot("codigo");
    await closeSheets();
  } else if (s === "noche") {
    await page.goto(URL, { waitUntil: "networkidle" });
    await page.waitForTimeout(2500);
    await page.getByRole("button", { name: /Esta noche/ }).first().click();
    await page.waitForTimeout(2500);
    await dbg("noche");
    await shot("noche");
  }
}

const userId = await page.evaluate(() => {
  const raw = localStorage.getItem("sb-crelmvpchypvkbujahtq-auth-token");
  try {
    return JSON.parse(raw)?.user?.id ?? null;
  } catch {
    return null;
  }
});
console.log(`usuario anónimo: ${userId ?? "(ninguno)"}`);
await browser.close();
