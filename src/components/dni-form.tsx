"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { IdCard, ShieldCheck } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { dniSchema } from "@/lib/validators";
import { toast } from "./toast";
import { Alert, Button, Field, IconTile, Input } from "./ui";

interface Found {
  dni: string;
  name: string | null;
  token: string;
}

/** Registro del DNI de la organizadora: escribe, ve el nombre del titular y confirma. */
export function DniForm() {
  const router = useRouter();
  const [dni, setDni] = useState("");
  const [found, setFound] = useState<Found | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function lookup(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const parsed = dniSchema.safeParse({ dni });
    if (!parsed.success) return setError(parsed.error.issues[0]!.message);
    setBusy(true);
    try {
      setFound(await api<Found>("/api/panel/dni", { method: "POST", json: { dni: parsed.data.dni } }));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "No se pudo verificar. Inténtalo de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  async function confirm() {
    if (!found) return;
    setBusy(true);
    setError(null);
    try {
      await api("/api/panel/dni", { method: "POST", json: { token: found.token } });
      toast("DNI registrado");
      router.refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "No se pudo guardar.");
      setBusy(false);
    }
  }

  return (
    <section className="surface mx-auto max-w-md space-y-5 p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <IconTile icon={IdCard} />
        <div>
          <h1 className="text-xl font-bold">Registra tu DNI</h1>
          <p className="mt-1 text-sm text-muted-fg">Una cuenta por persona: así los jugadores saben quién cobra. No lo mostramos en tus eventos.</p>
        </div>
      </div>
      {!found ? (
        <form onSubmit={lookup} noValidate className="space-y-4">
          <Field label="Número de DNI" htmlFor="dni" error={error ?? undefined}>
            <Input
              id="dni"
              inputMode="numeric"
              autoComplete="off"
              maxLength={8}
              placeholder="8 dígitos"
              value={dni}
              onChange={(e) => setDni(e.target.value.replace(/\D/g, ""))}
            />
          </Field>
          <Button type="submit" size="lg" className="w-full" loading={busy}>
            Continuar
          </Button>
        </form>
      ) : (
        <div className="space-y-4">
          <div className="rounded-xl border bg-muted p-4">
            <p className="text-sm text-muted-fg">DNI {found.dni}</p>
            {found.name ? (
              <p className="mt-1 text-lg font-bold">{found.name}</p>
            ) : (
              <p className="mt-1 text-sm">No pudimos mostrar el nombre ahora. Igual puedes registrarlo; lo revisaremos.</p>
            )}
          </div>
          <p className="flex items-start gap-2 text-sm text-muted-fg">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
            {found.name ? "¿Eres tú? Luego no se puede cambiar." : "Revisa que el número sea correcto: luego no se puede cambiar."}
          </p>
          {error && <Alert tone="bad">{error}</Alert>}
          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" onClick={() => setFound(null)} disabled={busy}>
              {found.name ? "No soy yo" : "Corregir"}
            </Button>
            <Button onClick={confirm} loading={busy}>
              {found.name ? "Sí, soy yo" : "Registrar"}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
