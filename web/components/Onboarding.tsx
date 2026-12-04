"use client";

import { useEffect, useMemo, useState } from "react";
import {
  findDay,
  findNearest,
  loadSegments,
  searchStreets,
  type PortalDay,
  type Segments,
} from "@/lib/calendar";
import { DAY_COLORS, DAY_LABELS } from "@/lib/days";

interface Props {
  /** Portal ya confirmado (para mostrar el resultado al reabrir). */
  initial: PortalDay | null;
  /** Vista previa: el mapa vuela al portal mientras se muestra el resultado. */
  onPreview: (p: PortalDay) => void;
  onDone: (p: PortalDay) => void;
  onClose?: () => void;
}

export default function Onboarding({ initial, onPreview, onDone, onClose }: Props) {
  const [seg, setSeg] = useState<Segments | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [street, setStreet] = useState("");
  const [streetPicked, setStreetPicked] = useState(false);
  const [number, setNumber] = useState("");
  const [result, setResult] = useState<PortalDay | null>(initial);
  const [error, setError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    loadSegments().then(setSeg, () => setLoadError(true));
  }, []);

  const suggestions = useMemo(
    () => (seg && street.length >= 2 && !streetPicked ? searchStreets(seg, street, 6) : []),
    [seg, street, streetPicked],
  );

  function show(p: PortalDay) {
    setResult(p);
    setError(null);
    onPreview(p);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!seg) return;
    const n = Number.parseInt(number, 10);
    if (!street.trim()) return setError("Escribí el nombre de tu calle.");
    if (!Number.isFinite(n)) return setError("Falta el número de portal.");
    const p = findDay(seg, street, n);
    if (!p) return setError("No encontramos esa calle. Probá con el nombre completo (p. ej. «Carrer de Mallorca»).");
    show(p);
  }

  function useLocation() {
    if (!seg || !navigator.geolocation) return setError("Tu navegador no permite usar la ubicación.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        const p = findNearest(seg, coords.latitude, coords.longitude);
        if (p) show(p);
        else setError("No encontramos un portal cerca de tu ubicación.");
      },
      () => {
        setLocating(false);
        setError("No pudimos obtener tu ubicación. Escribí tu dirección.");
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  return (
    <section className="absolute inset-x-0 bottom-0 z-30 mx-auto max-w-lg rounded-t-3xl bg-neutral-900/95 px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5 shadow-[0_-8px_30px_rgba(0,0,0,0.5)] backdrop-blur">
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="absolute right-3 top-3 rounded-full p-2 text-neutral-400 hover:bg-neutral-800 hover:text-neutral-100"
        >
          ✕
        </button>
      )}

      {result ? (
        <Result
          p={result}
          onConfirm={() => onDone(result)}
          onEdit={() => {
            setResult(null);
            setStreet(result.street);
            setStreetPicked(true);
            setNumber(String(result.number));
          }}
        />
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <div>
            <h2 className="text-xl font-semibold text-neutral-50">¿Dónde está tu portal?</h2>
            <p className="mt-1 text-sm text-neutral-400">
              En Barcelona el día de los trastos depende del número de portal, no del barrio.
            </p>
          </div>

          <div className="relative flex gap-2">
            <input
              value={street}
              onChange={(e) => {
                setStreet(e.target.value);
                setStreetPicked(false);
              }}
              placeholder={seg ? "Calle" : loadError ? "No se pudieron cargar las calles" : "Cargando calles…"}
              disabled={!seg}
              autoComplete="off"
              aria-label="Calle"
              className="min-w-0 flex-1 rounded-2xl bg-neutral-800 px-4 py-3 text-neutral-50 placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-neutral-500"
            />
            <input
              value={number}
              onChange={(e) => setNumber(e.target.value.replace(/\D/g, ""))}
              placeholder="N.º"
              inputMode="numeric"
              aria-label="Número de portal"
              className="w-20 rounded-2xl bg-neutral-800 px-4 py-3 text-neutral-50 placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-neutral-500"
            />

            {suggestions.length > 0 && (
              <ul className="absolute bottom-full left-0 right-24 mb-2 overflow-hidden rounded-2xl bg-neutral-800 shadow-xl">
                {suggestions.map((s) => (
                  <li key={s}>
                    <button
                      type="button"
                      onClick={() => {
                        setStreet(s);
                        setStreetPicked(true);
                      }}
                      className="block w-full truncate px-4 py-2.5 text-left text-sm text-neutral-100 hover:bg-neutral-700"
                    >
                      {s}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {error && <p className="text-sm text-amber-400">{error}</p>}

          <button
            type="submit"
            disabled={!seg}
            className="w-full rounded-2xl bg-neutral-50 py-3 font-semibold text-neutral-950 disabled:opacity-50"
          >
            Ver mi día
          </button>
          <button
            type="button"
            onClick={useLocation}
            disabled={!seg || locating}
            className="w-full rounded-2xl py-2 text-sm text-neutral-300 hover:text-neutral-50 disabled:opacity-50"
          >
            {locating ? "Buscando tu portal…" : "📍 Usar mi ubicación"}
          </button>
        </form>
      )}
    </section>
  );
}

function Result({ p, onConfirm, onEdit }: { p: PortalDay; onConfirm: () => void; onEdit: () => void }) {
  const demanda = p.day === "a_demanda";
  const color = DAY_COLORS[p.day];
  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm text-neutral-400">{p.matched}{p.barrio ? ` · ${p.barrio}` : ""}</p>
        {demanda ? (
          <>
            <h2 className="mt-1 text-2xl font-semibold text-neutral-50">Tu portal es «a demanda»</h2>
            <p className="mt-2 text-sm text-neutral-300">
              Llamá al <strong>010</strong> (gratis) y sacalo
              {p.sacarDay ? <> el <strong>{DAY_LABELS[p.sacarDay].toLowerCase()}</strong></> : " el día que te indiquen"}
              , de 20 a 22 h.
            </p>
          </>
        ) : (
          <h2 className="mt-1 text-2xl font-semibold leading-tight text-neutral-50">
            Tu portal saca trastos los{" "}
            <span className="rounded-lg px-1.5" style={{ background: color, color: "#0a0a0a" }}>
              {DAY_LABELS[p.day].toUpperCase()}
            </span>
          </h2>
        )}
        {!demanda && <p className="mt-2 text-sm text-neutral-300">De 20 a 22 h, un solo día por semana.</p>}
        {p.url && (
          <a
            href={p.url}
            target="_blank"
            rel="noreferrer"
            className="mt-2 inline-block text-sm text-sky-400 underline underline-offset-2"
          >
            Verificalo en el buscador del Ajuntament
          </a>
        )}
      </div>

      <button
        type="button"
        onClick={onConfirm}
        className="w-full rounded-2xl bg-neutral-50 py-3 font-semibold text-neutral-950"
      >
        Ver qué hay cerca
      </button>
      <button type="button" onClick={onEdit} className="w-full py-1 text-sm text-neutral-400 hover:text-neutral-100">
        No es mi portal
      </button>
    </div>
  );
}
