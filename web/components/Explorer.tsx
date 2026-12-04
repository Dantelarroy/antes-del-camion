"use client";

import { useState } from "react";
import MapClient from "./MapClient";
import ItemSheet from "./ItemSheet";
import DaySelector from "./DaySelector";
import { useItems, useNow } from "@/lib/useItems";

export default function Explorer() {
  const { items, source } = useItems();
  const now = useNow();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = items.find((i) => i.id === selectedId) ?? null;

  return (
    <>
      <MapClient items={items} now={now} selectedId={selectedId} onSelect={setSelectedId} />
      <DaySelector />
      <ItemSheet items={items} now={now} selected={selected} onSelect={setSelectedId} />
      {source === "mock" && (
        <span className="pointer-events-none absolute left-4 top-[10rem] z-10 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-amber-300">
          datos de prueba
        </span>
      )}
    </>
  );
}
