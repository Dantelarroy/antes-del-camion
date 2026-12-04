// Publicar un mueble: foto a Storage + fila en `items` con el día D del portal.
// Reservar / validar / «Ya lo bajé»: funciones SQL (supabase/migrations/*_publicar_reservar.sql).
import { ensureAnonSession, supabase } from "./supabase";
import { nextDeadline } from "./deadline";
import { toSharedFicha, type FichaIA } from "./ficha";
import type { PortalDay } from "./calendar";
import type { Item } from "./types";

function client() {
  if (!supabase) throw new Error("Sin conexión con Supabase: estás en modo de prueba.");
  return supabase;
}

/** calcid del tramo; los portales guardados antes de `calcid` lo tienen al final de `url`. */
export function portalCalcid(portal: PortalDay): string | null {
  if (portal.calcid) return portal.calcid;
  const tail = portal.url?.split("/").filter(Boolean).pop();
  return tail ?? null;
}

export async function publicarItem(ficha: FichaIA, photo: Blob, portal: PortalDay): Promise<Item> {
  const db = client();
  const segmentId = portalCalcid(portal);
  if (!segmentId) throw new Error("No encontramos el tramo de tu portal. Vuelve a elegir tu portal.");
  if (portal.lat === null || portal.lon === null) {
    throw new Error("No sabemos dónde está tu portal en el mapa. Prueba con otro número.");
  }

  const uid = await ensureAnonSession();
  const path = `${uid}/${crypto.randomUUID()}.jpg`;
  const up = await db.storage.from("fotos").upload(path, photo, { contentType: "image/jpeg" });
  if (up.error) throw new Error(`No se pudo subir la foto: ${up.error.message}`);
  const photoUrl = db.storage.from("fotos").getPublicUrl(path).data.publicUrl;

  const { deadline_at, status } = nextDeadline(portal.day);
  const { data, error } = await db
    .from("items")
    .insert({
      owner: uid,
      photo_url: photoUrl,
      ficha: toSharedFicha(ficha),
      size: ficha.size,
      kg: ficha.kg,
      segment_id: segmentId,
      lat: portal.lat,
      lon: portal.lon,
      barrio: portal.barrio,
      collection_day: portal.day,
      deadline_at,
      status,
    })
    .select()
    .single();
  if (error) throw new Error(`No se pudo publicar: ${error.message}`);
  return data as Item;
}

export async function reservar(itemId: string): Promise<{ code: string; expires_at: string }> {
  const db = client();
  await ensureAnonSession();
  const { data, error } = await db.rpc("reservar", { p_item: itemId });
  if (error) throw new Error(error.message);
  const row = (data as { code: string; expires_at: string }[])[0];
  if (!row) throw new Error("No se pudo reservar.");
  return row;
}

/** Devuelve los puntos que suma cada uno (donante y rescatador). */
export async function validarRescate(itemId: string, code: string): Promise<number> {
  const db = client();
  await ensureAnonSession();
  const { data, error } = await db.rpc("validar_rescate", { p_item: itemId, p_code: code });
  if (error) throw new Error(error.message);
  return data as number;
}

export async function yaLoBaje(itemId: string): Promise<void> {
  const db = client();
  await ensureAnonSession();
  const { error } = await db.rpc("ya_lo_baje", { p_item: itemId });
  if (error) throw new Error(error.message);
}

/** Mi reserva activa de este mueble (RLS: solo el rescatador ve el código). */
export async function miReserva(itemId: string): Promise<{ code: string; expires_at: string } | null> {
  if (!supabase) return null;
  const { data } = await supabase
    .from("reservations")
    .select("code, expires_at")
    .eq("item", itemId)
    .eq("status", "activa")
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  return data;
}

/** Id del usuario con sesión, sin crear una (null si todavía no publicó ni reservó). */
export async function currentUserId(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}
