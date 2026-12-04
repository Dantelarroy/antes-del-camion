"use client";

import { setLang, useT } from "@/lib/i18n";

export default function Header() {
  const { t, lang } = useT();
  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-2 p-4 pr-14">
      <div className="pointer-events-auto inline-block rounded-2xl bg-neutral-900/85 px-4 py-3 shadow-lg backdrop-blur">
        <h1 className="text-lg font-semibold tracking-tight text-neutral-50">
          {lang === "ca" ? "Abans del camió" : "Antes del camión"}
        </h1>
        <p className="text-xs text-neutral-400">{t("app.tagline")}</p>
      </div>
      <div
        role="group"
        aria-label={t("lang.switch")}
        className="pointer-events-auto flex rounded-full bg-neutral-900/85 p-1 text-xs font-semibold shadow-lg backdrop-blur"
      >
        {(["es", "ca"] as const).map((l) => (
          <button
            key={l}
            type="button"
            aria-pressed={lang === l}
            onClick={() => setLang(l)}
            className={`rounded-full px-2.5 py-1 uppercase ${lang === l ? "bg-neutral-50 text-neutral-950" : "text-neutral-400"}`}
          >
            {l}
          </button>
        ))}
      </div>
    </header>
  );
}
