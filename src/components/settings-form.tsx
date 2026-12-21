"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError, issuesToFields } from "@/lib/api";
import { settingsSchema } from "@/lib/validators";
import { toast } from "./toast";
import { Alert, Button, Card, Field, Input } from "./ui";

type Values = Record<"holderName" | "yapePhone" | "plinPhone" | "priceMonth" | "priceEvent" | "priceTournament" | "trialDays", string>;

export function SettingsForm({ initial }: { initial: Values }) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [applyToTrials, setApplyToTrials] = useState(false);
  const input = (key: keyof Values) => ({ id: key, value: values[key], "aria-invalid": !!errors[key], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setValues((v) => ({ ...v, [key]: e.target.value })) });

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const parsed = settingsSchema.safeParse({ ...values, applyToTrials });
    setErrors(parsed.success ? {} : issuesToFields(parsed.error.issues));
    if (!parsed.success) return;
    setSaving(true);
    try {
      const { trialsUpdated } = await api<{ trialsUpdated: number }>("/api/admin/ajustes", { method: "PATCH", json: { ...values, applyToTrials } });
      toast(applyToTrials ? `Ajustes guardados · ${trialsUpdated} ${trialsUpdated === 1 ? "prueba actualizada" : "pruebas actualizadas"}` : "Ajustes guardados");
      setApplyToTrials(false);
      router.refresh();
    } catch (e) {
      if (e instanceof ApiError) setErrors(e.fields);
      setError(e instanceof Error ? e.message : "No se pudo guardar.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <Card className="space-y-5 sm:p-6">
        <h2 className="text-lg font-bold">Dónde recibes</h2>
        <Field label="Titular" htmlFor="holderName" error={errors.holderName} hint="Tal como aparece en Yape o Plin.">
          <Input {...input("holderName")} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Celular Yape" htmlFor="yapePhone" error={errors.yapePhone}>
            <Input {...input("yapePhone")} inputMode="numeric" maxLength={11} placeholder="987654321" />
          </Field>
          <Field label="Celular Plin" htmlFor="plinPhone" error={errors.plinPhone}>
            <Input {...input("plinPhone")} inputMode="numeric" maxLength={11} placeholder="Opcional" />
          </Field>
        </div>
        <h2 className="border-t pt-5 text-lg font-bold">Precios (S/)</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Plan mensual" htmlFor="priceMonth" error={errors.priceMonth}>
            <Input {...input("priceMonth")} inputMode="decimal" />
          </Field>
          <Field label="Pase por versus" htmlFor="priceEvent" error={errors.priceEvent}>
            <Input {...input("priceEvent")} inputMode="decimal" />
          </Field>
          <Field label="Pase por torneo" htmlFor="priceTournament" error={errors.priceTournament}>
            <Input {...input("priceTournament")} inputMode="decimal" />
          </Field>
        </div>
        <h2 className="border-t pt-5 text-lg font-bold">Prueba gratis</h2>
        <Field label="Días gratis para cuentas nuevas" htmlFor="trialDays" error={errors.trialDays} hint="0 = sin prueba gratis. Máximo 365.">
          <Input {...input("trialDays")} inputMode="numeric" className="sm:max-w-40" />
        </Field>
        <label className="flex cursor-pointer items-start gap-3 rounded-2xl border p-3 text-sm has-[:checked]:border-primary has-[:checked]:bg-primary-soft">
          <input type="checkbox" className="mt-0.5 size-5 accent-[var(--primary)]" checked={applyToTrials} onChange={(e) => setApplyToTrials(e.target.checked)} />
          <span>
            <strong className="block">Aplicar también a quienes están en su prueba ahora</strong>
            <span className="text-muted-fg">Su prueba se recalcula desde el día en que crearon la cuenta. No cambia a quienes ya pagan un plan.</span>
          </span>
        </label>
        {error && <Alert tone="bad">{error}</Alert>}
        <Button type="submit" className="w-full sm:w-auto" loading={saving}>
          Guardar cambios
        </Button>
      </Card>
    </form>
  );
}
