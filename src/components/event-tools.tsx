"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { api } from "@/lib/api";
import { TeamBadge, type BadgeTeam } from "./team-badge";
import { toast } from "./toast";
import { Alert, Button, Switch } from "./ui";

type ScoreTeam = BadgeTeam & { label: string; score: number };

/** Funciones opcionales del versus: se prenden o apagan aquí mismo. Con el marcador prendido, se anotan los goles. */
export function EventTools({ eventId, showScore, showLineup, teams }: { eventId: string; showScore: boolean; showLineup: boolean; teams: ScoreTeam[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(path: string, json: object, message?: string) {
    setBusy(true);
    setError(null);
    try {
      await api(`/api/panel/events/${eventId}/${path}`, { method: "PATCH", json });
      if (message) toast(message);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="surface space-y-3 p-4 sm:p-5" aria-labelledby="tools-title">
      <h2 id="tools-title" className="text-lg font-bold">
        Funciones extra
      </h2>
      <Switch
        checked={showLineup}
        disabled={busy}
        onChange={(on) => send("opciones", { showLineup: on }, on ? "Ya puedes armar los equipos" : "Equipos ocultos")}
        label="🔀 Armar equipos"
        help="Sortea o elige quién juega en cada equipo."
      />
      <Switch
        checked={showScore}
        disabled={busy}
        onChange={(on) => send("opciones", { showScore: on }, on ? "Marcador prendido" : "Marcador oculto")}
        label="🥅 Anotar el marcador"
        help="Todos ven el resultado en la página."
      />
      {showScore && (
        <div className="animate-rise space-y-2">
          {teams.map((t) => (
            <div key={t.position} className="flex items-center gap-2.5 rounded-2xl bg-muted p-2.5">
              <TeamBadge team={t} className="size-9" />
              <span className="min-w-0 flex-1 truncate font-bold">{t.label}</span>
              <Button variant="outline" className="size-11 px-0" disabled={busy || t.score === 0} onClick={() => send("marcador", { position: t.position, delta: -1 })} aria-label={`Quitar gol a ${t.label}`}>
                <Minus className="size-4" />
              </Button>
              <span key={t.score} className="font-display w-9 animate-pop text-center text-2xl font-extrabold tabular" aria-live="polite">
                {t.score}
              </span>
              <Button className="size-11 px-0" disabled={busy} onClick={() => send("marcador", { position: t.position, delta: 1 })} aria-label={`Gol de ${t.label}`}>
                <Plus className="size-5" />
              </Button>
            </div>
          ))}
          {teams.some((t) => t.score > 0) && (
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => send("marcador", { reset: true }, "Marcador en cero")}>
              <RotateCcw className="size-4" aria-hidden /> Volver a cero
            </Button>
          )}
        </div>
      )}
      {error && <Alert tone="bad">{error}</Alert>}
    </section>
  );
}
