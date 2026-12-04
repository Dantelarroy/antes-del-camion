"use client";

import { useEffect, useState } from "react";
import type { Item } from "@/lib/types";
import { supabase } from "@/lib/supabase";
import { currentUserId, miReserva, reservar, validarRescate, yaLoBaje } from "@/lib/publicar";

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
  new Date(iso).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" });

/** Botones de reservar, validar el código y «Ya lo bajé» del detalle de un mueble. */
export default function ItemActions({ item, now, onChanged }: Props) {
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
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo falló");
    } finally {
      setBusy(false);
    }
  }

  const errorLine = error && <p className="text-sm text-red-400">{error}</p>;

  if (!supabase) {
    return (
      <div className="space-y-1">
        <button type="button" disabled className={btn}>
          Lo quiero
        </button>
        <p className="text-center text-xs text-neutral-500">Reservar necesita Supabase: estás viendo datos de prueba.</p>
      </div>
    );
  }

  // Rescate validado: el aviso se queda hasta que el dueño lo cierra (después el mueble sale del mapa).
  if (puntos !== null) {
    return (
      <div className="space-y-3 rounded-2xl bg-emerald-500/10 p-4 text-center ring-1 ring-emerald-500/40">
        <p className="text-lg font-semibold text-emerald-300">¡Rescatado! +{puntos} puntos para cada uno</p>
        <button type="button" className={btn} onClick={() => onChanged?.()}>
          Listo
        </button>
      </div>
    );
  }

  if (reserva) {
    return (
      <div className="space-y-1 rounded-2xl bg-neutral-800/70 p-4 text-center">
        <p className="text-xs uppercase tracking-wide text-neutral-400">Tu código</p>
        <p className="font-mono text-5xl font-bold tracking-[0.3em] text-neutral-50" aria-label={`Código ${reserva.code.split("").join(" ")}`}>
          {reserva.code}
        </p>
        <p className="text-sm text-neutral-300">Reservado por 2 h · retirá en el portal</p>
        <p className="text-xs text-neutral-500">Decíselo a quien lo publicó. Vence a las {hora(reserva.expires_at)}.</p>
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
            Alguien lo reservó. Pedile su código al retirarlo:
          </label>
          <div className="flex gap-2">
            <input
              id="codigo-rescate"
              inputMode="numeric"
              autoComplete="off"
              maxLength={4}
              placeholder="Código del rescatador"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              className="min-w-0 flex-1 rounded-2xl bg-neutral-800 px-4 py-3 text-center font-mono text-lg tracking-[0.3em] text-neutral-50 placeholder:font-sans placeholder:text-sm placeholder:tracking-normal placeholder:text-neutral-500"
            />
            <button type="submit" disabled={busy || code.length !== 4} className={`${base} shrink-0 px-5`}>
              Validar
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
            Ya lo bajé
          </button>
          {errorLine}
        </div>
      );
    }
    return (
      <p className="rounded-2xl bg-neutral-800/70 p-3 text-center text-sm text-neutral-300">
        {item.status === "en_la_acera"
          ? "Está en la acera: para el primero que llegue hasta las 22 h."
          : "Es tu mueble. Cuando alguien lo reserve, te pedirá que valides su código."}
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
        {reservado ? "Ya está reservado" : busy ? "Reservando…" : "Lo quiero"}
      </button>
      {errorLine}
    </div>
  );
}
