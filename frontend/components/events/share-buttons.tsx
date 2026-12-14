"use client";

import { useState } from "react";
import { Check, Link2, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatLongDate, formatMoney, formatTimeRange } from "@shared/format";

interface ShareProps {
  slug: string;
  name: string;
  startsAt: Date | string;
  endsAt: Date | string;
  venue: string;
  district?: string | null;
  priceCents: number;
  available: number;
  compact?: boolean;
}

/** Prepara un mensaje de convocatoria y abre WhatsApp con el enlace público. */
export function ShareButtons(props: ShareProps) {
  const [copied, setCopied] = useState(false);

  const url = () => `${window.location.origin}/events/${props.slug}`;

  function message() {
    const lines = [
      `⚽ *${props.name}*`,
      `📅 ${formatLongDate(props.startsAt)} · ${formatTimeRange(props.startsAt, props.endsAt)}`,
      `📍 ${props.venue}${props.district ? `, ${props.district}` : ""}`,
      `💵 ${props.priceCents === 0 ? "Gratis" : `${formatMoney(props.priceCents)} por jugador`}`,
      props.available > 0 ? `🟢 Quedan ${props.available} cupos` : "🟡 Cupos llenos: únete a la lista de espera",
      "",
      `Inscríbete aquí: ${url()}`,
    ];
    return lines.join("\n");
  }

  function shareWhatsApp() {
    window.open(`https://wa.me/?text=${encodeURIComponent(message())}`, "_blank", "noopener,noreferrer");
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copia el enlace del evento:", url());
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="secondary" size={props.compact ? "sm" : "md"} onClick={shareWhatsApp} icon={<MessageCircle className="size-4" />}>
        Compartir por WhatsApp
      </Button>
      <Button variant="outline" size={props.compact ? "sm" : "md"} onClick={copyLink} icon={copied ? <Check className="size-4" /> : <Link2 className="size-4" />}>
        {copied ? "Enlace copiado" : "Copiar enlace"}
      </Button>
    </div>
  );
}
