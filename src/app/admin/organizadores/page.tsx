import { Search, Users } from "lucide-react";
import { requireOwner } from "@/server/session";
import { listOrganizers } from "@/server/plans";
import { Button, EmptyState, Input, PageHeader, cn } from "@/components/ui";
import { formatShortDay } from "@/lib/format";
import { planStatus } from "@/lib/plan-status";
import { AdminDelete } from "@/components/admin-delete";
import { env } from "@/server/env";
import { OrganizerActions } from "@/components/organizer-actions";

export default async function OrganizersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireOwner();
  const { q } = await searchParams;
  const search = typeof q === "string" ? q : "";
  const owners = env().OWNER_EMAILS;
  const organizers = await listOrganizers(search);
  return (
    <div className="space-y-6">
      <PageHeader title="Organizadores" text={`${organizers.length} ${organizers.length === 1 ? "cuenta" : "cuentas"}. Con «Ajustar» regalas o quitas días de prueba y pases.`}>
        <form role="search" className="flex w-full gap-2 sm:w-96">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-fg" aria-hidden />
            <Input name="q" defaultValue={search} placeholder="Nombre o correo" aria-label="Buscar organizador" className="h-11 pl-10" />
          </div>
          <Button type="submit">Buscar</Button>
        </form>
      </PageHeader>
      {organizers.length === 0 ? (
        <EmptyState icon={Users} title="Sin resultados" text="Prueba con otro nombre o correo." />
      ) : (
        <ul className="surface divide-y overflow-hidden">
          {organizers.map((o) => {
            const plan = planStatus({ ...o, is_owner: false });
            const label = {
              owner: "",
              month: `Mensual hasta ${plan.until && formatShortDay(plan.until)}`,
              trial: `Gratis, ${plan.daysLeft} ${plan.daysLeft === 1 ? "día" : "días"}`,
              passes: `${o.event_credits} versus, ${o.tournament_credits} torneo(s)`,
              none: "Sin plan",
            }[plan.kind];
            return (
              <li key={o.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4">
                <div className="min-w-0 flex-1 basis-56">
                  <p className="truncate font-bold">{o.name}</p>
                  <p className="truncate text-sm text-muted-fg">{o.email}</p>
                </div>
                <p className="text-sm text-muted-fg">
                  {o.events} versus · {o.tournaments} torneos · desde {formatShortDay(o.created_at)}
                </p>
                <span
                  className={cn(
                    "rounded-full px-3 py-1 text-xs font-bold",
                    plan.kind === "month" ? "bg-primary-soft text-ok" : plan.kind === "none" ? "bg-muted text-muted-fg" : plan.kind === "trial" ? "bg-violet-soft text-violet" : "bg-sky-soft text-sky",
                  )}
                >
                  {label}
                </span>
                <OrganizerActions id={o.id} name={o.name} />
                {!owners.includes(o.email) && (
                  <AdminDelete
                    url={`/api/admin/organizadores/${o.id}`}
                    name={o.name}
                    title="¿Eliminar la cuenta?"
                    body={`Se borrará la cuenta de «${o.name}» (${o.email}) con ${o.events} versus, ${o.tournaments} torneos, sus jugadores y los pagos de sus planes. Si esa persona vuelve a entrar, empezará con una cuenta nueva.`}
                    done="Cuenta eliminada"
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
