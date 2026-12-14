import Link from "next/link";
import { Logo } from "./logo";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-muted">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-4">
        <div className="space-y-3 md:col-span-2">
          <Logo />
          <p className="max-w-sm text-sm text-muted-foreground">
            Tu pichanga, al toque. Organiza partidos y torneos amateur en Perú: inscripciones, cupos, pagos con Yape o Plin, equipos y resultados.
          </p>
        </div>
        <div>
          <p className="text-sm font-semibold">Jugadores</p>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li><Link className="hover:text-foreground" href="/events">Explorar eventos</Link></li>
            <li><Link className="hover:text-foreground" href="/matches">Partidos y resultados</Link></li>
            <li><Link className="hover:text-foreground" href="/profile/registrations">Mis inscripciones</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold">Organizadores</p>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li><Link className="hover:text-foreground" href="/dashboard">Panel del organizador</Link></li>
            <li><Link className="hover:text-foreground" href="/dashboard/events/new">Crear un evento</Link></li>
            <li><Link className="hover:text-foreground" href="/pricing">Planes y precios</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-4 text-xs text-muted-foreground sm:flex-row sm:justify-between sm:px-6">
          <p>© {new Date().getFullYear()} Al Toque · Lima, Perú · Precios en soles (PEN)</p>
          <p>Los pagos de inscripción van directo al organizador. Al Toque no recibe ese dinero.</p>
        </div>
      </div>
    </footer>
  );
}
