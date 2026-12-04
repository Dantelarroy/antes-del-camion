"use client";

import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n";
import { formatKm } from "@/lib/tonight";
import {
  FINDER_URL,
  loadPuntosVerdes,
  nearestPuntoVerde,
  PAID_PICKUP_URL,
  type PuntoVerde,
} from "@/lib/puntosVerdes";

interface Props {
  motivo: string | null;
  /** Desde dónde buscar el punto verde (el portal del vecino). */
  origin: [number, number] | null;
}

/** «Esto no va a la calle» + punto verde más cercano. Sin botón de publicar. */
export default function NoRecogible({ motivo, origin }: Props) {
  const { t } = useT();
  const [nearest, setNearest] = useState<{ punto: PuntoVerde; km: number } | null>(null);

  useEffect(() => {
    if (!origin) return;
    let cancelled = false;
    loadPuntosVerdes().then((list) => {
      if (!cancelled && list?.length) setNearest(nearestPuntoVerde(list, origin));
    });
    return () => {
      cancelled = true;
    };
  }, [origin]);

  return (
    <div className="space-y-3 rounded-2xl bg-neutral-800/70 p-4 ring-1 ring-amber-500/40">
      <div>
        <p className="text-lg font-semibold text-amber-300">♻️ {t("nr.title")}</p>
        {motivo && <p className="mt-1 text-sm text-neutral-300">{motivo}</p>}
        <p className="mt-1 text-sm text-neutral-400">{t("nr.lead")}</p>
      </div>

      {nearest ? (
        <div className="rounded-xl bg-emerald-500/10 p-3 ring-1 ring-emerald-500/30">
          <p className="text-xs uppercase tracking-wide text-emerald-300/80">{t("nr.nearest")}</p>
          <p className="mt-0.5 font-semibold text-emerald-100">{nearest.punto.nombre}</p>
          <p className="text-sm text-neutral-300">
            {nearest.punto.direccion} · {t("nr.away", { km: formatKm(nearest.km) })}
          </p>
          <a
            href={`https://www.openstreetmap.org/directions?route=${origin?.[1]},${origin?.[0]};${nearest.punto.lat},${nearest.punto.lon}`}
            target="_blank"
            rel="noreferrer"
            className="mt-2 inline-block rounded-full bg-emerald-400 px-3 py-1 text-xs font-semibold text-neutral-950"
          >
            {t("nr.directions")}
          </a>
        </div>
      ) : (
        <a href={FINDER_URL} target="_blank" rel="noreferrer" className="block text-sm text-sky-400 underline underline-offset-2">
          {t("nr.finder")}
        </a>
      )}

      {nearest && <p className="text-[10px] text-neutral-600">Open Data BCN · CC BY 4.0</p>}

      <a href={PAID_PICKUP_URL} target="_blank" rel="noreferrer" className="block text-xs text-neutral-400 underline underline-offset-2">
        {t("nr.paid")}
      </a>
    </div>
  );
}
