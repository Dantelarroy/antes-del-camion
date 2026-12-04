"use client";

import dynamic from "next/dynamic";

// El explorador depende de la hora (cuentas atrás) y del navegador (mapa):
// no se prerenderiza.
const Explorer = dynamic(() => import("./Explorer"), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 grid place-items-center bg-neutral-950">
      <div className="flex flex-col items-center gap-3">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-neutral-700 border-t-neutral-200" />
        <p className="text-sm text-neutral-500">Antes del camión</p>
      </div>
    </div>
  ),
});

export default function ExplorerClient() {
  return <Explorer />;
}
