"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { FeatureCollection, Point } from "geojson";
import { BCN_CENTER, MAP_STYLE } from "@/lib/geo";
import { DAY_COLORS } from "@/lib/days";
import type { CollectionDay } from "@/lib/types";
import type { Item } from "@/lib/types";
import { renderPin } from "./pinMarker";
import { addMosaico } from "./map/mosaico";

export interface MapViewProps {
  items: Item[];
  now: number;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  /** Portal del vecino (onboarding). */
  portal: { lat: number; lon: number; day: CollectionDay } | null;
  /** Modo «esta noche»: recorrido a pie y número de parada por mueble. */
  route?: { path: [number, number][]; order: Record<string, number> } | null;
}

const SOURCE = "items";

function toGeoJSON(items: Item[]): FeatureCollection<Point, { id: string }> {
  return {
    type: "FeatureCollection",
    features: items.map((i) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [i.lon, i.lat] },
      properties: { id: i.id },
    })),
  };
}

export default function MapView({ items, now, selectedId, onSelect, portal, route = null }: MapViewProps) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const portalMarker = useRef<maplibregl.Marker | null>(null);
  const markers = useRef(new Map<string, { marker: maplibregl.Marker; el: HTMLElement }>());
  const [ready, setReady] = useState(false);

  // Último estado accesible desde los listeners del mapa.
  const latest = useRef({ items, now, selectedId, onSelect, route });
  useLayoutEffect(() => {
    latest.current = { items, now, selectedId, onSelect, route };
  });

  // Crear el mapa una sola vez.
  useEffect(() => {
    if (!container.current) return;
    const markerCache = markers.current;

    const map = new maplibregl.Map({
      container: container.current,
      style: MAP_STYLE,
      center: BCN_CENTER,
      zoom: 14,
      minZoom: 11,
      maxBounds: [
        [2.0, 41.3],
        [2.3, 41.48],
      ],
      attributionControl: { compact: true },
    });
    mapRef.current = map;

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    map.addControl(
      new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: true } }),
      "top-right",
    );

    const portalEl = document.createElement("div");
    portalEl.className = "portal-marker";
    portalMarker.current = new maplibregl.Marker({ element: portalEl });

    map.on("load", () => {
      map.addSource(SOURCE, {
        type: "geojson",
        data: toGeoJSON(latest.current.items),
        cluster: true,
        clusterRadius: 48,
        clusterMaxZoom: 14,
      });

      map.addLayer({
        id: "clusters",
        type: "circle",
        source: SOURCE,
        filter: ["has", "point_count"],
        paint: {
          "circle-color": "#fafafa",
          "circle-opacity": 0.92,
          "circle-radius": ["step", ["get", "point_count"], 16, 5, 20, 15, 26],
          "circle-stroke-width": 6,
          "circle-stroke-color": "rgba(250,250,250,0.25)",
        },
      });
      map.addLayer({
        id: "cluster-count",
        type: "symbol",
        source: SOURCE,
        filter: ["has", "point_count"],
        layout: {
          "text-field": ["get", "point_count_abbreviated"],
          "text-font": ["Noto Sans Bold"],
          "text-size": 13,
        },
        paint: { "text-color": "#0a0a0a" },
      });

      map.addSource("ruta", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer(
        {
          id: "ruta",
          type: "line",
          source: "ruta",
          layout: { "line-cap": "round", "line-join": "round" },
          paint: { "line-color": "#fafafa", "line-width": 3, "line-opacity": 0.85, "line-dasharray": [1, 2] },
        },
        "clusters",
      );

      void addMosaico(map, "clusters"); // mosaico de días, debajo de los muebles

      map.on("click", "clusters", async (e) => {
        const f = e.features?.[0];
        if (!f) return;
        const src = map.getSource(SOURCE) as maplibregl.GeoJSONSource;
        const zoom = await src.getClusterExpansionZoom(f.properties.cluster_id as number);
        map.easeTo({ center: (f.geometry as Point).coordinates as [number, number], zoom });
      });
      map.on("mouseenter", "clusters", () => (map.getCanvas().style.cursor = "pointer"));
      map.on("mouseleave", "clusters", () => (map.getCanvas().style.cursor = ""));

      setReady(true);
    });

    // Los puntos sueltos se dibujan como marcadores HTML (miniatura + anillo).
    const syncMarkers = () => {
      if (!map.getSource(SOURCE) || !map.isSourceLoaded(SOURCE)) return;
      const { items: current, now: t, selectedId: sel, route: r } = latest.current;
      const byId = new Map(current.map((i) => [i.id, i]));
      const visible = new Set<string>();

      for (const f of map.querySourceFeatures(SOURCE)) {
        if (f.properties?.cluster) continue;
        const id = f.properties?.id as string;
        const item = byId.get(id);
        if (!item || visible.has(id)) continue;
        visible.add(id);

        let entry = markerCache.get(id);
        if (!entry) {
          const el = document.createElement("button");
          el.type = "button";
          el.addEventListener("click", (ev) => {
            ev.stopPropagation();
            latest.current.onSelect(id);
          });
          const marker = new maplibregl.Marker({ element: el }).setLngLat([item.lon, item.lat]);
          entry = { marker, el };
          markerCache.set(id, entry);
        }
        renderPin(entry.el, item, t, id === sel, r?.order[id]);
        entry.marker.setLngLat([item.lon, item.lat]).addTo(map);
      }

      for (const [id, entry] of markerCache) {
        if (!visible.has(id)) entry.marker.remove();
      }
    };

    map.on("render", syncMarkers);
    map.on("click", (e) => {
      const hit = map.queryRenderedFeatures(e.point, { layers: ["clusters"] });
      if (hit.length === 0) latest.current.onSelect(null);
    });

    return () => {
      markerCache.clear();
      portalMarker.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Datos nuevos → actualizar la fuente (los marcadores se resincronizan en "render").
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    (map.getSource(SOURCE) as maplibregl.GeoJSONSource | undefined)?.setData(toGeoJSON(items));
  }, [items, ready]);

  // Reloj o selección → redibujar los marcadores visibles.
  useEffect(() => {
    for (const [id, { el }] of markers.current) {
      const item = items.find((i) => i.id === id);
      if (item) renderPin(el, item, now, id === selectedId, route?.order[id]);
    }
  }, [items, now, selectedId, route]);

  // Recorrido a pie del modo «esta noche».
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    const src = map.getSource("ruta") as maplibregl.GeoJSONSource | undefined;
    src?.setData(
      route && route.path.length > 1
        ? { type: "Feature", geometry: { type: "LineString", coordinates: route.path }, properties: {} }
        : { type: "FeatureCollection", features: [] },
    );
    if (route && route.path.length > 1) {
      const b = new maplibregl.LngLatBounds(route.path[0], route.path[0]);
      route.path.forEach((p) => b.extend(p));
      map.fitBounds(b, {
        padding: { top: 140, bottom: window.innerHeight * 0.45, left: 40, right: 40 },
        maxZoom: 16,
        duration: 900,
      });
    }
  }, [route, ready]);

  // Al seleccionar, centrar el mueble dejando sitio al bottom sheet.
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !selectedId) return;
    const item = items.find((i) => i.id === selectedId);
    if (!item) return;
    map.easeTo({
      center: [item.lon, item.lat],
      zoom: Math.max(map.getZoom(), 15),
      padding: { top: 0, bottom: window.innerHeight * 0.45, left: 0, right: 0 },
      duration: 600,
    });
  }, [selectedId, items, ready]);

  // Portal del vecino: marcador con el color de su día y vuelo hasta él.
  const portalKey = portal ? `${portal.lat},${portal.lon},${portal.day}` : "";
  useEffect(() => {
    const map = mapRef.current;
    const marker = portalMarker.current;
    if (!map || !marker) return;
    if (!portal) {
      marker.remove();
      return;
    }
    marker.getElement().style.setProperty("--day", DAY_COLORS[portal.day]);
    marker.setLngLat([portal.lon, portal.lat]).addTo(map);
    map.flyTo({
      center: [portal.lon, portal.lat],
      zoom: 16,
      padding: { top: 0, bottom: window.innerHeight * 0.4, left: 0, right: 0 },
      duration: 1800,
      essential: true,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [portalKey]);

  // style: el CSS de maplibre (.maplibregl-map { position: relative }) gana a la utilidad de Tailwind.
  return <div ref={container} className="absolute inset-0" style={{ position: "absolute" }} />;
}
