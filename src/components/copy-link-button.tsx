"use client";

import { useState } from "react";
import { Check, Link2 } from "lucide-react";
import { Button } from "./ui";

/** Copia un link (por defecto, el de la página actual). */
export function CopyLinkButton({ url, label = "Copiar link" }: { url?: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(url ?? window.location.href);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {
          /* sin permiso de portapapeles */
        }
      }}
    >
      {copied ? <Check className="size-4" aria-hidden /> : <Link2 className="size-4" aria-hidden />}
      {copied ? "Copiado" : label}
    </Button>
  );
}
