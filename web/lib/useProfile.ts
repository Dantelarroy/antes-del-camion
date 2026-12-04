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
export function useProfile() {
  const [profile, setProfile] = useState<Profile>(MOCK_PROFILE);
  const [rewards, setRewards] = useState<Reward[]>(MOCK_REWARDS);
  const [ranking, setRanking] = useState<BarrioRank[]>(MOCK_RANKING);
  const [badges, setBadges] = useState<Set<Badge["id"]>>(new Set(["jueves"]));
  const [source, setSource] = useState<"supabase" | "mock">("mock");
  const [reloadKey, setReloadKey] = useState(0);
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
        setBadges(new Set());
        setSource("supabase");
      } catch (e) {
        console.error("[profile]", e);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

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
  const redeem = useCallback(
    (reward: Reward): string | null => {
      if (profile.points < reward.costo_puntos) return null;
      setProfile((p) => ({ ...p, points: p.points - reward.costo_puntos }));
      return `ADC-${Math.floor(1000 + Math.random() * 9000)}`;
    },
    [profile.points],
  );

  return { profile, rewards, ranking, badges, source, addRescue, redeem, reload };
}
