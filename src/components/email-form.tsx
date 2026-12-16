"use client";

import { useState, type FormEvent } from "react";
import { api, ApiError } from "@/lib/api";
import { Alert, Button, Field, Input } from "./ui";

export function EmailForm({ next }: { next: string }) {
  const [signup, setSignup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      await api("/api/auth/email", { json: { ...Object.fromEntries(form), mode: signup ? "signup" : "login" } });
      window.location.replace(signup && next === "/panel" ? "/panel/cobros?bienvenida=1" : next);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "No pudimos ingresar. Vuelve a intentarlo.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
        {["Iniciar sesión", "Crear cuenta"].map((label, i) => (
          <Button key={label} disabled={busy} aria-pressed={signup === !!i} variant={signup === !!i ? "primary" : "ghost"}
            onClick={() => { setSignup(!!i); setError(""); }}>{label}</Button>
        ))}
      </div>
      {signup && <Field label="Nombre completo" htmlFor="name">
        <Input id="name" name="name" required minLength={3} maxLength={80} autoComplete="name" />
      </Field>}
      <Field label="Correo electrónico" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="username" maxLength={254} required />
      </Field>
      <Field label="Contraseña" htmlFor="password" hint={signup ? "Mínimo 10 caracteres" : undefined}>
        <Input key={String(signup)} id="password" name="password" type="password" autoComplete={signup ? "new-password" : "current-password"} required minLength={10} maxLength={128} />
      </Field>
      {error && <Alert tone="bad">{error}</Alert>}
      <Button type="submit" size="lg" loading={busy} className="w-full">{signup ? "Crear mi cuenta" : "Iniciar sesión"}</Button>
    </form>
  );
}
