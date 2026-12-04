"use client";

import { useCallback, useSyncExternalStore } from "react";
import { DAY_NAMES, DAY_SHORT, LANGS, SERVER_ERRORS, STRINGS, type Lang, type StringKey } from "./strings";

export type { Lang, StringKey };
export { LANGS };

const KEY = "adc:lang";
const listeners = new Set<() => void>();
let current: Lang | null = null;

function initial(): Lang {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "es" || saved === "ca" || saved === "en") return saved;
  } catch {}
  const nav = typeof navigator !== "undefined" ? navigator.language?.toLowerCase() ?? "" : "";
  return nav.startsWith("ca") ? "ca" : nav.startsWith("en") ? "en" : "es";
}

export function getLang(): Lang {
  current ??= initial();
  return current;
}

export function setLang(lang: Lang) {
  current = lang;
  try {
    localStorage.setItem(KEY, lang);
    document.documentElement.lang = lang;
  } catch {}
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useLang(): Lang {
  return useSyncExternalStore(subscribe, getLang, () => "es");
}

/** t("clave", { n: 3 }) → texto en el idioma actual. */
export function useT() {
  const lang = useLang();
  const t = useCallback(
    (key: StringKey, vars?: Record<string, string | number>) => {
      let s: string = STRINGS[lang][key] ?? STRINGS.es[key] ?? key;
      if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
      return s;
    },
    [lang],
  );
  const day = useCallback((d: string) => DAY_NAMES[lang][d] ?? d, [lang]);
  const dayShort = useCallback((d: string) => DAY_SHORT[lang][d] ?? d, [lang]);
  /** Mensaje de error del servidor traducido (si se reconoce). */
  const err = useCallback(
    (msg: string) => {
      const hit = SERVER_ERRORS.find(([re]) => re.test(msg));
      return hit ? STRINGS[lang][hit[1]] : msg;
    },
    [lang],
  );
  return { t, day, dayShort, err, lang };
}
