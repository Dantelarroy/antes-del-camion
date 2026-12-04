"use client";

import { useEffect, useRef } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { BCN_CENTER, MAP_STYLE, PIER_07 } from "@/lib/geo";

export default function MapView() {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!container.current) return;

    const map = new maplibregl.Map({
      container: container.current,
      style: MAP_STYLE,
      center: BCN_CENTER,
      zoom: 13,
      minZoom: 11,
      maxBounds: [
        [2.0, 41.3],
        [2.3, 41.48],
      ],
      attributionControl: { compact: true },
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");
    map.addControl(
      new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: true } }),
      "bottom-right",
    );

    // Marcador provisorio de "mi portal" (Pier 07) hasta que exista el onboarding.
    const el = document.createElement("div");
    el.className = "portal-marker";
    new maplibregl.Marker({ element: el }).setLngLat(PIER_07).addTo(map);

    return () => map.remove();
  }, []);

  return <div ref={container} className="absolute inset-0" />;
}
