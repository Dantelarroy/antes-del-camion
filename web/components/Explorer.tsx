"use client";

import { useState } from "react";
import MapClient from "./MapClient";
import ItemSheet from "./ItemSheet";
import DaySelector from "./DaySelector";
import Onboarding from "./Onboarding";
import PublicarLauncher from "./publicar/PublicarLauncher";
import { useItems, useNow } from "@/lib/useItems";
import { usePortal } from "@/lib/usePortal";
import type { PortalDay } from "@/lib/calendar";
import { DAY_COLORS, DAY_LABELS } from "@/lib/days";

export default function Explorer() {
  const { items, source, refresh } = useItems();
  const now = useNow();
  const { portal, setPortal } = usePortal();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [onboarding, setOnboarding] = useState(portal === null);
  // Portal que se está previsualizando en el onboarding (antes de confirmar).
  const [preview, setPreview] = useState<PortalDay | null>(null);

  const selected = items.find((i) => i.id === selectedId) ?? null;
  const shown = (onboarding && preview) || portal;
  const mapPortal =
    shown && shown.lat !== null && shown.lon !== null
      ? { lat: shown.lat, lon: shown.lon, day: shown.day }
      : null;

  return (
    <>
      <MapClient
        items={items}
        now={now}
        selectedId={selectedId}
        onSelect={setSelectedId}
        portal={mapPortal}
      />

      {!onboarding && <DaySelector />}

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
        <ItemSheet items={items} now={now} selected={selected} onSelect={setSelectedId} onChanged={refresh} />
      )}

      <PublicarLauncher
        portal={portal}
        hidden={onboarding}
        onNeedPortal={() => (setSelectedId(null), setOnboarding(true))}
        onPublished={refresh}
      />

      <div className="absolute left-4 top-[9.5rem] z-10 flex flex-col items-start gap-2">
        {portal && !onboarding && (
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
