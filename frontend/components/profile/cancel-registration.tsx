"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api-client";

export function CancelRegistrationButton({ participantId, paid }: { participantId: string; paid: boolean }) {
  const [open, setOpen] = useState(false);
  const cancel = useAction(() => api(`/api/registrations/${participantId}/cancel`, { method: "POST" }), {
    success: "Cancelaste tu inscripción. El cupo se liberó.",
    onSuccess: () => setOpen(false),
  });
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)} className="text-danger">Cancelar mi inscripción</Button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={() => cancel.run()}
        loading={cancel.pending}
        tone="danger"
        title="¿Cancelar tu inscripción?"
        confirmLabel="Sí, cancelar"
        description={
          paid
            ? "Liberarás tu cupo para otro jugador. La devolución del pago se coordina directamente con el organizador."
            : "Liberarás tu cupo para otro jugador. Esta acción no se puede deshacer."
        }
      />
    </>
  );
}
