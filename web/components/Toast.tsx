"use client";

import { useEffect } from "react";
import type { PublishedNotice, SearchMatch } from "@/lib/realtime";
import { formatKm } from "@/lib/tonight";
import { useT } from "@/lib/i18n";

interface Props {
  /** Búsqueda guardada que casa, o mueble nuevo de otro vecino. */
  match: SearchMatch | PublishedNotice;
  onOpen: () => void;
  onClose: () => void;
}

const DURATION_MS = 12_000;

/**
 * «Silla de escritorio · a 350 m · buscabas "silla para estudiar"»
 * o «Nico ha publicado Silla de escritorio · a 350 m».
 */
export default function Toast({ match, onOpen, onClose }: Props) {
  useEffect(() => {
    const id = setTimeout(onClose, DURATION_MS);
    try {
      navigator.vibrate?.([120, 60, 120]);
    } catch {}
    return () => clearTimeout(id);
  }, [onClose]);

  const { t } = useT();
  const { item, distanceKm } = match;
  const query = "query" in match ? match.query : null;
  const away = distanceKm !== null ? t("nr.away", { km: formatKm(distanceKm) }) : null;
  return (
    <div className="toast-in absolute inset-x-3 top-3 z-50 mx-auto max-w-lg" role="status" aria-live="polite">
      <div className="flex items-center gap-3 rounded-2xl bg-emerald-500 p-3 text-neutral-950 shadow-2xl">
        <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          <div className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-emerald-700/30 text-xl">
            {item.photo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.photo_url} alt="" className="h-full w-full object-cover" />
            ) : (
              "🔔"
            )}
          </div>
          <div className="min-w-0">
            {query !== null ? (
              <>
                <p className="truncate font-semibold">
                  {item.ficha.que_es}
                  {away && <span className="font-normal"> · {away}</span>}
                </p>
                <p className="truncate text-sm text-emerald-950/80">{t("toast.wanted", { q: query })}</p>
              </>
            ) : (
              <>
                <p className="truncate font-semibold">
                  {t("toast.published", {
                    name: ("alias" in match && match.alias) || t("toast.someone"),
                    item: item.ficha.que_es,
                  })}
                </p>
                {away && <p className="truncate text-sm text-emerald-950/80">{away}</p>}
              </>
            )}
          </div>
        </button>
        <button type="button" onClick={onClose} aria-label="Cerrar aviso" className="shrink-0 rounded-full p-1.5 hover:bg-emerald-600/40">
          ✕
        </button>
      </div>
    </div>
  );
}
