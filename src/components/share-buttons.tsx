"use client";

import { MessageCircle } from "lucide-react";
import { buttonClasses } from "./ui";
import { CopyLinkButton } from "./copy-link-button";

export function ShareButtons({ url, text }: { url: string; text: string }) {
  return (
    <div className="space-y-3 rounded-3xl bg-lime p-5 text-lime-fg">
      <p className="font-display text-lg font-bold">Comparte el link con tu grupo</p>
      <p className="truncate rounded-xl bg-white/60 px-3 py-2 font-mono text-sm" title={url}>
        {url.replace(/^https?:\/\//, "")}
      </p>
      <div className="flex flex-wrap gap-2 [&>button]:border-lime-fg/40 [&>button]:bg-transparent [&>button]:text-lime-fg [&>button:hover]:bg-white/50">
        <a
          href={`https://wa.me/?text=${encodeURIComponent(text)}`}
          target="_blank"
          rel="noreferrer"
          className={buttonClasses("primary", "sm", "bg-[#0b5d3b] text-white hover:bg-[#0e7049]")}
        >
          <MessageCircle className="size-4" aria-hidden /> WhatsApp
        </a>
        <CopyLinkButton url={url} />
      </div>
    </div>
  );
}
