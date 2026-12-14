"use client";

import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea, fieldA11y } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { useToast } from "@/components/layout/providers";
import { api, ApiError } from "@/lib/api-client";
import { eventFormSchema, type EventFormInput, type EventFormValues } from "@shared/validators";
import { FORMATS, LIMA_DISTRICTS, MODALITIES, SPORTS, formatLabel, modalityLabel, sportLabel } from "@shared/labels";
import { formatMoney, parseMoneyToCents } from "@shared/format";

interface EventFormProps {
  mode: "create" | "edit";
  eventId?: string;
  defaults: EventFormInput;
  hasRegistrations?: boolean;
}

export function EventForm({ mode, eventId, defaults, hasRegistrations }: EventFormProps) {
  const router = useRouter();
  const toast = useToast();
  const { register, handleSubmit, formState, setError, control } = useForm<EventFormInput, unknown, EventFormValues>({
    resolver: zodResolver(eventFormSchema),
    defaultValues: defaults,
  });
  const e = formState.errors;
  const [price, max, teams, cap, start, end] = useWatch({ control, name: ["price", "maxParticipants", "teamCount", "teamCapacity", "startTime", "endTime"] });
  const cents = parseMoneyToCents(price ?? "");
  const crossesMidnight = start && end && end <= start;
  const teamsSlots = (Number(teams) || 0) * (Number(cap) || 0);

  const onSubmit = handleSubmit(async (values) => {
    try {
      const result = await api<{ id: string }>(mode === "create" ? "/api/organizer/events" : `/api/organizer/events/${eventId}`, {
        method: mode === "create" ? "POST" : "PATCH",
        json: values,
      });
      toast.success(mode === "create" ? "Evento creado como borrador. Revísalo y publícalo." : "Cambios guardados.");
      router.push(`/dashboard/events/${mode === "create" ? result.id : eventId}`);
      router.refresh();
    } catch (error) {
      if (error instanceof ApiError && error.fields) {
        for (const [k, m] of Object.entries(error.fields)) setError(k as keyof EventFormInput, { message: m });
      }
      toast.error(error instanceof ApiError ? error.message : "No se pudo guardar el evento.");
    }
  });

  const num = { valueAsNumber: true } as const;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-10">
      <fieldset className="space-y-4">
        <legend className="text-base font-semibold">Información general</legend>
        <Field label="Nombre del evento" htmlFor="name" error={e.name?.message} hint="Ej.: Pichanga de los jueves — Miraflores">
          <Input {...fieldA11y("name", e.name?.message)} {...register("name")} />
        </Field>
        <Field label="Descripción" htmlFor="description" optional error={e.description?.message} hint="Nivel, reglas, qué traer, cómo llegar.">
          <Textarea rows={4} {...fieldA11y("description", e.description?.message)} {...register("description")} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Deporte" htmlFor="sport">
            <Select id="sport" {...register("sport")}>{SPORTS.map((s) => <option key={s} value={s}>{sportLabel[s]}</option>)}</Select>
          </Field>
          <Field label="Modalidad" htmlFor="modality">
            <Select id="modality" {...register("modality")}>{MODALITIES.map((s) => <option key={s} value={s}>{modalityLabel[s]}</option>)}</Select>
          </Field>
          <Field label="Formato" htmlFor="format" hint="Torneo muestra tabla de posiciones.">
            <Select id="format" {...register("format")}>{FORMATS.map((s) => <option key={s} value={s}>{formatLabel[s]}</option>)}</Select>
          </Field>
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-base font-semibold">Fecha y lugar</legend>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Fecha" htmlFor="date" error={e.date?.message}>
            <Input type="date" {...fieldA11y("date", e.date?.message)} {...register("date")} />
          </Field>
          <Field label="Hora de inicio" htmlFor="startTime" error={e.startTime?.message}>
            <Input type="time" step={300} {...fieldA11y("startTime", e.startTime?.message)} {...register("startTime")} />
          </Field>
          <Field label="Hora de fin" htmlFor="endTime" error={e.endTime?.message} hint={crossesMidnight ? "Termina al día siguiente." : "Hora de Lima."}>
            <Input type="time" step={300} {...fieldA11y("endTime", e.endTime?.message)} {...register("endTime")} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Sede" htmlFor="venue" error={e.venue?.message} hint="Nombre de la cancha o complejo.">
            <Input {...fieldA11y("venue", e.venue?.message)} {...register("venue")} />
          </Field>
          <Field label="Distrito" htmlFor="district" optional error={e.district?.message}>
            <Input list="event-districts" {...fieldA11y("district", e.district?.message)} {...register("district")} />
            <datalist id="event-districts">{LIMA_DISTRICTS.map((d) => <option key={d} value={d} />)}</datalist>
          </Field>
        </div>
        <Field label="Dirección" htmlFor="address" error={e.address?.message}>
          <Input autoComplete="street-address" {...fieldA11y("address", e.address?.message)} {...register("address")} />
        </Field>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-base font-semibold">Cupos, equipos y precio</legend>
        {hasRegistrations && (
          <Alert tone="info" title="Este evento ya tiene inscritos">El nuevo precio solo aplica a pagos futuros; no puedes reducir los cupos por debajo de los ya ocupados.</Alert>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Precio por jugador (S/)" htmlFor="price" error={e.price?.message} hint={Number.isNaN(cents) ? "Usa 0 para eventos gratuitos." : cents === 0 ? "Evento gratuito: la inscripción se confirma al instante." : `Cada jugador paga ${formatMoney(cents)}.`}>
            <Input inputMode="decimal" {...fieldA11y("price", e.price?.message)} {...register("price")} />
          </Field>
          <Field label="Cantidad máxima de participantes" htmlFor="maxParticipants" error={e.maxParticipants?.message}>
            <Input type="number" min={2} max={500} {...fieldA11y("maxParticipants", e.maxParticipants?.message)} {...register("maxParticipants", num)} />
          </Field>
          <Field label="Cantidad de equipos" htmlFor="teamCount" error={e.teamCount?.message}>
            <Input type="number" min={0} max={64} {...fieldA11y("teamCount", e.teamCount?.message)} {...register("teamCount", num)} />
          </Field>
          <Field
            label="Jugadores por equipo"
            htmlFor="teamCapacity"
            error={e.teamCapacity?.message}
            hint={teamsSlots > 0 && Number(max) > 0 && teamsSlots !== Number(max) ? `Los equipos suman ${teamsSlots} lugares y hay ${max} cupos.` : undefined}
          >
            <Input type="number" min={1} max={30} {...fieldA11y("teamCapacity", e.teamCapacity?.message)} {...register("teamCapacity", num)} />
          </Field>
          <Field label="Tiempo para pagar (minutos)" htmlFor="reservationMinutes" error={e.reservationMinutes?.message} hint="Si el jugador no adjunta su comprobante a tiempo, el cupo se libera.">
            <Input type="number" min={10} max={2880} {...fieldA11y("reservationMinutes", e.reservationMinutes?.message)} {...register("reservationMinutes", num)} />
          </Field>
        </div>
      </fieldset>

      <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-6">
        <Button variant="outline" onClick={() => router.back()}>Cancelar</Button>
        <Button type="submit" loading={formState.isSubmitting}>{mode === "create" ? "Crear evento" : "Guardar cambios"}</Button>
      </div>
    </form>
  );
}
