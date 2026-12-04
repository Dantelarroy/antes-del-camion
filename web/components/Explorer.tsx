"use client";

import { useEffect, useMemo, useState } from "react";
import MapClient from "./MapClient";
import ItemSheet from "./ItemSheet";
import DaySelector, { todayInMadrid } from "./DaySelector";
import Onboarding from "./Onboarding";
import PublicarLauncher from "./publicar/PublicarLauncher";
import { setMosaicoPulse } from "./map/mosaico";
import { useItems, useNow } from "@/lib/useItems";
import { usePortal } from "@/lib/usePortal";
import type { PortalDay } from "@/lib/calendar";
import { DAY_COLORS, DAY_LABELS } from "@/lib/days";
import { BCN_CENTER } from "@/lib/geo";
import { isTonightWindow, km, onSidewalk, walkingRoute } from "@/lib/tonight";

export default function Explorer() {
  const { items, source, refresh } = useItems();
  const now = useNow();
  const { portal, setPortal } = usePortal();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [onboarding, setOnboarding] = useState(portal === null);
  // Portal que se está previsualizando en el onboarding (antes de confirmar).
  const [preview, setPreview] = useState<PortalDay | null>(null);
  const [tonight, setTonight] = useState(false);
  const [bannerClosed, setBannerClosed] = useState(false);

  const selected = items.find((i) => i.id === selectedId) ?? null;
  const shown = (onboarding && preview) || portal;
  const mapPortal =
    shown && shown.lat !== null && shown.lon !== null
      ? { lat: shown.lat, lon: shown.lon, day: shown.day }
      : null;

  // --- Modo «esta noche» ----------------------------------------------------
  const origin: [number, number] =
    portal && portal.lat !== null && portal.lon !== null ? [portal.lon, portal.lat] : BCN_CENTER;
  const sidewalk = onSidewalk(items, now);
  const sidewalkKey = sidewalk.map((i) => i.id).sort().join(",");
  const route = useMemo(
    () => (tonight ? walkingRoute(sidewalk, origin) : null),
    // Recalcular solo si cambia qué hay en la acera o el origen, no cada minuto.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tonight, sidewalkKey, origin[0], origin[1]],
  );
  const mapRoute = useMemo(
    () =>
      route
        ? { path: route.path, order: Object.fromEntries(route.stops.map((s, i) => [s.item.id, i + 1])) }
        : null,
    [route],
  );
  const nearby = sidewalk.filter((i) => km(origin, [i.lon, i.lat]) <= 1).length;
  const showBanner =
    !tonight && !onboarding && !bannerClosed && !selected && isTonightWindow(now) && nearby > 0;

  // Las celdas de hoy laten mientras dura el modo.
  useEffect(() => {
    setMosaicoPulse(tonight ? todayInMadrid() : null);
    return () => setMosaicoPulse(null);
  }, [tonight]);

  const enterTonight = () => {
    setSelectedId(null);
    setTonight(true);
  };

  return (
    <>
      <MapClient
        items={tonight ? sidewalk : items}
        now={now}
        selectedId={selectedId}
        onSelect={setSelectedId}
        portal={mapPortal}
        route={mapRoute}
      />

      {!onboarding && !tonight && <DaySelector />}

      {onboarding ? (
        <Onboarding
          initial={portal}
          onPreview={setPreview}
          onDone={(p) => {
            setPortal(p);
            setPreview(null);
            setOnboarding(false);
          }}
          onClose={portal ? () => (setPreview(null), setOnboarding(false)) : undefined}
        />
      ) : (
        <ItemSheet
          items={items}
          now={now}
          selected={selected}
          onSelect={setSelectedId}
          onChanged={refresh}
          tonight={route}
          onExitTonight={() => setTonight(false)}
        />
      )}

      <PublicarLauncher
        portal={portal}
        hidden={onboarding || tonight}
        onNeedPortal={() => (setSelectedId(null), setOnboarding(true))}
        onPublished={refresh}
      />

      {showBanner && (
        <div className="absolute inset-x-4 bottom-[13.5rem] z-20 mx-auto flex max-w-lg items-center gap-3 rounded-2xl bg-red-500/90 px-4 py-3 text-sm text-white shadow-lg backdrop-blur">
          <button type="button" onClick={enterTonight} className="flex-1 text-left">
            <strong>Esta noche se enciende tu zona:</strong> {nearby} {nearby === 1 ? "cosa" : "cosas"} en la acera
            a menos de 1 km. <span className="underline">Ver ruta</span>
          </button>
          <button type="button" onClick={() => setBannerClosed(true)} aria-label="Cerrar aviso" className="p-1">
            ✕
          </button>
        </div>
      )}

      <div
        className={`absolute left-4 z-10 flex flex-col items-start gap-2 ${tonight ? "top-[5.75rem]" : "top-[9.5rem]"}`}
      >
        {!onboarding && (
          <button
            type="button"
            onClick={() => (tonight ? setTonight(false) : enterTonight())}
            aria-pressed={tonight}
            className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium shadow backdrop-blur ${
              tonight ? "bg-red-500 text-white" : "bg-neutral-900/85 text-neutral-200"
            }`}
          >
            🌙 Esta noche
            {!tonight && sidewalk.length > 0 && (
              <span className="rounded-full bg-red-500 px-1.5 text-[10px] text-white">{sidewalk.length}</span>
            )}
          </button>
        )}
        {portal && !onboarding && !tonight && (
          <button
            type="button"
            onClick={() => {
              setSelectedId(null);
              setOnboarding(true);
            }}
            className="flex items-center gap-2 rounded-full bg-neutral-900/85 px-3 py-1.5 text-xs text-neutral-200 shadow backdrop-blur"
          >
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: DAY_COLORS[portal.day] }} />
            Tu portal: {DAY_LABELS[portal.day]}
          </button>
        )}
        {source === "mock" && (
          <span className="pointer-events-none rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-amber-300">
            datos de prueba
          </span>
        )}
      </div>
    </>
  );
}
