import { CheckCircle2, Users } from "lucide-react";
import type { EventTeam } from "@/server/events";
import { freeSpots, publicName, teamLabel, type RosterEntry } from "@/lib/share-text";
import { TeamBadge } from "./team-badge";
import { cn } from "./ui";

/**
 * Quiénes van al partido, para los jugadores. En público solo se muestra el nombre corto
 * («Carlos R.»): nada de correos, montos ni capturas.
 */
export function PlayersList({ entries, teams, capacity, reserved, showLineup, highlight, ended }: { /** El partido ya se jugó: no se invita a inscribirse. */ ended?: boolean; entries: RosterEntry[]; teams: EventTeam[]; showLineup?: boolean; capacity: number; reserved: number; highlight?: string[] }) {
  const open = Math.max(0, capacity - reserved);
  const free = freeSpots(open, entries);
  const unpaid = entries.filter((e) => e.unpaid).length;
  const paid = entries.filter((e) => e.paid).length;
  const waiting = entries.length - paid - unpaid;
  const labeled = teams.map((t, i) => ({ ...t, name: teamLabel(t, i) }));
  const rivals = labeled.filter((t) => t.full_paid);
  // Equipos armados por quien organiza: se muestran solo si ya hay alguien en alguno.
  const lineup = labeled.filter((t) => !t.full_paid).map((t) => ({ team: t, players: entries.filter((e) => e.team === t.position) }));
  const armed = showLineup && lineup.some((t) => t.players.length > 0);
  const mine = new Set(highlight?.map((n) => n.trim().toLowerCase()));

  return (
    <section className="surface space-y-4 p-5 sm:p-6" aria-labelledby="players-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="players-title" className="flex items-center gap-2 text-xl font-bold">
            <Users className="size-5" aria-hidden /> {ended ? "Quiénes fueron" : "Quiénes van"}
          </h2>
          {entries.length > 0 && (
            <p className="text-[15px] text-muted-fg">
              {paid} {paid === 1 ? "confirmado" : "confirmados"}
              {waiting > 0 && ` · ${waiting} por confirmar`}
              {unpaid > 0 && ` · ${unpaid} ${unpaid === 1 ? "falta" : "faltan"} pagar`}
              {!ended && open > 0 && ` · ${free === 0 ? "lista llena" : free === 1 ? "1 cupo libre" : `${free} cupos libres`}`}
            </p>
          )}
        </div>
        <p className="font-display text-2xl font-extrabold tabular">
          {entries.length - unpaid}/{open}
        </p>
      </div>

      {entries.length === 0 ? (
        <p className="rounded-2xl bg-muted px-4 py-5 text-center text-muted-fg">{ended ? "Nadie se inscribió por aquí." : "Todavía nadie se inscribe. ¡Sé el primero!"}</p>
      ) : (
        <ol className="grid gap-1.5 sm:grid-cols-2">
          {entries.map((e, i) => (
            <li
              key={i}
              className={cn(
                "flex min-w-0 items-center gap-2 rounded-xl px-3 py-2.5 text-[15px]",
                e.paid ? "bg-primary-soft" : e.unpaid ? "border border-dashed border-border-strong" : "bg-warn-soft",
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
              {e.paid ? (
                <CheckCircle2 className="size-4.5 shrink-0 text-ok" aria-label="Confirmado" />
              ) : (
                <span className={cn("shrink-0 text-xs font-bold", e.unpaid ? "text-muted-fg" : "text-warn")}>{e.unpaid ? "Falta pagar" : "Por confirmar"}</span>
              )}
            </li>
          ))}
        </ol>
      )}

      {rivals.map((t) => (
        <div key={t.position} className="flex items-center gap-3 rounded-2xl bg-violet-soft px-4 py-3 text-violet">
          <span className="font-display text-xl font-extrabold" aria-hidden>
            🆚
          </span>
          <TeamBadge team={t} className="size-10" />
          <p className="min-w-0">
            <span className="block truncate font-display text-lg font-extrabold uppercase">{t.name}</span>
            <span className="text-sm font-semibold">Equipo completo</span>
          </p>
        </div>
      ))}
      {armed && (
        <div className="space-y-3 border-t pt-4">
          <h3 className="text-lg font-bold">Así juegan</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {lineup.map(({ team, players }) => (
              <div key={team.position} className="rounded-2xl bg-muted p-3.5">
                <p className="mb-2 flex items-center gap-2 font-display font-extrabold">
                  <TeamBadge team={team} className="size-8" /> <span className="min-w-0 truncate">{team.name}</span>
                </p>
                <ol className="space-y-1 text-[15px]">
                  {players.map((p, i) => (
                    <li key={i} className="truncate">
                      {i + 1}. {publicName(p.name)} {p.keeper && <span aria-label="arquero">🧤</span>}
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </div>
      )}
      {entries.some((e) => e.keeper) && <p className="text-sm text-muted-fg">🧤 Juega de arquero</p>}
    </section>
  );
}
