// Flujos 3-6: crear/publicar evento, inscripción, control de cupos y
// prevención de doble reserva bajo concurrencia; lista de espera.
import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@backend/services/prisma";
import { changeEventStatus, createEvent, duplicateEvent } from "@backend/modules/events/event.service";
import { getPublicEvent, listPublicEvents } from "@backend/modules/events/public.service";
import {
  cancelRegistrationByPlayer,
  joinWaitlist,
  registerForEvent,
  runCapacityMaintenance,
} from "@backend/modules/participants/registration.service";
import { eventInput, expectAppError, makeOrganizer, makePublishedEvent, makeUser, resetDatabase } from "../support/fixtures";

beforeEach(resetDatabase);

describe("crear y publicar eventos", () => {
  it("crea el evento como borrador (no público) y lo publica", async () => {
    const { ctx } = await makeOrganizer();
    const draft = await createEvent(ctx, eventInput({ name: "Pichanga del jueves", price: "15.50" }));
    expect(draft.status).toBe("DRAFT");
    expect(draft.priceCents).toBe(1550);
    expect(draft.organizerId).toBe(ctx.organizerId);

    expect((await listPublicEvents()).map((e) => e.id)).not.toContain(draft.id);
    await expectAppError(getPublicEvent(draft.slug), "NOT_FOUND");

    const published = await changeEventStatus(ctx, draft.id, { action: "publish" });
    expect(published.status).toBe("PUBLISHED");
    const pub = await getPublicEvent(draft.slug);
    expect(pub.name).toBe("Pichanga del jueves");
    expect((await listPublicEvents()).map((e) => e.id)).toContain(draft.id);
  });

  it("valida datos del formulario en el servidor", async () => {
    const { ctx } = await makeOrganizer();
    await expectAppError(createEvent(ctx, eventInput({ maxParticipants: 1 })), "VALIDATION_ERROR");
    await expectAppError(createEvent(ctx, eventInput({ price: "abc" })), "VALIDATION_ERROR");
    await expectAppError(createEvent(ctx, eventInput({ startTime: "20:00", endTime: "20:00" })), "VALIDATION_ERROR");
  });

  it("duplica un evento semanal como borrador una semana después", async () => {
    const { ctx } = await makeOrganizer();
    const original = await makePublishedEvent(ctx);
    const copy = await duplicateEvent(ctx, original.id, { shiftDays: 7 });
    expect(copy.status).toBe("DRAFT");
    expect(copy.startsAt.getTime() - original.startsAt.getTime()).toBe(7 * 24 * 60 * 60 * 1000);
    expect(copy.slug).not.toBe(original.slug);
  });
});

describe("inscripciones y cupos", () => {
  it("evento con precio: reserva temporal; evento gratuito: confirmado al instante", async () => {
    const { ctx } = await makeOrganizer();
    const paid = await makePublishedEvent(ctx, { price: "12.00" });
    const free = await makePublishedEvent(ctx, { price: "0" });
    const player = await makeUser();

    const r1 = await registerForEvent(player.id, paid.slug);
    expect(r1.status).toBe("RESERVED");
    expect(r1.expiresAt).toBeInstanceOf(Date);
    expect(r1.organizerId).toBe(ctx.organizerId);

    const r2 = await registerForEvent(player.id, free.slug);
    expect(r2.status).toBe("CONFIRMED");

    await expectAppError(registerForEvent(player.id, paid.slug), "ALREADY_REGISTERED");
  });

  it("no permite superar el cupo máximo", async () => {
    const { ctx } = await makeOrganizer();
    const event = await makePublishedEvent(ctx, { maxParticipants: 2, teamCount: 2, teamCapacity: 1, price: "0" });
    const [a, b, c] = await Promise.all([makeUser(), makeUser(), makeUser()]);
    await registerForEvent(a.id, event.slug);
    await registerForEvent(b.id, event.slug);
    await expectAppError(registerForEvent(c.id, event.slug), "EVENT_FULL");
    expect(await prisma.eventParticipant.count({ where: { eventId: event.id, status: "CONFIRMED" } })).toBe(2);
  });

  it("evita la doble reserva: 12 jugadores compiten en paralelo por 3 cupos", async () => {
    const { ctx } = await makeOrganizer();
    const event = await makePublishedEvent(ctx, { maxParticipants: 3, teamCount: 0, teamCapacity: 3 });
    const players = await Promise.all(Array.from({ length: 12 }, () => makeUser()));

    const results = await Promise.allSettled(players.map((p) => registerForEvent(p.id, event.slug)));
    const ok = results.filter((r) => r.status === "fulfilled");
    const full = results.filter(
      (r) => r.status === "rejected" && (r.reason as { code?: string }).code === "EVENT_FULL",
    );
    expect(ok).toHaveLength(3);
    expect(full).toHaveLength(9);
    expect(
      await prisma.eventParticipant.count({ where: { eventId: event.id, status: { in: ["RESERVED", "CONFIRMED"] } } }),
    ).toBe(3);
  });

  it("el mismo jugador enviando dos solicitudes simultáneas obtiene una sola inscripción", async () => {
    const { ctx } = await makeOrganizer();
    const event = await makePublishedEvent(ctx);
    const player = await makeUser();
    const results = await Promise.allSettled([registerForEvent(player.id, event.slug), registerForEvent(player.id, event.slug)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await prisma.eventParticipant.count({ where: { eventId: event.id, userId: player.id } })).toBe(1);
  });

  it("la reserva vencida libera el cupo y se ofrece a la lista de espera", async () => {
    const { ctx } = await makeOrganizer();
    const event = await makePublishedEvent(ctx, { maxParticipants: 2, teamCount: 0, teamCapacity: 2 });
    const [a, b, waiting] = await Promise.all([makeUser(), makeUser(), makeUser()]);
    const ra = await registerForEvent(a.id, event.slug);
    await registerForEvent(b.id, event.slug);
    await expectAppError(registerForEvent(waiting.id, event.slug), "EVENT_FULL");

    const entry = await joinWaitlist(waiting.id, event.slug);
    expect(entry.status).toBe("WAITING");

    // Simula que la reserva de A venció.
    await prisma.eventParticipant.update({ where: { id: ra.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    await runCapacityMaintenance();

    expect((await prisma.eventParticipant.findUniqueOrThrow({ where: { id: ra.id } })).status).toBe("EXPIRED");
    const offered = await prisma.waitlistEntry.findUniqueOrThrow({ where: { id: entry.id } });
    expect(offered.status).toBe("OFFERED");

    // Un tercero no puede tomar el cupo ofrecido...
    const intruder = await makeUser();
    await expectAppError(registerForEvent(intruder.id, event.slug), "EVENT_FULL");
    // ...pero quien recibió la oferta sí.
    const claimed = await registerForEvent(waiting.id, event.slug);
    expect(claimed.status).toBe("RESERVED");
    expect((await prisma.waitlistEntry.findUniqueOrThrow({ where: { id: entry.id } })).status).toBe("CLAIMED");
  });

  it("cancelar una inscripción libera el cupo", async () => {
    const { ctx } = await makeOrganizer();
    const event = await makePublishedEvent(ctx, { maxParticipants: 2, teamCount: 0, teamCapacity: 2, price: "0" });
    const [a, b, c] = await Promise.all([makeUser(), makeUser(), makeUser()]);
    const ra = await registerForEvent(a.id, event.slug);
    await registerForEvent(b.id, event.slug);
    await cancelRegistrationByPlayer(a.id, ra.id);
    expect((await registerForEvent(c.id, event.slug)).status).toBe("CONFIRMED");
    // Un jugador no puede cancelar la inscripción de otro.
    await expectAppError(cancelRegistrationByPlayer(c.id, ra.id), "NOT_FOUND");
  });

  it("no acepta inscripciones en eventos cancelados", async () => {
    const { ctx } = await makeOrganizer();
    const event = await makePublishedEvent(ctx);
    await changeEventStatus(ctx, event.id, { action: "cancel" });
    const player = await makeUser();
    await expectAppError(registerForEvent(player.id, event.slug), "INVALID_STATE");
  });
});
