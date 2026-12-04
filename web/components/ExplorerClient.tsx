"use client";

import dynamic from "next/dynamic";

// El explorador depende de la hora (cuentas atrás) y del navegador (mapa):
// no se prerenderiza.
const Explorer = dynamic(() => import("./Explorer"), {
  ssr: false,
  loading: () => <div className="absolute inset-0 bg-neutral-950" />,
});

export default function ExplorerClient() {
  return <Explorer />;
}
