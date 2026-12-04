"use client";

import { useCallback, useEffect, useState } from "react";
import { ensureAnonSession, supabase } from "./supabase";
import type { Badge } from "./points";

export interface Profile {
  alias: string | null;
  points: number;
  items_rescued: number;
  pickups_ok: number;
  pickups_total: number;
}

export interface Reward {
  id: string;
  titulo: string;
  comercio: string;
  costo_puntos: number;
  ejemplo: boolean;
}

export interface Redemption {
  code: string;
  titulo: string;
  comercio: string;
  created_at: string;
}

export interface BarrioRank {
  barrio: string;
  rescued: number;
}

// --- Datos de prueba (sin Supabase o mientras llega feat/a-reputacion) -------
const MOCK_PROFILE: Profile = { alias: "Nico", points: 7, items_rescued: 4, pickups_ok: 4, pickups_total: 5 };

const MOCK_REWARDS: Reward[] = [
  { id: "r1", titulo: "10 % en muebles de segunda mano", comercio: "Rastro del Raval (ejemplo)", costo_puntos: 5, ejemplo: true },
  { id: "r2", titulo: "Retapizado de una silla a mitad de precio", comercio: "Tapicería Laietana (ejemplo)", costo_puntos: 10, ejemplo: true },
  { id: "r3", titulo: "Ajuste gratis de una mesa coja", comercio: "Taller del Born (ejemplo)", costo_puntos: 15, ejemplo: true },
];

const MOCK_RANKING: BarrioRank[] = [
  { barrio: "la Vila de Gràcia", rescued: 23 },
  { barrio: "el Gòtic", rescued: 18 },
  { barrio: "Sant Pere, Santa Caterina i la Ribera", rescued: 15 },
  { barrio: "la Dreta de l'Eixample", rescued: 11 },
  { barrio: "el Poble-sec", rescued: 9 },
];

/** Lunes 00:00 de esta semana (hora local). */
function weekStart(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

/**
 * Perfil, recompensas y ranking por barrio.
 * Con Supabase lee `profiles`, `rewards` e `items` (rescatados esta semana);
 * los puntos reales los suma el servidor en feat/a-publicar-reservar.
 * `addRescue` y `redeem` solo actualizan la vista (modo demo / optimista).
 */
export function useProfile(portalDay?: string | null) {
  const [profile, setProfile] = useState<Profile>(MOCK_PROFILE);
  const [rewards, setRewards] = useState<Reward[]>(MOCK_REWARDS);
  const [ranking, setRanking] = useState<BarrioRank[]>(MOCK_RANKING);
  const [badges, setBadges] = useState<Set<Badge["id"]>>(new Set(["jueves"]));
  const [source, setSource] = useState<"supabase" | "mock">("mock");
  const [redemptions, setRedemptions] = useState<Redemption[]>([]);
  /** false si la migración de canje (redemptions + canjear) aún no está aplicada. */
  const [canjeReal, setCanjeReal] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  /** Usuario de Supabase cuyo perfil ya se leyó; null en modo demo o mientras carga. */
  const [userId, setUserId] = useState<string | null>(null);
  /** Volver a leer el perfil (p. ej. tras validar un rescate real). */
  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    if (!supabase) return;
    const db = supabase;
    let cancelled = false;
    (async () => {
      try {
        const uid = await ensureAnonSession();
        const [p, r, it] = await Promise.all([
          db.from("profiles").select("alias, points, items_rescued, pickups_ok, pickups_total").eq("id", uid).maybeSingle(),
          db.from("rewards").select("id, titulo, comercio, costo_puntos, ejemplo").order("costo_puntos"),
          db.from("items").select("barrio").eq("status", "rescatado").gte("created_at", weekStart().toISOString()),
        ]);
        if (cancelled) return;
        if (p.data) setProfile(p.data as Profile);
        else setProfile({ alias: null, points: 0, items_rescued: 0, pickups_ok: 0, pickups_total: 0 });
        if (!p.error) setUserId(uid);
        if (r.data?.length) setRewards(r.data as Reward[]);
        if (it.data) {
          const counts = new Map<string, number>();
          for (const row of it.data as { barrio: string | null }[]) {
            if (row.barrio) counts.set(row.barrio, (counts.get(row.barrio) ?? 0) + 1);
          }
          if (counts.size) {
            setRanking([...counts].map(([barrio, rescued]) => ({ barrio, rescued })).sort((a, b) => b.rescued - a.rescued));
          }
        }
        // Insignias a partir de los datos (solo cuenta lo verificado).
        const [mine, rescues] = await Promise.all([
          db.from("items").select("status").eq("owner", uid),
          db
            .from("reservations")
            .select("from_acera, item:items(collection_day)")
            .eq("collector", uid)
            .eq("status", "completada"),
        ]);
        if (cancelled) return;
        const earned = new Set<Badge["id"]>();
        type Rescue = { from_acera: boolean | null; item: { collection_day: string } | { collection_day: string }[] | null };
        for (const r of (rescues.data ?? []) as Rescue[]) {
          if (r.from_acera) earned.add("nocturno");
          const it = Array.isArray(r.item) ? r.item[0] : r.item;
          if (portalDay && it?.collection_day === portalDay) earned.add("jueves");
        }
        const published = (mine.data ?? []) as { status: string }[];
        if (published.length > 0 && published.every((i) => i.status === "rescatado")) earned.add("cero_camion");
        setBadges(earned);

        // Canjes anteriores (si la migración de canje está aplicada).
        const red = await db
          .from("redemptions")
          .select("code, created_at, reward:rewards(titulo, comercio)")
          .order("created_at", { ascending: false })
          .limit(5);
        if (cancelled) return;
        setCanjeReal(!red.error);
        if (!red.error) {
          type Row = { code: string; created_at: string; reward: { titulo: string; comercio: string } | { titulo: string; comercio: string }[] | null };
          setRedemptions(
            ((red.data ?? []) as Row[]).map((x) => {
              const rw = Array.isArray(x.reward) ? x.reward[0] : x.reward;
              return { code: x.code, created_at: x.created_at, titulo: rw?.titulo ?? "", comercio: rw?.comercio ?? "" };
            }),
          );
        }
        setSource("supabase");
      } catch (e) {
        console.error("[profile]", e);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reloadKey, portalDay]);

  /** Rescate verificado: suma puntos, un mueble rescatado y uno más al barrio. */
  const addRescue = useCallback((points: number, barrio: string | null | undefined, badge?: Badge["id"]) => {
    setProfile((p) => ({
      ...p,
      points: p.points + points,
      items_rescued: p.items_rescued + 1,
      pickups_ok: p.pickups_ok + 1,
      pickups_total: p.pickups_total + 1,
    }));
    if (barrio) {
      setRanking((r) => {
        const has = r.some((x) => x.barrio === barrio);
        const next = has
          ? r.map((x) => (x.barrio === barrio ? { ...x, rescued: x.rescued + 1 } : x))
          : [...r, { barrio, rescued: 1 }];
        return next.sort((a, b) => b.rescued - a.rescued);
      });
    }
    if (badge) setBadges((b) => new Set(b).add(badge));
  }, []);

  /** Canje: descuenta los puntos y devuelve un código para mostrar en el comercio. */
  /**
   * Canje: con la migración aplicada, la RPC `canjear` descuenta los puntos en la base
   * y devuelve el código. Sin ella (o sin Supabase), solo se descuenta en la vista.
   * Lanza un Error con el mensaje para el usuario si el canje no es posible.
   */
  const redeem = useCallback(
    async (reward: Reward): Promise<string> => {
      if (profile.points < reward.costo_puntos) {
        throw new Error(`Te faltan ${reward.costo_puntos - profile.points} puntos para este canje.`);
      }
      if (supabase && canjeReal) {
        const { data, error } = await supabase.rpc("canjear", { p_reward: reward.id });
        if (error) throw new Error(error.message);
        const row = (Array.isArray(data) ? data[0] : data) as { code: string; puntos_restantes: number };
        setProfile((p) => ({ ...p, points: row.puntos_restantes }));
        setRedemptions((r) => [
          { code: row.code, titulo: reward.titulo, comercio: reward.comercio, created_at: new Date().toISOString() },
          ...r,
        ]);
        return row.code;
      }
      setProfile((p) => ({ ...p, points: p.points - reward.costo_puntos }));
      return `ADC-${Math.floor(1000 + Math.random() * 9000)}`;
    },
    [profile.points, canjeReal],
  );

  /**
   * Guarda el nombre visible del vecino (1-20 caracteres, sin espacios a los lados).
   * Primero intenta actualizar su fila de `profiles`; si todavía no existe, la crea.
   * No se usa upsert: `authenticated` no tiene permiso de UPDATE sobre `id`.
   * Lanza un Error si el nombre no es válido o la base lo rechaza.
   */
  const setAlias = useCallback(
    async (nombre: string): Promise<void> => {
      const alias = nombre.trim();
      const len = [...alias].length;
      if (len < 1 || len > 20) throw new Error("alias_len");
      if (!supabase || !userId) {
        setProfile((p) => ({ ...p, alias }));
        return;
      }
      const upd = await supabase.from("profiles").update({ alias }).eq("id", userId).select("id");
      if (upd.error) throw new Error(upd.error.message);
      if (!upd.data?.length) {
        const ins = await supabase.from("profiles").insert({ id: userId, alias });
        if (ins.error) {
          // Otra pestaña creó la fila entre medio: basta con actualizarla.
          const again = await supabase.from("profiles").update({ alias }).eq("id", userId);
          if (again.error) throw new Error(again.error.message);
        }
      }
      setProfile((p) => ({ ...p, alias }));
    },
    [userId],
  );

  return { profile, rewards, ranking, badges, source, addRescue, redeem, reload, redemptions, canjeReal, uid: userId, setAlias };
}
