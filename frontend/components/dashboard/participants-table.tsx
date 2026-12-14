"use client";

import { useMemo, useState } from "react";
import { Search, UserMinus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PaymentBadge, RegistrationBadge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/field";
import { TeamSwatch } from "@/components/events/event-results";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api-client";
import { formatDateTime } from "@shared/format";
import { positionLabel } from "@shared/labels";

export interface ParticipantRow {
  id: string;
  status: string;
  reservedAt: Date | string;
  expiresAt: Date | string | null;
  name: string;
  email: string;
  phone: string | null;
  position: string | null;
  paymentStatus: string | null;
  team: { name: string; color: string } | null;
}

export function ParticipantsTable({ rows, editable }: { rows: ParticipantRow[]; editable: boolean }) {
  const [query, setQuery] = useState("");
  const [showInactive, setShowInactive] = useState(false);
  const [target, setTarget] = useState<ParticipantRow | null>(null);
  const cancel = useAction((id: string) => api(`/api/organizer/participants/${id}/cancel`, { method: "POST" }), {
    success: "Inscripción cancelada. El cupo se liberó.",
    onSuccess: () => setTarget(null),
  });

  const active = (s: string) => ["RESERVED", "PENDING_VALIDATION", "CONFIRMED"].includes(s);
  const visible = useMemo(
    () =>
      rows
        .filter((r) => showInactive || active(r.status))
        .filter((r) => !query || `${r.name} ${r.email} ${r.phone ?? ""}`.toLowerCase().includes(query.toLowerCase())),
    [rows, query, showInactive],
  );
  const inactiveCount = rows.filter((r) => !active(r.status)).length;

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar jugador" className="h-9 pl-9" aria-label="Buscar jugador" />
        </div>
        {inactiveCount > 0 && (
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} className="size-4 accent-[var(--primary)]" />
            Mostrar canceladas y vencidas ({inactiveCount})
          </label>
        )}
      </div>
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full min-w-[46rem] text-sm">
          <thead className="bg-muted text-left text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="px-4 py-2.5 font-medium">Jugador</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Contacto</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Inscripción</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Pago</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Equipo</th>
              <th scope="col" className="px-4 py-2.5"><span className="sr-only">Acciones</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {visible.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">No hay participantes que coincidan.</td></tr>
            )}
            {visible.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3">
                  <p className="font-medium">{r.name}</p>
                  <p className="text-xs text-muted-foreground">{r.position ? positionLabel[r.position as keyof typeof positionLabel] : "—"} · desde {formatDateTime(r.reservedAt)}</p>
                </td>
                <td className="px-4 py-3 text-xs">
                  <p>{r.email}</p>
                  <p className="tabular text-muted-foreground">{r.phone ?? "Sin celular"}</p>
                </td>
                <td className="px-4 py-3">
                  <RegistrationBadge status={r.status} />
                  {r.status === "RESERVED" && r.expiresAt && <p className="mt-1 text-xs text-muted-foreground">Vence {formatDateTime(r.expiresAt)}</p>}
                </td>
                <td className="px-4 py-3">{r.paymentStatus ? <PaymentBadge status={r.paymentStatus} /> : <span className="text-xs text-muted-foreground">Sin comprobante</span>}</td>
                <td className="px-4 py-3">
                  {r.team ? <span className="flex items-center gap-2"><TeamSwatch color={r.team.color} />{r.team.name}</span> : <span className="text-xs text-muted-foreground">Sin equipo</span>}
                </td>
                <td className="px-4 py-3 text-right">
                  {editable && active(r.status) && (
                    <Button size="sm" variant="ghost" onClick={() => setTarget(r)} icon={<UserMinus className="size-4" />} aria-label={`Quitar a ${r.name}`}>
                      <span className="hidden xl:inline">Quitar</span>
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {target && (
        <ConfirmDialog
          open
          onClose={() => setTarget(null)}
          onConfirm={() => cancel.run(target.id)}
          loading={cancel.pending}
          tone="danger"
          title={`¿Quitar a ${target.name}?`}
          description="Su inscripción se cancelará y el cupo se ofrecerá al siguiente de la lista de espera. Si ya pagó, coordina la devolución y luego marca el pago como reembolsado."
          confirmLabel="Quitar del evento"
        />
      )}
    </div>
  );
}
