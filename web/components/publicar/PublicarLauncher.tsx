"use client";

import { useState } from "react";
import PublicarSheet from "./PublicarSheet";

/** Botón flotante de cámara que abre el flujo de publicar. */
export default function PublicarLauncher() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Publicar un trasto"
        className="absolute bottom-[max(1.5rem,env(safe-area-inset-bottom))] right-4 z-20 flex h-14 w-14 items-center justify-center rounded-full bg-neutral-100 text-2xl text-neutral-900 shadow-lg"
      >
        📷
      </button>
      {/* onConfirm (insert en Supabase) se conecta en feat/a-publicar-reservar. */}
      {open && <PublicarSheet onClose={() => setOpen(false)} />}
    </>
  );
}
