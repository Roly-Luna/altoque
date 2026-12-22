import { describe, expect, it } from "vitest";
import { announcementText, friendlyHours, lineupText, longDay, publicName, rivalsText, rosterEntries, rosterText, shoutDay, whatsappLink } from "@/lib/share-text";
import { drawTeams } from "@/lib/teams";

const start = new Date("2026-12-18T20:00:00-05:00");
const end = new Date("2026-12-18T21:00:00-05:00");

describe("mensajes para WhatsApp", () => {
  it("usa api.whatsapp.com y conserva los emojis", () => {
    const link = whatsappLink("⚽ 🗓️ Hola");
    expect(link.startsWith("https://api.whatsapp.com/send?text=")).toBe(true);
    expect(decodeURIComponent(link.split("text=")[1]!)).toBe("⚽ 🗓️ Hola");
  });

  it("marca solo nuestros links para saber cuántos llegan por WhatsApp", () => {
    const read = (text: string) => decodeURIComponent(whatsappLink(text).split("text=")[1]!);
    expect(read("Entra:\nhttps://x.app/e/pichanga-1\nhttps://maps.app.goo.gl/abc")).toBe("Entra:\nhttps://x.app/e/pichanga-1?de=wa\nhttps://maps.app.goo.gl/abc");
    expect(read("https://x.app/t/copa")).toBe("https://x.app/t/copa?de=wa");
  });

  it("formatea día y horas como en los grupos", () => {
    expect(shoutDay(start)).toBe("VIERNES 18/12/26");
    expect(friendlyHours(start, end)).toBe("8 a 9 pm");
    expect(friendlyHours(new Date("2026-12-18T11:30:00-05:00"), new Date("2026-12-18T13:00:00-05:00"))).toBe("11:30 am a 1 pm");
  });

  it("arma el anuncio corto, sin el número de Yape ni Plin", () => {
    const text = announcementText({
      name: "Pichanga Martes",
      startsAt: start,
      endsAt: end,
      place: "DeporPlaza Costa Verde",
      mapsUrl: "https://maps.app.goo.gl/abc",
      priceCents: 1500,
      free: 3,
      hasDrone: true,
      url: "https://x/e/p",
    });
    expect(text).toContain("⚽ *Pichanga Martes*");
    expect(text).toContain("🗓️ Viernes 18 de diciembre");
    expect(text).toContain("🕖 8 a 9 pm");
    expect(text).toContain("🗺️ https://maps.app.goo.gl/abc");
    expect(text).toContain("💰 S/ 15 por persona");
    expect(text).toContain("📹 Con dron");
    expect(text).not.toContain("FOTOS");
    expect(text).not.toMatch(/Yape|Plin|9\d{8}/);
    expect(text.endsWith("👉 *Separa tu cupo aquí:* pagas desde tu celular y subes la captura 👇\nhttps://x/e/p")).toBe(true);
    expect(text).not.toContain("\n\n\n");
  });

  it("el anuncio muestra los equipos con nombre", () => {
    const text = announcementText({ name: "P", startsAt: start, endsAt: end, place: "C", priceCents: 1000, free: 7, url: "u", teams: [{ name: null, fullPaid: false }, { name: "Papis Galácticos FC", fullPaid: true }] });
    expect(text).toContain("🆚 Equipo 1 vs. Papis Galácticos FC");
    // Con tres o más no se encadenan «vs.».
    expect(rivalsText([{ name: "Shalom FC" }, { name: null }, { name: "Carlitos FC" }])).toBe("Shalom FC, Equipo 2 y Carlitos FC");
    expect(longDay(start)).toBe("Viernes 18 de diciembre");
  });

  it("la lista numera jugadores, invitados y cupos libres", () => {
    const entries = rosterEntries([
      { payer_name: "Carlos Ramírez", guest_names: ["Luis"], spots: 2, status: "APPROVED" },
      { payer_name: "Pedro", guest_names: [], spots: 1, status: "PENDING" },
      { payer_name: "Rechazado", guest_names: [], spots: 1, status: "REJECTED" },
    ]);
    expect(entries.map((e) => e.name)).toEqual(["Carlos Ramírez", "Luis", "Pedro"]);
    const text = rosterText({ name: "Pichanga", startsAt: start, endsAt: end, place: "Cancha", capacity: 5, entries, url: "https://x" });
    expect(text).toContain("1. Carlos Ramírez ✅");
    expect(text).toContain("2. Luis (inv. Carlos) ✅");
    expect(text).toContain("3. Pedro ⏳");
    expect(text).toContain("\n5.\n");
    expect(text).toContain("Quedan 2 cupos");
  });

  it("la lista marca arqueros, reserva los cupos del rival y lo pone al final con 🆚", () => {
    const entries = rosterEntries([
      { payer_name: "Fabio", guest_names: ["Julio"], spots: 2, status: "APPROVED", keepers: [0] },
      { payer_name: "Stefano", guest_names: [], spots: 1, status: "APPROVED", keepers: [] },
    ]);
    expect(entries.map((e) => e.keeper)).toEqual([true, false, false]);
    const text = rosterText({
      name: "Pichanga",
      startsAt: start,
      endsAt: end,
      place: "Estadio de Surquillo",
      priceCents: 1700,
      capacity: 8,
      reserved: 4,
      teams: [{ name: null, fullPaid: false }, { name: "Papis Galácticos FC", fullPaid: true }],
      entries,
      url: "https://x",
    });
    expect(text).toContain("1. Fabio 🧤✅");
    expect(text).toContain("💰 Cuota 17 soles");
    expect(text).toContain("\n4.\n");
    expect(text).not.toContain("\n5.");
    expect(text).toContain("🆚");
    expect(text).toContain("*PAPIS GALÁCTICOS FC*");
    expect(text).toContain("Queda 1 cupo");
  });

  it("el nombre público es corto", () => {
    expect(publicName("Carlos  ramírez Soto")).toBe("Carlos R.");
    expect(publicName("Fabio")).toBe("Fabio");
  });
});

describe("sorteo de equipos", () => {
  const players = ["A", "B", "C", "D", "E", "F", "G"].map((name, i) => ({ name, paid: true, keeper: i < 2 }));
  it("reparte parejo, con un arquero por equipo", () => {
    const teams = drawTeams(players, 2, () => 0.5);
    expect(teams.map((t) => t.length).sort()).toEqual([3, 4]);
    expect(teams.every((t) => t.filter((p) => p.keeper).length === 1)).toBe(true);
    expect(teams.flat().map((p) => p.name).sort()).toEqual(players.map((p) => p.name));
  });
  it("arma el mensaje de equipos", () => {
    const text = lineupText("Pichanga", [{ label: "Rojos", players: [players[0]!, players[2]!] }]);
    expect(text).toContain("*ROJOS*\n1. A 🧤\n2. C");
  });
});
