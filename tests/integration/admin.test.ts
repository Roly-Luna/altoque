import { describe, expect, it } from "vitest";
import { adminDeleteItem, deleteOrganizer, listAllItems } from "@/server/admin";
import { query, queryOne } from "@/server/db";
import { env } from "@/server/env";
import { getPublicEvent } from "@/server/events";
import { makeEvent, makeOrganizer, pay } from "../support/factories";

describe("la empresa elimina", () => {
  it("un versus de cualquier cuenta, con sus pagos", async () => {
    const { event } = await makeEvent({ name: "Para borrar" });
    await pay(event.slug);
    expect(await listAllItems("para BORRAR")).toMatchObject([{ kind: "versus", id: event.id, players: 1 }]);
    await adminDeleteItem("versus", event.id);
    expect(await getPublicEvent(event.slug)).toBeNull();
    await expect(adminDeleteItem("versus", event.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(adminDeleteItem("organizers", event.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("una cuenta con todo lo suyo, sin tocar las demás", async () => {
    const { organizer, event } = await makeEvent();
    const other = await makeEvent();
    await pay(event.slug);
    await pay(other.event.slug);
    // Pago antiguo en otro versus ligado a esta cuenta: se conserva.
    await query(`UPDATE registrations SET player_id = $1 WHERE event_id = $2`, [organizer.id, other.event.id]);
    await deleteOrganizer(organizer.id);
    expect(await queryOne(`SELECT 1 FROM organizers WHERE id = $1`, [organizer.id])).toBeNull();
    expect(await getPublicEvent(event.slug)).toBeNull();
    expect(await queryOne(`SELECT count(*)::int AS n FROM registrations WHERE event_id = $1`, [other.event.id])).toEqual({ n: 1 });
  });

  it("nunca una cuenta de la empresa", async () => {
    const owner = await makeOrganizer();
    await query(`UPDATE organizers SET email = $2 WHERE id = $1`, [owner.id, env().OWNER_EMAILS[0]]);
    await expect(deleteOrganizer(owner.id)).rejects.toMatchObject({ code: "INVALID_STATE" });
  });
});
