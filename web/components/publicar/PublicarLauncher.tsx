"use client";

import { useState } from "react";
import PublicarSheet from "./PublicarSheet";
import PublicadoSheet, { type PublishState } from "./PublicadoSheet";
import type { PortalDay } from "@/lib/calendar";
import type { FichaIA } from "@/lib/ficha";
import { publicarItem } from "@/lib/publicar";
import { supabase } from "@/lib/supabase";
import { useT } from "@/lib/i18n";

interface Props {
  /** Portal del vecino (usePortal): define el día D y el tramo. */
  portal: PortalDay | null;
  /** Sin portal: abrir el onboarding; el flujo de publicar sigue al confirmarlo. */
  onNeedPortal: () => void;
  /** Refrescar el mapa tras publicar. */
  onPublished?: () => void;
  /** Oculto mientras se muestra el onboarding. */
  hidden?: boolean;
}

/** Botón flotante de cámara que abre el flujo de publicar. */
export default function PublicarLauncher({ portal, onNeedPortal, onPublished, hidden }: Props) {
  // «Quiere publicar»: si falta el portal, la hoja se abre sola al terminar el onboarding.
  const [wants, setWants] = useState(false);
  const [result, setResult] = useState<PublishState | null>(null);
  const { t } = useT();

  if (hidden) return null;

  async function publish(ficha: FichaIA, photo: Blob, p: PortalDay) {
    setWants(false);
    setResult({ kind: "publishing" });
    try {
      const item = await publicarItem(ficha, photo, p);
      setResult({ kind: "done", item });
      onPublished?.();
    } catch (err) {
      setResult({ kind: "error", message: err instanceof Error ? err.message : "Algo falló" });
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setWants(true);
          if (!portal) onNeedPortal();
        }}
        aria-label={t("pub.button")}
        className="absolute bottom-[max(1.5rem,env(safe-area-inset-bottom))] right-4 z-20 flex h-14 w-14 items-center justify-center rounded-full bg-neutral-100 text-2xl text-neutral-900 shadow-lg"
      >
        📷
      </button>
      {wants && portal && (
        <PublicarSheet
          onClose={() => setWants(false)}
          origin={portal.lat !== null && portal.lon !== null ? [portal.lon, portal.lat] : null}
          // Sin Supabase (modo prueba) el botón Publicar queda deshabilitado.
          onConfirm={supabase ? (ficha, photo) => publish(ficha, photo, portal) : undefined}
        />
      )}
      {result && portal && <PublicadoSheet state={result} portal={portal} onClose={() => setResult(null)} />}
    </>
  );
}
