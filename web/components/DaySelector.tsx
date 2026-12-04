"use client";

import { useEffect, useRef, useState } from "react";
import { DAY_COLORS, DAYS } from "@/lib/days";
import type { Day } from "@/lib/types";
import { setMosaicoDay } from "./map/mosaico";
import { useT } from "@/lib/i18n";

const SHORT: Record<Day, string> = {
  lunes: "Lun",
  martes: "Mar",
  miercoles: "Mié",
  jueves: "Jue",
  viernes: "Vie",
};

const WEEKDAY: Record<string, Day> = {
  Mon: "lunes",
  Tue: "martes",
  Wed: "miercoles",
  Thu: "jueves",
  Fri: "viernes",
};

/** Día de hoy en Barcelona; null en fin de semana. */
export function todayInMadrid(now = new Date()): Day | null {
  const wd = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "Europe/Madrid" }).format(now);
  return WEEKDAY[wd] ?? null;
}

const STEP_MS = 1000;

export default function DaySelector() {
  const { t } = useT();
  // null = vista semana (todos los días a 0,25).
  const [day, setDay] = useState<Day | null>(null);
  const [playing, setPlaying] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => setMosaicoDay(day), [day]);

  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setPlaying(false);
  };
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  // Recorre lunes→viernes, uno por segundo, y se queda en hoy (o en viernes el fin de semana).
  const play = () => {
    if (playing) return stop();
    const today = todayInMadrid() ?? "viernes";
    const sequence: Day[] = [...DAYS];
    if (today !== "viernes") sequence.push(today);
    setPlaying(true);
    const tick = (i: number) => {
      setDay(sequence[i]);
      if (i === sequence.length - 1) {
        timer.current = null;
        setPlaying(false);
        return;
      }
      timer.current = setTimeout(() => tick(i + 1), STEP_MS);
    };
    tick(0);
  };

  const choose = (d: Day | null) => {
    stop();
    setDay((current) => (current === d ? null : d));
  };

  const chip =
    "h-8 min-w-10 rounded-full px-2.5 text-xs font-semibold transition-colors active:scale-95";

  return (
    <div className="pointer-events-none absolute inset-x-0 top-[5.75rem] z-10 flex flex-col items-start gap-1 px-4">
      <div
        role="toolbar"
        aria-label="Día de recogida"
        className="pointer-events-auto flex items-center gap-1 rounded-full bg-neutral-900/85 p-1 shadow-lg backdrop-blur"
      >
        <button
          type="button"
          onClick={() => {
            stop();
            setDay(todayInMadrid());
          }}
          className={`${chip} text-neutral-200 hover:bg-neutral-800`}
        >
          Hoy
        </button>
        {DAYS.map((d) => {
          const on = day === d;
          return (
            <button
              key={d}
              type="button"
              aria-pressed={on}
              onClick={() => choose(d)}
              className={`${chip} ${on ? "text-neutral-950" : "text-neutral-300 hover:bg-neutral-800"}`}
              style={on ? { backgroundColor: DAY_COLORS[d] } : { boxShadow: `inset 0 -2px 0 ${DAY_COLORS[d]}` }}
            >
              {SHORT[d]}
            </button>
          );
        })}
        <button
          type="button"
          onClick={play}
          aria-label={playing ? "Pausar recorrido de la semana" : "Recorrer la semana"}
          className={`${chip} text-neutral-200 hover:bg-neutral-800`}
        >
          {playing ? "❚❚" : "▶"}
        </button>
      </div>
      <p className="rounded-full bg-neutral-900/70 px-3 py-0.5 text-[10px] text-neutral-300 backdrop-blur">
        {t("map.legend")}
      </p>
    </div>
  );
}
