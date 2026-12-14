// Reportes CSV/PDF con vencimiento de 7 días.
import { beforeEach, describe, expect, it } from "vitest";
import { createEventExport, getExportFile } from "@backend/modules/reports/report.service";
import { registerForEvent } from "@backend/modules/participants/registration.service";
import { expectAppError, makeOrganizer, makePublishedEvent, makeUser, resetDatabase } from "../support/fixtures";

beforeEach(resetDatabase);

describe("exportaciones", () => {
  it("genera CSV y PDF que vencen en 7 días y solo los descarga su organizador", async () => {
    const { ctx } = await makeOrganizer();
    const event = await makePublishedEvent(ctx, { price: "0" });
    const player = await makeUser("=CMD() Malicioso");
    await registerForEvent(player.id, event.slug);

    const csv = await createEventExport(ctx, event.id, { format: "CSV" });
    const days = (csv.expiresAt.getTime() - csv.createdAt.getTime()) / 86_400_000;
    expect(Math.round(days)).toBe(7);
    const csvFile = await getExportFile(ctx, csv.id);
    const text = csvFile.buffer.toString("utf8");
    expect(text).toContain("'=CMD() Malicioso"); // fórmula neutralizada

    const pdf = await createEventExport(ctx, event.id, { format: "PDF" });
    const pdfFile = await getExportFile(ctx, pdf.id);
    expect(pdfFile.buffer.subarray(0, 5).toString()).toBe("%PDF-");

    const other = await makeOrganizer("Otro");
    await expectAppError(getExportFile(other.ctx, pdf.id), "NOT_FOUND");
  });
});
