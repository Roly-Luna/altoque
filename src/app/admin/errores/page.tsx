import { Bug, CircleCheck, Globe, Server } from "lucide-react";
import { requireOwner } from "@/server/session";
import { listAppErrors, type AppErrorRow } from "@/server/insights";
import { ErrorResolve } from "@/components/error-resolve";
import { Alert, EmptyState, PageHeader, cn } from "@/components/ui";
import { formatShortDay, formatTime } from "@/lib/format";

const when = (d: Date) => `${formatShortDay(d)}, ${formatTime(d)}`;

export default async function ErrorsPage() {
  await requireOwner();
  const errors = await listAppErrors();
  const pending = errors.filter((e) => !e.resolved);
  const resolved = errors.filter((e) => e.resolved);
  return (
    <div className="space-y-6">
      <PageHeader title="Errores" text="Fallas que vieron las personas al usar la app. El mismo error se junta en una sola fila." />
      <Alert>Los registros completos están en la consola de Amplify, en «Monitoring → Hosting compute logs».</Alert>
      {pending.length === 0 ? (
        <EmptyState icon={CircleCheck} title="Sin errores pendientes" text="Si algo falla en la app, aparecerá aquí con la página y la hora." />
      ) : (
        <List title={`Pendientes (${pending.length})`} errors={pending} />
      )}
      {resolved.length > 0 && <List title={`Resueltos (${resolved.length})`} errors={resolved} />}
    </div>
  );
}

function List({ title, errors }: { title: string; errors: AppErrorRow[] }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-bold">{title}</h2>
      <ul className="surface divide-y overflow-hidden">
        {errors.map((e) => {
          const Icon = e.source === "SERVER" ? Server : Globe;
          return (
            <li key={e.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1 space-y-1">
                <p className={cn("flex items-start gap-2 font-bold wrap-anywhere", e.resolved && "text-muted-fg")}>
                  <Bug className={cn("mt-1 size-4 shrink-0", !e.resolved && "text-bad")} aria-hidden /> {e.message}
                </p>
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-fg">
                  <span className="font-semibold text-fg">{e.count === 1 ? "1 vez" : `${e.count.toLocaleString("es-PE")} veces`}</span>
                  <span className="inline-flex items-center gap-1">
                    <Icon className="size-4" aria-hidden /> {e.source === "SERVER" ? "Servidor" : "Navegador"}
                  </span>
                  <span className="font-mono wrap-anywhere">{e.path}</span>
                </p>
                <p className="text-sm text-muted-fg">{e.count === 1 ? `Fue el ${when(e.last_at)}` : `Primera: ${when(e.first_at)} · Última: ${when(e.last_at)}`}</p>
              </div>
              <ErrorResolve id={e.id} resolved={e.resolved} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
