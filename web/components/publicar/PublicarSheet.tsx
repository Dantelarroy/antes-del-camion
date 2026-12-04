"use client";

import { useEffect, useRef, useState } from "react";
import { compressImage } from "@/lib/image";
import type { FichaIA, FichaResponse } from "@/lib/ficha";
import FichaChips, { FichaChipsSkeleton } from "./FichaChips";

type Phase =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "ready"; ficha: FichaIA; maxSize: FichaIA["size"]; model: string; latency: number }
  | { kind: "error"; message: string };

export interface PublicarSheetProps {
  onClose: () => void;
  /** Publicar de verdad (foto + insert con deadline): PublicarLauncher → lib/publicar.ts. */
  onConfirm?: (ficha: FichaIA, photo: Blob) => void;
}

export default function PublicarSheet({ onClose, onConfirm }: PublicarSheetProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  async function handleFile(file: File) {
    setPhase({ kind: "loading" });
    try {
      const blob = await compressImage(file);
      setPhoto(blob);
      setPreview(URL.createObjectURL(blob));

      const form = new FormData();
      form.append("photo", blob, "foto.jpg");
      const res = await fetch("/api/ficha", { method: "POST", body: form });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ficha) {
        throw new Error(data?.error ?? `Error ${res.status}`);
      }
      const { ficha, model, latency_ms } = data as FichaResponse;
      setPhase({ kind: "ready", ficha, maxSize: ficha.size, model, latency: latency_ms });
    } catch (err) {
      setPhase({ kind: "error", message: err instanceof Error ? err.message : "Algo falló" });
    }
  }

  const pickPhoto = () => inputRef.current?.click();

  return (
    <div className="fixed inset-0 z-30 flex items-end bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Publicar un trasto"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90dvh] w-full overflow-y-auto rounded-t-3xl bg-neutral-900 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-neutral-100 shadow-2xl"
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold tracking-tight">Publicar un trasto</h2>
          <button type="button" onClick={onClose} className="rounded-full px-3 py-1 text-sm text-neutral-400 hover:text-neutral-100">
            Cerrar
          </button>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) handleFile(file);
          }}
        />

        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- blob: local, next/image no aplica
          <img src={preview} alt="Foto del trasto" className="mb-3 h-44 w-full rounded-2xl object-cover" />
        ) : (
          <button
            type="button"
            onClick={pickPhoto}
            className="mb-3 flex h-44 w-full flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-neutral-700 text-neutral-400"
          >
            <span className="text-3xl">📷</span>
            <span className="text-sm">Haz una foto del trasto</span>
          </button>
        )}

        {phase.kind === "loading" && <FichaChipsSkeleton />}

        {phase.kind === "error" && (
          <div className="space-y-2 rounded-2xl bg-neutral-800/70 p-3 text-sm">
            <p className="text-neutral-200">No pudimos leer la foto.</p>
            <p className="text-xs text-neutral-500">{phase.message}</p>
            <button type="button" onClick={pickPhoto} className="rounded-full bg-neutral-100 px-4 py-1.5 text-sm font-medium text-neutral-900">
              Probar otra foto
            </button>
          </div>
        )}

        {phase.kind === "ready" && phase.ficha.no_recogible.valor && (
          <div className="space-y-1 rounded-2xl bg-neutral-800/70 p-4 ring-1 ring-amber-500/40">
            <p className="text-base font-semibold text-amber-300">Esto no va a la calle</p>
            {phase.ficha.no_recogible.motivo && <p className="text-sm text-neutral-300">{phase.ficha.no_recogible.motivo}</p>}
            <p className="text-xs text-neutral-500">Llévalo a un punto verde: pronto te diremos cuál tienes más cerca.</p>
          </div>
        )}

        {phase.kind === "ready" && !phase.ficha.no_recogible.valor && (
          <>
            <FichaChips
              ficha={phase.ficha}
              maxSize={phase.maxSize}
              onChange={(ficha) => setPhase({ ...phase, ficha })}
            />
            <p className="mt-2 text-[11px] text-neutral-600">
              {phase.model} · {(phase.latency / 1000).toFixed(1)} s
            </p>
            <button
              type="button"
              disabled={!onConfirm || !photo}
              onClick={() => photo && onConfirm?.(phase.ficha, photo)}
              className="mt-3 w-full rounded-full bg-neutral-100 py-3 text-sm font-semibold text-neutral-900 disabled:bg-neutral-800 disabled:text-neutral-500"
            >
              Publicar
            </button>
          </>
        )}
      </section>
    </div>
  );
}
