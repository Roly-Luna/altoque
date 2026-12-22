// Estado del plan de un organizador. Lógica pura: la usan el servidor y las pruebas.

/** «15 días gratis». */
export const freeDaysText = (days: number) => `${days} ${days === 1 ? "día" : "días"} gratis`;

export interface PlanFields {
  trial_ends_at: Date;
  paid_until: Date | null;
  event_credits: number;
  tournament_credits: number;
  is_owner: boolean;
}

export interface PlanStatus {
  kind: "owner" | "trial" | "month" | "passes" | "none";
  /** Crea eventos y torneos sin límite. */
  unlimited: boolean;
  until: Date | null;
  daysLeft: number;
  eventCredits: number;
  tournamentCredits: number;
}

export function planStatus(o: PlanFields, now = new Date()): PlanStatus {
  const credits = { eventCredits: o.event_credits, tournamentCredits: o.tournament_credits };
  if (o.is_owner) return { kind: "owner", unlimited: true, until: null, daysLeft: 0, ...credits };
  const paid = o.paid_until && o.paid_until > now ? o.paid_until : null;
  const until = paid ?? (o.trial_ends_at > now ? o.trial_ends_at : null);
  if (until) {
    const daysLeft = Math.ceil((until.getTime() - now.getTime()) / 86_400_000);
    return { kind: paid ? "month" : "trial", unlimited: true, until, daysLeft, ...credits };
  }
  return { kind: o.event_credits + o.tournament_credits > 0 ? "passes" : "none", unlimited: false, until: null, daysLeft: 0, ...credits };
}
