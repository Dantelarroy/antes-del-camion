"use client";

import type { Item } from "@/lib/types";
import type { PortalDay } from "@/lib/calendar";
import { deadlineLabel } from "@/lib/deadline";
import { useT } from "@/lib/i18n";

export type PublishState =
  | { kind: "publishing" }
  | { kind: "done"; item: Item }
  | { kind: "error"; message: string };

const PHASES = ["phase.portal", "phase.acera", "phase.camion"] as const;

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
  const { t, day, err } = useT();
  return (
    <div className="fixed inset-0 z-30 flex items-end bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-label={t("pub.published")}
        onClick={(e) => e.stopPropagation()}
        className="w-full space-y-4 rounded-t-3xl bg-neutral-900 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-neutral-100 shadow-2xl"
      >
        {state.kind === "publishing" && <p className="py-6 text-center text-neutral-300">{t("pub.publishing")}</p>}

        {state.kind === "error" && (
          <>
            <p className="font-semibold text-red-400">{t("pub.failed")}</p>
            <p className="text-sm text-neutral-300">{err(state.message)}</p>
          </>
        )}

        {state.kind === "done" && (
          <>
            <div>
              <p className="text-xs uppercase tracking-wide text-emerald-400">{t("pub.published")}</p>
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
                      <span key={p}>{t(p)}</span>
                    ))}
                  </div>
                </div>
                <p className="text-sm text-neutral-400">
                  {state.item.status === "en_la_acera"
                    ? t("pub.today")
                    : t("pub.untilDay", { day: day(portal.day).toLowerCase() })}
                </p>
              </>
            ) : (
              <p className="rounded-2xl bg-neutral-800/70 p-3 text-sm text-neutral-200">
                {portal.sacarDay
                  ? t("pub.call010Day", { day: day(portal.sacarDay).toLowerCase() })
                  : t("pub.call010")}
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
            {t("pub.done")}
          </button>
        )}
      </section>
    </div>
  );
}
