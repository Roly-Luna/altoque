import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { GET as live } from "@/app/api/t/[slug]/vivo/route";
import { queryOne } from "@/server/db";
import { listDeleted } from "@/server/deleted";
import { createEvent, deleteEvent, getPublicEvent, listEventTeams, setEventOptions, setEventTeamLogo, updateEvent, updateEventScore } from "@/server/events";
import { addManualPlayers, eventRoster, getPaymentByCode, listRegistrations, removeManualPlayer, saveLineup, updateRegistration } from "@/server/registrations";
import { createTournament, getOwnedTournament, getTeamLogo, listTournaments, updateMatch, updateTeam } from "@/server/tournaments";
import { rosterEntries, rosterText } from "@/lib/share-text";
import { futureInput, JPEG, makeEvent, makeOrganizer, pay } from "../support/factories";

const unpaid = (...names: string[]) => ({ paid: false, players: names.map((name) => ({ name })) });

describe("jugadores que aún no pagan", () => {
  it("no ocupan cupo: quien paga tiene prioridad", async () => {
    const { organizer, event } = await makeEvent({ capacity: 2 });
    await addManualPlayers(organizer.id, event.id, unpaid("Pedro Soto", "Luis Rey"));
    expect((await getPublicEvent(event.slug))!.taken).toBe(0);
    await pay(event.slug);
    await pay(event.slug);
    await expect(pay(event.slug)).rejects.toMatchObject({ code: "EVENT_FULL" });
    const list = await listRegistrations(organizer.id, event.id);
    // Salen al final de la lista y, sin cupos, no se pueden confirmar.
    expect(list.slice(-2).map((r) => r.status)).toEqual(["UNPAID", "UNPAID"]);
    await expect(updateRegistration(organizer.id, list.at(-1)!.id, { paid: true })).rejects.toMatchObject({ code: "EVENT_FULL" });
    await removeManualPlayer(organizer.id, list.at(-1)!.id);
    expect(await listRegistrations(organizer.id, event.id)).toHaveLength(3);
  });

  it("«ya pagó» le da su cupo y suma el dinero; solo quien organiza puede", async () => {
    const { organizer, event } = await makeEvent();
    await addManualPlayers(organizer.id, event.id, unpaid("Pedro Soto"));
    const [r] = await listRegistrations(organizer.id, event.id);
    expect(await getPaymentByCode(r!.code)).toBeNull();
    const other = await makeOrganizer();
    await expect(updateRegistration(other.id, r!.id, { paid: true })).rejects.toMatchObject({ code: "NOT_FOUND" });
    await updateRegistration(organizer.id, r!.id, { paid: true });
    expect((await listRegistrations(organizer.id, event.id))[0]).toMatchObject({ status: "APPROVED", amount_cents: 1500 });
    await expect(updateRegistration(organizer.id, r!.id, { paid: true })).rejects.toMatchObject({ code: "INVALID_STATE" });
  });

  it("si paga por el link, su pago reemplaza la anotación y no sale dos veces", async () => {
    const { organizer, event } = await makeEvent();
    await addManualPlayers(organizer.id, event.id, unpaid("José Díaz", "Otro Más"));
    await pay(event.slug, { fullName: "jose  diaz" });
    expect((await eventRoster(event.id)).map((r) => [r.payer_name, r.status])).toEqual([["jose  diaz", "PENDING"], ["Otro Más", "UNPAID"]]);
  });

  it("no bloquean cambiar el precio ni eliminar el versus, y la lista los marca", async () => {
    const { organizer, event } = await makeEvent();
    await addManualPlayers(organizer.id, event.id, unpaid("Pedro Soto"));
    expect((await updateEvent(organizer, event.id, futureInput({ price: "20" }))).price_cents).toBe(2000);
    const entries = rosterEntries(await eventRoster(event.id));
    const text = rosterText({ name: "P", startsAt: event.starts_at, endsAt: event.ends_at, place: "C", capacity: 4, entries, url: "u" });
    expect(text).toContain("1. Pedro Soto 💸");
    expect(text).toContain("Falta pagar (1)");
    expect(text).toContain("Quedan 4 cupos");
    await deleteEvent(organizer.id, event.id);
  });
});

describe("funciones del versus", () => {
  it("guarda lo que incluye, sin repetidos", async () => {
    const { organizer, event } = await makeEvent({ extras: ["Árbitro", " Agua ", "árbitro"] });
    expect(event.extras).toEqual(["Árbitro", "Agua"]);
    await expect(createEvent(organizer, futureInput({ extras: Array.from({ length: 9 }, (_, i) => `Cosa ${i}`) }))).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("el marcador se anota solo si está prendido, y editar el versus conserva logo y goles", async () => {
    const { organizer, event } = await makeEvent();
    await expect(updateEventScore(organizer.id, event.id, { position: 1, delta: 1 })).rejects.toMatchObject({ code: "INVALID_STATE" });
    await setEventOptions(organizer.id, event.id, { showScore: true });
    await updateEventScore(organizer.id, event.id, { position: 1, delta: 1 });
    await updateEventScore(organizer.id, event.id, { position: 2, delta: -1 });
    await setEventTeamLogo(organizer.id, event.id, 1, JPEG);
    await expect(setEventTeamLogo(organizer.id, event.id, 7, JPEG)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await updateEvent(organizer, event.id, futureInput({ showScore: true, teams: [{ name: "Shalom" }, { name: "Coda" }] }));
    const [first, second] = await listEventTeams(event.id);
    expect(first).toMatchObject({ name: "Shalom", score: 1, logo_v: JPEG.buffer.length });
    expect(second).toMatchObject({ name: "Coda", score: 0, logo_v: null });
    expect((await getTeamLogo(first!.id!)).logo).toEqual(JPEG.buffer);
    const other = await makeOrganizer();
    await expect(updateEventScore(other.id, event.id, { reset: true })).rejects.toMatchObject({ code: "NOT_FOUND" });
    // Reutilizar copia el logo propio, nunca el de otra cuenta.
    const teams = [{ name: "Shalom", logoFrom: first!.id }, { name: "B" }];
    expect((await listEventTeams((await createEvent(organizer, futureInput({ teams }))).id))[0]!.logo_v).toBe(JPEG.buffer.length);
    expect((await listEventTeams((await createEvent(other, futureInput({ teams }))).id))[0]!.logo_v).toBeNull();
  });

  it("arma los equipos y, si un equipo desaparece, sus jugadores quedan sin equipo", async () => {
    const { organizer, event } = await makeEvent({ capacity: 6, teams: [{ name: "A" }, { name: "B" }, { name: "C" }] });
    await pay(event.slug, { fullName: "Ana Ruiz", spots: 2, guests: ["Beto"] });
    const [r] = await listRegistrations(organizer.id, event.id);
    await saveLineup(organizer.id, event.id, { lineup: [{ id: r!.id, teams: [1, 3] }] });
    const slots = async () => rosterEntries(await eventRoster(event.id)).map((e) => e.team);
    expect(await slots()).toEqual([1, 3]);
    await updateEvent(organizer, event.id, futureInput({ capacity: 6, teams: [{ name: "A" }, { name: "B" }] }));
    expect(await slots()).toEqual([1, 0]);
    // Un pago de otro versus no se toca, y otra cuenta no puede armar equipos.
    const other = await makeEvent();
    await saveLineup(other.organizer.id, other.event.id, { lineup: [{ id: r!.id, teams: [2, 2] }] });
    expect(await slots()).toEqual([1, 0]);
    await expect(saveLineup(other.organizer.id, event.id, { lineup: [] })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("torneo: logos y marcador en vivo", () => {
  const input = (extra: object = {}) => ({ ...futureInput({ name: "Copa", startTime: "19:00", endTime: "21:00" }), legs: 1, matchMinutes: null, breakMinutes: 1, teams: ["Rojos", "Azules", "Verdes"], ...extra });

  it("devuelve los equipos en orden y copia los logos al reutilizar", async () => {
    const organizer = await makeOrganizer();
    const first = await createTournament(organizer, input());
    expect((await getOwnedTournament(organizer.id, first.id)).teams.map((t) => t.id)).toEqual(first.teams);
    await updateTeam(organizer.id, first.teams[1]!, "Azules", JPEG);
    const logosFrom = [null, first.teams[1], null];
    const again = await createTournament(organizer, input({ logosFrom }));
    expect((await getOwnedTournament(organizer.id, again.id)).teams.map((t) => t.logo_v)).toEqual([null, JPEG.buffer.length, null]);
    const other = await makeOrganizer();
    const stolen = await createTournament(other, input({ logosFrom }));
    expect((await getOwnedTournament(other.id, stolen.id)).teams.every((t) => t.logo_v === null)).toBe(true);
    expect((await listTournaments(organizer.id)).upcoming[0]!.created_at).toBeInstanceOf(Date);
  });

  it("la consulta pública trae el gol recién anotado, sin datos de quien organiza", async () => {
    const organizer = await makeOrganizer();
    const { id, slug } = await createTournament(organizer, input());
    const [match] = (await getOwnedTournament(organizer.id, id)).matches;
    await updateMatch(organizer.id, match!.id, { live: "start" });
    await updateMatch(organizer.id, match!.id, { goal: "away", delta: 1 });
    const get = (s: string) => live(new NextRequest(`http://localhost:3000/api/t/${s}/vivo`), { params: Promise.resolve({ slug: s }) });
    const res = await get(slug);
    expect(res.headers.get("cache-control")).toContain("s-maxage=2");
    const { data } = await res.json();
    expect(data.matches[0]).toMatchObject({ live: true, home_goals: 0, away_goals: 1 });
    expect(Object.keys(data).sort()).toEqual(["delayMinutes", "matches", "minutes", "teams"]);
    expect((await get("no-existe")).status).toBe(404);
  });
});

it("la migración no permite «falta pagar» en un pago con captura", async () => {
  const { organizer, event } = await makeEvent();
  await pay(event.slug);
  const [r] = await listRegistrations(organizer.id, event.id);
  await expect(queryOne(`UPDATE registrations SET status = 'UNPAID' WHERE id = $1`, [r!.id])).rejects.toThrow(/registrations_unpaid_check/);
});

describe("eliminados", () => {
  it("al eliminar queda solo su nombre, lugar y fecha, y nadie más lo ve", async () => {
    const { organizer, event } = await makeEvent();
    await deleteEvent(organizer.id, event.id);
    expect(await listDeleted(organizer.id, "EVENT")).toMatchObject([{ name: event.name, venue: event.venue, starts_at: event.starts_at }]);
    expect(await listDeleted(organizer.id, "TOURNAMENT")).toEqual([]);
    expect(await listDeleted((await makeOrganizer()).id, "EVENT")).toEqual([]);
    expect(await getPublicEvent(event.slug)).toBeNull();
  });
});
