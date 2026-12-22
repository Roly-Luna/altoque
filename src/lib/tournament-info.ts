import { CalendarDays, Clock, MapPin, Repeat, Timer, Trophy } from "lucide-react";
import type { TournamentRow } from "@/server/tournaments";
import { formatCourt, formatDay, formatTimeRange } from "./format";
import type { Plan } from "./tournament";

/** Los datos del torneo, uno por casilla y en palabras simples. Verde = cuándo, azul = dónde, morado = cómo se juega. */
export function tournamentInfo(t: TournamentRow, plan: Plan) {
  return [
    { icon: CalendarDays, label: "Fecha", value: formatDay(t.starts_at) },
    { icon: Clock, label: "Hora", value: formatTimeRange(t.starts_at, t.ends_at) },
    {
      icon: MapPin,
      tone: "sky" as const,
      label: "Lugar",
      value: t.venue,
      detail: [formatCourt(t.field_label, t.court_label), t.address, t.district].filter(Boolean).join(" · ") || undefined,
    },
    {
      icon: Trophy,
      tone: "violet" as const,
      label: "Partidos",
      value: `${plan.matches} ${plan.matches === 1 ? "partido" : "partidos"} en total`,
      detail: `Cada equipo juega ${plan.matchesPerTeam}`,
    },
    { icon: Timer, tone: "violet" as const, label: "Duración", value: `${plan.minutes} minutos por partido`, detail: t.break_minutes ? `${t.break_minutes} min de descanso entre partidos` : "Sin descanso entre partidos" },
    { icon: Repeat, tone: "violet" as const, label: "Formato", value: t.legs === 1 ? "Solo ida" : "Ida y vuelta", detail: t.legs === 1 ? "Cada equipo juega una vez contra cada rival" : "Cada equipo juega dos veces contra cada rival" },
  ];
}
