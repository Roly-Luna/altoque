// Flujo 12: aislamiento multitenant. Un organizador nunca puede leer ni
// modificar datos de otro, aunque conozca los IDs. Los endpoints públicos no
// exponen teléfonos, correos ni comprobantes.
import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@backend/services/prisma";
import { changeEventStatus, getEventOverview, listOrganizerEvents, updateEvent } from "@backend/modules/events/event.service";
import { getPublicEvent, listPublicEvents } from "@backend/modules/events/public.service";
import { listEventParticipants } from "@backend/modules/participants/participant.service";
import { cancelRegistrationByOrganizer, registerForEvent } from "@backend/modules/participants/registration.service";
import { listOrganizerPayments, submitPayment } from "@backend/modules/payments/payment.service";
import { createTeam, deleteTeam } from "@backend/modules/teams/team.service";
import { buildEventReport, createEventExport } from "@backend/modules/reports/report.service";
import { listPaymentMethods } from "@backend/modules/payments/payment-method.service";
import { eventInput, expectAppError, makeOrganizer, makePublishedEvent, makeUser, pngFile, resetDatabase } from "../support/fixtures";

beforeEach(resetDatabase);

describe("aislamiento entre organizadores", () => {
  it("bloquea lecturas y escrituras cruzadas con NOT_FOUND", async () => {
    const owner = await makeOrganizer("Dueño");
    const other = await makeOrganizer("Otro");
    const event = await makePublishedEvent(owner.ctx);
    const player = await makeUser();
    const reg = await registerForEvent(player.id, event.slug);
    await submitPayment(player.id, reg.id, { methodType: "YAPE", file: pngFile() });
    const team = await createTeam(owner.ctx, event.id, { name: "Azules", color: "#1d4ed8", capacity: 7 });

    await expectAppError(getEventOverview(other.ctx, event.id), "NOT_FOUND");
    await expectAppError(updateEvent(other.ctx, event.id, eventInput()), "NOT_FOUND");
    await expectAppError(changeEventStatus(other.ctx, event.id, { action: "cancel" }), "NOT_FOUND");
    await expectAppError(listEventParticipants(other.ctx, event.id), "NOT_FOUND");
    await expectAppError(cancelRegistrationByOrganizer(other.ctx, reg.id), "NOT_FOUND");
    await expectAppError(deleteTeam(other.ctx, team.id), "NOT_FOUND");
    await expectAppError(buildEventReport(other.ctx, event.id), "NOT_FOUND");
    await expectAppError(createEventExport(other.ctx, event.id, { format: "CSV" }), "NOT_FOUND");

    expect(await listOrganizerEvents(other.ctx)).toHaveLength(0);
    const otherPayments = await listOrganizerPayments(other.ctx, {});
    expect(JSON.stringify(otherPayments)).not.toContain(reg.id);
    expect(await listPaymentMethods(other.ctx)).toHaveLength(1); // solo el suyo

    // Nada cambió para el dueño.
    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).status).toBe("PUBLISHED");
    expect(await listOrganizerEvents(owner.ctx)).toHaveLength(1);
  });

  it("las inscripciones heredan el organizer_id del evento, no del cliente", async () => {
    const owner = await makeOrganizer();
    const event = await makePublishedEvent(owner.ctx);
    const player = await makeUser();
    const reg = await registerForEvent(player.id, event.slug);
    expect(reg.organizerId).toBe(owner.ctx.organizerId);
  });
});

describe("datos públicos", () => {
  it("no expone correos, teléfonos, comprobantes ni el nombre completo de los jugadores", async () => {
    const owner = await makeOrganizer();
    const event = await makePublishedEvent(owner.ctx);
    const player = await makeUser("Rosa Elena Quispe");
    const reg = await registerForEvent(player.id, event.slug);
    await submitPayment(player.id, reg.id, { methodType: "YAPE", operationNumber: "OP999", file: pngFile() });

    const publicJson = JSON.stringify([await getPublicEvent(event.slug), await listPublicEvents()]);
    expect(publicJson).not.toContain(player.email);
    expect(publicJson).not.toContain(owner.user.email);
    expect(publicJson).not.toContain("987654321");
    expect(publicJson).not.toContain("OP999");
    expect(publicJson).not.toMatch(/receipts\//);
    expect(publicJson).not.toContain("Rosa Elena Quispe");
  });
});
