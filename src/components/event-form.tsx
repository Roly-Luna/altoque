"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, ImageUp, MapPin, Users, Video, X } from "lucide-react";
import { api, ApiError, issuesToFields } from "@/lib/api";
import { compressToFit } from "@/lib/receipt-image";
import { eventSchema, MODALITIES, modalityLabel } from "@/lib/validators";
import { PlaceFields, type PlaceValues } from "./place-fields";
import { FormError, FormSection } from "./form-section";
import { toast } from "./toast";
import { Button, Field, Input, Select, Textarea } from "./ui";

export interface EventFormValues extends PlaceValues {
  name: string;
  modality: string;
  price: string;
  capacity: string;
  notes: string;
  hasDrone: boolean;
  hasPhotos: boolean;
}

interface Props {
  initial: EventFormValues;
  /** Si existe, edita ese evento; si no, crea uno nuevo. */
  eventId?: string;
  /** Con pagos registrados el precio queda fijo. */
  priceLocked?: boolean;
  /** Foto actual (al editar) o la del evento que se reutiliza. */
  photoUrl?: string;
  copyPhotoFrom?: string;
}

export function EventForm({ initial, eventId, priceLocked, photoUrl, copyPhotoFrom }: Props) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [keepPhoto, setKeepPhoto] = useState(!!photoUrl);
  // Si el evento ya se creó pero falló la foto, reintentar lo actualiza en vez de duplicarlo.
  const [savedId, setSavedId] = useState(eventId);

  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);
  const shownPhoto = preview ?? (keepPhoto ? photoUrl : undefined);

  const set = (key: keyof EventFormValues) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { value } = e.target;
    setValues((v) => ({ ...v, [key]: value }));
  };

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    const parsed = eventSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(issuesToFields(parsed.error.issues));
      setFormError("Revisa los campos marcados.");
      return;
    }
    setErrors({});
    setSaving(true);
    let id = savedId;
    try {
      const photo = file ? await compressToFit(file, 300_000) : null;
      if (id) await api(`/api/panel/events/${id}`, { method: "PATCH", json: values });
      else {
        id = (await api<{ id: string }>("/api/panel/events", { json: { ...values, copyPhotoFrom: keepPhoto && !file ? copyPhotoFrom : undefined } })).id;
        setSavedId(id);
      }
      if (photo) {
        const form = new FormData();
        form.set("file", photo, "cancha.jpg");
        await api(`/api/panel/events/${id}/foto`, { form });
      } else if (eventId && photoUrl && !keepPhoto) {
        await api(`/api/panel/events/${id}/foto`, { method: "DELETE" });
      }
      toast(eventId ? "Cambios guardados" : "¡Partido creado! Ahora comparte el link");
      router.push(`/panel/eventos/${id}`);
      router.refresh();
    } catch (error) {
      setSaving(false);
      if (error instanceof ApiError) setErrors(error.fields);
      const reason = error instanceof Error ? error.message : "No se pudo guardar.";
      setFormError(id && !savedId ? `El evento se creó, pero la foto no se subió: ${reason} Reintenta o quita la foto.` : reason);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <FormSection icon={MapPin} tone="sky" title="Dónde y cuándo">
      <Field label="Nombre del evento" htmlFor="name" error={errors.name}>
        <Input id="name" placeholder="Pichanga martes noche" value={values.name} onChange={set("name")} />
      </Field>
      <PlaceFields values={values} errors={errors} set={set} />
      </FormSection>
      <FormSection icon={Users} title="Cupos y precio">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Field label="Modalidad" htmlFor="modality" error={errors.modality} className="col-span-2 sm:col-span-1">
          <Select id="modality" value={values.modality} onChange={set("modality")}>
            <option value="">Sin especificar</option>
            {MODALITIES.map((m) => (
              <option key={m} value={m}>
                {modalityLabel(m)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Precio (S/)" htmlFor="price" error={errors.price} hint={priceLocked ? "Ya hay pagos: no se puede cambiar." : "Por persona"}>
          <Input id="price" inputMode="decimal" placeholder="15" value={values.price} onChange={set("price")} disabled={priceLocked} />
        </Field>
        <Field label="Cupos" htmlFor="capacity" error={errors.capacity}>
          <Input id="capacity" type="number" inputMode="numeric" min={2} max={200} value={values.capacity} onChange={set("capacity")} />
        </Field>
      </div>

      </FormSection>
      <FormSection icon={Camera} tone="violet" title="Detalles opcionales">
      <div className="space-y-1.5">
        <p className="text-sm font-semibold">
          Foto de la cancha desde arriba <span className="font-normal text-muted-fg">(opcional, recomendada)</span>
        </p>
        {shownPhoto ? (
          <div className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={shownPhoto} alt="Foto de la cancha" className="max-h-64 w-full rounded-xl border object-cover" />
            <button
              type="button"
              onClick={() => (setFile(null), setKeepPhoto(false))}
              className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-card px-3 py-1.5 text-sm font-bold shadow-lg"
            >
              <X className="size-4" aria-hidden /> Quitar
            </button>
          </div>
        ) : (
          <label className="flex cursor-pointer items-center gap-3 rounded-2xl border-2 border-dashed border-border-strong p-5 text-sm transition hover:border-primary hover:bg-primary-soft">
            <ImageUp className="size-6 text-muted-fg" aria-hidden />
            <span>
              <span className="block text-base font-bold">Subir foto</span>
              <span className="text-muted-fg">Ayuda a tus jugadores a ubicar la cancha.</span>
            </span>
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
        )}
        {errors.file && <p className="text-sm text-bad">{errors.file}</p>}
      </div>

      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-semibold">¿Qué incluye?</legend>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ["hasDrone", Video, "Dron"],
              ["hasPhotos", Camera, "Fotos"],
            ] as const
          ).map(([key, Icon, label]) => (
            <label
              key={key}
              className="flex cursor-pointer items-center gap-3 rounded-2xl border p-3 font-semibold transition has-[:checked]:border-primary has-[:checked]:bg-primary-soft"
            >
              <input
                type="checkbox"
                className="size-5 accent-[var(--primary)]"
                checked={values[key]}
                onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.checked }))}
              />
              <Icon className="size-5 text-muted-fg" aria-hidden /> {label}
            </label>
          ))}
        </div>
      </fieldset>
      <Field label="Más información (opcional)" htmlFor="notes" error={errors.notes} hint="Ej.: traer polo blanco y negro, hay estacionamiento, árbitro incluido.">
        <Textarea id="notes" rows={3} value={values.notes} onChange={set("notes")} />
      </Field>
      </FormSection>
      {formError && <FormError message={formError} />}
      <Button type="submit" size="lg" className="w-full" loading={saving}>
        {eventId ? "Guardar cambios" : "Crear evento"}
      </Button>
    </form>
  );
}
