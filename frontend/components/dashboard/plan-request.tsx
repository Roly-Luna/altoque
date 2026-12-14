"use client";

import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api-client";

export function PlanRequestButton({ planCode, label, disabled }: { planCode: "EVENT_SINGLE" | "PRO_MONTHLY"; label: string; disabled?: boolean }) {
  const request = useAction(() => api("/api/organizer/orders", { json: { planCode } }), { success: "Solicitud registrada. No se realizó ningún cobro." });
  return <Button variant="outline" disabled={disabled} loading={request.pending} onClick={() => request.run()}>{label}</Button>;
}

export function CancelOrderButton({ orderId }: { orderId: string }) {
  const cancel = useAction(() => api(`/api/organizer/orders/${orderId}/cancel`, { method: "POST" }), { success: "Solicitud anulada." });
  return <Button size="sm" variant="ghost" loading={cancel.pending} onClick={() => cancel.run()}>Anular</Button>;
}
