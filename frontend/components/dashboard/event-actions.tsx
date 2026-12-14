"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Ban, CheckCheck, Copy, Pencil, PlayCircle, Send, Undo2 } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api-client";

type Action = "publish" | "unpublish" | "start" | "finish" | "cancel";

const COPY: Record<Action, { title: string; description: string; confirm: string; success: string; danger?: boolean }> = {
  publish: { title: "¿Publicar el evento?", description: "Será visible en la web y los jugadores podrán inscribirse.", confirm: "Publicar", success: "Evento publicado." },
  unpublish: { title: "¿Volver a borrador?", description: "Dejará de ser visible públicamente.", confirm: "Volver a borrador", success: "El evento volvió a borrador." },
  start: { title: "¿Marcar como en curso?", description: "Se cerrarán las inscripciones y podrás registrar resultados.", confirm: "Iniciar evento", success: "Evento en curso." },
  finish: { title: "¿Cerrar el evento?", description: "Quedará como finalizado; podrás exportar sus reportes. Ya no se aceptarán inscripciones.", confirm: "Finalizar evento", success: "Evento finalizado." },
  cancel: { title: "¿Cancelar el evento?", description: "Los jugadores verán que se canceló. Las devoluciones de pagos se coordinan fuera de la plataforma; luego puedes marcarlas como reembolsadas.", confirm: "Cancelar evento", success: "Evento cancelado.", danger: true },
};

export function EventActions({ eventId, status, hasRegistrations }: { eventId: string; status: string; hasRegistrations: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState<Action | null>(null);
  const [duplicating, setDuplicating] = useState(false);
  const [shiftDays, setShiftDays] = useState(7);

  const change = useAction((action: Action) => api(`/api/organizer/events/${eventId}/status`, { json: { action } }), {
    success: () => (pending ? COPY[pending].success : "Listo."),
    onSuccess: () => setPending(null),
    onError: () => setPending(null),
  });
  const duplicate = useAction(
    () => api<{ id: string }>(`/api/organizer/events/${eventId}/duplicate`, { json: { shiftDays, copyTeams: true } }),
    {
      success: "Evento duplicado como borrador.",
      refresh: false,
      onSuccess: (r) => router.push(`/dashboard/events/${r.id}/edit`),
    },
  );

  const editable = !["FINISHED", "CANCELED"].includes(status);

  return (
    <div className="flex flex-wrap gap-2">
      {status === "DRAFT" && <Button onClick={() => setPending("publish")} icon={<Send className="size-4" />}>Publicar</Button>}
      {status === "PUBLISHED" && <Button variant="secondary" onClick={() => setPending("start")} icon={<PlayCircle className="size-4" />}>Iniciar</Button>}
      {["PUBLISHED", "IN_PROGRESS"].includes(status) && (
        <Button variant={status === "IN_PROGRESS" ? "primary" : "outline"} onClick={() => setPending("finish")} icon={<CheckCheck className="size-4" />}>Finalizar</Button>
      )}
      {editable && <ButtonLink href={`/dashboard/events/${eventId}/edit`} variant="outline" icon={<Pencil className="size-4" />}>Editar</ButtonLink>}
      <Button variant="outline" onClick={() => setDuplicating(true)} icon={<Copy className="size-4" />}>Duplicar</Button>
      {status === "PUBLISHED" && !hasRegistrations && (
        <Button variant="ghost" onClick={() => setPending("unpublish")} icon={<Undo2 className="size-4" />}>Volver a borrador</Button>
      )}
      {editable && <Button variant="ghost" className="text-danger" onClick={() => setPending("cancel")} icon={<Ban className="size-4" />}>Cancelar evento</Button>}

      {pending && (
        <ConfirmDialog
          open
          onClose={() => setPending(null)}
          onConfirm={() => change.run(pending)}
          loading={change.pending}
          title={COPY[pending].title}
          description={COPY[pending].description}
          confirmLabel={COPY[pending].confirm}
          tone={COPY[pending].danger ? "danger" : "primary"}
        />
      )}

      <Dialog
        open={duplicating}
        onClose={() => setDuplicating(false)}
        title="Duplicar evento"
        description="Crea una copia en borrador con la misma sede, precio, cupos y equipos. Ideal para pichangas semanales."
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setDuplicating(false)}>Volver</Button>
            <Button onClick={() => duplicate.run()} loading={duplicate.pending}>Duplicar</Button>
          </>
        }
      >
        <Field label="Mover la fecha (días)" htmlFor="shiftDays" hint="7 = misma hora la próxima semana. 0 = misma fecha.">
          <Input id="shiftDays" type="number" min={0} max={365} value={shiftDays} onChange={(e) => setShiftDays(Math.max(0, Math.min(365, Number(e.target.value) || 0)))} />
        </Field>
      </Dialog>
    </div>
  );
}
