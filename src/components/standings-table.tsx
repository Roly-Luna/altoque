import type { MatchRow, TeamRow } from "@/server/tournaments";
import { computeStandings } from "@/lib/tournament";
import { TeamBadge } from "./team-badge";

export function StandingsTable({ teams, matches }: { teams: TeamRow[]; matches: MatchRow[] }) {
  const rows = computeStandings(teams, matches);
  const finished = matches.length > 0 && matches.every((m) => m.home_goals !== null && !m.live);
  return (
    <div className="space-y-3">
      {finished && (
        <p className="flex items-center gap-2 animate-pop rounded-2xl bg-lime px-5 py-4 font-display text-xl font-extrabold text-lime-fg">
          <span aria-hidden>🏆</span> Campeón: {rows[0]!.team.name}
        </p>
      )}
      <div className="surface overflow-x-auto">
        <table className="w-full text-sm tabular [&_td]:px-2 [&_td]:py-3 [&_td]:text-center [&_th]:px-2 [&_th]:py-2 [&_th]:font-medium">
          <thead className="bg-muted text-xs text-muted-fg">
            <tr>
              <th scope="col">#</th>
              <th scope="col" className="text-left">
                Equipo
              </th>
              {[
                ["PJ", "Partidos jugados"],
                ["G", "Ganados"],
                ["E", "Empatados"],
                ["P", "Perdidos"],
                ["GF", "Goles a favor"],
                ["GC", "Goles en contra"],
                ["DG", "Diferencia de goles"],
                ["Pts", "Puntos"],
              ].map(([short, long]) => (
                <th key={short} scope="col" title={long}>
                  {short}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((r, i) => {
              const diff = r.goalsFor - r.goalsAgainst;
              return (
                <tr key={r.team.id} className={i === 0 && r.played > 0 ? "bg-primary-soft" : undefined}>
                  <td className="text-muted-fg">{i + 1}</td>
                  <th scope="row" className="text-left">
                    <span className="flex items-center gap-2">
                      <TeamBadge team={r.team} className="size-6" />
                      <span className="max-w-36 truncate sm:max-w-none">{r.team.name}</span>
                    </span>
                  </th>
                  <td>{r.played}</td>
                  <td>{r.won}</td>
                  <td>{r.drawn}</td>
                  <td>{r.lost}</td>
                  <td>{r.goalsFor}</td>
                  <td>{r.goalsAgainst}</td>
                  <td>{diff > 0 ? `+${diff}` : diff}</td>
                  <td className="font-display text-base font-extrabold">{r.points}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-muted-fg">Victoria 3 puntos, empate 1. Desempate: diferencia de goles y goles a favor. El partido en vivo cuenta al terminar.</p>
    </div>
  );
}
