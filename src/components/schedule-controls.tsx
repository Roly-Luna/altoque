"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Clock4, Play, RotateCcw } from "lucide-react";
import { api } from "@/lib/api";
import { ConfirmDialog } from "./dialog";
import { Rich } from "./rich";
import { toast } from "./toast";
import { Alert, Button } from "./ui";

/** Control del horario en el día del torneo: si un partido arranca tarde, todo el calendario se corre. */
export function ScheduleControls({ tournamentId, delay, hasResults }: { tournamentId: string; delay: number; hasResults: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);

  async function send(body: object, message: string) {
    setBusy(true);
    setError(null);
    try {
      await api(`/api/panel/tournaments/${tournamentId}/horario`, { json: body });
      toast(message);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar.");
    } finally {
      setBusy(false);
    }
  }

  const status = delay === 0 ? "A tiempo" : delay > 0 ? `Atrasado ${delay} min` : `Adelantado ${-delay} min`;
  return (
    <section className="surface space-y-3 p-5" aria-labelledby="schedule-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="schedule-title" className="flex items-center gap-2 text-lg font-bold">
          <Clock4 className="size-5" aria-hidden /> Horario del día
        </h2>
        <span className={delay === 0 ? "rounded-full bg-ok-soft px-3 py-1 text-sm font-bold text-ok" : "rounded-full bg-warn-soft px-3 py-1 text-sm font-bold text-warn"}>{status}</span>
      </div>
      <p className="text-sm text-muted-fg"><Rich text="Si un partido empieza tarde, pulsa «Empieza ahora» y **todo el horario se ajusta solo**. Los jugadores lo ven al instante." /></p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" loading={busy} onClick={() => send({ startNow: true }, "Horario ajustado: el partido empieza ahora")}>
          <Play className="size-4" aria-hidden /> Empieza ahora
        </Button>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => send({ shift: -1 }, "−1 min")}>
          −1 min
        </Button>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => send({ shift: 1 }, "+1 min")}>
          +1 min
        </Button>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => send({ shift: 5 }, "+5 min")}>
          +5 min
        </Button>
        {delay !== 0 && (
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => send({ onTime: true }, "Horario original")}>
            A tiempo
          </Button>
        )}
      </div>
      {hasResults && (
        <Button size="sm" variant="danger" disabled={busy} onClick={() => setResetting(true)}>
          <RotateCcw className="size-4" aria-hidden /> Reiniciar resultados
        </Button>
      )}
      {error && <Alert tone="bad">{error}</Alert>}
      {resetting && (
        <ConfirmDialog
          danger
          steps={[
            { title: "¿Reiniciar todos los resultados?", body: "Todos los partidos vuelven a quedar sin jugar y la tabla queda en cero. Sirve para limpiar las pruebas antes del torneo.", confirm: "Continuar" },
            { title: "¿Seguro?", body: "No se puede deshacer.", confirm: "Sí, reiniciar" },
          ]}
          onClose={() => setResetting(false)}
          onConfirm={async () => {
            await api(`/api/panel/tournaments/${tournamentId}/horario`, { json: { resetResults: true } });
            setResetting(false);
            toast("Resultados reiniciados");
            router.refresh();
          }}
        />
      )}
    </section>
  );
}
