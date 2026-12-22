import { SiteHeader } from "./site-shell";
import { cn } from "./ui";

// Mientras carga se ve la forma de la página, no una pantalla en blanco.
const S = ({ className }: { className?: string }) => <span className={cn("skeleton", className)} />;
const Tiles = ({ n, className }: { n: number; className?: string }) => Array.from({ length: n }, (_, i) => <S key={i} className={className} />);

function Frame({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div role="status" className={cn("animate-fade space-y-6", className)}>
      <span className="sr-only">Cargando…</span>
      {children}
    </div>
  );
}

/** Listas del panel: título, resumen y tarjetas. */
export function PanelSkeleton() {
  return (
    <Frame>
      <S className="h-9 w-56" />
      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        <Tiles n={3} className="h-24" />
      </div>
      <S className="h-6 w-40" />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Tiles n={3} className="h-40" />
      </div>
    </Frame>
  );
}

/** Página de un versus o de un torneo en el panel. */
export function DetailSkeleton() {
  return (
    <Frame>
      <S className="h-9 w-64" />
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        <Tiles n={3} className="h-[4.5rem]" />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <S className="h-64" />
        <div className="space-y-3">
          <Tiles n={3} className="h-28" />
        </div>
      </div>
    </Frame>
  );
}

/** Páginas públicas: portada verde y contenido. */
export function PublicSkeleton() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:py-10">
        <Frame>
          <span className="pitch block h-44 animate-pulse rounded-3xl" />
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-3">
              <Tiles n={3} className="h-20" />
            </div>
            <S className="h-72" />
          </div>
        </Frame>
      </main>
    </>
  );
}
