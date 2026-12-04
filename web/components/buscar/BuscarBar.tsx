"use client";

// Buscador en lenguaje natural (issue #11). Cerrado es un botón 🔍 a la derecha,
// bajo los controles del mapa y los chips de días; abierto ocupa la franja de la
// cabecera (no baja hasta los chips de días).
import { useEffect, useRef, useState } from "react";
import { loadSegments } from "@/lib/calendar";
import { centroBarrio, chipsDe, MAX_Q, type BusquedaResponse, type FiltroBusqueda } from "@/lib/busqueda";
import { ensureAnonSession, supabase } from "@/lib/supabase";
import { useT } from "@/lib/i18n";

type LngLat = [number, number];

export interface Busqueda {
  filtro: FiltroBusqueda;
  centro: LngLat | null;
}

interface Props {
  /** Origen para «cerca de mí» (radio sin barrio): el portal o el centro de BCN. */
  origen: LngLat;
  hidden?: boolean;
  /** Muebles que pasan el filtro, para mostrar el recuento. */
  count?: number;
  onChange: (b: Busqueda | null) => void;
}

type Estado = { tipo: "idle" | "buscando" | "guardando" | "guardada" } | { tipo: "error"; msg: string };

export default function BuscarBar({ origen, hidden, count, onChange }: Props) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [consulta, setConsulta] = useState("");
  const [filtro, setFiltro] = useState<FiltroBusqueda | null>(null);
  const [estado, setEstado] = useState<Estado>({ tipo: "idle" });
  const input = useRef<HTMLInputElement>(null);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });

  // Centro: barrio (media de sus portales) o, con solo radio, el origen.
  const [ox, oy] = origen;
  useEffect(() => {
    if (!filtro) {
      onChangeRef.current(null);
      return;
    }
    let vivo = true;
    if (filtro.barrio) {
      const barrio = filtro.barrio;
      loadSegments()
        .then((seg) => vivo && onChangeRef.current({ filtro, centro: centroBarrio(seg, barrio) }))
        .catch(() => vivo && onChangeRef.current({ filtro, centro: null }));
    } else {
      onChangeRef.current({ filtro, centro: filtro.radio_km ? [ox, oy] : null });
    }
    return () => {
      vivo = false;
    };
  }, [filtro, ox, oy]);

  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);

  if (hidden) return null;

  const buscar = async (e: React.FormEvent) => {
    e.preventDefault();
    const texto = q.trim();
    if (!texto) return;
    setEstado({ tipo: "buscando" });
    try {
      const res = await fetch("/api/busqueda", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ q: texto }),
      });
      const body = (await res.json()) as BusquedaResponse & { error?: string };
      if (!res.ok) throw new Error(body.error ?? `Error ${res.status}`);
      setConsulta(texto);
      setFiltro(body.filtro);
      setEstado({ tipo: "idle" });
      input.current?.blur();
    } catch (err) {
      setEstado({ tipo: "error", msg: err instanceof Error ? err.message : "No se pudo buscar" });
    }
  };

  const quitar = (key: keyof FiltroBusqueda) => {
    if (!filtro) return;
    const next = { ...filtro, [key]: null };
    const vacio = !next.categoria && !next.personas_max && !next.size && !next.barrio && !next.radio_km;
    setFiltro(vacio ? null : next);
    setEstado({ tipo: "idle" });
  };

  const limpiar = () => {
    setFiltro(null);
    setQ("");
    setConsulta("");
    setEstado({ tipo: "idle" });
  };

  const guardar = async () => {
    if (!filtro || !supabase) return;
    setEstado({ tipo: "guardando" });
    try {
      await ensureAnonSession();
      const { error } = await supabase.from("saved_searches").insert({ raw_text: consulta, filter: filtro });
      if (error) throw new Error(error.message);
      setEstado({ tipo: "guardada" });
    } catch (err) {
      setEstado({ tipo: "error", msg: err instanceof Error ? err.message : "No se pudo guardar" });
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={filtro ? `Buscar (filtro activo: ${filtro.texto})` : "Buscar"}
        title={filtro?.texto}
        className={`absolute right-[10px] top-[10rem] z-30 flex h-10 min-w-10 items-center justify-center gap-1 rounded-full px-2 text-sm shadow-lg backdrop-blur ${
          filtro ? "bg-emerald-500 text-neutral-950" : "bg-neutral-900/85 text-neutral-100"
        }`}
      >
        <span aria-hidden>🔍</span>
        {filtro && count !== undefined && <span className="text-xs font-semibold">{count}</span>}
      </button>
    );
  }

  const chip = "flex h-7 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs shadow backdrop-blur";

  return (
    <div className="absolute inset-x-2 top-1.5 z-30 mx-auto flex max-w-lg flex-col gap-1.5 rounded-3xl bg-neutral-950/95 p-1 shadow-lg backdrop-blur">
      <form onSubmit={buscar} className="flex h-10 items-center gap-1 rounded-full bg-neutral-900/95 pl-3 pr-1 shadow-lg backdrop-blur">
        <span aria-hidden className="text-sm">🔍</span>
        <input
          ref={input}
          type="search"
          enterKeyHint="search"
          value={q}
          maxLength={MAX_Q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
          placeholder={t("search.placeholder")}
          aria-label="Buscar muebles"
          className="min-w-0 flex-1 bg-transparent px-1 text-sm text-neutral-100 placeholder:text-neutral-500 focus:outline-none"
        />
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Cerrar buscador"
          className="flex h-8 w-8 items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-800"
        >
          ✕
        </button>
      </form>

      {(filtro || estado.tipo !== "idle") && (
        <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none]">
          {estado.tipo === "buscando" && <span className={`${chip} bg-neutral-900/85 text-neutral-300`}>Buscando…</span>}
          {estado.tipo === "error" && (
            <span className={`${chip} max-w-full bg-red-500/90 text-white`}>
              <span className="truncate">{estado.msg}</span>
            </span>
          )}
          {filtro && estado.tipo !== "buscando" && (
            <>
              {count !== undefined && (
                <span className={`${chip} bg-emerald-500 font-semibold text-neutral-950`}>{count}</span>
              )}
              {chipsDe(filtro).map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => quitar(c.key)}
                  aria-label={`Quitar ${c.label}`}
                  className={`${chip} bg-neutral-100 font-medium text-neutral-900`}
                >
                  {c.label} <span aria-hidden>✕</span>
                </button>
              ))}
              {supabase && (
                <button
                  type="button"
                  onClick={guardar}
                  disabled={estado.tipo === "guardando" || estado.tipo === "guardada"}
                  className={`${chip} bg-neutral-900/85 font-medium text-neutral-100 disabled:text-emerald-400`}
                >
                  {estado.tipo === "guardada" ? "Guardada ✓" : estado.tipo === "guardando" ? "Guardando…" : "Guardar búsqueda"}
                </button>
              )}
              <button type="button" onClick={limpiar} className={`${chip} bg-neutral-900/85 text-neutral-400`}>
                Limpiar
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
