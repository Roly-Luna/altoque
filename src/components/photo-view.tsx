"use client";

import { useEffect, useState } from "react";
import { Maximize2, X, ZoomIn, ZoomOut } from "lucide-react";
import { cn } from "./ui";

/** Foto completa, sin recortar, sea cual sea su tamaño. Al tocarla se abre en grande. Si ya se borró, no ocupa espacio. */
export function PhotoView({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const [missing, setMissing] = useState<string | null>(null);
  if (missing === src) return null;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={`Ver en grande: ${alt}`} className={cn("group relative block w-full overflow-hidden bg-[#04331d]", className)}>
        {/* El fondo borroso llena los costados cuando la foto es vertical o muy ancha. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" aria-hidden className="absolute inset-0 size-full scale-110 object-cover opacity-50 blur-2xl" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} onError={() => setMissing(src)} className="relative mx-auto max-h-80 w-full object-contain sm:max-h-[26rem]" />
        <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-black/65 px-3 py-1.5 text-sm font-bold text-white transition group-hover:bg-black/80">
          <Maximize2 className="size-4" aria-hidden /> Ver en grande
        </span>
      </button>
      {open && <Lightbox src={src} alt={alt} onClose={() => setOpen(false)} />}
    </>
  );
}

function Lightbox({ src, alt, onClose }: { src: string; alt: string; onClose: () => void }) {
  const [zoomed, setZoomed] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);
  const button = "flex size-12 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur transition hover:bg-white/30";
  return (
    <div role="dialog" aria-modal="true" aria-label={alt} className="fixed inset-0 z-50 animate-fade bg-black/95 text-left">
      <div className={cn("size-full overflow-auto", !zoomed && "flex items-center justify-center")} onClick={(e) => e.target === e.currentTarget && onClose()}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} onClick={() => setZoomed((z) => !z)} className={zoomed ? "w-[220%] max-w-none cursor-zoom-out" : "max-h-full max-w-full cursor-zoom-in object-contain"} />
      </div>
      <div className="absolute right-3 top-3 flex gap-2">
        <button type="button" onClick={() => setZoomed((z) => !z)} aria-label={zoomed ? "Alejar" : "Acercar"} className={button}>
          {zoomed ? <ZoomOut className="size-6" /> : <ZoomIn className="size-6" />}
        </button>
        <button type="button" onClick={onClose} aria-label="Cerrar" autoFocus className={button}>
          <X className="size-6" />
        </button>
      </div>
    </div>
  );
}
