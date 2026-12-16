"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { Button } from "./ui";

type Action = "close" | "reopen" | "cancel";

const CONFIRM: Record<Action, string> = {
  close: "¿Cerrar los pagos? Nadie más podrá pagar un cupo.",
  reopen: "¿Volver a abrir los pagos?",
  cancel: "¿Cancelar el evento? No se puede deshacer. Recuerda coordinar con quienes ya pagaron.",
};

export function EventStatusActions({ eventId, status, started }: { eventId: string; status: "OPEN" | "CLOSED" | "CANCELED"; started: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<Action | null>(null);
  if (status === "CANCELED") return null;

  async function run(action: Action) {
    if (!window.confirm(CONFIRM[action])) return;
    setBusy(action);
    try {
      await api(`/api/panel/events/${eventId}/status`, { json: { action } });
      router.refresh();
    } catch (error) {
      window.alert(error instanceof ApiError ? error.message : "No se pudo actualizar.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      {status === "OPEN" ? (
        <Button variant="outline" size="sm" loading={busy === "close"} onClick={() => run("close")}>
          Cerrar pagos
        </Button>
      ) : (
        !started && (
          <Button variant="outline" size="sm" loading={busy === "reopen"} onClick={() => run("reopen")}>
            Reabrir pagos
          </Button>
        )
      )}
      {!started && (
        <Button variant="danger" size="sm" loading={busy === "cancel"} onClick={() => run("cancel")}>
          Cancelar evento
        </Button>
      )}
    </>
  );
}
