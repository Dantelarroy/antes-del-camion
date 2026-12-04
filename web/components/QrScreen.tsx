"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { setLang, useT } from "@/lib/i18n";

/** URL pública por defecto (README, feat/a-deploy-final). */
const PRODUCTION_URL = "https://antes-del-camion.vercel.app";

function publicUrl(): string {
  const origin = window.location.origin;
  // En local se muestra la de producción: el público no puede abrir localhost.
  return /localhost|127\.0\.0\.1|\.local$/.test(window.location.hostname) ? PRODUCTION_URL : origin;
}

export default function QrScreen() {
  const { t, lang } = useT();
  const [url] = useState(publicUrl);
  const [svg, setSvg] = useState<string | null>(null);

  useEffect(() => {
    QRCode.toString(url, {
      type: "svg",
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: "#0a0a0a", light: "#fafafa" },
    }).then(setSvg);
  }, [url]);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 bg-neutral-950 p-8 text-center">
      <div className="max-w-3xl">
        <p className="text-sm uppercase tracking-[0.3em] text-neutral-500">
          {lang === "ca" ? "Abans del camió" : "Antes del camión"}
        </p>
        <h1 className="mt-3 text-4xl font-bold leading-tight text-neutral-50 md:text-6xl">{t("qr.title")}</h1>
      </div>

      <div className="rounded-3xl bg-neutral-50 p-5 shadow-[0_0_80px_rgba(250,250,250,0.15)]">
        {svg ? (
          <div
            className="h-[min(60vh,70vw)] w-[min(60vh,70vw)] [&>svg]:h-full [&>svg]:w-full"
            dangerouslySetInnerHTML={{ __html: svg }}
            role="img"
            aria-label={url}
          />
        ) : (
          <div className="h-[min(60vh,70vw)] w-[min(60vh,70vw)] animate-pulse rounded-xl bg-neutral-200" />
        )}
      </div>

      <div>
        <p className="font-mono text-xl text-neutral-200 md:text-2xl">{url.replace(/^https?:\/\//, "")}</p>
        <p className="mt-2 text-sm text-neutral-500">{t("qr.subtitle")}</p>
      </div>

      <div className="flex gap-1 rounded-full bg-neutral-900 p-1 text-xs font-semibold">
        {(["es", "ca"] as const).map((l) => (
          <button
            key={l}
            type="button"
            onClick={() => setLang(l)}
            className={`rounded-full px-3 py-1 uppercase ${lang === l ? "bg-neutral-50 text-neutral-950" : "text-neutral-400"}`}
          >
            {l}
          </button>
        ))}
      </div>
    </main>
  );
}
