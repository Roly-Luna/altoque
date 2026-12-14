// Flujos 7-8: envío de comprobante Yape/Plin y validación MANUAL del organizador.
import { existsSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { env } from "@backend/config/env";
import { prisma } from "@backend/services/prisma";
import { registerForEvent } from "@backend/modules/participants/registration.service";
import { getReceiptForViewer, reviewPayment, submitPayment } from "@backend/modules/payments/payment.service";
import { runRetention } from "@backend/modules/reports/retention.service";
import { changeEventStatus } from "@backend/modules/events/event.service";
import { expectAppError, makeOrganizer, makePublishedEvent, makeUser, pngFile, resetDatabase } from "../support/fixtures";

beforeEach(resetDatabase);

async function reservedPlayer() {
  const org = await makeOrganizer();
  const event = await makePublishedEvent(org.ctx, { price: "15.00" });
  const player = await makeUser();
  const registration = await registerForEvent(player.id, event.slug);
  return { ...org, event, player, registration };
}

describe("envío de comprobantes", () => {
  it("guarda el comprobante de forma privada y deja la inscripción pendiente de validación", async () => {
    const { player, registration, ctx } = await reservedPlayer();
    const payment = await submitPayment(player.id, registration.id, {
      methodType: "YAPE",
      operationNumber: "OP-123456",
      file: pngFile(),
    });
    expect(payment.status).toBe("PENDING");
    expect(payment.amountCents).toBe(1500);
    expect(payment.organizerId).toBe(ctx.organizerId);

    const participant = await prisma.eventParticipant.findUniqueOrThrow({ where: { id: registration.id } });
    expect(participant.status).toBe("PENDING_VALIDATION");

    const receipt = await prisma.paymentReceipt.findFirstOrThrow({ where: { paymentId: payment.id } });
    expect(receipt.mimeType).toBe("image/png");
    expect(receipt.storageKey.startsWith(`receipts/${ctx.organizerId}/`)).toBe(true);
    expect(existsSync(path.join(env().UPLOAD_DIR, receipt.storageKey))).toBe(true);

    // Solo el jugador que lo subió y el organizador del evento pueden verlo.
    expect((await getReceiptForViewer(player.id, receipt.id)).id).toBe(receipt.id);
    expect((await getReceiptForViewer(ctx.userId, receipt.id)).id).toBe(receipt.id);
    const stranger = await makeUser();
    await expectAppError(getReceiptForViewer(stranger.id, receipt.id), "NOT_FOUND");
  });

  it("rechaza archivos que no son imagen/PDF aunque digan serlo", async () => {
    const { player, registration } = await reservedPlayer();
    const fake = new File([Buffer.from("MZ esto es un ejecutable")], "captura.png", { type: "image/png" });
    await expectAppError(submitPayment(player.id, registration.id, { methodType: "YAPE", file: fake }), "UNSUPPORTED_MEDIA");
    await expectAppError(
      submitPayment(player.id, registration.id, { methodType: "YAPE", file: new File([], "vacio.png") }),
      "VALIDATION_ERROR",
    );
    expect(await prisma.paymentReceipt.count()).toBe(0);
  });

  it("no permite pagar con un método que el organizador no tiene activo, ni pagar la inscripción de otro", async () => {
    const { player, registration } = await reservedPlayer();
    await expectAppError(submitPayment(player.id, registration.id, { methodType: "PLIN", file: pngFile() }), "VALIDATION_ERROR");
    const other = await makeUser();
    await expectAppError(submitPayment(other.id, registration.id, { methodType: "YAPE", file: pngFile() }), "NOT_FOUND");
  });

  it("no acepta comprobantes de una reserva vencida", async () => {
    const { player, registration } = await reservedPlayer();
    await prisma.eventParticipant.update({ where: { id: registration.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    await expectAppError(submitPayment(player.id, registration.id, { methodType: "YAPE", file: pngFile() }), "INVALID_STATE");
  });
});

describe("validación manual de pagos", () => {
  it("aprobar confirma la inscripción", async () => {
    const { player, registration, ctx } = await reservedPlayer();
    const payment = await submitPayment(player.id, registration.id, { methodType: "YAPE", file: pngFile() });
    const reviewed = await reviewPayment(ctx, payment.id, { decision: "approve" });
    expect(reviewed.status).toBe("APPROVED");
    expect(reviewed.reviewedById).toBe(ctx.userId);
    expect((await prisma.eventParticipant.findUniqueOrThrow({ where: { id: registration.id } })).status).toBe("CONFIRMED");
    // No se puede aprobar dos veces.
    await expectAppError(reviewPayment(ctx, payment.id, { decision: "approve" }), "INVALID_STATE");
  });

  it("rechazar exige motivo y devuelve al jugador a reserva para reenviar", async () => {
    const { player, registration, ctx } = await reservedPlayer();
    const payment = await submitPayment(player.id, registration.id, { methodType: "YAPE", file: pngFile() });
    await expectAppError(reviewPayment(ctx, payment.id, { decision: "reject" }), "VALIDATION_ERROR");

    const rejected = await reviewPayment(ctx, payment.id, { decision: "reject", reason: "El monto no coincide" });
    expect(rejected.status).toBe("REJECTED");
    expect(rejected.rejectionReason).toBe("El monto no coincide");
    const participant = await prisma.eventParticipant.findUniqueOrThrow({ where: { id: registration.id } });
    expect(participant.status).toBe("RESERVED");
    expect(participant.expiresAt!.getTime()).toBeGreaterThan(Date.now());

    // Puede enviar un nuevo comprobante; el pago rechazado queda en el historial.
    const second = await submitPayment(player.id, registration.id, { methodType: "YAPE", file: pngFile() });
    expect(second.status).toBe("PENDING");
    expect(await prisma.participantPayment.count({ where: { participantId: registration.id } })).toBe(2);
  });

  it("reembolsar cancela la inscripción y conserva el registro financiero", async () => {
    const { player, registration, ctx } = await reservedPlayer();
    const payment = await submitPayment(player.id, registration.id, { methodType: "YAPE", file: pngFile() });
    await reviewPayment(ctx, payment.id, { decision: "approve" });
    const refunded = await reviewPayment(ctx, payment.id, { decision: "refund", reason: "Lluvia" });
    expect(refunded.status).toBe("REFUNDED");
    expect((await prisma.eventParticipant.findUniqueOrThrow({ where: { id: registration.id } })).status).toBe("CANCELED");
  });

  it("otro organizador no puede revisar el pago", async () => {
    const { player, registration } = await reservedPlayer();
    const payment = await submitPayment(player.id, registration.id, { methodType: "YAPE", file: pngFile() });
    const intruder = await makeOrganizer("Intruso");
    await expectAppError(reviewPayment(intruder.ctx, payment.id, { decision: "approve" }), "NOT_FOUND");
  });
});

describe("retención", () => {
  it("en modo simulación no borra nada; al aplicar purga el archivo pero conserva el pago", async () => {
    const { player, registration, ctx, event } = await reservedPlayer();
    const payment = await submitPayment(player.id, registration.id, { methodType: "YAPE", file: pngFile() });
    await reviewPayment(ctx, payment.id, { decision: "approve" });
    await changeEventStatus(ctx, event.id, { action: "cancel" });
    const receipt = await prisma.paymentReceipt.findFirstOrThrow({ where: { paymentId: payment.id } });
    const later = new Date(Date.now() + 100 * 24 * 60 * 60 * 1000);

    const dry = await runRetention({ now: later, receiptRetentionDays: 90 });
    expect(dry.mode).toBe("dry-run");
    expect(dry.purgeableReceipts).toBe(1);
    expect(existsSync(path.join(env().UPLOAD_DIR, receipt.storageKey))).toBe(true);

    const applied = await runRetention({ apply: true, now: later, receiptRetentionDays: 90 });
    expect(applied.purgeableReceipts).toBe(1);
    expect(existsSync(path.join(env().UPLOAD_DIR, receipt.storageKey))).toBe(false);
    expect((await prisma.paymentReceipt.findUniqueOrThrow({ where: { id: receipt.id } })).purgedAt).not.toBeNull();
    expect(await prisma.participantPayment.count({ where: { id: payment.id } })).toBe(1);
  });
});
