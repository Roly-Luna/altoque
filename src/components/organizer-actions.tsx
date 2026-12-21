"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Gift, SlidersHorizontal } from "lucide-react";
import { api } from "@/lib/api";
import { Dialog } from "./dialog";
import { toast } from "./toast";
import { Alert, Button, Field, Input } from "./ui";

/** La empresa ajusta la cuenta de un organizador: días de prueba (más o menos) y pases de regalo. */
export function OrganizerActions({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState("7");
  const [events, setEvents] = useState("0");
  const [tournaments, setTournaments] = useState("0");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(body: object, message: string) {
    setBusy(true);
    setError(null);
    try {
      await api(`/api/admin/organizadores/${id}`, { method: "PATCH", json: body });
      toast(message);
      setOpen(false);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar.");
    } finally {
      setBusy(false);
    }
  }

  const n = Number(days);
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <SlidersHorizontal className="size-4" aria-hidden /> Ajustar
      </Button>
      {open && (
        <Dialog title={`Ajustar a ${name}`} onClose={() => setOpen(false)}>
          <div className="space-y-5">
            <section className="space-y-2">
              <p className="font-bold">Días de prueba gratis</p>
              <div className="flex flex-wrap gap-2">
                {[7, 15, 30].map((d) => (
                  <Button key={d} variant="outline" size="sm" disabled={busy} onClick={() => send({ action: "trial", days: d }, `+${d} días de prueba`)}>
                    +{d} días
                  </Button>
                ))}
              </div>
              <div className="flex items-end gap-2">
                <Field label="Otro número (negativo para quitar)" htmlFor="days" className="flex-1">
                  <Input id="days" inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value.replace(/[^\d-]/g, ""))} />
                </Field>
                <Button
                  disabled={busy || !Number.isInteger(n) || n === 0}
                  onClick={() => send({ action: "trial", days: n }, n > 0 ? `+${n} días de prueba` : `${n} días de prueba`)}
                >
                  Aplicar
                </Button>
              </div>
            </section>
            <section className="space-y-2 border-t pt-4">
              <p className="flex items-center gap-2 font-bold">
                <Gift className="size-4" aria-hidden /> Regalar pases
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Eventos" htmlFor="events">
                  <Input id="events" inputMode="numeric" value={events} onChange={(e) => setEvents(e.target.value.replace(/\D/g, ""))} />
                </Field>
                <Field label="Torneos" htmlFor="tournaments">
                  <Input id="tournaments" inputMode="numeric" value={tournaments} onChange={(e) => setTournaments(e.target.value.replace(/\D/g, ""))} />
                </Field>
              </div>
              <Button
                className="w-full"
                variant="outline"
                disabled={busy || Number(events) + Number(tournaments) === 0}
                onClick={() => send({ action: "credits", events: Number(events), tournaments: Number(tournaments) }, "Pases regalados")}
              >
                Regalar pases
              </Button>
            </section>
            {error && <Alert tone="bad">{error}</Alert>}
          </div>
        </Dialog>
      )}
    </>
  );
}
