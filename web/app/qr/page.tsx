import type { Metadata } from "next";
import QrClient from "@/components/QrClient";

export const metadata: Metadata = {
  title: "Antes del camión · QR",
};

/** Pantalla para el proyector: el público escanea y ve su día de recogida. */
export default function QrPage() {
  return <QrClient />;
}
