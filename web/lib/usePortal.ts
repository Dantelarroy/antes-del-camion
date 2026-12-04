"use client";

import { useCallback, useState } from "react";
import type { PortalDay } from "./calendar";

const KEY = "adc:portal";

function read(): PortalDay | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as PortalDay) : null;
  } catch {
    return null;
  }
}

/** Portal del vecino, recordado en este navegador. */
export function usePortal() {
  const [portal, setPortalState] = useState<PortalDay | null>(read);

  const setPortal = useCallback((p: PortalDay | null) => {
    setPortalState(p);
    try {
      if (p) localStorage.setItem(KEY, JSON.stringify(p));
      else localStorage.removeItem(KEY);
    } catch {
      // Navegación privada o almacenamiento bloqueado: se queda en memoria.
    }
  }, []);

  return { portal, setPortal };
}
