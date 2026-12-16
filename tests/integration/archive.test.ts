import { describe, expect, it } from "vitest";
import { toLimaParts } from "@/lib/format";
import { archiveOldEvents } from "@/server/archive";
import { query } from "@/server/db";
import { createEvent } from "@/server/events";
import { financeReport, pendingReviews } from "@/server/finance";
import { reviewPayment } from "@/server/registrations";
import { createTournament, getOwnedTournament } from "@/server/tournaments";
import { futureInput, JPEG, makeEvent, pay, registration } from "../support/factories";

async function finish(id: string, hoursAgo: number) {
  const [row] = await query<{ starts_at: Date }>(
    `UPDATE events SET ends_at = now() - make_interval(hours => $2),
                       starts_at = now() - make_interval(hours => $2) - interval '2 hours'
      WHERE id = $1 RETURNING starts_at`,
    [id, hoursAgo],
  );
  return toLimaParts(row!.starts_at).date;
}

describe("archivo de partidos", () => {
  it("conserva totales y gráfico sin duplicar ni guardar datos de inscripción", async () => {
    const { organizer, event } = await makeEvent();
    await query("UPDATE organizers SET plin_phone = yape_phone WHERE id = $1", [organizer.id]);
    for (const payment of [{ spots: 2 }, { method: "PLIN" }, { spots: 1 }]) {
      const row = await registration((await pay(event.slug, payment)).code);
      await reviewPayment(organizer.id, row!.id as string,
        payment.spots === 1 ? { decision: "reject", reason: "No llegó" } : { decision: "approve" });
    }
    const date = await finish(event.id, 168);
    const before = await financeReport(organizer.id, "mes", date);
    expect(before.totals).toEqual({ collected: 4500, yape: 3000, plin: 1500, players: 3, pending: 0 });
    const counts = await Promise.all([archiveOldEvents(organizer.id), archiveOldEvents(organizer.id)]);
    expect(counts.sort()).toEqual([0, 1]);
    expect(await query("SELECT id FROM events WHERE id = $1", [event.id])).toEqual([]);
    expect(await query("SELECT id FROM registrations WHERE event_id = $1", [event.id])).toEqual([]);
    const after = await financeReport(organizer.id, "mes", date);
    expect(after.totals).toEqual(before.totals);
    expect(after.days).toEqual(before.days);
    expect(after.events).toMatchObject([{ id: event.id, archived: true, players: 3 }]);
    expect(JSON.stringify(after)).not.toContain(event.name);
  });

  it("mantiene la captura pendiente incluso fuera de la lista reciente hasta la revisión", async () => {
    const { organizer, event } = await makeEvent();
    const { code } = await pay(event.slug);
    const date = await finish(event.id, 2400);
    expect(await archiveOldEvents(organizer.id)).toBe(0);
    expect(await pendingReviews(organizer.id)).toMatchObject([{ id: event.id, pending: 1 }]);
    const row = await registration(code);
    expect(row!.receipt).toEqual(JPEG.buffer);
    await reviewPayment(organizer.id, row!.id as string, { decision: "approve" });
    expect(await archiveOldEvents(organizer.id)).toBe(1);
    expect((await financeReport(organizer.id, "dia", date)).totals.collected).toBe(1500);
  });

  it("limita el lote por organizador, mide desde el final y excluye torneos", async () => {
    const { organizer, event } = await makeEvent();
    const other = await makeEvent();
    const first = await createEvent(organizer, futureInput());
    const second = await createEvent(organizer, futureInput());
    const cup = await createTournament(organizer, {
      ...futureInput(), teams: ["Rojos", "Azules", "Verdes"], legs: 1, matchMinutes: null, breakMinutes: 1,
    });
    await query("UPDATE tournaments SET starts_at = now() - interval '10 days', ends_at = now() - interval '9 days' WHERE id = $1", [cup.id]);
    await finish(event.id, 167);
    await finish(other.event.id, 200);
    await finish(first.id, 190);
    await finish(second.id, 180);
    expect(await archiveOldEvents(organizer.id, 1)).toBe(1);
    expect(await archiveOldEvents(organizer.id)).toBe(1);
    expect(await archiveOldEvents(organizer.id)).toBe(0);
    expect(await query("SELECT id FROM events WHERE id = ANY($1::uuid[])", [[event.id, other.event.id]])).toHaveLength(2);
    expect((await getOwnedTournament(organizer.id, cup.id)).matches).toHaveLength(3);
  });
});
