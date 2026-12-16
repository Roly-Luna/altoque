import Link from "next/link";
import { CalendarDays, Search, Trophy } from "lucide-react";
import { listPublicEvents, type ListedEvent } from "@/server/events";
import { listPublicTournaments, type ListedTournament } from "@/server/tournaments";
import { publicFiltersSchema } from "@/lib/validators";
import { EventRow } from "@/components/event-row";
import { SiteFooter, SiteHeader } from "@/components/site-shell";
import { Button, ButtonLink, Input, Select } from "@/components/ui";

export type CatalogParams = Record<string, string | string[] | undefined>;

function Results({ title, items, filtered }: {
  title: "Partidos" | "Torneos";
  items?: ListedEvent[] | ListedTournament[];
  filtered: boolean;
}) {
  const Icon = title === "Partidos" ? CalendarDays : Trophy;
  return (
    <section id={title.toLowerCase()} className="min-w-0 scroll-mt-4">
      <h2 className="mb-4 flex items-center gap-2 text-2xl font-bold tracking-tight">
        <Icon aria-hidden className="size-6 text-ok" /> {title}
        {items && <span className="rounded-full bg-muted px-3 py-1 text-sm">{items.length}</span>}
      </h2>
      {items?.length ? (
        <ul className="space-y-4">
          {items.map((item) => <EventRow key={item.id} event={item} />)}
        </ul>
      ) : (
        <div className="rounded-2xl border border-dashed border-border-strong p-6 text-center">
          {!items ? (
            <>
              <p role="alert">No pudimos cargar los {title.toLowerCase()}.</p>
              <button type="submit" form="catalog-search" className="mt-3 cursor-pointer font-semibold underline">Volver a intentar</button>
            </>
          ) : filtered ? (
            <>
              <p>No hay {title.toLowerCase()} con esos filtros.</p>
              <Link href="/eventos" className="mt-3 inline-block font-semibold underline">Limpiar filtros</Link>
            </>
          ) : (
            <>
              <p>Por ahora no hay {title.toLowerCase()} programados.</p>
              <ButtonLink href="/panel" variant="outline" className="mt-3">Organizar un {title === "Partidos" ? "partido" : "torneo"}</ButtonLink>
            </>
          )}
        </div>
      )}
    </section>
  );
}

export async function PublicCatalog({ home = false, params = {} }: { home?: boolean; params?: CatalogParams }) {
  const filters = publicFiltersSchema.parse(params);
  const { q, district, when, maxPrice } = filters;
  const filtered = Boolean(q || district || when);
  const now = new Date();
  const [matches, cups] = await Promise.allSettled([listPublicEvents(filters, now), listPublicTournaments(filters, now)]);
  const games = matches.status === "fulfilled" ? matches.value : undefined;
  const competitions = cups.status === "fulfilled" ? cups.value : undefined;
  const districts = [...new Map([...(games?.districts ?? []), ...(competitions?.districts ?? []), ...(district ? [district] : [])]
    .map((name) => [name.toLowerCase(), name])).values()].sort((a, b) => a.localeCompare(b, "es-PE"));
  const prices = [...new Set([10, 15, 20, 30, ...(maxPrice ? [maxPrice] : [])])].sort((a, b) => a - b);

  return (
    <>
      <SiteHeader catalog />
      <main className="mx-auto max-w-6xl space-y-6 px-4 pt-5">
        <div className="catalog-pitch relative isolate overflow-hidden rounded-3xl p-6 text-white sm:p-9">
          <svg viewBox="0 0 200 200" aria-hidden="true" className="absolute top-1/2 right-[6%] -z-10 hidden w-1/5 -translate-y-1/2 rotate-12 text-lime md:block">
            <circle cx="100" cy="100" r="96" fill="currentColor" />
            <g fill="#083b2a" stroke="#083b2a" strokeWidth="4" strokeLinejoin="round">
              <path d="M100 63l36 26-14 42H78L64 89Z" />
              {[0, 72, 144, 216, 288].map((angle) => (
                <path key={angle} transform={`rotate(${angle} 100 100)`} d="M100 64V30L73 11Q100 3 127 11L100 30" />
              ))}
            </g>
          </svg>
          <p className="text-xs font-bold tracking-[0.18em] text-lime uppercase">Lima, Perú · Hora local</p>
          <h1 className="mt-2 text-3xl font-black tracking-tight text-balance sm:text-5xl">
            {home ? <>¿Sale una <span className="text-lime">pichanga?</span></> : <>Partidos y <span className="text-lime">torneos</span></>}
          </h1>
          <p className="mt-3 max-w-md text-pretty">Explora sin cuenta. Inicia sesión solo para unirte u organizar.</p>
          <div className="mt-5 flex flex-wrap items-center gap-4">
            <ButtonLink href="/panel" variant="lime">Organizar</ButtonLink>
            <a href="#partidos" className="py-2 text-sm font-semibold underline underline-offset-4">Ver partidos</a>
            <a href="#torneos" className="py-2 text-sm font-semibold underline underline-offset-4">Ver torneos</a>
          </div>
        </div>
        <form id="catalog-search" key={JSON.stringify(filters)} action="/eventos" method="get" role="search" aria-label="Filtrar eventos"
          className="grid grid-cols-2 items-end gap-3 rounded-2xl bg-muted p-4 text-sm font-semibold lg:grid-cols-[1.6fr_1.2fr_1.2fr_1.2fr_auto] [&_label]:grid [&_label]:min-w-0 [&_label]:gap-1.5">
          <label className="col-span-2 lg:col-span-1">Buscar
            <Input name="q" defaultValue={q} placeholder="Nombre, local o distrito" maxLength={60} />
          </label>
          <label>Distrito
            <Select name="district" defaultValue={district ?? ""}>
              <option value="">Todos</option>
              {districts.map((d) => <option key={d}>{d}</option>)}
            </Select>
          </label>
          <label>Fecha
            <Select name="when" defaultValue={when ?? ""}>
              <option value="">Todas</option>
              <option value="today">Hoy</option>
              <option value="week">Próximos 7 días</option>
              <option value="weekend">Fin de semana</option>
            </Select>
          </label>
          <label>Precio por cupo (partidos)
            <Select name="maxPrice" defaultValue={maxPrice ?? ""}>
              <option value="">Todos</option>
              {prices.map((p) => <option key={p} value={p}>Hasta S/ {p}</option>)}
            </Select>
          </label>
          <Button type="submit" className="min-h-11"><Search aria-hidden className="size-4" />Filtrar</Button>
        </form>
        {(filtered || maxPrice !== undefined) && <Link href="/eventos" className="inline-block text-sm font-semibold underline">Limpiar filtros</Link>}
        <div className="grid gap-8 md:grid-cols-2">
          <Results title="Partidos" items={home ? games?.events.slice(0, 3) : games?.events} filtered={filtered || !!maxPrice} />
          <Results title="Torneos" items={home ? competitions?.tournaments.slice(0, 3) : competitions?.tournaments} filtered={filtered} />
        </div>
        {home && <div className="text-center"><ButtonLink href="/eventos" variant="outline">Ver todos los eventos</ButtonLink></div>}
      </main>
      <SiteFooter />
    </>
  );
}
