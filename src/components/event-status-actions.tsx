"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { Ban, Lock, LockOpen, Trash2 } from "lucide-react";
import { ConfirmDialog, type ConfirmStep } from "./dialog";
import { ActionBody, actionClasses } from "./ui";

type Action = "close" | "reopen" | "cancel" | "delete";

const STEPS: Record<Action, (name: string) => ConfirmStep[]> = {
  close: () => [{ title: "Cerrar pagos", body: "Nadie más podrá pagar un cupo. Puedes reabrirlos antes de que empiece.", confirm: "Cerrar pagos" }],
  reopen: () => [{ title: "Reabrir pagos", body: "El versus volverá a aparecer en «Versus» y a recibir pagos.", confirm: "Reabrir pagos" }],
  cancel: (name) => [
    {
      title: "¿Cancelar el versus?",
      body: `«${name}» dejará de recibir pagos y los jugadores verán que fue cancelado. Los pagos registrados se conservan: coordina con quienes ya pagaron.`,
      confirm: "Sí, quiero cancelarlo",
    },
    { title: "¿Confirmas la cancelación?", body: `Un versus cancelado no se puede volver a abrir. ¿Cancelar «${name}» definitivamente?`, confirm: "Cancelar definitivamente" },
  ],
  delete: (name) => [
    { title: "¿Eliminar el versus?", body: `Se borrará «${name}» con su foto y sus jugadores anotados, y su link dejará de funcionar. En «Eliminados» solo quedará su nombre, lugar y fecha.`, confirm: "Sí, quiero eliminarlo" },
    { title: "¿Confirmas la eliminación?", body: `Esto no se puede deshacer. ¿Eliminar «${name}» definitivamente?`, confirm: "Eliminar definitivamente" },
  ],
};

export function EventStatusActions({
  eventId,
  name,
  status,
  started,
  finished,
  hasPayments,
}: {
  eventId: string;
  name: string;
  status: "OPEN" | "CLOSED" | "CANCELED";
  started: boolean;
  finished: boolean;
  hasPayments: boolean;
}) {
  const router = useRouter();
  const [asking, setAsking] = useState<Action | null>(null);
  const live = status !== "CANCELED" && !finished;

  async function run(action: Action) {
    if (action === "delete") {
      await api(`/api/panel/events/${eventId}`, { method: "DELETE" });
      router.replace("/panel");
    } else {
      await api(`/api/panel/events/${eventId}/status`, { json: { action } });
      setAsking(null);
    }
    router.refresh();
  }

  return (
    <>
      {live && status === "OPEN" && (
        <button type="button" className={actionClasses()} onClick={() => setAsking("close")}>
          <ActionBody icon={Lock} tone="sun" label="Cerrar pagos" help="Nadie más se inscribe" />
        </button>
      )}
      {live && status === "CLOSED" && !started && (
        <button type="button" className={actionClasses()} onClick={() => setAsking("reopen")}>
          <ActionBody icon={LockOpen} label="Reabrir pagos" help="Vuelve a recibir jugadores" />
        </button>
      )}
      {live && !started && hasPayments && (
        <button type="button" className={actionClasses(true)} onClick={() => setAsking("cancel")}>
          <ActionBody icon={Ban} tone="bad" label="Cancelar versus" help="El partido ya no se juega" />
        </button>
      )}
      {!hasPayments && (
        <button type="button" className={actionClasses(true)} onClick={() => setAsking("delete")}>
          <ActionBody icon={Trash2} tone="bad" label="Eliminar" help="Borra este versus" />
        </button>
      )}
      {asking && (
        <ConfirmDialog
          steps={STEPS[asking](name)}
          danger={asking === "cancel" || asking === "delete"}
          onConfirm={() => run(asking)}
          onClose={() => setAsking(null)}
        />
      )}
    </>
  );
}
