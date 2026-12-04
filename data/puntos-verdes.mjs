// CSV de puntos verdes de Open Data BCN (CC BY 4.0) → web/public/puntos-verdes.json
// Uso: node data/puntos-verdes.mjs data/raw/puntos-verdes.csv data/raw/puntos-verdes-barri.csv
// Acepta los formatos del portal (columnas en mayúsculas o en inglés); detecta separador y UTF-16.
import fs from "node:fs";

function parseCSV(text) {
  text = text.replace(/^﻿/, "");
  const sep = (text.split("\n")[0].match(/;/g) || []).length > (text.split("\n")[0].match(/,/g) || []).length ? ";" : ",";
  const rows = [];
  let row = [], field = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') q = false;
      else field += c;
    } else if (c === '"') q = true;
    else if (c === sep) { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((f) => f !== "")) rows.push(row);
      row = [];
    } else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const head = rows.shift().map((h) => h.trim().toLowerCase());
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? "").trim()])));
}

const pick = (o, ...keys) => {
  for (const k of keys) if (o[k]) return o[k];
  return "";
};
const num = (s) => {
  const n = Number(String(s).replace(",", "."));
  return Number.isFinite(n) && n !== 0 ? n : null;
};

const files = process.argv.slice(2);
if (!files.length) {
  console.error("Uso: node data/puntos-verdes.mjs <archivo.csv> [...]");
  process.exit(1);
}

const out = new Map();
for (const f of files) {
  const buf = fs.readFileSync(f);
  // El portal exporta algunos CSV en UTF-16 LE con BOM.
  const utf16 = (buf[0] === 0xff && buf[1] === 0xfe) || buf.subarray(0, 200).filter((b) => b === 0).length > 50;
  const text = utf16 ? buf.toString("utf16le") : buf.toString("utf8");
  for (const r of parseCSV(text)) {
    const nombre = pick(r, "equipament", "name", "nom", "nombre").replace(/\s+/g, " ").replace(/ - +/g, " - ");
    const lat = num(pick(r, "latitud", "lat", "geo_epgs_4326_y", "geo_epgs_4326_lat", "latitude"));
    const lon = num(pick(r, "longitud", "lon", "lng", "geo_epgs_4326_x", "geo_epgs_4326_lon", "longitude"));
    if (!nombre || lat === null || lon === null) continue;
    if (lat < 41.3 || lat > 41.48 || lon < 2.0 || lon > 2.3) continue;
    const calle = [pick(r, "tipus_via", "addresses_road_type"), pick(r, "nom_carrer", "addresses_road_name", "carrer", "via")]
      .filter(Boolean).join(" ");
    const numero = pick(r, "num_carrer_1", "addresses_start_street_number", "numero");
    const direccion = [calle, numero].filter(Boolean).join(", ") || pick(r, "adreca", "address", "direccion");
    const barrio = pick(r, "nom_barri", "num_barri", "addresses_neighborhood_name", "barri") || null;
    out.set(`${nombre}|${lat}|${lon}`, { nombre, direccion, barrio, lat, lon });
  }
}

const list = [...out.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, "ca"));
if (!list.length) {
  console.error("No se encontraron filas con nombre y coordenadas. Columnas esperadas: EQUIPAMENT / name, LATITUD / geo_epgs_4326_y, LONGITUD / geo_epgs_4326_x.");
  process.exit(1);
}
fs.writeFileSync(new URL("../web/public/puntos-verdes.json", import.meta.url), JSON.stringify(list));
console.log(`${list.length} puntos verdes → web/public/puntos-verdes.json`);
