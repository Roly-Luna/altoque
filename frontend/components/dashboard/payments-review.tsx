"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Eye, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PaymentBadge, RegistrationBadge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { Alert } from "@/components/ui/feedback";
import { Field, Textarea } from "@/components/ui/field";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api-client";
import { formatDateTime, formatMoney } from "@shared/format";
import { paymentMethodLabel } from "@shared/labels";

export interface PaymentRow {
  id: string;
  status: string;
  amountCents: number;
  methodType: "YAPE" | "PLIN" | null;
  operationNumber: string | null;
  submittedAt: Date | string;
  reviewedAt: Date | string | null;
  reviewedBy: string | null;
  rejectionReason: string | null;
  event: { id: string; name: string };
  participant: { status: string; name: string; email: string; phone: string | null };
  receipts: { id: string; mimeType: string; purgedAt: Date | string | null }[];
}

type Decision = "approve" | "reject" | "refund";

export function PaymentsReview({ rows, showEvent }: { rows: PaymentRow[]; showEvent: boolean }) {
  const [selected, setSelected] = useState<PaymentRow | null>(null);
  const [decision, setDecision] = useState<Decision | null>(null);
  const [reason, setReason] = useState("");

  const review = useAction(
    (id: string, d: Decision, r: string) => api(`/api/organizer/payments/${id}/review`, { json: { decision: d, reason: r || undefined } }),
    {
      success: () => (decision === "approve" ? "Pago aprobado: inscripción confirmada." : decision === "reject" ? "Pago rechazado. El jugador puede enviar otro comprobante." : "Pago marcado como reembolsado."),
      onSuccess: () => close(),
    },
  );

  function open(row: PaymentRow) {
    setSelected(row);
    setDecision(null);
    setReason("");
  }
  function close() {
    setSelected(null);
    setDecision(null);
    setReason("");
  }

  const receipt = selected?.receipts.find((r) => !r.purgedAt);

  return (
    <>
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full min-w-[48rem] text-sm">
          <thead className="bg-muted text-left text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="px-4 py-2.5 font-medium">Jugador</th>
              {showEvent && <th scope="col" className="px-4 py-2.5 font-medium">Evento</th>}
              <th scope="col" className="px-4 py-2.5 font-medium">Método</th>
              <th scope="col" className="px-4 py-2.5 text-right font-medium">Monto</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Enviado</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Estado</th>
              <th scope="col" className="px-4 py-2.5"><span className="sr-only">Acciones</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((p) => (
              <tr key={p.id} className={p.status === "PENDING" ? "bg-warning-soft/40" : undefined}>
                <td className="px-4 py-3">
                  <p className="font-medium">{p.participant.name}</p>
                  <p className="tabular text-xs text-muted-foreground">{p.participant.phone ?? p.participant.email}</p>
                </td>
                {showEvent && (
                  <td className="px-4 py-3"><Link href={`/dashboard/events/${p.event.id}/payments`} className="hover:underline">{p.event.name}</Link></td>
                )}
                <td className="px-4 py-3">
                  {p.methodType ? paymentMethodLabel[p.methodType] : "—"}
                  {p.operationNumber && <p className="tabular text-xs text-muted-foreground">Op. {p.operationNumber}</p>}
                </td>
                <td className="tabular px-4 py-3 text-right font-medium">{formatMoney(p.amountCents)}</td>
                <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">{formatDateTime(p.submittedAt)}</td>
                <td className="px-4 py-3"><PaymentBadge status={p.status} /></td>
                <td className="px-4 py-3 text-right">
                  <Button size="sm" variant={p.status === "PENDING" ? "primary" : "outline"} onClick={() => open(p)} icon={<Eye className="size-4" />}>
                    {p.status === "PENDING" ? "Revisar" : "Ver"}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selected && (
        <Dialog
          open
          onClose={close}
          size="lg"
          title={`Pago de ${selected.participant.name}`}
          description={`${selected.event.name} · ${formatMoney(selected.amountCents)}`}
          footer={
            decision ? (
              <>
                <Button variant="outline" onClick={() => setDecision(null)} disabled={review.pending}>Volver</Button>
                <Button
                  variant={decision === "approve" ? "primary" : "danger"}
                  loading={review.pending}
                  disabled={decision === "reject" && reason.trim().length === 0}
                  onClick={() => review.run(selected.id, decision, reason)}
                >
                  {decision === "approve" ? "Confirmar aprobación" : decision === "reject" ? "Confirmar rechazo" : "Confirmar reembolso"}
                </Button>
              </>
            ) : (
              <>
                {["APPROVED", "PENDING"].includes(selected.status) && (selected.status === "APPROVED" || selected.participant.status === "CANCELED") && (
                  <Button variant="ghost" onClick={() => setDecision("refund")} icon={<RotateCcw className="size-4" />}>Marcar reembolsado</Button>
                )}
                {selected.status === "PENDING" && (
                  <>
                    <Button variant="outline" className="text-danger" onClick={() => setDecision("reject")} icon={<X className="size-4" />}>Rechazar</Button>
                    {selected.participant.status === "PENDING_VALIDATION" && (
                      <Button onClick={() => setDecision("approve")} icon={<Check className="size-4" />}>Aprobar</Button>
                    )}
                  </>
                )}
                {selected.status !== "PENDING" && selected.status !== "APPROVED" && <Button variant="outline" onClick={close}>Cerrar</Button>}
              </>
            )
          }
        >
          <div className="grid gap-5 md:grid-cols-[1fr_1fr]">
            <div className="flex min-h-48 items-center justify-center overflow-hidden rounded-md border border-border bg-muted">
              {receipt ? (
                receipt.mimeType === "application/pdf" ? (
                  <a href={`/api/receipts/${receipt.id}`} target="_blank" rel="noreferrer" className="p-6 text-sm font-medium underline">Abrir comprobante PDF</a>
                ) : (
                  <a href={`/api/receipts/${receipt.id}`} target="_blank" rel="noreferrer" title="Abrir en tamaño completo">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/api/receipts/${receipt.id}`} alt="Comprobante de pago" className="max-h-96 w-full object-contain" />
                  </a>
                )
              ) : (
                <p className="p-6 text-center text-sm text-muted-foreground">El archivo del comprobante ya no está disponible (política de retención).</p>
              )}
            </div>
            <div className="space-y-4 text-sm">
              <dl className="space-y-2">
                <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Estado del pago</dt><dd><PaymentBadge status={selected.status} /></dd></div>
                <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Inscripción</dt><dd><RegistrationBadge status={selected.participant.status} /></dd></div>
                <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Método</dt><dd>{selected.methodType ? paymentMethodLabel[selected.methodType] : "—"}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-muted-foreground">N.º de operación</dt><dd className="tabular">{selected.operationNumber ?? "No indicado"}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Enviado</dt><dd>{formatDateTime(selected.submittedAt)}</dd></div>
                {selected.reviewedAt && (
                  <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Revisado</dt><dd>{formatDateTime(selected.reviewedAt)}{selected.reviewedBy ? ` · ${selected.reviewedBy}` : ""}</dd></div>
                )}
                {selected.rejectionReason && <div><dt className="text-muted-foreground">Motivo</dt><dd>{selected.rejectionReason}</dd></div>}
              </dl>
              {selected.status === "PENDING" && !decision && (
                <Alert tone="warning" title="Verifica antes de aprobar">
                  Una captura o número de operación no garantiza que el dinero llegó. Confirma en tu app de Yape o Plin que recibiste {formatMoney(selected.amountCents)}.
                </Alert>
              )}
              {selected.status === "PENDING" && selected.participant.status === "CANCELED" && (
                <Alert tone="info" title="El jugador canceló su inscripción">Rechaza el pago, o márcalo como reembolsado si ya le devolviste el dinero.</Alert>
              )}
              {decision === "reject" && (
                <Field label="Motivo del rechazo" htmlFor="reason" hint="El jugador lo verá para corregir su comprobante.">
                  <Textarea id="reason" rows={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ej.: El monto no coincide con el precio del evento." />
                </Field>
              )}
              {decision === "refund" && (
                <Field label="Nota (opcional)" htmlFor="reason" hint="Ej.: Devuelto por Yape el 12/12.">
                  <Textarea id="reason" rows={2} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
                </Field>
              )}
              {decision === "approve" && <Alert tone="success" title="La inscripción quedará confirmada." />}
            </div>
          </div>
        </Dialog>
      )}
    </>
  );
}
