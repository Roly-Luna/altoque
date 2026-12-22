import type { MatchRow, TeamRow } from "@/server/tournaments";
import { computeStandings } from "@/lib/tournament";
import { TeamBadge } from "./team-badge";

// Los puntos van primero: en el celular las últimas columnas quedan fuera de la pantalla.
const COLUMNS = [
  ["Pts", "Puntos"],
  ["PJ", "Partidos jugados"],
  ["G", "Ganados"],
  ["E", "Empatados"],
  ["P", "Perdidos"],
  ["GF", "Goles a favor"],
  ["GC", "Goles en contra"],
  ["DG", "Diferencia de goles"],
] as const;

export function StandingsTable({ teams, matches }: { teams: TeamRow[]; matches: MatchRow[] }) {
  const rows = computeStandings(teams, matches);
  return (
    <div className="space-y-3">
      <div className="surface overflow-x-auto">
        <table className="w-full text-sm tabular [&_td]:px-2 [&_td]:py-3 [&_td]:text-center [&_th]:px-2 [&_th]:py-2 [&_th]:font-medium">
          <thead className="bg-muted text-xs text-muted-fg">
            <tr>
              <th scope="col">#</th>
              <th scope="col" className="text-left">
                Equipo
              </th>
              {COLUMNS.map(([short, long]) => (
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
                  <td className="font-bold text-muted-fg">{i + 1}</td>
                  <th scope="row" className="text-left">
                    <span className="flex items-center gap-2">
                      <TeamBadge team={r.team} className="size-7" />
                      <span className="max-w-28 truncate sm:max-w-none">{r.team.name}</span>
                    </span>
                  </th>
                  <td className="font-display text-base font-extrabold">{r.points}</td>
                  <td>{r.played}</td>
                  <td>{r.won}</td>
                  <td>{r.drawn}</td>
                  <td>{r.lost}</td>
                  <td>{r.goalsFor}</td>
                  <td>{r.goalsAgainst}</td>
                  <td>{diff > 0 ? `+${diff}` : diff}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <details className="group rounded-2xl bg-muted px-4 py-3 text-sm">
        <summary className="font-bold">¿Qué significa cada letra?</summary>
        <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-muted-fg [&_strong]:text-fg">
          {COLUMNS.map(([short, long]) => (
            <li key={short}>
              <strong>{short}</strong>: {long.toLowerCase()}
            </li>
          ))}
        </ul>
      </details>
      <p className="text-sm text-muted-fg">Victoria 3 puntos, empate 1. Desempate: diferencia de goles y goles a favor. El partido en vivo cuenta al terminar.</p>
    </div>
  );
}
