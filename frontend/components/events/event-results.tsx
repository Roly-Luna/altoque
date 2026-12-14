import { Trophy } from "lucide-react";
import { MatchBadge } from "@/components/ui/badge";
import { formatDateTime, formatTime } from "@shared/format";
import { cn } from "@/lib/cn";

export interface MatchView {
  id: string;
  round: number;
  field?: string | null;
  scheduledAt: Date | string;
  status: string;
  homeScore: number;
  awayScore: number;
  homeTeam: { name: string; color: string };
  awayTeam: { name: string; color: string };
  goals?: { minute: number | null; isOwnGoal: boolean; side: "home" | "away"; scorer: string | null }[];
}

export function TeamSwatch({ color, className }: { color: string; className?: string }) {
  return <span className={cn("inline-block size-2.5 shrink-0 rounded-full ring-1 ring-black/10 dark:ring-white/20", className)} style={{ backgroundColor: color }} aria-hidden />;
}

export function MatchList({ matches, showGoals = true }: { matches: MatchView[]; showGoals?: boolean }) {
  return (
    <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border">
      {matches.map((m) => {
        const played = m.status === "FINISHED" || m.status === "IN_PROGRESS";
        return (
          <li key={m.id} className="px-4 py-3">
            <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>
                Fecha {m.round} · <span className="tabular">{formatDateTime(m.scheduledAt)}</span>
                {m.field ? ` · ${m.field}` : ""}
              </span>
              <MatchBadge status={m.status} />
            </div>
            <div className="mt-2 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
              <span className="flex items-center justify-end gap-2 text-right font-medium">
                <span className="truncate">{m.homeTeam.name}</span>
                <TeamSwatch color={m.homeTeam.color} />
              </span>
              <span className={cn("tabular min-w-16 rounded-md px-2 py-1 text-center font-semibold", played ? "bg-muted" : "text-muted-foreground")}>
                {played ? `${m.homeScore} – ${m.awayScore}` : formatTime(m.scheduledAt)}
              </span>
              <span className="flex items-center gap-2 font-medium">
                <TeamSwatch color={m.awayTeam.color} />
                <span className="truncate">{m.awayTeam.name}</span>
              </span>
            </div>
            {showGoals && m.goals && m.goals.length > 0 && (
              <div className="mt-2 grid grid-cols-[1fr_auto_1fr] gap-3 text-xs text-muted-foreground">
                <ul className="space-y-0.5 text-right">
                  {m.goals.filter((g) => g.side === "home").map((g, i) => (
                    <li key={i}>{g.scorer ?? "Gol"}{g.isOwnGoal ? " (a.g.)" : ""}{g.minute !== null ? ` ${g.minute}′` : ""}</li>
                  ))}
                </ul>
                <span className="min-w-16" />
                <ul className="space-y-0.5">
                  {m.goals.filter((g) => g.side === "away").map((g, i) => (
                    <li key={i}>{g.scorer ?? "Gol"}{g.isOwnGoal ? " (a.g.)" : ""}{g.minute !== null ? ` ${g.minute}′` : ""}</li>
                  ))}
                </ul>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export interface StandingView {
  id: string;
  name: string;
  color: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
}

export function StandingsTable({ rows }: { rows: StandingView[] }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full min-w-[32rem] text-sm">
        <caption className="sr-only">Tabla de posiciones</caption>
        <thead className="bg-muted text-xs text-muted-foreground">
          <tr>
            <th scope="col" className="w-8 px-3 py-2 text-left font-medium">#</th>
            <th scope="col" className="px-3 py-2 text-left font-medium">Equipo</th>
            {["PJ", "G", "E", "P", "GF", "GC", "DG", "Pts"].map((h) => (
              <th key={h} scope="col" className="px-2 py-2 text-right font-medium">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((r, i) => (
            <tr key={r.id}>
              <td className="tabular px-3 py-2 text-muted-foreground">{i + 1}</td>
              <td className="px-3 py-2">
                <span className="flex items-center gap-2 font-medium">
                  <TeamSwatch color={r.color} />
                  {r.name}
                  {i === 0 && r.played > 0 && <Trophy className="size-3.5 text-warning" aria-label="Líder" />}
                </span>
              </td>
              {[r.played, r.won, r.drawn, r.lost, r.goalsFor, r.goalsAgainst, r.goalDifference].map((v, j) => (
                <td key={j} className="tabular px-2 py-2 text-right">{j === 6 && v > 0 ? `+${v}` : v}</td>
              ))}
              <td className="tabular px-2 py-2 text-right font-semibold">{r.points}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
