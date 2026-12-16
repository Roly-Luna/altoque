"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { eventSchema, type EventInput } from "@/lib/validators";
import { Alert, Button, Field, Input, Textarea } from "./ui";

interface Props {
  initial: EventInput;
  /** Si existe, edita ese evento; si no, crea uno nuevo. */
  eventId?: string;
  /** Con pagos registrados el precio queda fijo. */
  priceLocked?: boolean;
}

export function EventForm({ initial, eventId, priceLocked }: Props) {
  const router = useRouter();
  const [values, setValues] = useState<EventInput>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (key: keyof EventInput) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setValues((v) => ({ ...v, [key]: e.target.value }));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    const parsed = eventSchema.safeParse(values);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) next[issue.path.join(".")] ??= issue.message;
      setErrors(next);
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      const saved = eventId
        ? await api<{ id: string }>(`/api/panel/events/${eventId}`, { method: "PATCH", json: values })
        : await api<{ id: string }>("/api/panel/events", { json: values });
      router.push(`/panel/eventos/${saved.id}`);
      router.refresh();
    } catch (error) {
      setSaving(false);
      if (error instanceof ApiError) {
        setErrors(error.fields);
        setFormError(error.message);
      } else setFormError("No se pudo guardar.");
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Field label="Nombre del evento" htmlFor="name" error={errors.name}>
        <Input id="name" placeholder="Pichanga martes noche" value={values.name} onChange={set("name")} />
      </Field>
      <Field label="Cancha" htmlFor="venue" error={errors.venue}>
        <Input id="venue" placeholder="Complejo La Bombonera" value={values.venue} onChange={set("venue")} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Dirección (opcional)" htmlFor="address" error={errors.address}>
          <Input id="address" value={values.address ?? ""} onChange={set("address")} />
        </Field>
        <Field label="Distrito (opcional)" htmlFor="district" error={errors.district}>
          <Input id="district" placeholder="Surco" value={values.district ?? ""} onChange={set("district")} />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Field label="Fecha" htmlFor="date" error={errors.date} className="col-span-2 sm:col-span-1">
          <Input id="date" type="date" value={values.date} onChange={set("date")} />
        </Field>
        <Field label="Inicio" htmlFor="startTime" error={errors.startTime}>
          <Input id="startTime" type="time" step={900} value={values.startTime} onChange={set("startTime")} />
        </Field>
        <Field label="Fin" htmlFor="endTime" error={errors.endTime}>
          <Input id="endTime" type="time" step={900} value={values.endTime} onChange={set("endTime")} />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field
          label="Precio por persona (S/)"
          htmlFor="price"
          error={errors.price}
          hint={priceLocked ? "Ya hay pagos: el precio no se puede cambiar." : undefined}
        >
          <Input id="price" inputMode="decimal" placeholder="15" value={values.price} onChange={set("price")} disabled={priceLocked} />
        </Field>
        <Field label="Cupos" htmlFor="capacity" error={errors.capacity}>
          <Input id="capacity" type="number" inputMode="numeric" min={2} max={200} value={String(values.capacity ?? "")} onChange={set("capacity")} />
        </Field>
      </div>
      <Field label="Indicaciones (opcional)" htmlFor="notes" error={errors.notes} hint="Ej. traer camiseta clara y oscura.">
        <Textarea id="notes" rows={3} value={values.notes ?? ""} onChange={set("notes")} />
      </Field>
      {formError && <Alert tone="bad">{formError}</Alert>}
      <Button type="submit" size="lg" className="w-full" loading={saving}>
        {eventId ? "Guardar cambios" : "Crear evento"}
      </Button>
    </form>
  );
}
