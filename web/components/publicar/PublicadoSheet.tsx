"use client";

import type { Item } from "@/lib/types";
import type { PortalDay } from "@/lib/calendar";
import { deadlineLabel } from "@/lib/deadline";
import { DAY_LABELS } from "@/lib/days";

export type PublishState =
  | { kind: "publishing" }
  | { kind: "done"; item: Item }
  | { kind: "error"; message: string };

const PHASES = ["Portal", "Acera", "Camión"] as const;

/** Resultado de publicar: cuenta atrás hasta el día D y barra portal → acera → camión. */
export default function PublicadoSheet({
  state,
  portal,
  onClose,
}: {
  state: PublishState;
  portal: PortalDay;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-30 flex items-end bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Publicado"
        onClick={(e) => e.stopPropagation()}
        className="w-full space-y-4 rounded-t-3xl bg-neutral-900 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-neutral-100 shadow-2xl"
      >
        {state.kind === "publishing" && <p className="py-6 text-center text-neutral-300">Publicando…</p>}

        {state.kind === "error" && (
          <>
            <p className="font-semibold text-red-400">No se pudo publicar</p>
            <p className="text-sm text-neutral-300">{state.message}</p>
          </>
        )}

        {state.kind === "done" && (
          <>
            <div>
              <p className="text-xs uppercase tracking-wide text-emerald-400">Publicado</p>
              <h2 className="text-lg font-semibold">{state.item.ficha.que_es}</h2>
            </div>

            {state.item.deadline_at ? (
              <>
                <p className="text-2xl font-semibold tabular-nums">{deadlineLabel(state.item.deadline_at)}</p>
                <div>
                  <div className="flex gap-1">
                    {PHASES.map((p, i) => {
                      const phase = state.item.status === "en_la_acera" ? 1 : 0;
                      return (
                        <div
                          key={p}
                          className="h-1.5 flex-1 rounded-full"
                          style={{ background: i <= phase ? (i === 1 ? "#ef4444" : "#22c55e") : "#262626" }}
                        />
                      );
                    })}
                  </div>
                  <div className="mt-1 flex justify-between text-[11px] text-neutral-500">
                    {PHASES.map((p) => (
                      <span key={p}>{p}</span>
                    ))}
                  </div>
                </div>
                <p className="text-sm text-neutral-400">
                  {state.item.status === "en_la_acera"
                    ? "Hoy pasa el camión: bajalo ya, de 20 a 22 h es para el primero que llegue."
                    : `Se puede reservar hasta el ${DAY_LABELS[portal.day].toLowerCase()} a las 20:00. Si nadie lo reserva, bajalo entre las 20 y las 22 h.`}
                </p>
              </>
            ) : (
              <p className="rounded-2xl bg-neutral-800/70 p-3 text-sm text-neutral-200">
                {portal.sacarDay
                  ? `Llamá al 010 (gratis) y sacalo el ${DAY_LABELS[portal.sacarDay].toLowerCase()}.`
                  : "Llamá al 010 (gratis) para pedir la recogida."}
              </p>
            )}
          </>
        )}

        {state.kind !== "publishing" && (
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-full bg-neutral-100 py-3 text-sm font-semibold text-neutral-900"
          >
            Listo
          </button>
        )}
      </section>
    </div>
  );
}
