"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, ImageUp, MapPin, Minus, Plus, Shield, SlidersHorizontal, Sparkles, Users, Video, X } from "lucide-react";
import { api, ApiError, issuesToFields } from "@/lib/api";
import { compressToFit } from "@/lib/receipt-image";
import { eventSchema, MAX_EVENT_TEAMS, MAX_EXTRA_LENGTH, MAX_EXTRAS, MIN_EVENT_TEAMS, MODALITIES, modalityCapacity, modalityLabel, playersPerTeam, reservedSpots } from "@/lib/validators";
import { PlaceFields, type PlaceValues } from "./place-fields";
import { FormError, FormSection } from "./form-section";
import { PhotoView } from "./photo-view";
import { emptyTeam, type TeamDraft } from "@/lib/team-draft";
import { TeamField } from "./team-fields";
import { toast } from "./toast";
import { Button, Field, Input, Select, Switch, Textarea } from "./ui";

export interface EventFormValues extends PlaceValues {
  name: string;
  modality: string;
  price: string;
  capacity: string;
  notes: string;
  hasDrone: boolean;
  hasPhotos: boolean;
  extras: string[];
  showScore: boolean;
  showLineup: boolean;
  teams: EventTeamDraft[];
}

export type EventTeamDraft = TeamDraft & { fullPaid: boolean };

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
  // Mientras los cupos sean los de la modalidad, siguen a la cantidad de equipos.
  const capacityFor = (modality: string, teams: number) => modalityCapacity(modality || null, teams)?.toString();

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
    const body = { ...values, teams: values.teams.map((t) => ({ name: t.name, fullPaid: t.fullPaid, logoFrom: t.logo ? null : (t.saved?.id ?? null) })) };
    const parsed = eventSchema.safeParse(body);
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
      if (id) await api(`/api/panel/events/${id}`, { method: "PATCH", json: body });
      else {
        id = (await api<{ id: string }>("/api/panel/events", { json: { ...body, copyPhotoFrom: keepPhoto && !file ? copyPhotoFrom : undefined } })).id;
        setSavedId(id);
      }
      if (photo) {
        const form = new FormData();
        form.set("file", photo, "cancha.jpg");
        await api(`/api/panel/events/${id}/foto`, { form });
      } else if (eventId && photoUrl && !keepPhoto) {
        await api(`/api/panel/events/${id}/foto`, { method: "DELETE" });
      }
      for (const [i, team] of values.teams.entries()) {
        const url = `/api/panel/events/${id}/equipos/${i + 1}`;
        if (team.logo) {
          const form = new FormData();
          form.set("logo", team.logo, "logo");
          await api(url, { form });
        } else if (eventId && initial.teams[i]?.saved && !team.saved) await api(url, { method: "DELETE" });
      }
      toast(eventId ? "Cambios guardados" : "¡Partido creado! Ahora comparte el link");
      router.push(`/panel/eventos/${id}`);
      router.refresh();
    } catch (error) {
      setSaving(false);
      if (error instanceof ApiError) setErrors(error.fields);
      const reason = error instanceof Error ? error.message : "No se pudo guardar.";
      setFormError(id && !savedId ? `El versus se creó, pero una imagen no se subió: ${reason} Reintenta o quítala.` : reason);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <FormSection icon={MapPin} tone="sky" title="Dónde y cuándo">
      <Field label="Nombre del versus" htmlFor="name" error={errors.name}>
        <Input id="name" placeholder="Pichanga martes noche" value={values.name} onChange={set("name")} />
      </Field>
      <PlaceFields values={values} errors={errors} set={set} />
      </FormSection>
      <FormSection icon={Users} title="Cupos y precio">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Field label="Modalidad" htmlFor="modality" error={errors.modality} className="col-span-2 sm:col-span-1">
          <Select id="modality" value={values.modality}
            onChange={(e) => {
              const modality = e.target.value;
              setValues((v) => ({ ...v, modality, capacity: capacityFor(modality, v.teams.length) ?? v.capacity }));
            }}
          >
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
        <Field label="Cupos" htmlFor="capacity" error={errors.capacity} hint={values.modality && values.capacity === capacityFor(values.modality, values.teams.length) ? `${values.teams.length} equipos de ${values.modality.slice(1)}` : undefined}>
          <Input id="capacity" type="number" inputMode="numeric" min={2} max={200} value={values.capacity} onChange={set("capacity")} />
        </Field>
      </div>

      </FormSection>
      <FormSection icon={Shield} tone="green" title="Equipos">
        <TeamsFields values={values} error={errors.teams} onChange={(teams) =>
            setValues((v) => ({
              ...v,
              teams,
              capacity: v.capacity === capacityFor(v.modality, v.teams.length) ? (capacityFor(v.modality, teams.length) ?? v.capacity) : v.capacity,
            }))
          } />
      </FormSection>
      <FormSection icon={Camera} tone="violet" title="Detalles opcionales">
      <div className="space-y-1.5">
        <p className="text-sm font-semibold">
          Foto de la cancha desde arriba <span className="font-normal text-muted-fg">(opcional, recomendada)</span>
        </p>
        {shownPhoto ? (
          <div className="relative">
            <PhotoView src={shownPhoto} alt="Foto de la cancha" className="rounded-xl" />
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
        <ExtrasField extras={values.extras} onChange={(extras) => setValues((v) => ({ ...v, extras }))} />
      </fieldset>
      <Field label="Más información (opcional)" htmlFor="notes" error={errors.notes} hint="Ej.: traer polo blanco y negro, hay estacionamiento, árbitro incluido.">
        <Textarea id="notes" rows={3} value={values.notes} onChange={set("notes")} />
      </Field>
      </FormSection>
      <FormSection icon={SlidersHorizontal} tone="sun" title="Funciones extra">
        <Switch checked={values.showLineup} onChange={(showLineup) => setValues((v) => ({ ...v, showLineup }))} label="🔀 Armar equipos" help="Sorteas o eliges quién juega en cada equipo, y tus jugadores lo ven." />
        <Switch checked={values.showScore} onChange={(showScore) => setValues((v) => ({ ...v, showScore }))} label="🥅 Anotar el marcador" help="Anotas los goles y todos ven el resultado en la página." />
        <p className="text-sm text-muted-fg">Son opcionales. Puedes prenderlas o apagarlas cuando quieras.</p>
      </FormSection>
      {formError && <FormError message={formError} />}
      <Button type="submit" size="lg" className="w-full" loading={saving}>
        {eventId ? "Guardar cambios" : "Crear versus"}
      </Button>
    </form>
  );
}

const SUGGESTED = ["Árbitro", "Chalecos", "Agua", "Pelota", "Estacionamiento", "Duchas"];

/** Otras cosas que incluye: sugerencias de un toque, o lo que quiera escribir. */
function ExtrasField({ extras, onChange }: { extras: string[]; onChange: (extras: string[]) => void }) {
  const [text, setText] = useState("");
  const has = (value: string) => extras.some((e) => e.toLowerCase() === value.toLowerCase());
  const full = extras.length >= MAX_EXTRAS;
  const add = (value: string) => {
    const clean = value.trim().replace(/\s+/g, " ");
    if (clean.length >= 2 && !has(clean) && !full) onChange([...extras, clean]);
    setText("");
  };
  return (
    <div className="space-y-3 pt-1">
      {extras.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {extras.map((e) => (
            <li key={e} className="inline-flex animate-pop items-center gap-1 rounded-full bg-primary-soft py-1 pl-3 pr-1 text-sm font-bold text-ok">
              <Sparkles className="size-4" aria-hidden /> {e}
              <button type="button" onClick={() => onChange(extras.filter((x) => x !== e))} aria-label={`Quitar ${e}`} className="flex size-8 items-center justify-center rounded-full hover:bg-card">
                <X className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      {!full && (
        <>
          <div className="flex flex-wrap gap-2">
            {SUGGESTED.filter((s) => !has(s)).map((s) => (
              <button key={s} type="button" onClick={() => add(s)} className="inline-flex h-10 items-center gap-1 rounded-full border border-dashed border-border-strong px-3 text-sm font-semibold transition hover:border-primary hover:bg-primary-soft">
                <Plus className="size-4" aria-hidden /> {s}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <Input
              aria-label="Otra cosa que incluye"
              placeholder="Escribe otra cosa…"
              maxLength={MAX_EXTRA_LENGTH}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault(); // Enter agrega la opción, no envía el formulario
                add(text);
              }}
              // Si escribió algo y siguió sin tocar «Agregar», no se pierde.
              onBlur={() => text.trim() && add(text)}
            />
            <Button variant="outline" className="h-12" onClick={() => add(text)} disabled={text.trim().length < 2}>
              Agregar
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

/** Cuántos equipos juegan, sus nombres (opcionales) y si alguno ya pagó completo por fuera. */
function TeamsFields({ values, error, onChange }: { values: EventFormValues; error?: string; onChange: (teams: EventFormValues["teams"]) => void }) {
  const { teams } = values;
  const capacity = Number(values.capacity) || 0;
  const perTeam = playersPerTeam(capacity, teams.length);
  const reserved = reservedSpots(capacity, teams);
  const resize = (count: number) =>
    onChange(Array.from({ length: Math.max(MIN_EVENT_TEAMS, Math.min(MAX_EVENT_TEAMS, count)) }, (_, i) => teams[i] ?? { ...emptyTeam(), fullPaid: false }));
  const update = (i: number, patch: Partial<EventTeamDraft>) => onChange(teams.map((t, j) => (j === i ? { ...t, ...patch } : t)));

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-muted p-3 pl-4">
        <div>
          <p className="font-bold">{teams.length} equipos</p>
          <p className="text-sm text-muted-fg">{capacity >= teams.length ? `${perTeam} jugadores por equipo` : "Sube los cupos"}</p>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="outline" className="size-11 px-0" onClick={() => resize(teams.length - 1)} disabled={teams.length <= MIN_EVENT_TEAMS} aria-label="Quitar un equipo">
            <Minus className="size-5" />
          </Button>
          <span className="font-display w-9 text-center text-xl font-extrabold tabular" aria-live="polite">
            {teams.length}
          </span>
          <Button variant="outline" className="size-11 px-0" onClick={() => resize(teams.length + 1)} disabled={teams.length >= MAX_EVENT_TEAMS} aria-label="Agregar un equipo">
            <Plus className="size-5" />
          </Button>
        </div>
      </div>
      <ul className="space-y-2">
        {teams.map((t, i) => (
          <li key={i} className="grid gap-2 rounded-2xl border p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
            <TeamField team={t} index={i} placeholder={`Equipo ${i + 1} (opcional)`} onChange={(patch) => update(i, patch)} />
            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2 py-2 text-sm font-semibold has-[:checked]:bg-primary-soft has-[:checked]:text-ok">
              <input type="checkbox" className="size-5 accent-[var(--primary)]" checked={t.fullPaid} onChange={(e) => update(i, { fullPaid: e.target.checked })} />
              Ya pagó completo
            </label>
          </li>
        ))}
      </ul>
      {error && <p className="text-sm font-medium text-bad">{error}</p>}
      <p className="text-sm text-muted-fg">
        {reserved > 0
          ? `Se reservan ${reserved} cupos para ${teams.filter((t) => t.fullPaid).length === 1 ? "el equipo que ya pagó" : "los equipos que ya pagaron"}. Por el link se inscriben ${Math.max(0, capacity - reserved)}.`
          : "Si un equipo ya te pagó todo junto, márcalo: sus cupos se reservan y por el link solo se inscriben los demás."}
      </p>
    </div>
  );
}
