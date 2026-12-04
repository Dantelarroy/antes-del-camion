// Capa «mosaico»: un círculo por tramo, coloreado por día de recogida.
// MapView llama a addMosaico() al cargar el mapa; DaySelector llama a setMosaicoDay().

import * as maplibregl from "maplibre-gl";
import type { ExpressionSpecification, MapLayerMouseEvent } from "maplibre-gl";
import { DAY_COLORS } from "@/lib/days";
import { getLang } from "@/lib/i18n";
import { DAY_NAMES, STRINGS } from "@/lib/i18n/strings";
import type { CalendarCellProps, CollectionDay, Day } from "@/lib/types";
import { calcLink, loadSegments, toPointsGeoJSON } from "@/lib/calendar";

// MapLibre 6 + Turbopack: el worker se resuelve aparte (docs de maplibre-gl, «Turbopack (Next.js)»).
// Sin esto el mapa no carga ni teselas ni GeoJSON («Worker failed to load»). Se ejecuta al importar
// este módulo desde MapView, antes de crear el mapa. Si MapView lo adopta, se puede mover allí.
maplibregl.setWorkerUrl(
  new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString(),
);

export const MOSAICO_SOURCE = "mosaico";
export const MOSAICO_LAYER = "mosaico";

const OPACITY_WEEK = 0.25; // vista semana (spec)
const OPACITY_ON = 0.6;
const OPACITY_OFF = 0.08;

const colorExpression = [
  "match",
  ["get", "day"],
  ...(Object.entries(DAY_COLORS) as [CollectionDay, string][]).flat(),
  DAY_COLORS.a_demanda,
] as unknown as ExpressionSpecification;

function opacityFor(day: Day | null): number | ExpressionSpecification {
  if (!day) return OPACITY_WEEK;
  return ["case", ["==", ["get", "day"], day], OPACITY_ON, OPACITY_OFF];
}

// Estado compartido con el selector: el mapa activo y el día elegido.
let activeMap: maplibregl.Map | null = null;
let activeDay: Day | null = null;
let calcUrl = "";

function applyDay() {
  if (activeMap?.getLayer(MOSAICO_LAYER)) {
    activeMap.setPaintProperty(MOSAICO_LAYER, "circle-opacity", opacityFor(activeDay));
  }
}

/** Resalta un día (0,6) y atenúa el resto (0,08); null = vista semana (todos a 0,25). */
export function setMosaicoDay(day: Day | null) {
  activeDay = day;
  applyDay();
}

function popupContent(p: CalendarCellProps): HTMLElement {
  const root = document.createElement("div");
  root.className = "text-[13px] leading-snug text-neutral-900";

  const title = document.createElement("p");
  title.className = "font-semibold";
  const lang = getLang();
  const when =
    p.day === "a_demanda"
      ? STRINGS[lang]["mosaic.demanda"]
      : `${DAY_NAMES[lang][p.day].toLowerCase()} ${lang === "en" ? "8-10 pm" : "20-22 h"}`;
  title.textContent = `${p.calle} ${p.rango} · ${when}`;

  const link = document.createElement("a");
  link.href = calcLink({ calcUrl }, p.segment_id);
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.className = "mt-1 inline-block text-blue-700 underline";
  link.textContent = STRINGS[lang]["mosaic.verify"];

  root.append(title, link);
  return root;
}

/**
 * Añade la capa del mosaico debajo de `beforeId` (las capas de muebles quedan encima;
 * los pines son marcadores HTML y siempre van por encima del lienzo).
 */
export async function addMosaico(map: maplibregl.Map, beforeId?: string) {
  let removed = false;
  map.once("remove", () => {
    removed = true;
    if (activeMap === map) activeMap = null;
  });
  const segments = await loadSegments();
  // El mapa pudo desmontarse mientras se descargaba el JSON.
  if (removed || map.getSource(MOSAICO_SOURCE)) return;
  calcUrl = segments.calcUrl;

  map.addSource(MOSAICO_SOURCE, { type: "geojson", data: toPointsGeoJSON(segments) });
  map.addLayer(
    {
      id: MOSAICO_LAYER,
      type: "circle",
      source: MOSAICO_SOURCE,
      paint: {
        "circle-color": colorExpression,
        "circle-opacity": opacityFor(activeDay),
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 11, 1.5, 16, 6, 19, 10],
      },
    },
    beforeId && map.getLayer(beforeId) ? beforeId : undefined,
  );

  activeMap = map;

  const popup = new maplibregl.Popup({ closeButton: true, maxWidth: "260px", offset: 8 });
  map.on("click", MOSAICO_LAYER, (e: MapLayerMouseEvent) => {
    // Si el toque cae sobre un grupo de muebles, manda el grupo.
    if (beforeId && map.getLayer(beforeId)) {
      if (map.queryRenderedFeatures(e.point, { layers: [beforeId] }).length) return;
    }
    const f = e.features?.[0];
    if (!f) return;
    const coords = (f.geometry as GeoJSON.Point).coordinates as [number, number];
    popup.setLngLat(coords).setDOMContent(popupContent(f.properties as CalendarCellProps)).addTo(map);
  });
  map.on("mouseenter", MOSAICO_LAYER, () => (map.getCanvas().style.cursor = "pointer"));
  map.on("mouseleave", MOSAICO_LAYER, () => (map.getCanvas().style.cursor = ""));
}

// Modo «esta noche»: las celdas de hoy laten (animación de opacidad); el resto casi se apaga.
let pulseRaf = 0;
let pulseDay: Day | null = null;

/** day = null detiene el pulso y vuelve al día elegido en el selector. */
export function setMosaicoPulse(day: Day | null) {
  pulseDay = day;
  cancelAnimationFrame(pulseRaf);
  pulseRaf = 0;
  if (!day) return applyDay();
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let last = 0;
  const frame = (t: number) => {
    if (pulseDay !== day) return;
    if (t - last > 66 && activeMap?.getLayer(MOSAICO_LAYER)) {
      last = t;
      const a = reduce ? 0.6 : 0.3 + 0.4 * (0.5 + 0.5 * Math.sin(t / 450));
      activeMap.setPaintProperty(MOSAICO_LAYER, "circle-opacity", [
        "case",
        ["==", ["get", "day"], day],
        a,
        0.04,
      ]);
    }
    pulseRaf = requestAnimationFrame(frame);
  };
  pulseRaf = requestAnimationFrame(frame);
}
