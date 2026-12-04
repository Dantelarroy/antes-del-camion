"use client";

import { useEffect, useState } from "react";
import type { Item } from "@/lib/types";
import { supabase } from "@/lib/supabase";
import { currentUserId, miReserva, reservar, validarRescate, yaLoBaje } from "@/lib/publicar";
import { useT, getLang } from "@/lib/i18n";

interface Props {
  item: Item;
  now: number;
  /** Refresca la lista de muebles tras una acción. */
  onChanged?: () => void;
}

type Reserva = { code: string; expires_at: string };

const base =
  "rounded-2xl bg-neutral-50 py-3 font-semibold text-neutral-950 active:scale-[0.99] disabled:bg-neutral-700 disabled:text-neutral-400";
const btn = `w-full ${base}`;

const hora = (iso: string) =>
  new Date(iso).toLocaleTimeString(getLang() === "en" ? "en-GB" : `${getLang()}-ES`, { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" });

/** Botones de reservar, validar el código y «Ya lo bajé» del detalle de un mueble. */
export default function ItemActions({ item, now, onChanged }: Props) {
  const { t, err } = useT();
  const [uid, setUid] = useState<string | null>(null);
  const [reserva, setReserva] = useState<Reserva | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [puntos, setPuntos] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    currentUserId().then((id) => {
      if (cancelled) return;
      setUid(id);
      if (id && id !== item.owner && item.status === "reservado") {
        miReserva(item.id).then((r) => !cancelled && setReserva(r));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [item.id, item.owner, item.status]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? err(e.message) : t("res.failed"));
    } finally {
      setBusy(false);
    }
  }

  const errorLine = error && <p className="text-sm text-red-400">{error}</p>;

  if (!supabase) {
    return (
      <div className="space-y-1">
        <button type="button" disabled className={btn}>
          {t("sheet.want")}
        </button>
        <p className="text-center text-xs text-neutral-500">{t("res.needSupabase")}</p>
      </div>
    );
  }

  // Rescate validado: el aviso se queda hasta que el dueño lo cierra (después el mueble sale del mapa).
  if (puntos !== null) {
    return (
      <div className="space-y-3 rounded-2xl bg-emerald-500/10 p-4 text-center ring-1 ring-emerald-500/40">
        <p className="text-lg font-semibold text-emerald-300">{t("res.rescued", { n: puntos })}</p>
        <button type="button" className={btn} onClick={() => onChanged?.()}>
          {t("res.done")}
        </button>
      </div>
    );
  }

  if (reserva) {
    return (
      <div className="space-y-1 rounded-2xl bg-neutral-800/70 p-4 text-center">
        <p className="text-xs uppercase tracking-wide text-neutral-400">{t("res.yourCode")}</p>
        <p className="font-mono text-5xl font-bold tracking-[0.3em] text-neutral-50" aria-label={`Código ${reserva.code.split("").join(" ")}`}>
          {reserva.code}
        </p>
        <p className="text-sm text-neutral-300">{t("res.held")}</p>
        <p className="text-xs text-neutral-500">{t("res.tellOwner", { time: hora(reserva.expires_at) })}</p>
      </div>
    );
  }

  if (uid && uid === item.owner) {
    if (item.status === "reservado") {
      return (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => setPuntos(await validarRescate(item.id, code)));
          }}
        >
          <label htmlFor="codigo-rescate" className="block text-sm text-neutral-300">
            {t("res.askCode")}
          </label>
          <div className="flex gap-2">
            <input
              id="codigo-rescate"
              inputMode="numeric"
              autoComplete="off"
              maxLength={4}
              placeholder={t("res.codePh")}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              className="min-w-0 flex-1 rounded-2xl bg-neutral-800 px-4 py-3 text-center font-mono text-lg tracking-[0.3em] text-neutral-50 placeholder:font-sans placeholder:text-sm placeholder:tracking-normal placeholder:text-neutral-500"
            />
            <button type="submit" disabled={busy || code.length !== 4} className={`${base} shrink-0 px-5`}>
              {t("res.validate")}
            </button>
          </div>
          {errorLine}
        </form>
      );
    }
    const vencido = item.deadline_at === null || new Date(item.deadline_at).getTime() <= now;
    if (item.status === "anunciado" && vencido) {
      return (
        <div className="space-y-2">
          <button type="button" disabled={busy} className={btn} onClick={() => run(async () => (await yaLoBaje(item.id), onChanged?.()))}>
            {t("res.downstairs")}
          </button>
          {errorLine}
        </div>
      );
    }
    return (
      <p className="rounded-2xl bg-neutral-800/70 p-3 text-center text-sm text-neutral-300">
        {item.status === "en_la_acera"
          ? t("res.onSidewalk")
          : t("res.yours")}
      </p>
    );
  }

  const reservado = item.status === "reservado";
  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={busy || reservado}
        className={btn}
        onClick={() =>
          run(async () => {
            setReserva(await reservar(item.id));
            onChanged?.();
          })
        }
      >
        {reservado ? t("sheet.reserved") : busy ? t("res.reserving") : t("sheet.want")}
      </button>
      {errorLine}
    </div>
  );
}
