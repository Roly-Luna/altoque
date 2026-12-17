"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { QrCode } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { compressImage } from "@/lib/receipt-image";
import { toast } from "./toast";
import { Alert, Button } from "./ui";

/** QR de Yape/Plin (opcional), del organizador o de la empresa. Se guarda comprimido (≤ 300 KB). */
export function QrUploader({ endpoint, src, hint }: { endpoint: string; src: string | null; hint: string }) {
  const hasQr = !!src;
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.set("file", await compressImage(file, 800, 0.85), "qr.jpg");
      await api(endpoint, { form });
      toast("QR guardado");
      router.refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "No se pudo subir el QR.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    await api(endpoint, { method: "DELETE" }).catch(() => null);
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="surface space-y-4 p-5 sm:p-6">
      <div className="flex items-center gap-3">
        {hasQr ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="Tu QR" className="size-24 rounded-2xl border bg-white object-contain p-1" />
        ) : (
          <span className="flex size-24 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-ok">
            <QrCode className="size-9" aria-hidden />
          </span>
        )}
        <div className="text-sm">
          <p className="font-display text-lg font-bold">QR de cobro (opcional)</p>
          <p className="text-muted-fg">{hint}</p>
        </div>
      </div>
      {error && <Alert tone="bad">{error}</Alert>}
      <div className="flex gap-2">
        <label className="inline-flex h-9 cursor-pointer items-center rounded-full border border-border-strong px-4 text-sm font-bold transition hover:border-primary hover:bg-primary-soft has-focus-visible:outline-3 has-focus-visible:outline-primary">
          {busy ? "Subiendo…" : hasQr ? "Cambiar QR" : "Subir QR"}
          <input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => upload(e.target.files?.[0])} />
        </label>
        {hasQr && (
          <Button variant="ghost" size="sm" onClick={remove} disabled={busy}>
            Quitar
          </Button>
        )}
      </div>
    </div>
  );
}
