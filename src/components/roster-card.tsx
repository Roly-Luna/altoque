"use client";

import { CheckCircle2, Clock, Copy, MessageCircle, Users } from "lucide-react";
import { whatsappLink, type RosterEntry } from "@/lib/share-text";
import { buttonClasses, cn } from "./ui";
import { CopyLinkButton } from "./copy-link-button";

/** Lista de jugadores del partido (solo quien organiza) y botón para mandarla al grupo. */
export function RosterCard({ entries, capacity, text }: { entries: RosterEntry[]; capacity: number; text: string }) {
  const paid = entries.filter((e) => e.paid).length;
  const free = Math.max(0, capacity - entries.length);
  const blanks = capacity <= 30 ? free : 0;
  return (
    <section className="surface space-y-4 p-5" aria-labelledby="roster-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="roster-title" className="flex items-center gap-2 text-lg font-bold">
            <Users className="size-5" aria-hidden /> Lista de jugadores
          </h2>
          <p className="text-sm text-muted-fg">
            {paid} {paid === 1 ? "pagó" : "pagaron"}
            {entries.length > paid && ` · ${entries.length - paid} por confirmar`} · {free} {free === 1 ? "cupo libre" : "cupos libres"}
          </p>
        </div>
        <p className="font-display text-2xl font-extrabold tabular">
          {entries.length}/{capacity}
        </p>
      </div>

      <ol className="grid gap-1.5 sm:grid-cols-2">
        {entries.map((e, i) => (
          <li key={i} className={cn("flex min-w-0 items-center gap-2 rounded-xl px-3 py-2 text-sm", e.paid ? "bg-primary-soft" : "bg-warn-soft")}>
            <span className="w-5 shrink-0 text-right font-bold tabular text-muted-fg">{i + 1}.</span>
            <span className="min-w-0 flex-1 truncate font-semibold">
              {e.name}
              {e.by && <span className="font-normal text-muted-fg"> · inv. {e.by}</span>}
            </span>
            {e.paid ? (
              <CheckCircle2 className="size-4 shrink-0 text-ok" aria-label="Pagó" />
            ) : (
              <Clock className="size-4 shrink-0 text-warn" aria-label="Por confirmar" />
            )}
          </li>
        ))}
        {Array.from({ length: blanks }, (_, i) => (
          <li key={`free-${i}`} className="flex items-center gap-2 rounded-xl border border-dashed px-3 py-2 text-sm text-muted-fg">
            <span className="w-5 shrink-0 text-right font-bold tabular">{entries.length + i + 1}.</span> Libre
          </li>
        ))}
      </ol>

      <div className="flex flex-wrap gap-2">
        <a href={whatsappLink(text)} target="_blank" rel="noreferrer" className={buttonClasses("primary", "sm", "bg-[#0b5d3b] text-white hover:bg-[#0e7049]")}>
          <MessageCircle className="size-4" aria-hidden /> Enviar lista por WhatsApp
        </a>
        <CopyLinkButton url={text} label="Copiar lista" icon={Copy} />
      </div>
    </section>
  );
}
