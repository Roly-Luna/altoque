"use client";

import { FileDown, FileSpreadsheet, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api-client";
import { formatDateTime } from "@shared/format";

interface ExportItem { id: string; format: string; fileName: string; sizeBytes: number; createdAt: Date | string; expiresAt: Date | string; createdBy: string }

export function ExportPanel({ eventId, exports, enabled }: { eventId: string; exports: ExportItem[]; enabled: boolean }) {
  const create = useAction((format: "CSV" | "PDF") => api<{ id: string }>(`/api/organizer/events/${eventId}/exports`, { json: { format } }), {
    success: "Reporte generado. Disponible por 7 días.",
    onSuccess: (r) => {
      // Descarga directa del archivo generado (Route Handler, no una página).
      const link = document.createElement("a");
      link.href = `/api/organizer/exports/${r.id}`;
      link.click();
    },
  });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button disabled={!enabled} loading={create.pending} onClick={() => create.run("CSV")} icon={<FileSpreadsheet className="size-4" />}>Exportar CSV</Button>
        <Button disabled={!enabled} variant="outline" loading={create.pending} onClick={() => create.run("PDF")} icon={<FileText className="size-4" />}>Exportar PDF</Button>
      </div>
      {exports.length > 0 ? (
        <ul className="divide-y divide-border rounded-lg border border-border text-sm">
          {exports.map((x) => (
            <li key={x.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="rounded bg-muted px-1.5 py-0.5 text-xs font-medium">{x.format}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate">{x.fileName}</span>
                <span className="text-xs text-muted-foreground">{formatDateTime(x.createdAt)} · {x.createdBy} · {(x.sizeBytes / 1024).toFixed(0)} KB · vence {formatDateTime(x.expiresAt)}</span>
              </span>
              <a href={`/api/organizer/exports/${x.id}`} className="inline-flex items-center gap-1 font-medium text-chart-1 hover:underline">
                <FileDown className="size-4" aria-hidden /> Descargar
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">Aún no generaste reportes de este evento.</p>
      )}
    </div>
  );
}
