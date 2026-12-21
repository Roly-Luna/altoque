import "server-only";
import { query } from "./db";
import { addDays, limaDateTime, toLimaParts } from "@/lib/format";
import type { Period } from "@/lib/validators";

export interface FinanceEvent {
  id: string;
  name: string;
  venue: string;
  field_label: string | null;
  court_label: string | null;
  status: "OPEN" | "CLOSED" | "CANCELED";
  starts_at: Date;
  ends_at: Date;
  capacity: number;
  players: number;
  yape_cents: number;
  plin_cents: number;
  /** Jugadores agregados a mano: le pagaron directo a quien organiza. */
  direct_cents: number;
  pending_cents: number;
}

/** Rango del periodo que contiene la fecha (Lima). La semana va de lunes a domingo. */
export function periodRange(period: Period, date: string) {
  let from = date;
  let to = addDays(date, 1);
  if (period === "semana") {
    const weekday = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7; // 0 = lunes
    from = addDays(date, -weekday);
    to = addDays(from, 7);
  } else if (period === "mes") {
    from = `${date.slice(0, 7)}-01`;
    to = `${addDays(from, 31).slice(0, 7)}-01`;
  }
  return { from, to, previous: period === "mes" ? `${addDays(from, -1).slice(0, 7)}-01` : addDays(from, period === "semana" ? -7 : -1), next: to };
}

/** Dinero por evento según la fecha del partido. Todo se calcula al vuelo, sin tablas de estadísticas. */
export async function financeReport(organizerId: string, period: Period, date: string) {
  const range = periodRange(period, date);
  const events = await query<FinanceEvent>(
    `SELECT e.id, e.name, e.venue, e.field_label, e.court_label, e.status, e.starts_at, e.ends_at, e.capacity,
            COALESCE(SUM(r.spots) FILTER (WHERE r.status = 'APPROVED'), 0)::int AS players,
            COALESCE(SUM(r.amount_cents) FILTER (WHERE r.status = 'APPROVED' AND r.method = 'YAPE'), 0)::int AS yape_cents,
            COALESCE(SUM(r.amount_cents) FILTER (WHERE r.status = 'APPROVED' AND r.method = 'PLIN'), 0)::int AS plin_cents,
            COALESCE(SUM(r.amount_cents) FILTER (WHERE r.status = 'APPROVED' AND r.method = 'MANUAL'), 0)::int AS direct_cents,
            COALESCE(SUM(r.amount_cents) FILTER (WHERE r.status = 'PENDING'), 0)::int AS pending_cents
       FROM events e LEFT JOIN registrations r ON r.event_id = e.id
      WHERE e.organizer_id = $1 AND e.starts_at >= $2 AND e.starts_at < $3
      GROUP BY e.id ORDER BY e.starts_at`,
    [organizerId, limaDateTime(range.from, "00:00"), limaDateTime(range.to, "00:00")],
  );
  const days: { date: string; cents: number }[] = [];
  for (let d = range.from; d < range.to; d = addDays(d, 1)) days.push({ date: d, cents: 0 });
  const byDate = new Map(days.map((d) => [d.date, d]));
  const totals = { collected: 0, yape: 0, plin: 0, direct: 0, pending: 0, players: 0 };
  for (const e of events) {
    const collected = e.yape_cents + e.plin_cents + e.direct_cents;
    byDate.get(toLimaParts(e.starts_at).date)!.cents += collected;
    totals.collected += collected;
    totals.yape += e.yape_cents;
    totals.plin += e.plin_cents;
    totals.direct += e.direct_cents;
    totals.pending += e.pending_cents;
    totals.players += e.players;
  }
  return { range, events, days, totals };
}
