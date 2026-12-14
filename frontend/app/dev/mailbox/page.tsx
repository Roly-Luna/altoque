import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/layout/site-header";
import { Alert, EmptyState, PageHeader } from "@/components/ui/feedback";
import { env } from "@backend/config/env";
import { prisma } from "@backend/services/prisma";
import { formatDateTime } from "@shared/format";

export const metadata: Metadata = { title: "Bandeja de correo local", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Solo entorno local (ENABLE_DEV_MAILBOX=true): muestra los correos que se habrían enviado. */
export default async function DevMailboxPage() {
  if (!env().ENABLE_DEV_MAILBOX || env().MAIL_DRIVER !== "local") notFound();
  const messages = await prisma.mailMessage.findMany({ orderBy: { createdAt: "desc" }, take: 20 });
  const linkify = (text: string) =>
    text.split(/(https?:\/\/\S+)/g).map((part, i) =>
      /^https?:\/\//.test(part) ? <a key={i} href={part} className="break-all font-medium text-chart-1 underline">{part}</a> : part,
    );
  return (
    <div className="min-h-dvh">
      <SiteHeader />
      <main id="contenido" className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6">
        <PageHeader title="Bandeja de correo local" description="Correos generados por la app en este entorno. No se envía nada a internet." />
        <Alert tone="warning" title="Solo para desarrollo">Desactiva esta página en producción con ENABLE_DEV_MAILBOX=false y configura un proveedor de correo real.</Alert>
        {messages.length === 0 ? (
          <EmptyState title="Sin correos" description="Solicita una recuperación de contraseña para ver un mensaje aquí." />
        ) : (
          <ul className="space-y-4">
            {messages.map((m) => (
              <li key={m.id} className="rounded-lg border border-border">
                <div className="border-b border-border px-4 py-3 text-sm">
                  <p className="font-medium">{m.subject}</p>
                  <p className="text-xs text-muted-foreground">Para: {m.to} · {formatDateTime(m.createdAt)}</p>
                </div>
                <pre className="whitespace-pre-wrap px-4 py-3 font-sans text-sm leading-relaxed">{linkify(m.body)}</pre>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
