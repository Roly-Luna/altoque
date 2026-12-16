"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { QrCode } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { compressImage } from "@/lib/receipt-image";
import { Alert, Button } from "./ui";

/** QR de Yape/Plin (opcional). Se guarda comprimido (≤ 300 KB) y se sirve con caché de CDN. */
export function QrUploader({ organizerId, hasQr }: { organizerId: string; hasQr: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  async function upload(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.set("file", await compressImage(file, 800, 0.85), "qr.jpg");
      await api("/api/panel/profile/qr", { form });
      setVersion((v) => v + 1);
      router.refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "No se pudo subir el QR.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    await api("/api/panel/profile/qr", { method: "DELETE" }).catch(() => null);
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="space-y-3 rounded-xl border p-4">
      <div className="flex items-center gap-3">
        {hasQr ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/qr/${organizerId}?v=${version}`} alt="Tu QR" className="size-20 rounded-lg bg-white object-contain p-1" />
        ) : (
          <span className="flex size-20 items-center justify-center rounded-lg bg-muted">
            <QrCode className="size-8 text-muted-fg" aria-hidden />
          </span>
        )}
        <div className="text-sm">
          <p className="font-medium">QR de cobro (opcional)</p>
          <p className="text-muted-fg">Los jugadores lo escanean desde otro celular para pagarte más rápido.</p>
        </div>
      </div>
      {error && <Alert tone="bad">{error}</Alert>}
      <div className="flex gap-2">
        <label className="inline-flex h-8 cursor-pointer items-center rounded-lg border border-border-strong px-3 text-sm font-semibold hover:bg-muted">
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
