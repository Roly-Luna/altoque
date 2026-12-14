import type { Metadata } from "next";
import { Alert, Panel, Section, Stat } from "@/components/ui/feedback";
import { PaymentBadge, RegistrationBadge } from "@/components/ui/badge";
import { ExportPanel } from "@/components/dashboard/export-panel";
import { requireOrganizer } from "@/lib/auth";
import { loadOwnedEvent } from "../load";
import { buildEventReport, listEventExports } from "@backend/modules/reports/report.service";
import { formatMoney } from "@shared/format";
import { paymentStatusLabel, registrationStatusLabel } from "@shared/labels";

export const metadata: Metadata = { title: "Reportes" };
export const dynamic = "force-dynamic";

export default async function ReportsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { org } = await requireOrganizer(`/dashboard/events/${id}/reports`);
  await loadOwnedEvent(org, id);
  const [report, exports] = await Promise.all([buildEventReport(org, id), listEventExports(org, id)]);
  const enabled = report.event.status !== "DRAFT";
  return (
    <div className="space-y-8">
      <Panel className="grid grid-cols-2 gap-px overflow-hidden bg-border md:grid-cols-4 [&>*]:bg-background">
        <Stat label="Inscripciones" value={report.participants.length} />
        <Stat label="Confirmados" value={report.registrationTotals.find((t) => t.status === "CONFIRMED")?.count ?? 0} />
        <Stat label="Ingresos registrados" value={formatMoney(report.revenueCents)} hint="Pagos aprobados" />
        <Stat label="Partidos" value={report.matches.length} hint={`${report.teams.length} equipos`} />
      </Panel>

      <div className="grid gap-8 lg:grid-cols-2">
        <Section title="Estados de inscripción">
          <ul className="divide-y divide-border rounded-lg border border-border text-sm">
            {report.registrationTotals.map((t) => (
              <li key={t.status} className="flex items-center justify-between px-4 py-2"><RegistrationBadge status={t.status} /><span className="tabular">{t.count}</span></li>
            ))}
          </ul>
        </Section>
        <Section title="Estados de pago">
          <ul className="divide-y divide-border rounded-lg border border-border text-sm">
            {report.paymentTotals.map((t) => (
              <li key={t.status} className="flex items-center justify-between px-4 py-2">
                <PaymentBadge status={t.status} />
                <span className="tabular">{t.count} · {formatMoney(t.amountCents)}</span>
              </li>
            ))}
          </ul>
        </Section>
      </div>

      <Section title="Exportar" description="CSV para Excel o PDF para compartir. Los archivos se conservan 7 días.">
        {!enabled && <Alert tone="info" title="Publica el evento para generar reportes." />}
        <ExportPanel
          eventId={id}
          enabled={enabled}
          exports={exports.map((x) => ({ id: x.id, format: x.format, fileName: x.fileName, sizeBytes: x.sizeBytes, createdAt: x.createdAt, expiresAt: x.expiresAt, createdBy: x.createdBy.fullName }))}
        />
        <p className="text-xs text-muted-foreground">
          Incluye: {registrationStatusLabel.CONFIRMED.toLowerCase()}s y demás estados, {paymentStatusLabel.APPROVED.toLowerCase()}s/pendientes, ingresos, equipos y resultados.
        </p>
      </Section>
    </div>
  );
}
