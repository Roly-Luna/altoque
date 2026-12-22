"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MapPin, Plus, Trophy, Users, X } from "lucide-react";
import { api, ApiError, issuesToFields } from "@/lib/api";
import { minutesBetween, toTimes } from "@/lib/format";
import { MAX_TEAMS, planProblem, planTournament } from "@/lib/tournament";
import { tournamentSchema, tournamentUpdateSchema } from "@/lib/validators";
import { PlaceFields, type PlaceValues } from "./place-fields";
import { FormError, FormSection } from "./form-section";
import { emptyTeam, type TeamDraft } from "@/lib/team-draft";
import { TeamField } from "./team-fields";
import { toast } from "./toast";
import { Alert, Button, Field, Input, cn } from "./ui";

export interface TournamentFormValues extends PlaceValues {
  name: string;
  legs: 1 | 2;
  /** "" = automático */
  matchMinutes: string;
  breakMinutes: string;
  teams: TeamDraft[];
}

/** Al crear se escriben los equipos; al editar (tournamentId) se gestionan en la página del torneo. */
export function TournamentForm({ initial, tournamentId, teamCount }: { initial: TournamentFormValues; tournamentId?: string; teamCount?: number }) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const patch = (change: Partial<TournamentFormValues>) => setValues((v) => ({ ...v, ...change }));
  const set = (key: "name" | "matchMinutes" | "breakMinutes" | keyof PlaceValues) => (e: React.ChangeEvent<HTMLInputElement>) => patch({ [key]: e.target.value });

  const drafts = values.teams.filter((t) => t.name.trim());
  const teams = drafts.map((t) => t.name.trim());
  const custom = values.matchMinutes !== "";
  let plan = null;
  if (values.startTime && values.endTime && values.startTime !== values.endTime) {
    const { startsAt, endsAt } = toTimes("2026-01-01", values.startTime, values.endTime);
    plan = planTournament({
      teams: teamCount ?? teams.length,
      legs: values.legs,
      totalMinutes: minutesBetween(startsAt, endsAt),
      breakMinutes: Number(values.breakMinutes) || 0,
      matchMinutes: custom ? Number(values.matchMinutes) : null,
    });
  }
  const problem = plan && plan.matches > 0 ? planProblem(plan) : null;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    const body = {
      ...values,
      teams,
      logosFrom: drafts.map((t) => (t.logo ? null : (t.saved?.id ?? null))),
      matchMinutes: custom ? Number(values.matchMinutes) : null,
      breakMinutes: values.breakMinutes === "" ? undefined : Number(values.breakMinutes),
    };
    const parsed = (tournamentId ? tournamentUpdateSchema : tournamentSchema).safeParse(body);
    if (!parsed.success) {
      setErrors(issuesToFields(parsed.error.issues));
      setFormError("Revisa los campos marcados.");
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      const saved = tournamentId
        ? await api<{ id: string; teams?: string[] }>(`/api/panel/tournaments/${tournamentId}`, { method: "PATCH", json: body })
        : await api<{ id: string; teams?: string[] }>("/api/panel/tournaments", { json: body });
      // El torneo ya existe: si un logo falla no se pierde nada, se agrega después desde «Equipos».
      const uploads = await Promise.allSettled(
        drafts.map(async (t, i) => {
          const id = saved.teams?.[i];
          if (!t.logo || !id) return;
          const form = new FormData();
          form.set("name", t.name.trim());
          form.set("logo", t.logo, "logo");
          await api(`/api/panel/teams/${id}`, { method: "PATCH", form });
        }),
      );
      const failed = uploads.filter((u) => u.status === "rejected").length;
      toast(tournamentId ? "Cambios guardados" : failed ? "Torneo creado. Falta subir un logo: agrégalo en Equipos" : "¡Torneo creado!");
      router.push(`/panel/torneos/${saved.id}`);
      router.refresh();
    } catch (error) {
      setSaving(false);
      if (error instanceof ApiError) setErrors(error.fields);
      setFormError(error instanceof Error ? error.message : "No se pudo guardar.");
    }
  }

  const teamError = errors.teams ?? Object.entries(errors).find(([k]) => k.startsWith("teams."))?.[1];

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      {!tournamentId && (
        <FormSection icon={Users} title="Equipos">
          <ul className="grid gap-2 sm:grid-cols-2">
            {values.teams.map((team, i) => (
              <li key={i}>
                <TeamField
                  team={team}
                  index={i}
                  placeholder={`Equipo ${i + 1}`}
                  onChange={(change) => setValues((v) => ({ ...v, teams: v.teams.map((t, j) => (j === i ? { ...t, ...change } : t)) }))}
                >
                {values.teams.length > 2 && (
                  <Button variant="ghost" className="px-3" aria-label={`Quitar equipo ${i + 1}`} onClick={() => patch({ teams: values.teams.filter((_, j) => j !== i) })}>
                    <X className="size-4" aria-hidden />
                  </Button>
                )}
                </TeamField>
              </li>
            ))}
          </ul>
          {teamError && <p className="text-sm text-bad">{teamError}</p>}
          <div className="flex items-center justify-between gap-3">
            <Button variant="outline" size="sm" disabled={values.teams.length >= MAX_TEAMS} onClick={() => patch({ teams: [...values.teams, emptyTeam()] })}>
              <Plus className="size-4" aria-hidden /> Agregar equipo
            </Button>
            <span className="text-sm text-muted-fg">Toca el escudo para subir el logo (opcional).</span>
          </div>
        </FormSection>
      )}

      <FormSection icon={MapPin} tone="sky" title="Lugar y reserva">
        <Field label="Nombre del torneo" htmlFor="name" error={errors.name}>
          <Input id="name" placeholder="Copa de verano" value={values.name} onChange={set("name")} />
        </Field>
        <PlaceFields values={values} errors={errors} set={set} />
        <p className="text-sm text-muted-fg">Inicio y fin son los de tu reserva de cancha: los partidos se reparten dentro de ese tiempo.</p>
      </FormSection>

      <FormSection icon={Trophy} tone="violet" title="Formato">
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Formato: todos contra todos">
          {([1, 2] as const).map((legs) => (
            <button
              key={legs}
              type="button"
              role="radio"
              aria-checked={values.legs === legs}
              onClick={() => patch({ legs })}
              className={cn("rounded-2xl border-2 p-4 text-left transition", values.legs === legs ? "border-primary bg-primary-soft" : "border-border hover:border-border-strong")}
            >
              <span className="block font-bold">{legs === 1 ? "Solo ida" : "Ida y vuelta"}</span>
              <span className="text-sm text-muted-fg">{legs === 1 ? "Cada cruce se juega una vez" : "Cada cruce se juega dos veces"}</span>
            </button>
          ))}
        </div>
        {errors.legs && <p className="text-sm text-bad">{errors.legs}</p>}
        <div className="grid grid-cols-2 gap-3">
          <Field
            label="Minutos por partido"
            htmlFor="matchMinutes"
            error={errors.matchMinutes}
            hint={custom ? "Bórralo para volver a automático." : "Vacío = automático."}
          >
            <Input
              id="matchMinutes"
              type="number"
              inputMode="numeric"
              min={3}
              max={120}
              placeholder={plan?.matches ? `${plan.minutes} (automático)` : "Automático"}
              value={values.matchMinutes}
              onChange={set("matchMinutes")}
            />
          </Field>
          <Field label="Descanso (min)" htmlFor="breakMinutes" error={errors.breakMinutes} hint="Entre partidos.">
            <Input id="breakMinutes" type="number" inputMode="numeric" min={0} max={30} value={values.breakMinutes} onChange={set("breakMinutes")} />
          </Field>
        </div>
        {plan &&
          (plan.matches === 0 ? (
            <Alert>Escribe al menos 2 equipos para calcular los partidos.</Alert>
          ) : problem ? (
            <Alert tone="bad">{problem}</Alert>
          ) : (
            <Alert tone="ok">
              <strong>
                {plan.matches} {plan.matches === 1 ? "partido" : "partidos"} de {plan.minutes} min
              </strong>{" "}
              con {Number(values.breakMinutes) || 0} min de descanso. Cada equipo juega {plan.matchesPerTeam}. Usas {plan.neededMinutes} de tus {plan.totalMinutes} min de
              reserva.
            </Alert>
          ))}
      </FormSection>

      {formError && <FormError message={formError} />}
      <Button type="submit" size="lg" className="w-full" loading={saving} disabled={!!problem}>
        {tournamentId ? "Guardar cambios" : "Crear torneo"}
      </Button>
    </form>
  );
}
