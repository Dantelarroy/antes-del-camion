import ExplorerClient from "@/components/ExplorerClient";
import PublicarLauncher from "@/components/publicar/PublicarLauncher";

export default function Home() {
  return (
    <main className="relative h-dvh w-full overflow-hidden bg-neutral-950">
      <ExplorerClient />

      <header className="pointer-events-none absolute inset-x-0 top-0 z-10 p-4">
        <div className="pointer-events-auto inline-block rounded-2xl bg-neutral-900/85 px-4 py-3 shadow-lg backdrop-blur">
          <h1 className="text-lg font-semibold tracking-tight text-neutral-50">Antes del camión</h1>
          <p className="text-xs text-neutral-400">El calendario vivo de los trastos de Barcelona</p>
        </div>
      </header>

      <PublicarLauncher />
    </main>
  );
}
