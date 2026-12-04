"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { currentUserId } from "./publicar";
import { subscribeItems } from "./realtime";
import { supabase } from "./supabase";
import { MOCK_ITEMS } from "./mock";
import type { Item } from "./types";
import { VISIBLE_STATUSES } from "./urgency";

/** Quién publicó y quién reservó cada mueble (solo alias: nunca uids ajenos ni códigos). */
interface Identity {
  /** owner → alias (null si no puso nombre). */
  owners: Map<string, string | null>;
  /** item → alias de quien lo tiene reservado (reserva activa). */
  reservas: Map<string, string | null>;
  /** Muebles con una reserva activa mía. */
  mias: Set<string>;
}

/**
 * Lee los alias de los dueños (con caché: solo pide los que faltan), las reservas activas
 * por la RPC `reservas_activas` y mis propias reservas (RLS: solo veo las mías).
 * Si la migración de identidad no está aplicada, la RPC falla y queda «un vecino».
 */
async function loadIdentity(items: Item[], cache: Map<string, string | null>): Promise<Identity> {
  const db = supabase!;
  const missing = [...new Set(items.map((i) => i.owner))].filter((id) => !cache.has(id));
  const uid = await currentUserId();
  const [prof, res, mine] = await Promise.all([
    missing.length ? db.from("profiles").select("id, alias").in("id", missing) : null,
    db.rpc("reservas_activas"),
    uid ? db.from("reservations").select("item").eq("collector", uid).eq("status", "activa") : null,
  ]);
  if (prof?.error) console.error("[identidad] profiles", prof.error.message);
  if (res.error) console.error("[identidad] reservas_activas", res.error.message);
  const found = new Map(((prof?.data ?? []) as { id: string; alias: string | null }[]).map((p) => [p.id, p.alias]));
  // Sin fila en profiles = sin nombre. Los alias null no se guardan: puede ponérselo después.
  for (const id of missing) {
    const alias = found.get(id) ?? null;
    if (alias) cache.set(id, alias);
  }
  const owners = new Map<string, string | null>();
  for (const i of items) owners.set(i.owner, cache.get(i.owner) ?? found.get(i.owner) ?? null);
  return {
    owners,
    reservas: new Map(((res.data ?? []) as { item: string; alias: string | null }[]).map((r) => [r.item, r.alias])),
    mias: new Set(((mine?.data ?? []) as { item: string }[]).map((r) => r.item)),
  };
}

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
  const [identity, setIdentity] = useState<Identity | null>(null);
  /** Sube con cada carga o cambio en vivo: vuelve a leer alias y reservas. */
  const [identityKey, setIdentityKey] = useState(0);
  const aliasCache = useRef(new Map<string, string | null>());
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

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
        // Mueble nuevo o cambio de estado (p. ej. reservado): refrescar quién es quién.
        setIdentityKey((k) => k + 1);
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
          // Recarga completa: también se vuelven a leer los alias (alguien pudo renombrarse).
          aliasCache.current.clear();
          setIdentityKey((k) => k + 1);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [version]);

  // Alias de dueños y reservadores. Con un pequeño retraso para agrupar ráfagas de Realtime.
  useEffect(() => {
    if (!supabase || identityKey === 0) return;
    let cancelled = false;
    const id = setTimeout(() => {
      loadIdentity(itemsRef.current, aliasCache.current).then(
        (idn) => !cancelled && setIdentity(idn),
        (e) => console.error("[identidad]", e),
      );
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [identityKey]);

  const withIdentity = useMemo(() => {
    if (!identity) return items;
    return items.map((i) => ({
      ...i,
      owner_alias: identity.owners.get(i.owner) ?? null,
      collector_alias: i.status === "reservado" ? (identity.reservas.get(i.id) ?? null) : null,
      reserved_by_me: i.status === "reservado" && identity.mias.has(i.id),
    }));
  }, [items, identity]);

  return { items: withIdentity, source: supabase ? "supabase" : "mock", refresh };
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
