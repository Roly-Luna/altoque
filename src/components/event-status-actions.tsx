"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { Lock, LockOpen, Trash2 } from "lucide-react";
import { ConfirmDialog, type ConfirmStep } from "./dialog";
import { ActionBody, actionClasses } from "./ui";

type Action = "close" | "reopen" | "delete";

const STEPS: Record<Action, (name: string, hasPayments: boolean) => ConfirmStep[]> = {
  close: () => [{ title: "Cerrar pagos", body: "Nadie más podrá pagar un cupo. Puedes reabrirlos antes de que empiece.", confirm: "Cerrar pagos" }],
  reopen: () => [{ title: "Reabrir pagos", body: "El versus volverá a aparecer en «Versus» y a recibir pagos.", confirm: "Reabrir pagos" }],
  delete: (name, hasPayments) => [
    { title: "¿Eliminar el versus?", body: hasPayments
        ? `Se borrará «${name}» con sus jugadores, pagos y capturas, y su link dejará de funcionar. Ese dinero ya no saldrá en Finanzas. Avisa antes a quienes ya pagaron.`
        : `Se borrará «${name}» con todo lo que tiene y su link dejará de funcionar.`, confirm: "Sí, quiero eliminarlo" },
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
  status: "OPEN" | "CLOSED";
  started: boolean;
  finished: boolean;
  hasPayments: boolean;
}) {
  const router = useRouter();
  const [asking, setAsking] = useState<Action | null>(null);
  const live = !finished;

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
      <button type="button" className={actionClasses(true)} onClick={() => setAsking("delete")}>
        <ActionBody icon={Trash2} tone="bad" label="Eliminar" help="Borra este versus" />
      </button>
      {asking && (
        <ConfirmDialog
          steps={STEPS[asking](name, hasPayments)}
          danger={asking === "delete"}
          onConfirm={() => run(asking)}
          onClose={() => setAsking(null)}
        />
      )}
    </>
  );
}
