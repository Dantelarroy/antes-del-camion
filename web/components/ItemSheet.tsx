"use client";

import { useRef, useState, type PointerEvent } from "react";
import type { Item } from "@/lib/types";
import { useT } from "@/lib/i18n";
import ItemActions from "./reservar/ItemActions";
import { formatKm, type TonightRoute } from "@/lib/tonight";
import {
  byUrgency,
  countdownParts,
  phaseOf,
  urgencyOf,
  URGENCY_COLORS,
} from "@/lib/urgency";

interface Props {
  items: Item[];
  now: number;
  selected: Item | null;
  onSelect: (id: string | null) => void;
  /** Refrescar la lista tras reservar, validar o «Ya lo bajé». */
  onChanged?: () => void;
  /** Modo «esta noche»: lista en orden de ruta a pie. */
  tonight?: TonightRoute | null;
  onExitTonight?: () => void;
  /**
   * Solo sin Supabase (datos de prueba): «Lo quiero» muestra un código simulado y la
   * validación dispara la celebración. Con Supabase se usa ItemActions (reserva real).
   */
  onRescue?: (item: Item) => void;
  /** Mi usuario (para decir «por ti» en vez de mi alias); null en modo demo. */
  me?: string | null;
}

const PHASES = ["phase.portal", "phase.acera", "phase.camion"] as const;

/** Alturas del panel: 0 minimizado (solo cabecera), 1 normal, 2 expandido. */
type Level = 0 | 1 | 2;
const LIST_HEIGHT: Record<Level, string> = { 0: "hidden", 1: "max-h-[8.5rem]", 2: "max-h-[60dvh]" };

/**
 * Arrastre vertical de la cabecera del panel: hacia arriba sube un nivel,
 * hacia abajo baja uno; un toque sin moverse cuenta como tap.
 */
function useSheetDrag(onUp: () => void, onDown: () => void, onTap: () => void) {
  const start = useRef<number | null>(null);
  const [dy, setDy] = useState(0);
  const THRESHOLD = 30;
  return {
    dy,
    handlers: {
      onPointerDown: (e: PointerEvent<HTMLElement>) => {
        start.current = e.clientY;
        e.currentTarget.setPointerCapture(e.pointerId);
      },
      onPointerMove: (e: PointerEvent<HTMLElement>) => {
        if (start.current === null) return;
        setDy(Math.max(-120, Math.min(200, e.clientY - start.current)));
      },
      onPointerUp: (e: PointerEvent<HTMLElement>) => {
        if (start.current === null) return;
        const d = e.clientY - start.current;
        start.current = null;
        setDy(0);
        if (d < -THRESHOLD) onUp();
        else if (d > THRESHOLD) onDown();
        else onTap();
      },
      onPointerCancel: () => {
        start.current = null;
        setDy(0);
      },
    },
  };
}

/** Cuenta atrás traducida. */
function useCountdown() {
  const { t } = useT();
  return (item: Item, now: number, short = false) => {
    const { key, n } = countdownParts(item, now);
    return t(short && key === "cd.sidewalk" ? "cd.sidewalkShort" : key, { n: n ?? "" });
  };
}

function Thumb({ item, className }: { item: Item; className: string }) {
  return (
    <div className={`${className} grid shrink-0 place-items-center overflow-hidden bg-neutral-800 text-neutral-300`}>
      {item.photo_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.photo_url} alt="" className="h-full w-full object-cover" />
      ) : (
        <span className="text-xl font-semibold">{item.ficha.que_es.charAt(0)}</span>
      )}
    </div>
  );
}

function Dot({ item, now }: { item: Item; now: number }) {
  const u = urgencyOf(item, now);
  return (
    <span
      className={`inline-block h-2 w-2 rounded-full ${u === "acera" ? "animate-pulse" : ""}`}
      style={{ background: URGENCY_COLORS[u] }}
    />
  );
}

function Detail({
  item,
  now,
  onClose,
  onChanged,
  onRescue,
  me,
}: {
  item: Item;
  now: number;
  onClose: () => void;
  onChanged?: () => void;
  onRescue?: (item: Item) => void;
  me?: string | null;
}) {
  const [code, setCode] = useState<string | null>(null);
  const { t, day, lang } = useT();
  const countdown = useCountdown();
  const phase = phaseOf(item, now);
  const u = urgencyOf(item, now);
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-4">
        <Thumb item={item} className="h-20 w-20 rounded-2xl" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-semibold text-neutral-50">{item.ficha.que_es}</h2>
          <p className="mt-0.5 flex items-center gap-2 text-sm" style={{ color: URGENCY_COLORS[u] }}>
            <Dot item={item} now={now} />
            {countdown(item, now)}
          </p>
          {item.barrio && <p className="mt-0.5 truncate text-xs text-neutral-400">{item.barrio}</p>}
          {/* Identidad: solo con Supabase (useItems añade los alias; en modo demo no existen). */}
          {item.owner_alias !== undefined && (
            <p className="mt-0.5 truncate text-xs text-neutral-300">
              {t("who.postedBy", {
                name: me && item.owner === me ? t("who.you") : item.owner_alias || t("who.neighbour"),
              })}
            </p>
          )}
          {item.owner_alias !== undefined && item.status === "reservado" && (
            <p className="mt-0.5 truncate text-xs font-medium" style={{ color: URGENCY_COLORS.reservado }}>
              {t("who.reservedBy", {
                name: item.reserved_by_me ? t("who.you") : item.collector_alias || t("who.neighbour"),
              })}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("sheet.close")}
          className="-mr-1 -mt-1 rounded-full p-2 text-neutral-400 hover:bg-neutral-800 hover:text-neutral-100"
        >
          ✕
        </button>
      </div>

      <div className="flex flex-wrap gap-2 text-xs">
        <span className="rounded-full bg-neutral-800 px-3 py-1 text-neutral-200">{t(`size.${item.size}`)}</span>
        <span className="rounded-full bg-neutral-800 px-3 py-1 text-neutral-200">{item.ficha.estado}</span>
        {item.ficha.medidas && (
          <span className="rounded-full bg-neutral-800 px-3 py-1 text-neutral-200">{item.ficha.medidas}</span>
        )}
        <span className="rounded-full bg-neutral-800 px-3 py-1 text-neutral-200">
          {t("sheet.pickup", { day: day(item.collection_day) })}
        </span>
      </div>

      {/* Barra de 3 fases: portal → acera → camión */}
      <div>
        <div className="flex gap-1">
          {PHASES.map((p, i) => (
            <div
              key={p}
              className="h-1.5 flex-1 rounded-full"
              style={{ background: i <= phase ? URGENCY_COLORS[u === "reservado" ? "reservado" : i === 1 ? "acera" : "tranquilo"] : "#262626" }}
            />
          ))}
        </div>
        <div className="mt-1 flex justify-between text-[11px] text-neutral-500">
          {PHASES.map((p, i) => (
            <span key={p} className={i === phase ? "text-neutral-200" : ""}>
              {t(p)}
            </span>
          ))}
        </div>
      </div>

      {(item.ficha.texto?.[lang] ?? item.ficha.texto?.es) && item.ficha.texto[lang] !== item.ficha.que_es && (
        <p className="text-sm text-neutral-300">{item.ficha.texto[lang] ?? item.ficha.texto.es}</p>
      )}

      {onRescue ? (
        // Demo sin Supabase: código simulado y celebración (ver Explorer).
        code ? (
        <div className="rounded-2xl bg-neutral-800 p-4 text-center">
          <p className="text-xs text-neutral-400">{t("demo.code")}</p>
          <p className="mt-1 font-mono text-4xl font-bold tracking-[0.3em] text-neutral-50">{code}</p>
          <button
            type="button"
            onClick={() => onRescue?.(item)}
            className="mt-3 w-full rounded-2xl bg-emerald-500 py-3 font-semibold text-neutral-950"
          >
            {t("demo.validated")}
          </button>
          <p className="mt-2 text-[11px] text-neutral-500">{t("demo.note")}</p>
        </div>
      ) : (
        <button
          type="button"
          disabled={item.status === "reservado"}
          className="w-full rounded-2xl bg-neutral-50 py-3 font-semibold text-neutral-950 active:scale-[0.99] disabled:bg-neutral-700 disabled:text-neutral-400"
          onClick={() =>
            setCode(String(Math.floor(1000 + Math.random() * 9000)))
          }
        >
          {item.status === "reservado" ? t("sheet.reserved") : t("sheet.want")}
        </button>
        )
      ) : (
        <ItemActions key={item.id} item={item} now={now} onChanged={onChanged} />
      )}
    </div>
  );
}

export default function ItemSheet({ items, now, selected, onSelect, onChanged, tonight, onExitTonight, onRescue, me }: Props) {
  const [level, setLevel] = useState<Level>(1);
  const { t } = useT();
  const drag = useSheetDrag(
    () => (selected ? undefined : setLevel((l) => (l < 2 ? ((l + 1) as Level) : l))),
    () => (selected ? onSelect(null) : setLevel((l) => (l > 0 ? ((l - 1) as Level) : l))),
    () => (selected ? onSelect(null) : setLevel((l) => (l === 2 ? 1 : 2))),
  );
  const countdown = useCountdown();
  const sorted = [...items].sort((a, b) => byUrgency(a, b, now));
  const onSidewalk = items.filter((i) => urgencyOf(i, now) === "acera").length;

  return (
    <section
      className="sheet-in absolute inset-x-0 bottom-0 z-20 mx-auto max-w-lg rounded-t-3xl bg-neutral-900/95 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2 shadow-[0_-8px_30px_rgba(0,0,0,0.5)] backdrop-blur"
      aria-label="Muebles cerca"
      style={{
        transform: drag.dy ? `translateY(${drag.dy > 0 ? drag.dy : drag.dy / 3}px)` : undefined,
        transition: drag.dy ? "none" : "transform 200ms ease",
      }}
    >
      {/* Asa: arrastrar arriba/abajo o tocar */}
      <div
        {...drag.handlers}
        role="button"
        tabIndex={0}
        aria-label={level === 2 ? t("sheet.collapse") : t("sheet.expand")}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") setLevel((l) => (l === 2 ? 1 : 2));
          if (e.key === "ArrowUp") setLevel((l) => (l < 2 ? ((l + 1) as Level) : l));
          if (e.key === "ArrowDown") setLevel((l) => (l > 0 ? ((l - 1) as Level) : l));
        }}
        className="-mx-5 -mt-2 flex cursor-grab touch-none justify-center px-5 pb-3 pt-2 active:cursor-grabbing"
      >
        <span className="block h-1.5 w-10 rounded-full bg-neutral-600" />
      </div>

      {selected ? (
        <div className="fade-in" key={`d-${selected.id}`}>
        <Detail
          key={selected.id}
          item={selected}
          now={now}
          onClose={() => onSelect(null)}
          onChanged={onChanged}
          onRescue={onRescue}
          me={me}
        />
        </div>
      ) : tonight ? (
        <TonightList route={tonight} level={level} onSelect={onSelect} onExit={onExitTonight} />
      ) : (
        <>
          <button
            type="button"
            {...drag.handlers}
            className="flex w-full touch-none items-baseline justify-between text-left"
          >
            <h2 className="text-base font-semibold text-neutral-50">
              {items.length === 1 ? t("sheet.count1") : t("sheet.count", { n: items.length })}
            </h2>
            {onSidewalk > 0 && (
              <span className="text-sm text-red-400">{t("sheet.sidewalk", { n: onSidewalk })}</span>
            )}
          </button>

          <ul className={`mt-3 space-y-1 overflow-y-auto overscroll-contain ${LIST_HEIGHT[level]}`}>
            {sorted.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onSelect(item.id)}
                  className="flex w-full items-center gap-3 rounded-2xl p-2 text-left hover:bg-neutral-800"
                >
                  <Thumb item={item} className="h-11 w-11 rounded-xl" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-neutral-100">{item.ficha.que_es}</p>
                    <p className="truncate text-xs text-neutral-400">
                      {t(`size.${item.size}`)}
                      {item.barrio ? ` · ${item.barrio}` : ""}
                    </p>
                  </div>
                  <span className="flex shrink-0 items-center gap-1.5 text-xs text-neutral-300">
                    <Dot item={item} now={now} />
                    {countdown(item, now, true)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function TonightList({
  route,
  level,
  onSelect,
  onExit,
}: {
  route: TonightRoute;
  level: Level;
  onSelect: (id: string) => void;
  onExit?: () => void;
}) {
  const { t } = useT();
  const n = route.stops.length;
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-neutral-50">{t("tonight.title")}</h2>
          <p className="text-sm text-neutral-400">
            {n === 0
              ? t("tonight.empty")
              : t("tonight.summary", { n, km: formatKm(route.totalKm), min: route.minutes })}
          </p>
        </div>
        {onExit && (
          <button
            type="button"
            onClick={onExit}
            className="shrink-0 rounded-full bg-neutral-800 px-3 py-1 text-xs text-neutral-200 hover:bg-neutral-700"
          >
            {t("tonight.exit")}
          </button>
        )}
      </div>

      <ol className={`mt-3 space-y-1 overflow-y-auto overscroll-contain ${LIST_HEIGHT[level]}`}>
        {route.stops.map(({ item, leg }, i) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => onSelect(item.id)}
              className="flex w-full items-center gap-3 rounded-2xl p-2 text-left hover:bg-neutral-800"
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-red-500/20 text-sm font-bold text-red-300">
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-neutral-100">{item.ficha.que_es}</p>
                <p className="truncate text-xs text-neutral-400">
                  {t(`size.${item.size}`)}
                  {item.barrio ? ` · ${item.barrio}` : ""}
                </p>
              </div>
              <span className="shrink-0 text-xs text-neutral-300">
                {i === 0 ? "a " : "+"}
                {formatKm(leg)}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </>
  );
}
