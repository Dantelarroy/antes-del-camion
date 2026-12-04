"use client";

import { useState } from "react";
import { BADGES, maxActiveReservations, reliability, type Badge } from "@/lib/points";
import type { BarrioRank, Profile, Redemption, Reward } from "@/lib/useProfile";
import { useT } from "@/lib/i18n";

interface Props {
  profile: Profile;
  rewards: Reward[];
  ranking: BarrioRank[];
  badges: Set<Badge["id"]>;
  myBarrio: string | null;
  onRedeem: (r: Reward) => Promise<string>;
  redemptions?: Redemption[];
  onClose: () => void;
}

export default function PuntosSheet({
  profile,
  rewards,
  ranking,
  badges,
  myBarrio,
  onRedeem,
  redemptions = [],
  onClose,
}: Props) {
  const [redeemed, setRedeemed] = useState<{ reward: Reward; code: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const { t, err } = useT();
  const [error, setError] = useState<string | null>(null);
  const rel = reliability(profile.pickups_ok, profile.pickups_total);
  const maxRes = maxActiveReservations(profile.pickups_ok, profile.pickups_total);
  const top = ranking.slice(0, 5);

  return (
    <div className="absolute inset-0 z-40 flex items-end bg-black/50" onClick={onClose}>
      <section
        onClick={(e) => e.stopPropagation()}
        className="mx-auto max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-neutral-900 px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5 shadow-2xl"
        aria-label={t("pts.title")}
      >
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm text-neutral-400">{profile.alias ? t("pts.hello", { name: profile.alias }) : t("pts.title")}</p>
            <p className="mt-1 text-5xl font-bold tracking-tight text-neutral-50">
              {profile.points}
              <span className="ml-2 text-lg font-medium text-neutral-400">{t("pts.points")}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("sheet.close")}
            className="rounded-full p-2 text-neutral-400 hover:bg-neutral-800 hover:text-neutral-100"
          >
            ✕
          </button>
        </div>

        {/* Impacto: conteo de muebles, nunca kg */}
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <Stat value={profile.items_rescued} label={t("pts.rescued")} />
          <Stat value={`${Math.round(rel * 100)} %`} label={t("pts.reliability")} />
          <Stat value={maxRes} label={maxRes === 1 ? t("pts.res1") : t("pts.resN")} />
        </div>
        <p className="mt-2 text-xs text-neutral-500">
          {t("pts.rules")}
        </p>

        <h3 className="mt-6 text-sm font-semibold text-neutral-200">{t("pts.badges")}</h3>
        <ul className="mt-2 grid grid-cols-3 gap-2">
          {BADGES.map((b) => {
            const on = badges.has(b.id);
            return (
              <li
                key={b.id}
                title={t(`badge.${b.id}.how`)}
                className={`rounded-2xl p-3 text-center ${on ? "bg-amber-400/15 text-amber-200" : "bg-neutral-800/60 text-neutral-500"}`}
              >
                <div className={`text-2xl ${on ? "" : "opacity-30 grayscale"}`}>{b.emoji}</div>
                <p className="mt-1 text-[11px] font-medium leading-tight">{t(`badge.${b.id}`)}</p>
              </li>
            );
          })}
        </ul>

        <h3 className="mt-6 text-sm font-semibold text-neutral-200">{t("pts.ranking")}</h3>
        <ol className="mt-2 space-y-1">
          {top.map((r, i) => {
            const mine = r.barrio === myBarrio;
            return (
              <li
                key={r.barrio}
                className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm ${mine ? "bg-sky-500/15 text-sky-100" : "text-neutral-300"}`}
              >
                <span className="w-4 text-neutral-500">{i + 1}</span>
                <span className="flex-1 truncate">
                  {r.barrio}
                  {mine && <span className="ml-2 text-xs text-sky-300">{t("pts.yourBarrio")}</span>}
                </span>
                <span className="tabular-nums">{r.rescued}</span>
              </li>
            );
          })}
        </ol>

        <div className="mt-6 flex items-baseline justify-between">
          <h3 className="text-sm font-semibold text-neutral-200">{t("pts.redeem")}</h3>
          <span className="text-[11px] text-neutral-500">{t("pts.fictional")}</span>
        </div>

        {redeemed ? (
          <div className="mt-2 rounded-2xl bg-emerald-500/15 p-4 text-center">
            <p className="text-sm text-emerald-200">{redeemed.reward.titulo}</p>
            <p className="mt-2 font-mono text-3xl font-bold tracking-widest text-emerald-100">{redeemed.code}</p>
            <p className="mt-1 text-xs text-emerald-300/80">{t("pts.showCode", { shop: redeemed.reward.comercio })}</p>
            <button
              type="button"
              onClick={() => setRedeemed(null)}
              className="mt-3 text-sm text-emerald-200 underline underline-offset-2"
            >
              {t("pts.ok")}
            </button>
          </div>
        ) : (
          <ul className="mt-2 space-y-2">
            {rewards.map((r) => {
              const can = profile.points >= r.costo_puntos;
              return (
                <li key={r.id} className="flex items-center gap-3 rounded-2xl bg-neutral-800/60 p-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-neutral-100">{r.titulo}</p>
                    <p className="truncate text-xs text-neutral-400">
                      {r.comercio}
                      {r.ejemplo && (
                        <span className="ml-2 rounded bg-neutral-700 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-neutral-300">
                          {t("pts.example")}
                        </span>
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!can || busy !== null}
                    onClick={async () => {
                      setBusy(r.id);
                      setError(null);
                      try {
                        setRedeemed({ reward: r, code: await onRedeem(r) });
                      } catch (e) {
                        setError(e instanceof Error ? err(e.message) : t("res.failed"));
                      } finally {
                        setBusy(null);
                      }
                    }}
                    className="shrink-0 rounded-full bg-neutral-50 px-3 py-1.5 text-xs font-semibold text-neutral-950 disabled:bg-neutral-700 disabled:text-neutral-400"
                  >
                    {busy === r.id ? "…" : `${r.costo_puntos} pts`}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {error && <p className="mt-2 text-sm text-red-400">{error}</p>}

        {redemptions.length > 0 && (
          <>
            <h3 className="mt-6 text-sm font-semibold text-neutral-200">{t("pts.history")}</h3>
            <ul className="mt-2 space-y-1">
              {redemptions.map((x) => (
                <li key={x.code} className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-neutral-300">
                  <span className="font-mono font-semibold text-neutral-100">{x.code}</span>
                  <span className="min-w-0 flex-1 truncate">{x.titulo}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}

function Stat({ value, label }: { value: number | string; label: string }) {
  return (
    <div className="rounded-2xl bg-neutral-800/60 px-2 py-3">
      <p className="text-xl font-semibold text-neutral-50">{value}</p>
      <p className="text-[11px] leading-tight text-neutral-400">{label}</p>
    </div>
  );
}
