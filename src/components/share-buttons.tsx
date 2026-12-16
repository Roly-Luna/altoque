"use client";

import { MessageCircle } from "lucide-react";
import { buttonClasses } from "./ui";
import { CopyLinkButton } from "./copy-link-button";

export function ShareButtons({ url, text }: { url: string; text: string }) {
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-muted p-3 sm:flex-row sm:items-center">
      <p className="min-w-0 flex-1 truncate font-mono text-sm" title={url}>
        {url.replace(/^https?:\/\//, "")}
      </p>
      <div className="flex gap-2">
        <a
          href={`https://wa.me/?text=${encodeURIComponent(text)}`}
          target="_blank"
          rel="noreferrer"
          className={buttonClasses("primary", "sm", "bg-[#1f9d55] hover:bg-[#1a8a4a]")}
        >
          <MessageCircle className="size-4" aria-hidden /> WhatsApp
        </a>
        <CopyLinkButton url={url} />
      </div>
    </div>
  );
}
