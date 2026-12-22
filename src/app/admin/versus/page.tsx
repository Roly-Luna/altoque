import { CalendarDays, Search } from "lucide-react";
import { requireOwner } from "@/server/session";
import { listAllItems } from "@/server/admin";
import { AdminDelete } from "@/components/admin-delete";
import { Button, EmptyState, Input, PageHeader, cn } from "@/components/ui";
import { formatShortDay, formatTimeRange } from "@/lib/format";

export default async function AdminItemsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireOwner();
  const { q } = await searchParams;
  const search = typeof q === "string" ? q : "";
  const items = await listAllItems(search);
  const now = new Date();
  return (
    <div className="space-y-6">
      <PageHeader title="Versus y torneos" text="Los de todas las cuentas. Lo que eliminas se borra para siempre.">
        <form role="search" className="flex w-full gap-2 sm:w-96">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-fg" aria-hidden />
            <Input name="q" defaultValue={search} placeholder="Nombre, cancha u organizador" aria-label="Buscar versus o torneo" className="h-11 pl-10" />
          </div>
          <Button type="submit">Buscar</Button>
        </form>
      </PageHeader>
      {items.length === 0 ? (
        <EmptyState icon={CalendarDays} title={search ? "Sin resultados" : "Aún no hay versus ni torneos"} text={search ? "Prueba con otro nombre." : "Cuando alguien cree uno, aparecerá aquí."} />
      ) : (
        <ul className="surface divide-y overflow-hidden">
          {items.map((i) => {
            const versus = i.kind === "versus";
            return (
              <li key={i.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4">
                <div className="min-w-0 flex-1 basis-56">
                  <a href={`/${versus ? "e" : "t"}/${i.slug}`} target="_blank" className="block truncate font-bold underline-offset-4 hover:underline">
                    {i.name}
                  </a>
                  <p className="truncate text-sm text-muted-fg">
                    {formatShortDay(i.starts_at)} · {formatTimeRange(i.starts_at, i.ends_at)} · {i.venue}
                  </p>
                  <p className="truncate text-sm text-muted-fg">
                    {i.organizer} · {i.email}
                  </p>
                </div>
                <span className={cn("rounded-full px-3 py-1 text-xs font-bold", versus ? "bg-primary-soft text-ok" : "bg-violet-soft text-violet")}>{versus ? "Versus" : "Torneo"}</span>
                {i.ends_at <= now && <span className="rounded-full bg-muted px-3 py-1 text-xs font-bold text-muted-fg">Finalizado</span>}
                <AdminDelete
                  url={`/api/admin/items/${i.kind}/${i.id}`}
                  name={i.name}
                  title={versus ? "¿Eliminar el versus?" : "¿Eliminar el torneo?"}
                  body={
                    versus
                      ? `Se borrará «${i.name}» de ${i.organizer}${i.players > 0 ? `, con ${i.players === 1 ? "1 jugador que ya pagó y su captura" : `${i.players} jugadores que ya pagaron y sus capturas`}` : ""}. Su link dejará de funcionar.`
                      : `Se borrarán los equipos, partidos y resultados de «${i.name}» de ${i.organizer}. Su link dejará de funcionar.`
                  }
                  done={versus ? "Versus eliminado" : "Torneo eliminado"}
                />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
