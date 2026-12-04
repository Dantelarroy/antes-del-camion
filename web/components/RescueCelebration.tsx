"use client";

import type { Item } from "@/lib/types";
import type { Badge } from "@/lib/points";
import { BADGES } from "@/lib/points";

interface Props {
  item: Item;
  points: number;
  onSidewalk: boolean;
  barrioCount: number | null;
  badge?: Badge["id"];
  onClose: () => void;
}

/** Momento de la demo: «Rescatado: +1 punto a cada uno, un mueble más rescatado en el barrio». */
export default function RescueCelebration({ item, points, onSidewalk, barrioCount, badge, onClose }: Props) {
  const b = badge ? BADGES.find((x) => x.id === badge) : undefined;
  const pts = `+${points} ${points === 1 ? "punto" : "puntos"}`;
  return (
    <div className="absolute inset-0 z-50 grid place-items-center bg-black/60 p-6" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="celebrate w-full max-w-sm rounded-3xl bg-neutral-900 p-6 text-center shadow-2xl"
        role="dialog"
        aria-label="Rescatado"
      >
        <div className="text-5xl">🎉</div>
        <h2 className="mt-3 text-2xl font-bold text-neutral-50">¡Rescatado!</h2>
        <p className="mt-1 text-sm text-neutral-400">{item.ficha.que_es} no llega al camión.</p>

        <div className="mt-5 grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-emerald-500/15 p-3">
            <p className="text-2xl font-bold text-emerald-300">{pts}</p>
            <p className="text-xs text-emerald-200/80">para vos</p>
          </div>
          <div className="rounded-2xl bg-emerald-500/15 p-3">
            <p className="text-2xl font-bold text-emerald-300">{pts}</p>
            <p className="text-xs text-emerald-200/80">para quien lo donó</p>
          </div>
        </div>
        {onSidewalk && <p className="mt-2 text-xs text-neutral-400">Incluye +1 por rescatarlo en la acera.</p>}

        <p className="mt-4 text-sm text-neutral-200">
          Un mueble más rescatado en {item.barrio ?? "tu barrio"}
          {barrioCount ? <span className="text-neutral-400"> · {barrioCount} esta semana</span> : null}
        </p>

        {b && (
          <p className="mt-3 rounded-full bg-amber-400/15 px-3 py-1.5 text-sm text-amber-200">
            {b.emoji} Nueva insignia: {b.name}
          </p>
        )}

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full rounded-2xl bg-neutral-50 py-3 font-semibold text-neutral-950"
        >
          Seguir
        </button>
      </div>
    </div>
  );
}
