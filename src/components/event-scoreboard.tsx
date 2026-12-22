import { Fragment } from "react";
import type { EventTeam } from "@/server/events";
import { teamLabel } from "@/lib/share-text";
import { TeamBadge } from "./team-badge";

/** Rivales del versus con sus logos y, si quien organiza lo prendió, el marcador. */
export function EventScoreboard({ teams, showScore }: { teams: EventTeam[]; showScore: boolean }) {
  if (!showScore && !teams.some((t) => t.name || t.logo_v)) return null;
  return (
    <div className="surface p-4 sm:p-5" aria-label={showScore ? "Marcador" : "Equipos"} role="group">
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-4">
        {teams.map((t, i) => (
          <Fragment key={t.position}>
            {i > 0 && <span className="font-display text-xl font-extrabold text-muted-fg">{showScore ? "–" : "vs."}</span>}
            <span className="flex w-28 min-w-0 flex-col items-center gap-1.5 text-center">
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
