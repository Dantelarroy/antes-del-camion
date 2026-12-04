"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { subscribeItems } from "./realtime";
import { supabase } from "./supabase";
import { MOCK_ITEMS } from "./mock";
import type { Item } from "./types";
import { VISIBLE_STATUSES } from "./urgency";

/**
 * Muebles visibles en el mapa, en vivo por Realtime (insertar, actualizar o borrar
 * pins sin recargar). `onNewItem` se llama con cada mueble recién publicado.
 */
export function useItems(
  onNewItem?: (item: Item) => void,
  onRescued?: (item: Item) => void,
): { items: Item[]; source: "supabase" | "mock"; refresh: () => void } {
  const [items, setItems] = useState<Item[]>(supabase ? [] : MOCK_ITEMS);
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  const onNewRef = useRef(onNewItem);
  const onRescuedRef = useRef(onRescued);
  useEffect(() => {
    onNewRef.current = onNewItem;
    onRescuedRef.current = onRescued;
  });

  useEffect(
    () =>
      subscribeItems((c) => {
        if (c.type === "delete") {
          setItems((list) => list.filter((i) => i.id !== c.id));
          return;
        }
        const visible = VISIBLE_STATUSES.has(c.item.status);
        setItems((list) => {
          const rest = list.filter((i) => i.id !== c.item.id);
          return visible ? [...rest, c.item] : rest;
        });
        if (c.isNew && visible) onNewRef.current?.(c.item);
        if (!c.isNew && c.item.status === "rescatado") onRescuedRef.current?.(c.item);
      }),
    [],
  );

  useEffect(() => {
    if (!supabase) return;
    const db = supabase;
    let cancelled = false;
    // Antes de leer, las reservas vencidas (2 h) devuelven su mueble al mapa.
    db.rpc("liberar_vencidas")
      .then(() => db.from("items").select("*").in("status", [...VISIBLE_STATUSES]))
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) {
          console.error("[items]", error.message);
          setItems(MOCK_ITEMS);
        } else {
          setItems((data ?? []) as Item[]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [version]);

  return { items, source: supabase ? "supabase" : "mock", refresh };
}

/** Reloj que avanza cada minuto, para refrescar las cuentas atrás. */
export function useNow(intervalMs = 60_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
