import type { Item } from "@/lib/types";
import { ringFraction, urgencyOf, URGENCY_COLORS } from "@/lib/urgency";

const R = 20;
const C = 2 * Math.PI * R;

function escape(s: string) {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/** Miniatura con anillo de cuenta atrás. */
export function renderPin(el: HTMLElement, item: Item, now: number, selected: boolean, stop?: number) {
  const u = urgencyOf(item, now);
  const color = URGENCY_COLORS[u];
  const dash = C * ringFraction(item, now);
  const thumb = stop
    ? `<span class="pin-stop">${stop}</span>`
    : item.photo_url
    ? `<img src="${escape(item.photo_url)}" alt="" />`
    : `<span>${escape(item.ficha.que_es.charAt(0).toUpperCase())}</span>`;

  // No pisar className: MapLibre pone `maplibregl-marker` en el mismo elemento y,
  // sin esa clase, el pin queda en el flujo de la página y se dibuja corrido.
  el.classList.remove(...[...el.classList].filter((c) => c === "pin" || c.startsWith("pin--")));
  el.classList.add("pin", `pin--${u}`);
  if (selected) el.classList.add("pin--selected");
  el.setAttribute("aria-label", item.ficha.que_es);
  el.innerHTML = `
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="${R}" class="pin-track" />
      <circle cx="24" cy="24" r="${R}" class="pin-ring"
        stroke="${color}" stroke-dasharray="${dash} ${C}" transform="rotate(-90 24 24)" />
    </svg>
    <div class="pin-thumb">${thumb}</div>`;
}
