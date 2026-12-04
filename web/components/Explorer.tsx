"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import MapClient from "./MapClient";
import ItemSheet from "./ItemSheet";
import DaySelector, { todayInMadrid } from "./DaySelector";
import Onboarding from "./Onboarding";
import AliasSheet from "./AliasSheet";
import PuntosSheet from "./PuntosSheet";
import RescueCelebration from "./RescueCelebration";
import PublicarLauncher from "./publicar/PublicarLauncher";
import BuscarBar, { type Busqueda } from "./buscar/BuscarBar";
import { setMosaicoPulse } from "./map/mosaico";
import { useItems, useNow } from "@/lib/useItems";
import { usePortal } from "@/lib/usePortal";
import type { PortalDay } from "@/lib/calendar";
import { DAY_COLORS } from "@/lib/days";
import { useT } from "@/lib/i18n";
import Header from "./Header";
import Toast from "./Toast";
import { matchMySearches, myCompletedRescue, noticePublished, type PublishedNotice, type SearchMatch } from "@/lib/realtime";
import { BCN_CENTER } from "@/lib/geo";
import { isTonightWindow, km, onSidewalk, walkingRoute } from "@/lib/tonight";
import { useProfile } from "@/lib/useProfile";
import { pointsForRescue, type Badge } from "@/lib/points";
import { urgencyOf } from "@/lib/urgency";
import { aplicarFiltro } from "@/lib/busqueda";
import type { Item } from "@/lib/types";

export default function Explorer() {
  // Aviso de mueble nuevo: llega por Realtime y se compara con mis búsquedas
  // (ver lib/realtime.ts). Si no casa con ninguna, avisa igual «X ha publicado …»
  // cuando lo publica otro vecino.
  const [toast, setToast] = useState<SearchMatch | PublishedNotice | null>(null);
  const originRef = useRef<[number, number] | null>(null);
  const onNewItem = useCallback((item: Item) => {
    (async () => {
      const origin = originRef.current;
      const aviso = (await matchMySearches(item, origin)) ?? (await noticePublished(item, origin));
      if (aviso) setToast(aviso);
    })().catch((e) => console.error("[aviso]", e));
  }, []);
  const closeToast = useCallback(() => setToast(null), []);
  // Rescate real visto desde el móvil del rescatador: el donante valida el código en su
  // móvil, el mueble pasa a «rescatado» por Realtime y aquí se celebra con los puntos.
  const rescuedRef = useRef<(item: Item) => void>(() => {});
  const onRescued = useCallback((item: Item) => rescuedRef.current(item), []);
  const { items: allItems, source, refresh } = useItems(onNewItem, onRescued);
  const { portal, setPortal } = usePortal();
  const { profile, rewards, ranking, badges, addRescue, redeem, reload, redemptions, uid, setAlias } = useProfile(
    portal?.day ?? null,
  );
  const [rescuedIds, setRescuedIds] = useState<Set<string>>(new Set());
  const items = useMemo(() => allItems.filter((i) => !rescuedIds.has(i.id)), [allItems, rescuedIds]);
  const [busqueda, setBusqueda] = useState<Busqueda | null>(null);
  const visible = useMemo(
    () => (busqueda ? aplicarFiltro(items, busqueda.filtro, busqueda.centro) : items),
    [items, busqueda],
  );
  const [showPoints, setShowPoints] = useState(false);
  const [celebration, setCelebration] = useState<{
    item: Item;
    points: number;
    onSidewalk: boolean;
    barrioCount: number | null;
    badge?: Badge["id"];
  } | null>(null);
  const now = useNow();
  const { t, day } = useT();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [onboarding, setOnboarding] = useState(portal === null);
  // Portal que se está previsualizando en el onboarding (antes de confirmar).
  const [preview, setPreview] = useState<PortalDay | null>(null);
  const [tonight, setTonight] = useState(false);
  const [bannerClosed, setBannerClosed] = useState(false);
  // Nombre del vecino: se pide después del portal (el onboarding va primero, como antes),
  // solo con Supabase (uid) y si todavía no tiene alias. «Ahora no» lo deja para la chapa.
  const [aliasOpen, setAliasOpen] = useState(false);
  const [aliasSkipped, setAliasSkipped] = useState(false);
  const showAlias = uid !== null && !onboarding && (aliasOpen || (!profile.alias && !aliasSkipped));

  const selected = items.find((i) => i.id === selectedId) ?? null;
  const shown = (onboarding && preview) || portal;
  const mapPortal =
    shown && shown.lat !== null && shown.lon !== null
      ? { lat: shown.lat, lon: shown.lon, day: shown.day }
      : null;

  // --- Modo «esta noche» ----------------------------------------------------
  const origin: [number, number] =
    portal && portal.lat !== null && portal.lon !== null ? [portal.lon, portal.lat] : BCN_CENTER;
  useEffect(() => {
    originRef.current = portal && portal.lat !== null && portal.lon !== null ? [portal.lon, portal.lat] : null;
  }, [portal]);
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

  // Rescate simulado en modo datos de prueba (con Supabase lo hace ItemActions).
  const rescue = (item: Item) => {
    const sidewalkNow = urgencyOf(item, Date.now()) === "acera";
    const points = pointsForRescue(item, sidewalkNow);
    let badge: Badge["id"] | undefined;
    if (sidewalkNow && !badges.has("nocturno")) badge = "nocturno";
    else if (portal && item.collection_day === portal.day && !badges.has("jueves")) badge = "jueves";
    const prev = ranking.find((r) => r.barrio === item.barrio)?.rescued ?? 0;
    addRescue(points, item.barrio, badge);
    setRescuedIds((s) => new Set(s).add(item.id));
    setSelectedId(null);
    setCelebration({ item, points, onSidewalk: sidewalkNow, barrioCount: item.barrio ? prev + 1 : null, badge });
  };

  useEffect(() => {
    rescuedRef.current = (item: Item) => {
      myCompletedRescue(item).then((r) => {
        if (!r) return;
        const points = pointsForRescue(item, r.fromAcera);
        let badge: Badge["id"] | undefined;
        if (r.fromAcera && !badges.has("nocturno")) badge = "nocturno";
        else if (portal && item.collection_day === portal.day && !badges.has("jueves")) badge = "jueves";
        const prev = ranking.find((x) => x.barrio === item.barrio)?.rescued ?? 0;
        setSelectedId(null);
        setCelebration({ item, points, onSidewalk: r.fromAcera, barrioCount: item.barrio ? prev + 1 : null, badge });
        reload(); // saldo, insignias y ranking reales
      });
    };
  });

  const enterTonight = () => {
    setSelectedId(null);
    setTonight(true);
  };

  return (
    <>
      <MapClient
        items={tonight ? sidewalk : visible}
        now={now}
        selectedId={selectedId}
        onSelect={setSelectedId}
        portal={mapPortal}
        route={mapRoute}
      />

      <Header />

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
          items={visible}
          now={now}
          selected={selected}
          onSelect={setSelectedId}
          onChanged={() => {
            refresh();
            reload();
          }}
          tonight={route}
          onExitTonight={() => setTonight(false)}
          onRescue={source === "mock" ? rescue : undefined}
          me={uid}
        />
      )}

      <BuscarBar origen={origin} hidden={onboarding || tonight} count={visible.length} onChange={setBusqueda} />

      <PublicarLauncher
        portal={portal}
        hidden={onboarding || tonight}
        onNeedPortal={() => (setSelectedId(null), setOnboarding(true))}
        onPublished={refresh}
      />

      {showBanner && (
        <div className="absolute inset-x-4 bottom-[13.5rem] z-20 mx-auto flex max-w-lg items-center gap-3 rounded-2xl bg-red-500/90 px-4 py-3 text-sm text-white shadow-lg backdrop-blur">
          <button type="button" onClick={enterTonight} className="flex-1 text-left">
            <strong>{t("tonight.banner")}</strong> {t("tonight.bannerCount", { n: nearby })}{" "}
            <span className="underline">{t("tonight.route")}</span>
          </button>
          <button type="button" onClick={() => setBannerClosed(true)} aria-label="Cerrar aviso" className="p-1">
            ✕
          </button>
        </div>
      )}

      {showPoints && (
        <PuntosSheet
          profile={profile}
          rewards={rewards}
          ranking={ranking}
          badges={badges}
          myBarrio={portal?.barrio ?? null}
          onRedeem={redeem}
          redemptions={redemptions}
          onClose={() => setShowPoints(false)}
        />
      )}

      {toast && (
        <Toast
          match={toast}
          onClose={closeToast}
          onOpen={() => {
            setTonight(false);
            setSelectedId(toast.item.id);
            setToast(null);
          }}
        />
      )}

      {celebration && <RescueCelebration {...celebration} onClose={() => setCelebration(null)} />}

      {showAlias && (
        <AliasSheet
          initial={profile.alias}
          onSave={setAlias}
          onClose={() => {
            setAliasOpen(false);
            setAliasSkipped(true);
          }}
        />
      )}

      <div
        className={`absolute left-4 z-10 flex flex-col items-start gap-2 ${tonight ? "top-[5.75rem]" : "top-[9.5rem]"}`}
      >
        {uid !== null && !onboarding && (
          <button
            type="button"
            onClick={() => setAliasOpen(true)}
            className="flex max-w-[60vw] items-center gap-1.5 rounded-full bg-neutral-900/85 px-3 py-1.5 text-xs font-medium text-neutral-100 shadow backdrop-blur"
          >
            <span aria-hidden>👤</span>
            <span className="truncate">
              {profile.alias ? t("alias.chip", { alias: profile.alias }) : t("alias.chipEmpty")}
            </span>
          </button>
        )}
        {!onboarding && (
          <button
            type="button"
            onClick={() => {
              reload();
              setShowPoints(true);
            }}
            className="flex items-center gap-1.5 rounded-full bg-neutral-900/85 px-3 py-1.5 text-xs font-medium text-neutral-100 shadow backdrop-blur"
          >
            {t("points.chip", { n: profile.points })}
            <span className="text-neutral-400">· {t("points.rescued", { n: profile.items_rescued })}</span>
          </button>
        )}
        {!onboarding && (
          <button
            type="button"
            onClick={() => (tonight ? setTonight(false) : enterTonight())}
            aria-pressed={tonight}
            className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium shadow backdrop-blur ${
              tonight ? "bg-red-500 text-white" : "bg-neutral-900/85 text-neutral-200"
            }`}
          >
            {t("tonight.button")}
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
            {t("portal.chip", { day: day(portal.day) })}
          </button>
        )}
        {source === "mock" && (
          <span className="pointer-events-none rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-amber-300">
            {t("mock")}
          </span>
        )}
      </div>
    </>
  );
}
