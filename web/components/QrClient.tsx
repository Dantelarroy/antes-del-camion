"use client";

import dynamic from "next/dynamic";

// Lee window.location: solo en el navegador.
const QrScreen = dynamic(() => import("./QrScreen"), {
  ssr: false,
  loading: () => <main className="min-h-dvh bg-neutral-950" />,
});

export default function QrClient() {
  return <QrScreen />;
}
