import { CheckCircle2, Clock, Shield, Users } from "lucide-react";
import { publicName, teamLabel, type RosterEntry } from "@/lib/share-text";
import { cn } from "./ui";

interface Team {
  position: number;
  name: string | null;
  full_paid: boolean;
}

/**
 * Quiénes van al partido, para los jugadores. En público solo se muestra el nombre corto
 * («Carlos R.»): nada de correos, montos ni capturas.
 */
export function PlayersList({ entries, teams, capacity, reserved, highlight }: { entries: RosterEntry[]; teams: Team[]; capacity: number; reserved: number; highlight?: string[] }) {
  const open = Math.max(0, capacity - reserved);
  const free = Math.max(0, open - entries.length);
  const paid = entries.filter((e) => e.paid).length;
  const rivals = teams.map((t, i) => ({ ...t, label: teamLabel(t, i) })).filter((t) => t.full_paid);
  const named = teams.some((t) => t.name);
  const mine = new Set(highlight?.map((n) => n.trim().toLowerCase()));

  return (
    <section className="surface space-y-4 p-5 sm:p-6" aria-labelledby="players-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="players-title" className="flex items-center gap-2 text-xl font-bold">
            <Users className="size-5" aria-hidden /> Quiénes van
          </h2>
          <p className="text-[15px] text-muted-fg">
            {paid} {paid === 1 ? "confirmado" : "confirmados"}
            {entries.length > paid && ` · ${entries.length - paid} por confirmar`}
            {open > 0 && ` · ${free === 0 ? "lista llena" : free === 1 ? "1 cupo libre" : `${free} cupos libres`}`}
          </p>
        </div>
        <p className="font-display text-2xl font-extrabold tabular">
          {entries.length}/{open}
        </p>
      </div>

      {named && teams.length > 0 && (
        <p className="flex flex-wrap items-center gap-2 text-[15px] font-semibold">
          {teams.map((t, i) => (
            <span key={i} className="inline-flex items-center gap-2">
              {i > 0 && <span className="font-display font-extrabold text-muted-fg">vs.</span>}
              <span className={cn("rounded-full px-3 py-1", t.full_paid ? "bg-violet-soft text-violet" : "bg-muted")}>{teamLabel(t, i)}</span>
            </span>
          ))}
        </p>
      )}

      {entries.length === 0 ? (
        <p className="rounded-2xl bg-muted px-4 py-5 text-center text-muted-fg">Todavía nadie se inscribe. ¡Sé el primero!</p>
      ) : (
        <ol className="grid gap-1.5 sm:grid-cols-2">
          {entries.map((e, i) => (
            <li
              key={i}
              className={cn(
                "flex min-w-0 items-center gap-2 rounded-xl px-3 py-2.5 text-[15px]",
                e.paid ? "bg-primary-soft" : "bg-warn-soft",
                mine.has(e.name.trim().toLowerCase()) && "ring-2 ring-primary",
              )}
            >
              <span className="w-6 shrink-0 text-right font-bold tabular text-muted-fg">{i + 1}.</span>
              <span className="min-w-0 flex-1 truncate font-semibold">{publicName(e.name)}</span>
              {e.keeper && (
                <span title="Arquero" aria-label="Arquero">
                  🧤
                </span>
              )}
              {e.paid ? <CheckCircle2 className="size-4.5 shrink-0 text-ok" aria-label="Confirmado" /> : <Clock className="size-4.5 shrink-0 text-warn" aria-label="Por confirmar" />}
            </li>
          ))}
        </ol>
      )}

      {rivals.map((t) => (
        <div key={t.position} className="flex items-center gap-3 rounded-2xl bg-violet-soft px-4 py-3 text-violet">
          <span className="font-display text-xl font-extrabold" aria-hidden>
            🆚
          </span>
          <Shield className="size-5 shrink-0" aria-hidden />
          <p className="min-w-0">
            <span className="block truncate font-display text-lg font-extrabold uppercase">{t.label}</span>
            <span className="text-sm font-semibold">Equipo completo</span>
          </p>
        </div>
      ))}
      <p className="text-sm text-muted-fg">✅ confirmado · ⏳ por confirmar · 🧤 arquero</p>
    </section>
  );
}
