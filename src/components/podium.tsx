"use client";

import { useState } from "react";
import { Download, Share2 } from "lucide-react";
import type { MatchRow, TeamRow } from "@/server/tournaments";
import { computeStandings, isFinished, tiedForFirst } from "@/lib/tournament";
import { championImage } from "@/lib/champion-image";
import { Rich } from "./rich";
import { TeamBadge } from "./team-badge";
import { Alert, Button, cn } from "./ui";

const CONFETTI = ["#ffd64a", "#c8f536", "#2ee283", "#6fd0ff", "#ff9c93"];

const PLACES = [
  { index: 1, medal: "🥈", label: "2.º", step: "h-20 bg-gradient-to-b from-slate-200 to-slate-400 text-slate-900", badge: "size-16", delay: 350 },
  { index: 0, medal: "🥇", label: "1.º", step: "h-32 bg-gradient-to-b from-[#ffe27a] to-[#e9a80f] text-[#4a3200]", badge: "size-24 sm:size-28", delay: 700 },
  { index: 2, medal: "🥉", label: "3.º", step: "h-16 bg-gradient-to-b from-[#e6a77a] to-[#a8622f] text-[#3b1c06]", badge: "size-14", delay: 100 },
] as const;

/** Final del torneo: podio con el campeón al centro y una imagen lista para compartir. */
export function Podium({ tournament, teams, matches }: { tournament: string; teams: TeamRow[]; matches: MatchRow[] }) {
  const [busy, setBusy] = useState<"download" | "share" | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!isFinished(matches)) return null;
  const rows = computeStandings(teams, matches);
  const champion = rows[0]!.team;
  const tied = tiedForFirst(rows);

  async function make(action: "download" | "share") {
    setBusy(action);
    setError(null);
    try {
      const blob = await championImage(tournament, rows.slice(0, 3));
      const file = new File([blob], `campeon-${tournament.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`, { type: "image/png" });
      if (action === "share" && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `${champion.name}, campeón de ${tournament}` });
      } else {
        const url = URL.createObjectURL(file);
        const link = document.createElement("a");
        link.href = url;
        link.download = file.name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
      }
    } catch (e) {
      // Cerrar el menú de compartir no es un error.
      if (!(e instanceof DOMException && e.name === "AbortError")) setError("No se pudo crear la imagen. Inténtalo otra vez.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section aria-label="Podio del torneo" className="relative isolate overflow-hidden rounded-3xl bg-[#04331d] px-4 pt-8 text-center text-white shadow-lift sm:px-8">
      <div aria-hidden className="rays absolute left-1/2 top-40 -z-10 aspect-square w-[46rem] -translate-x-1/2 -translate-y-1/2" />
      <div className="confetti" aria-hidden>
        {Array.from({ length: 30 }, (_, i) => (
          <i key={i} style={{ left: `${(i * 37) % 100}%`, background: CONFETTI[i % CONFETTI.length], animationDelay: `${0.8 + (i % 9) * 0.18}s`, animationIterationCount: 3 }} />
        ))}
      </div>
      <p className="animate-rise text-sm font-bold uppercase tracking-[0.2em] text-[#ffd64a]">🏆 ¡Tenemos campeón!</p>
      <h2 className="mt-1 animate-pop font-display text-4xl font-extrabold text-balance [animation-delay:0.5s] sm:text-5xl">{champion.name}</h2>
      <p className="mt-1 text-white/80">{tournament}</p>

      <ol className="mx-auto mt-6 grid max-w-xl grid-cols-[1fr_1.25fr_1fr] items-end gap-2 sm:gap-3">
        {PLACES.map((p) => {
          const row = rows[p.index];
          if (!row) return <li key={p.index} aria-hidden />;
          return (
            <li key={p.index} value={p.index + 1} className="flex min-w-0 list-none flex-col items-center">
              <span className="animate-pop" style={{ animationDelay: `${p.delay + 250}ms` }}>
                <TeamBadge team={row.team} className={cn(p.badge, p.index === 0 && "champion-glow")} />
              </span>
              <span className={cn("mt-2 line-clamp-2 w-full break-words font-bold leading-tight", p.index === 0 ? "text-lg" : "text-sm")}>{row.team.name}</span>
              <span className={cn("podium-step mt-2 flex w-full flex-col items-center justify-start rounded-t-2xl pt-2", p.step, p.index === 0 && "shine")} style={{ animationDelay: `${p.delay}ms` }}>
                <span className="text-2xl leading-none" aria-hidden>
                  {p.medal}
                </span>
                <span className="font-display text-lg font-extrabold leading-tight">{p.label}</span>
                {p.index === 0 && <span className="text-sm font-bold">{row.points} puntos</span>}
              </span>
            </li>
          );
        })}
      </ol>

      <div className="-mx-4 space-y-3 bg-black/25 px-4 py-4 sm:-mx-8">
        {tied && (
          <p className="text-sm text-white/90">
            <Rich strong="font-bold text-white" text={`«${rows[0]!.team.name}» y «${rows[1]!.team.name}» terminaron igualados en puntos y goles. Quien organiza decide el desempate.`} />
          </p>
        )}
        <div className="flex flex-wrap justify-center gap-2">
          <Button variant="lime" loading={busy === "download"} disabled={!!busy} onClick={() => make("download")}>
            <Download className="size-4" aria-hidden /> Descargar imagen
          </Button>
          <Button variant="ghost" className="border border-white/40 text-white hover:bg-white/15" loading={busy === "share"} disabled={!!busy} onClick={() => make("share")}>
            <Share2 className="size-4" aria-hidden /> Compartir
          </Button>
        </div>
        {error && <Alert tone="bad">{error}</Alert>}
      </div>
    </section>
  );
}
