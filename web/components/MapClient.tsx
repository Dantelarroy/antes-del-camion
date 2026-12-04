"use client";

import dynamic from "next/dynamic";
import type { MapViewProps } from "./MapView";

// MapLibre lee `window` al importarse: solo en el navegador.
const MapView = dynamic(() => import("./MapView"), {
  ssr: false,
  loading: () => <div className="absolute inset-0 bg-neutral-950" />,
});

export default function MapClient(props: MapViewProps) {
  return <MapView {...props} />;
}
