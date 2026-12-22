import { Fragment } from "react";
import { cn } from "./ui";
import type { EventTeam } from "@/server/events";
import { teamLabel } from "@/lib/share-text";
import { TeamBadge } from "./team-badge";

/** Rivales del versus con sus logos y, si quien organiza lo prendió, el marcador. */
export function EventScoreboard({ teams, showScore }: { teams: EventTeam[]; showScore: boolean }) {
  if (!showScore && !teams.some((t) => t.name || t.logo_v)) return null;
  // Con 3 o más, un «vs.» entre cada uno quedaría colgado al cambiar de línea: van en filas parejas y sin separador.
  const duel = teams.length === 2;
  return (
    <div className="surface p-4 sm:p-5" aria-label={showScore ? "Marcador" : "Equipos"} role="group">
      {!duel && <p className="mb-4 text-center text-sm font-semibold text-muted-fg">Juegan {teams.length} equipos</p>}
      <div className={cn("flex justify-center", duel ? "items-center gap-3" : "flex-wrap items-start gap-x-2 gap-y-5")}>
        {teams.map((t, i) => (
          <Fragment key={t.position}>
            {duel && i > 0 && <span className="font-display text-xl font-extrabold text-muted-fg">{showScore ? "–" : "vs."}</span>}
            <span className={cn("flex min-w-0 flex-col items-center gap-1.5 text-center", duel ? "max-w-40 flex-1" : teams.length === 4 ? "w-[46%] sm:w-[22%]" : "w-[30%]")}>
              <TeamBadge team={{ ...t, name: teamLabel(t, i) }} className="size-14 animate-pop" />
              <span className="line-clamp-2 w-full break-words font-bold leading-tight">{teamLabel(t, i)}</span>
              {showScore && (
                <span key={t.score} className="font-display animate-pop text-4xl font-extrabold leading-none tabular">
                  {t.score}
                </span>
              )}
            </span>
          </Fragment>
        ))}
      </div>
    </div>
  );
}
