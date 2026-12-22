import { describe, expect, it } from "vitest";
import { changeEventStatus, createEvent, deleteEvent, getOwnedEvent, getPublicEvent, listPublicEvents, setEventPhoto, updateEvent } from "@/server/events";
import { queryOne } from "@/server/db";
import { financeReport, periodRange } from "@/server/finance";
import { reviewPayment } from "@/server/registrations";
import { toLimaParts } from "@/lib/format";
import { futureInput, JPEG, makeEvent, makeOrganizer, pay, registration } from "../support/factories";

describe("versus", () => {
  it("guarda Google Maps, campo, cancha y modalidad; al reutilizar copia la foto solo si es propia", async () => {
    const { organizer, event } = await makeEvent({ mapsUrl: "https://maps.app.goo.gl/x", fieldLabel: "2", courtLabel: "4", modality: "F7" });
    expect(event).toMatchObject({ maps_url: "https://maps.app.goo.gl/x", field_label: "2", court_label: "4", modality: "F7", photo_v: null });
    await setEventPhoto(organizer.id, event.id, JPEG);
    expect((await createEvent(organizer, futureInput(), event.id)).photo_v).toBe(JPEG.buffer.length);
    const other = await makeOrganizer();
    expect((await createEvent(other, futureInput(), event.id)).photo_v).toBeNull();
    await expect(setEventPhoto(other.id, event.id, null)).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect((await updateEvent(organizer, event.id, futureInput({ fieldLabel: "" }))).field_label).toBeNull();
  });

  it("solo lo elimina su dueño, y se borra del todo aunque tenga pagos", async () => {
    const { organizer, event } = await makeEvent();
    await expect(deleteEvent((await makeOrganizer()).id, event.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await pay(event.slug);
    await deleteEvent(organizer.id, event.id);
    await expect(getOwnedEvent(organizer.id, event.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(await getPublicEvent(event.slug)).toBeNull();
    expect(await queryOne(`SELECT 1 FROM registrations WHERE event_id = $1`, [event.id])).toBeNull();
  });

  it("el explorador filtra, calcula cupos y oculta cerrados y datos privados", async () => {
    const { organizer, event } = await makeEvent({ name: "Martes 100%", district: "Surco", capacity: 4 });
    await createEvent(organizer, futureInput({ name: "Caro", district: "Lince", price: "40" }));
    const closed = await createEvent(organizer, futureInput({ name: "Cerrado" }));
    await changeEventStatus(organizer, closed.id, { action: "close" });
    await pay(event.slug, { spots: 3 });
    const names = async (filters: object) => (await listPublicEvents(filters)).events.map((e) => e.name).sort();
    const all = await listPublicEvents({});
    expect(all.districts).toEqual(["Lince", "Surco"]);
    expect(all.events.find((e) => e.id === event.id)!.available).toBe(1);
    expect(JSON.stringify(all)).not.toMatch(/gmail|987654321/);
    expect(await names({})).toEqual(["Caro", "Martes 100%"]);
    expect(await names({ q: "martes" })).toEqual(["Martes 100%"]);
    expect(await names({ q: "0%" })).toEqual(["Martes 100%"]);
    expect(await names({ q: "_" })).toEqual([]);
    expect(await names({ district: "surco" })).toEqual(["Martes 100%"]);
    expect(await names({ maxPrice: "15" })).toEqual(["Martes 100%"]);
    expect(await names({ when: "today" })).toEqual([]);
    expect(await names({ when: "week" })).toHaveLength(2);
    expect(await names({ when: "xx", maxPrice: "abc" })).toHaveLength(2);
  });
});

describe("finanzas", () => {
  it("calcula rangos de día, semana (lunes a domingo) y mes", () => {
    expect(periodRange("dia", "2026-12-31")).toMatchObject({ from: "2026-12-31", to: "2027-01-01", previous: "2026-12-30" });
    expect(periodRange("semana", "2026-12-20")).toMatchObject({ from: "2026-12-14", to: "2026-12-21", previous: "2026-12-07" });
    expect(periodRange("mes", "2026-12-16")).toEqual({ from: "2026-12-01", to: "2027-01-01", previous: "2026-11-01", next: "2027-01-01" });
    expect(periodRange("mes", "2026-03-31")).toMatchObject({ previous: "2026-02-01", next: "2026-04-01" });
  });

  it("suma lo aprobado por fecha del partido y separa lo pendiente", async () => {
    const { organizer, event } = await makeEvent();
    const approved = await registration((await pay(event.slug, { spots: 2 })).code);
    await reviewPayment(organizer.id, approved!.id as string, { decision: "approve" });
    const rejected = await registration((await pay(event.slug)).code);
    await reviewPayment(organizer.id, rejected!.id as string, { decision: "reject", reason: "No llegó" });
    await pay(event.slug);
    const date = toLimaParts(event.starts_at).date;
    for (const period of ["dia", "semana", "mes"] as const) {
      const report = await financeReport(organizer.id, period, date);
      expect(report.totals).toEqual({ collected: 3000, yape: 3000, plin: 0, direct: 0, pending: 1500, players: 2 });
      expect(report.days.reduce((sum, d) => sum + d.cents, 0)).toBe(3000);
    }
    expect((await financeReport((await makeOrganizer()).id, "mes", date)).events).toEqual([]);
  });
});
