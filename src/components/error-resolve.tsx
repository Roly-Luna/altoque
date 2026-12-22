"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, RotateCcw } from "lucide-react";
import { api } from "@/lib/api";
import { toast } from "./toast";
import { Button } from "./ui";

/** Marca un error como resuelto o lo vuelve a dejar pendiente. */
export function ErrorResolve({ id, resolved }: { id: string; resolved: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await api(`/api/admin/errores/${id}`, { method: "PATCH", json: { resolved: !resolved } });
      toast(resolved ? "Vuelve a estar pendiente" : "Marcado como resuelto");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="shrink-0">
      <Button size="sm" variant={resolved ? "ghost" : "outline"} loading={busy} onClick={save}>
        {!busy && (resolved ? <RotateCcw className="size-4" aria-hidden /> : <Check className="size-4" aria-hidden />)}
        {resolved ? "Reabrir" : "Marcar resuelto"}
      </Button>
      {error && (
        <p role="alert" className="mt-1 text-sm text-bad">
          {error}
        </p>
      )}
    </div>
  );
}
