"use client";

import { useState, type ReactNode } from "react";
import { ESTADOS, type FichaIA, type MedidasCm } from "@/lib/ficha";

const ESTADO_LABELS: Record<FichaIA["estado"], string> = {
  bueno: "Buen estado",
  usable: "Usable",
  roto: "Roto",
};

const SIZE_LABELS: Record<FichaIA["size"], string> = {
  pequeno: "Pequeño · 1 persona",
  grande: "Grande · 2 personas",
};

const LANGS = ["es", "ca", "en"] as const;

const inputCls =
  "w-full rounded-lg bg-neutral-800 px-3 py-2 text-sm text-neutral-50 outline-none ring-1 ring-neutral-700 focus:ring-neutral-400";

/** Chip que muestra un valor y se abre para editarlo al tocarlo. */
function Chip({ label, value, children }: { label: string; value: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-2xl bg-neutral-800/70 ring-1 ring-neutral-700/60">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-baseline justify-between gap-3 px-3 py-2 text-left"
        aria-expanded={open}
      >
        <span className="text-[11px] uppercase tracking-wide text-neutral-500">{label}</span>
        <span className="truncate text-sm text-neutral-100">{value}</span>
      </button>
      {open && <div className="space-y-2 px-3 pb-3">{children}</div>}
    </div>
  );
}

export function FichaChipsSkeleton() {
  return (
    <div className="space-y-2" aria-busy="true" aria-label="Generando ficha">
      {[60, 40, 70, 50, 90].map((w, i) => (
        <div key={i} className="flex items-center justify-between rounded-2xl bg-neutral-800/70 px-3 py-3">
          <div className="h-2.5 w-14 animate-pulse rounded bg-neutral-700" />
          <div className="h-3 animate-pulse rounded bg-neutral-700" style={{ width: `${w}%`, maxWidth: "60%" }} />
        </div>
      ))}
    </div>
  );
}

const fmtMedidas = (m: MedidasCm) => {
  const parts = [m.ancho, m.alto, m.fondo].map((v) => (v == null ? "?" : String(v)));
  return parts.every((p) => p === "?") ? "Sin medidas" : `${parts.join(" × ")} cm`;
};

interface Props {
  ficha: FichaIA;
  /** Tamaño que dijo la IA: el donante solo puede bajarlo, nunca subirlo. */
  maxSize: FichaIA["size"];
  onChange: (ficha: FichaIA) => void;
}

export default function FichaChips({ ficha, maxSize, onChange }: Props) {
  const set = (patch: Partial<FichaIA>) => onChange({ ...ficha, ...patch });
  const setMedida = (k: keyof MedidasCm, raw: string) => {
    const n = raw === "" ? null : Number(raw);
    set({ medidas_cm: { ...ficha.medidas_cm, [k]: n === null || Number.isFinite(n) ? n : null } });
  };

  return (
    <div className="space-y-2">
      <Chip label="Qué es" value={ficha.titulo || "Sin título"}>
        <input className={inputCls} value={ficha.titulo} onChange={(e) => set({ titulo: e.target.value })} />
      </Chip>

      <Chip label="Estado" value={ESTADO_LABELS[ficha.estado]}>
        <div className="flex gap-2">
          {ESTADOS.map((e) => (
            <button
              key={e}
              type="button"
              onClick={() => set({ estado: e })}
              className={`flex-1 rounded-lg px-2 py-2 text-sm ${
                ficha.estado === e ? "bg-neutral-100 text-neutral-900" : "bg-neutral-800 text-neutral-300"
              }`}
            >
              {ESTADO_LABELS[e]}
            </button>
          ))}
        </div>
      </Chip>

      <Chip label="Medidas" value={fmtMedidas(ficha.medidas_cm)}>
        <div className="grid grid-cols-3 gap-2">
          {(["ancho", "alto", "fondo"] as const).map((k) => (
            <label key={k} className="text-[11px] text-neutral-500">
              {k}
              <input
                type="number"
                inputMode="numeric"
                min={0}
                className={inputCls}
                value={ficha.medidas_cm[k] ?? ""}
                onChange={(e) => setMedida(k, e.target.value)}
              />
            </label>
          ))}
        </div>
      </Chip>

      <Chip label="Tamaño" value={SIZE_LABELS[ficha.size]}>
        {maxSize === "grande" ? (
          <div className="flex gap-2">
            {(["pequeno", "grande"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => set({ size: s, personas: s === "grande" ? 2 : 1 })}
                className={`flex-1 rounded-lg px-2 py-2 text-sm ${
                  ficha.size === s ? "bg-neutral-100 text-neutral-900" : "bg-neutral-800 text-neutral-300"
                }`}
              >
                {SIZE_LABELS[s]}
              </button>
            ))}
          </div>
        ) : (
          <p className="text-xs text-neutral-500">El tamaño solo se puede bajar, no subir.</p>
        )}
      </Chip>

      {ficha.kg != null && (
        <Chip label="Peso aprox." value={`${ficha.kg} kg`}>
          <p className="text-xs text-neutral-500">Solo informativo: no cuenta para nada.</p>
        </Chip>
      )}

      <Chip label="Texto" value={ficha.textos.es || "Sin texto"}>
        {LANGS.map((lang) => (
          <label key={lang} className="block text-[11px] uppercase text-neutral-500">
            {lang}
            <input
              className={inputCls}
              value={ficha.textos[lang]}
              onChange={(e) => set({ textos: { ...ficha.textos, [lang]: e.target.value } })}
            />
          </label>
        ))}
      </Chip>
    </div>
  );
}
