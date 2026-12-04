// Realtime (issue #9): pins en vivo, aviso de búsqueda guardada y aviso «X ha publicado …».
//
// El match se hace en el cliente que RECIBE, no en el que publica: `saved_searches`
// es privada por RLS (cada usuario ve solo las suyas), así que el que publica no
// puede leer las búsquedas de otros. Cada móvil recibe el INSERT de `items` por
// Realtime y lo compara con sus propias búsquedas guardadas.
import type { RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import { aplicarFiltro, centroBarrio, type FiltroBusqueda } from "./busqueda";
import { loadSegments } from "./calendar";
import { currentUserId } from "./publicar";
import { supabase } from "./supabase";
import { km } from "./tonight";
import type { Item } from "./types";

export type ItemsChange =
  | { type: "upsert"; item: Item; isNew: boolean }
  | { type: "delete"; id: string };

/** Suscripción a cambios de `items`. Devuelve la función para cancelarla. */
export function subscribeItems(onChange: (c: ItemsChange) => void): () => void {
  if (!supabase) return () => {};
  const db = supabase;
  const channel = db
    .channel("items-live")
    .on("postgres_changes", { event: "*", schema: "public", table: "items" }, (p: RealtimePostgresChangesPayload<Item>) => {
      if (p.eventType === "DELETE") {
        const id = (p.old as Partial<Item>).id;
        if (id) onChange({ type: "delete", id });
      } else {
        onChange({ type: "upsert", item: p.new as Item, isNew: p.eventType === "INSERT" });
      }
    })
    .subscribe();
  return () => {
    void db.removeChannel(channel);
  };
}

interface SavedSearch {
  raw_text: string;
  filter: FiltroBusqueda;
}

export interface SearchMatch {
  item: Item;
  query: string;
  /** km desde el portal del vecino, si se conoce. */
  distanceKm: number | null;
}

/** Aviso de mueble nuevo publicado por otro vecino. */
export interface PublishedNotice {
  item: Item;
  /** Alias de quien lo publicó; null si no puso nombre («Un vecino»). */
  alias: string | null;
  /** km desde el portal del vecino, si se conoce. */
  distanceKm: number | null;
}

/** Aviso «X ha publicado …» para un mueble nuevo de otro vecino (nunca de los míos). */
export async function noticePublished(item: Item, origin: [number, number] | null): Promise<PublishedNotice | null> {
  if (!supabase) return null;
  const uid = await currentUserId();
  if (!uid || uid === item.owner) return null;
  const { data } = await supabase.from("profiles").select("alias").eq("id", item.owner).maybeSingle();
  return {
    item,
    alias: (data as { alias: string | null } | null)?.alias ?? null,
    distanceKm: origin ? km(origin, [item.lon, item.lat]) : null,
  };
}

/**
 * ¿El mueble nuevo casa con alguna de MIS búsquedas guardadas?
 * `origin` (lon, lat) es el portal: centro de las búsquedas «cerca de mí».
 */
export async function matchMySearches(item: Item, origin: [number, number] | null): Promise<SearchMatch | null> {
  if (!supabase) return null;
  const uid = await currentUserId();
  if (!uid || uid === item.owner) return null; // no avisarme de lo que publico yo
  const { data, error } = await supabase.from("saved_searches").select("raw_text, filter").eq("user_id", uid);
  if (error || !data?.length) return null;

  for (const s of data as SavedSearch[]) {
    let centro: [number, number] | null = null;
    if (s.filter.barrio) {
      centro = centroBarrio(await loadSegments(), s.filter.barrio);
    } else if (s.filter.radio_km && origin) {
      centro = origin;
    }
    if (aplicarFiltro([item], s.filter, centro).length) {
      return {
        item,
        query: s.raw_text,
        distanceKm: origin ? km(origin, [item.lon, item.lat]) : null,
      };
    }
  }
  return null;
}

/**
 * Si el mueble recién rescatado lo reservé yo, devuelve si fue «en la acera»
 * (para los puntos de la celebración). null si no soy el rescatador.
 */
export async function myCompletedRescue(item: Item): Promise<{ fromAcera: boolean } | null> {
  if (!supabase) return null;
  const uid = await currentUserId();
  if (!uid || uid === item.owner) return null;
  const { data, error } = await supabase
    .from("reservations")
    .select("from_acera")
    .eq("item", item.id)
    .eq("collector", uid)
    .eq("status", "completada")
    .maybeSingle();
  if (error || !data) return null;
  return { fromAcera: !!(data as { from_acera: boolean | null }).from_acera };
}
