"use client";

import { useState } from "react";
import { useT } from "@/lib/i18n";

interface Props {
  /** Nombre actual (al renombrar) o null la primera vez. */
  initial: string | null;
  /** Guarda el nombre; lanza un Error si no se pudo. */
  onSave: (nombre: string) => Promise<void>;
  onClose: () => void;
}

/** Hoja «¿Cómo te llamas?»: el nombre que ven los vecinos al publicar y reservar. */
export default function AliasSheet({ initial, onSave, onClose }: Props) {
  const { t, err } = useT();
  const [nombre, setNombre] = useState(initial ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const len = [...nombre.trim()].length;
    if (len < 1 || len > 20) return setError(t("alias.errLen"));
    setSaving(true);
    setError(null);
    try {
      await onSave(nombre);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? err(e.message) : t("res.failed"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="absolute inset-0 z-40 flex items-end bg-black/40" role="dialog" aria-modal="true" aria-labelledby="alias-title">
      <section className="sheet-in mx-auto w-full max-w-lg rounded-t-3xl bg-neutral-900/95 px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5 shadow-[0_-8px_30px_rgba(0,0,0,0.5)] backdrop-blur">
        <form onSubmit={submit} className="space-y-3">
          <div>
            <h2 id="alias-title" className="text-xl font-semibold text-neutral-50">
              {t("alias.title")}
            </h2>
            <p className="mt-1 text-sm text-neutral-400">{t("alias.subtitle")}</p>
          </div>
          <input
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder={t("alias.placeholder")}
            aria-label={t("alias.placeholder")}
            maxLength={20}
            autoFocus
            autoComplete="nickname"
            className="w-full rounded-2xl bg-neutral-800 px-4 py-3 text-neutral-50 placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-neutral-500"
          />
          {error && <p className="text-sm text-red-400">{error}</p>}
          <button
            type="submit"
            disabled={saving || !nombre.trim()}
            className="w-full rounded-2xl bg-neutral-50 py-3 font-semibold text-neutral-950 disabled:opacity-50"
          >
            {saving ? t("alias.saving") : t("alias.save")}
          </button>
          <button type="button" onClick={onClose} className="w-full py-2 text-sm text-neutral-400">
            {initial ? t("sheet.close") : t("alias.later")}
          </button>
        </form>
      </section>
    </div>
  );
}
