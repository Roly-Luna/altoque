"use client";

import { Copy, MessageCircle } from "lucide-react";
import { whatsappLink } from "@/lib/share-text";
import { buttonClasses } from "./ui";
import { CopyLinkButton } from "./copy-link-button";

export function ShareButtons({ url, text, title = "Comparte el link con tu grupo" }: { url: string; text: string; title?: string }) {
  return (
    <div className="space-y-3 rounded-3xl bg-lime p-5 text-lime-fg">
      <p className="font-display text-lg font-bold">{title}</p>
      <details className="group rounded-xl bg-white/60">
        <summary className="cursor-pointer list-none truncate px-3 py-2 font-mono text-sm" title={url}>
          {url.replace(/^https?:\/\//, "")}
          <span className="ml-2 font-sans text-xs font-semibold underline underline-offset-2 group-open:hidden">ver mensaje</span>
        </summary>
        <p className="whitespace-pre-wrap break-words border-t border-lime-fg/15 px-3 py-2 text-sm">{text}</p>
      </details>
      <div className="flex flex-wrap gap-2 [&>button]:border-lime-fg/40 [&>button]:bg-transparent [&>button]:text-lime-fg [&>button:hover]:bg-white/50">
        <a
          data-track="compartir"
          href={whatsappLink(text)}
          target="_blank"
          rel="noreferrer"
          className={buttonClasses("primary", "sm", "bg-[#0b5d3b] text-white hover:bg-[#0e7049]")}
        >
          <MessageCircle className="size-4" aria-hidden /> WhatsApp
        </a>
        <CopyLinkButton url={text} label="Copiar mensaje" icon={Copy} />
        <CopyLinkButton url={url} />
      </div>
    </div>
  );
}
