import { describe, expect, it } from "vitest";
import { announcementText, friendlyHours, rosterEntries, rosterText, shoutDay, whatsappLink } from "@/lib/share-text";
import { nameFromProvider } from "@/server/dni";

const start = new Date("2026-12-18T20:00:00-05:00");
const end = new Date("2026-12-18T21:00:00-05:00");

describe("mensajes para WhatsApp", () => {
  it("usa api.whatsapp.com y conserva los emojis", () => {
    const link = whatsappLink("⚽ 🗓️ Hola");
    expect(link.startsWith("https://api.whatsapp.com/send?text=")).toBe(true);
    expect(decodeURIComponent(link.split("text=")[1]!)).toBe("⚽ 🗓️ Hola");
    expect(whatsappLink("x", "987 654 321")).toContain("phone=51987654321&");
  });

  it("formatea día y horas como en los grupos", () => {
    expect(shoutDay(start)).toBe("VIERNES 18/12/26");
    expect(friendlyHours(start, end)).toBe("8 a 9 pm");
    expect(friendlyHours(new Date("2026-12-18T11:30:00-05:00"), new Date("2026-12-18T13:00:00-05:00"))).toBe("11:30 am a 1 pm");
  });

  it("arma el anuncio con cuota, medio de pago y prioridad por pago", () => {
    const text = announcementText({ name: "Pichanga", startsAt: start, endsAt: end, place: "Estadio de Surquillo", priceCents: 1700, plinPhone: "920757062", holder: "Karol", free: 3, url: "https://x/e/p" });
    expect(text).toContain("🗓️ VIERNES 18/12/26");
    expect(text).toContain("📱 Plin 920757062 - KAROL");
    expect(text).toContain("💰 Cuota 17 soles");
    expect(text).toContain("🚨 PRIORIDAD POR PAGO");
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
});

describe("nombre del DNI", () => {
  it("entiende los formatos conocidos del proveedor", () => {
    expect(nameFromProvider({ first_name: "ANA", first_last_name: "PEREZ", second_last_name: "DIAZ" })).toBe("ANA PEREZ DIAZ");
    expect(nameFromProvider({ nombres: "ANA", apellidoPaterno: "PEREZ", apellidoMaterno: "" })).toBe("ANA PEREZ");
    expect(nameFromProvider({ full_name: "PEREZ DIAZ, ANA" })).toBe("PEREZ DIAZ, ANA");
    expect(nameFromProvider(null)).toBeNull();
  });
});
