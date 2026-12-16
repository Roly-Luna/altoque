import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { listPublicEvents } from "@/server/events";
import { EventRow } from "@/components/event-row";
import { SiteFooter, SiteHeader } from "@/components/site-shell";
import { Button, buttonClasses, Input, Select } from "@/components/ui";

export const metadata: Metadata = { title: "Explorar eventos", description: "Pichangas abiertas en Lima: elige, paga con Yape o Plin y juega." };

export default async function EventsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const value = (key: string) => String([params[key]].flat()[0] ?? "");
  const { events, districts } = await listPublicEvents(params);
  const filtered = ["q", "district", "when", "maxPrice"].some(value);

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-3xl space-y-5 px-4 py-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Explorar eventos</h1>
          <p className="mt-1 text-muted-fg">Pichangas abiertas para jugar. Paga tu cupo sin crear cuenta.</p>
        </div>

        {/* Formulario GET: los filtros quedan en la URL y funcionan sin JavaScript. */}
        <form key={JSON.stringify(params)} action="/eventos" role="search" aria-label="Filtrar eventos" className="grid grid-cols-2 gap-2 sm:grid-cols-[1.6fr_1.3fr_1.2fr_1.1fr_auto]">
          <div className="relative col-span-2 sm:col-span-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-fg" aria-hidden />
            <Input name="q" defaultValue={value("q")} placeholder="Nombre, local…" maxLength={60} className="pl-9" aria-label="Buscar por nombre, local o distrito" />
          </div>
          <Select name="district" defaultValue={value("district")} aria-label="Distrito">
            <option value="">Todo distrito</option>
            {districts.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </Select>
          <Select name="when" defaultValue={value("when")} aria-label="Fecha">
            <option value="">Toda fecha</option>
            <option value="today">Hoy</option>
            <option value="week">Próximos 7 días</option>
            <option value="weekend">Fin de semana</option>
          </Select>
          <Select name="maxPrice" defaultValue={value("maxPrice")} aria-label="Precio máximo">
            <option value="">Todo precio</option>
            <option value="10">Hasta S/ 10</option>
            <option value="15">Hasta S/ 15</option>
            <option value="20">Hasta S/ 20</option>
            <option value="30">Hasta S/ 30</option>
          </Select>
          <Button type="submit">Filtrar</Button>
        </form>

        <p className="flex items-center justify-between text-sm text-muted-fg">
          {events.length === 1 ? "1 evento encontrado" : `${events.length} eventos encontrados`}
          {filtered && (
            <Link href="/eventos" className="font-medium underline">
              Limpiar filtros
            </Link>
          )}
        </p>
        {events.length > 0 ? (
          <ul className="divide-y overflow-hidden rounded-xl border">
            {events.map((event) => (
              <EventRow key={event.id} event={event} />
            ))}
          </ul>
        ) : (
          <div className="rounded-xl border p-8 text-center">
            <p className="font-medium">{filtered ? "No hay eventos con esos filtros" : "Aún no hay eventos abiertos"}</p>
            <p className="mt-1 text-sm text-muted-fg">{filtered ? "Prueba con otra fecha o distrito." : "¿Organizas pichangas? Publica la primera."}</p>
            {!filtered && (
              <Link href="/ingresar" className={buttonClasses("primary", "md", "mt-4")}>
                Crear evento
              </Link>
            )}
          </div>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
