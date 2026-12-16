"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { profileSchema } from "@/lib/validators";
import { Alert, Button, Field, Input } from "./ui";

interface Values {
  name: string;
  holderName: string;
  yapePhone: string;
  plinPhone: string;
}

export function ProfileForm({ initial }: { initial: Values }) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (key: keyof Values) => (e: React.ChangeEvent<HTMLInputElement>) => setValues((v) => ({ ...v, [key]: e.target.value }));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setMessage(null);
    const parsed = profileSchema.safeParse(values);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) next[issue.path.join(".")] ??= issue.message;
      setErrors(next);
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      await api("/api/panel/profile", { method: "PATCH", json: values });
      setMessage({ tone: "ok", text: "Datos guardados." });
      router.refresh();
    } catch (error) {
      if (error instanceof ApiError) setErrors(error.fields);
      setMessage({ tone: "bad", text: error instanceof ApiError ? error.message : "No se pudo guardar." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4 rounded-xl border p-4">
      <Field label="Tu nombre (visible en tus eventos)" htmlFor="name" error={errors.name}>
        <Input id="name" autoComplete="name" value={values.name} onChange={set("name")} />
      </Field>
      <Field label="Titular de Yape/Plin" htmlFor="holderName" error={errors.holderName} hint="Tal como aparece al pagarte, para que confíen.">
        <Input id="holderName" value={values.holderName} onChange={set("holderName")} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Celular Yape" htmlFor="yapePhone" error={errors.yapePhone}>
          <Input id="yapePhone" inputMode="numeric" maxLength={11} placeholder="987654321" value={values.yapePhone} onChange={set("yapePhone")} />
        </Field>
        <Field label="Celular Plin" htmlFor="plinPhone" error={errors.plinPhone}>
          <Input id="plinPhone" inputMode="numeric" maxLength={11} placeholder="Opcional" value={values.plinPhone} onChange={set("plinPhone")} />
        </Field>
      </div>
      {message && <Alert tone={message.tone}>{message.text}</Alert>}
      <Button type="submit" className="w-full" loading={saving}>
        Guardar
      </Button>
    </form>
  );
}
