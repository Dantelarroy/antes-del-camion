// Exporta pitch/index.html a pitch/antes-del-camion-pitch.pdf (3 páginas de 1920×1080).
//
// Uso (desde la raíz del repo):
//   PW=/ruta/a/node_modules/playwright-core node pitch/scripts/export-pdf.mjs
//
// Necesita `playwright-core` (no está en el repo: instalalo en una carpeta temporal y pasá su ruta en PW)
// y Google Chrome instalado en /Applications. Las fuentes son las del sistema de macOS.
import { statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const pitch = join(here, "..");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

if (!process.env.PW) {
  console.error("Falta PW=<ruta a node_modules/playwright-core>");
  process.exit(1);
}
const { chromium } = await import(pathToFileURL(join(process.env.PW, "index.mjs")).href);

const browser = await chromium.launch({ executablePath: CHROME });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto(pathToFileURL(join(pitch, "index.html")).href, { waitUntil: "load" });
await page.evaluate(() => document.fonts.ready);
await page.emulateMedia({ media: "print" });

const out = join(pitch, "antes-del-camion-pitch.pdf");
await page.pdf({ path: out, printBackground: true, preferCSSPageSize: true });
await browser.close();
console.log(`ok ${out} (${(statSync(out).size / 1e6).toFixed(1)} MB)`);
