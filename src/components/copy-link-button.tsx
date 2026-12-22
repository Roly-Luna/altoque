"use client";

import { useState } from "react";
import { Check, Link2, type LucideIcon } from "lucide-react";
import { trackAction } from "./metrics-beacon";
import { Button } from "./ui";

/** Copia un texto o link (por defecto, el de la página actual). */
export function CopyLinkButton({ url, label = "Copiar link", icon: Icon = Link2, className }: { url?: string; label?: string; icon?: LucideIcon; className?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="outline"
      size="sm"
      className={className}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(url ?? window.location.href);
          if (!url || /^https?:/.test(url)) trackAction("copiar_link");
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {
          /* sin permiso de portapapeles */
        }
      }}
    >
      {copied ? <Check className="size-4" aria-hidden /> : <Icon className="size-4" aria-hidden />}
      {copied ? "Copiado" : label}
    </Button>
  );
}
