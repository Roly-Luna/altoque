"use client";

import { useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";

const EVENT = "altoque:toast";

/** Aviso corto de que algo salió bien (heurística 1: que siempre se vea qué pasó). */
export function toast(message: string) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: message }));
}

export function Toaster() {
  const [shown, setShown] = useState<{ text: string; id: number } | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const onToast = (e: Event) => {
      clearTimeout(timer);
      setShown({ text: (e as CustomEvent<string>).detail, id: Date.now() });
      timer = setTimeout(() => setShown(null), 3500);
    };
    window.addEventListener(EVENT, onToast);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(EVENT, onToast);
    };
  }, []);
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex justify-center px-4 lg:bottom-8">
      {shown && (
        <p key={shown.id} className="flex animate-pop items-center gap-2 rounded-full bg-fg px-5 py-3 text-sm font-bold text-bg shadow-2xl">
          <CheckCircle2 className="size-5" aria-hidden /> {shown.text}
        </p>
      )}
    </div>
  );
}
