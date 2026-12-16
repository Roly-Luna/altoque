import { describe, expect, it } from "vitest";
import { formatMoney, guestNames, limaDateTime, nextWeeklyDate, parseMoneyToCents, toLimaParts } from "@/lib/format";

describe("dinero", () => {
  it("convierte montos a céntimos", () => {
    expect(parseMoneyToCents("15")).toBe(1500);
    expect(parseMoneyToCents("12,5")).toBe(1250);
    expect(parseMoneyToCents("abc")).toBeNaN();
    expect(parseMoneyToCents("123456")).toBeNaN();
  });
  it("formatea en soles", () => {
    expect(formatMoney(4550)).toMatch(/S\/\s?45\.50/);
  });
});

describe("fechas de Lima", () => {
  it("ida y vuelta", () => {
    const d = limaDateTime("2026-12-20", "20:00");
    expect(d.toISOString()).toBe("2026-12-21T01:00:00.000Z");
    expect(toLimaParts(d)).toEqual({ date: "2026-12-20", time: "20:00" });
  });
  it("reutilizar propone la próxima fecha futura del mismo día de la semana", () => {
    const start = limaDateTime("2026-12-01", "20:00"); // martes
    expect(nextWeeklyDate(start, limaDateTime("2026-12-03", "10:00"))).toBe("2026-12-08");
    expect(nextWeeklyDate(start, limaDateTime("2026-12-16", "10:00"))).toBe("2026-12-22");
  });
});

describe("guestNames", () => {
  it("rellena Invitado N cuando falta el nombre", () => {
    expect(guestNames(["Pedro", " "], 4)).toEqual(["Pedro", "Invitado 2", "Invitado 3"]);
    expect(guestNames([], 1)).toEqual([]);
  });
});
