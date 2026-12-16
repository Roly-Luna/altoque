import type { ReactNode } from "react";
import { CalendarDays, Check, Crown, Trophy } from "lucide-react";
import { formatMoney } from "@/lib/format";
import { PLAN_LABELS, type Plan } from "@/lib/validators";
import { IconTile, cn, type Tone } from "./ui";

const INFO: Record<Plan, { icon: typeof Crown; tone: Tone; unit: string; text: string; points: string[] }> = {
  MONTH: { icon: Crown, tone: "green", unit: "al mes", text: "Para quien arma partidos cada semana.", points: ["Eventos ilimitados", "Torneos ilimitados", "Finanzas por día, semana y mes"] },
  EVENT: { icon: CalendarDays, tone: "sky", unit: "por evento", text: "Para una pichanga de vez en cuando.", points: ["Crea 1 evento, cuando quieras", "No vence", "Se devuelve si lo eliminas antes de jugarse"] },
  TOURNAMENT: { icon: Trophy, tone: "violet", unit: "por torneo", text: "Para un campeonato puntual.", points: ["Crea 1 torneo de hasta 16 equipos", "Calendario y tabla en vivo", "No vence"] },
};

export function PlanCards({ prices, action }: { prices: Record<Plan, number>; action: (plan: Plan) => ReactNode }) {
  // Desde cuántos eventos conviene el plan mensual.
  const worthIt = Math.ceil(prices.MONTH / prices.EVENT);
  return (
    <ul className="stagger grid gap-4 md:grid-cols-3">
      {(["MONTH", "EVENT", "TOURNAMENT"] as const).map((plan) => {
        const info = INFO[plan];
        const main = plan === "MONTH";
        return (
          <li key={plan} className={cn("surface relative flex flex-col p-6", main && "border-2 border-primary shadow-lift")}>
            {main && <span className="absolute -top-3 left-6 rounded-full bg-lime px-3 py-1 text-xs font-extrabold text-lime-fg">Conviene desde {worthIt} eventos al mes</span>}
            <div className="flex items-center gap-3">
              <IconTile icon={info.icon} tone={info.tone} />
              <h3 className="text-lg font-bold">{PLAN_LABELS[plan]}</h3>
            </div>
            <p className="mt-4">
              <span className="font-display text-4xl font-extrabold tabular">{formatMoney(prices[plan]).replace(/\.00$/, "")}</span>{" "}
              <span className="text-muted-fg">{info.unit}</span>
            </p>
            <p className="mt-1 text-sm text-muted-fg">{info.text}</p>
            <ul className="mb-6 mt-4 space-y-2 text-sm">
              {info.points.map((p) => (
                <li key={p} className="flex items-start gap-2">
                  <Check className="mt-0.5 size-4 shrink-0 text-ok" strokeWidth={3} aria-hidden /> {p}
                </li>
              ))}
            </ul>
            <div className="mt-auto">{action(plan)}</div>
          </li>
        );
      })}
    </ul>
  );
}
