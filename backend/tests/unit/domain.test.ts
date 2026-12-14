// Lógica pura: dinero/IGV, zona horaria de Lima, tabla de posiciones, nombres
// públicos, CSV seguro y PDF.
import { describe, expect, it } from "vitest";
import { computeIgv, formatMoney, limaDateTime, parseMoneyToCents, toLimaParts } from "@shared/format";
import { computeStandings, computeTopScorers, publicName } from "@backend/modules/matches/standings";
import { toCsv } from "@backend/utils/csv";
import { PdfDocument } from "@backend/utils/pdf";
import { eventFormSchema, paymentMethodSchema } from "@shared/validators";

describe("dinero e IGV", () => {
  it("convierte montos a céntimos sin errores de coma flotante", () => {
    expect(parseMoneyToCents("15")).toBe(1500);
    expect(parseMoneyToCents("15.5")).toBe(1550);
    expect(parseMoneyToCents("0.10")).toBe(10);
    expect(parseMoneyToCents("12,90")).toBe(1290);
    expect(parseMoneyToCents("-3")).toBeNaN();
    expect(parseMoneyToCents("1.234")).toBeNaN();
  });

  it("calcula los planes con IGV: S/10 → S/11.80 y S/40 → S/47.20", () => {
    expect(computeIgv(1000)).toEqual({ subtotalCents: 1000, igvCents: 180, totalCents: 1180 });
    expect(computeIgv(4000).totalCents).toBe(4720);
    expect(formatMoney(1180)).toMatch(/S\/\s?11\.80/);
  });
});

describe("zona horaria de Lima", () => {
  it("interpreta fecha y hora como hora de Lima (UTC-5)", () => {
    const d = limaDateTime("2026-12-20", "20:00");
    expect(d.toISOString()).toBe("2026-12-21T01:00:00.000Z");
    expect(toLimaParts(d)).toEqual({ date: "2026-12-20", time: "20:00" });
  });
});

describe("tabla de posiciones", () => {
  const teams = [
    { id: "a", name: "Azules", color: "#1d4ed8" },
    { id: "b", name: "Blancos", color: "#334155" },
    { id: "c", name: "Celestes", color: "#0f766e" },
  ];
  it("suma 3/1/0 y ordena por puntos, diferencia y goles; ignora partidos no finalizados", () => {
    const rows = computeStandings(teams, [
      { homeTeamId: "a", awayTeamId: "b", homeScore: 3, awayScore: 1, status: "FINISHED" },
      { homeTeamId: "b", awayTeamId: "c", homeScore: 2, awayScore: 2, status: "FINISHED" },
      { homeTeamId: "a", awayTeamId: "c", homeScore: 0, awayScore: 5, status: "IN_PROGRESS" },
    ]);
    expect(rows.map((r) => [r.id, r.points])).toEqual([
      ["a", 3],
      ["c", 1],
      ["b", 1],
    ]);
    expect(rows[0]).toMatchObject({ played: 1, won: 1, goalsFor: 3, goalsAgainst: 1, goalDifference: 2 });
  });

  it("los autogoles no cuentan para goleadores", () => {
    const top = computeTopScorers([
      { scorerParticipantId: "p1", scorerName: "Luis P.", teamName: "Azules", isOwnGoal: false },
      { scorerParticipantId: "p1", scorerName: "Luis P.", teamName: "Azules", isOwnGoal: false },
      { scorerParticipantId: "p2", scorerName: "Juan R.", teamName: "Blancos", isOwnGoal: true },
    ]);
    expect(top).toEqual([{ name: "Luis P.", team: "Azules", goals: 2 }]);
  });

  it("muestra solo nombre e inicial del apellido en vistas públicas", () => {
    expect(publicName("Carlos Mendoza Ríos")).toBe("Carlos M.");
    expect(publicName("Pelé")).toBe("Pelé");
  });
});

describe("validaciones compartidas", () => {
  it("exige un celular peruano de 9 dígitos para Yape/Plin", () => {
    const base = { type: "YAPE", holderName: "Carlos R." };
    expect(paymentMethodSchema.safeParse({ ...base, phoneNumber: "987654321" }).success).toBe(true);
    expect(paymentMethodSchema.safeParse({ ...base, phoneNumber: "98765" }).success).toBe(false);
  });

  it("rechaza precios inválidos o excesivos en el formulario de evento", () => {
    const base = {
      name: "Pichanga",
      sport: "FOOTBALL",
      modality: "F7",
      format: "PICHANGA",
      date: "2026-12-20",
      startTime: "20:00",
      endTime: "22:00",
      venue: "Cancha",
      address: "Av. Siempre Viva",
      maxParticipants: 14,
      teamCount: 2,
      teamCapacity: 7,
      reservationMinutes: 60,
    };
    expect(eventFormSchema.safeParse({ ...base, price: "15.00" }).success).toBe(true);
    expect(eventFormSchema.safeParse({ ...base, price: "2000" }).success).toBe(false);
    expect(eventFormSchema.safeParse({ ...base, price: "abc" }).success).toBe(false);
  });
});

describe("exportaciones", () => {
  it("CSV: BOM, escapes y neutralización de fórmulas", () => {
    const csv = toCsv([{ headers: ["Nombre", "Nota"], rows: [["=HYPERLINK(\"x\")", 'Dijo "hola", ok'], ["@SUM(A1)", "-5"]] }]);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
    expect(csv).toContain(`"Dijo ""hola"", ok"`);
    expect(csv).toContain("'@SUM(A1)");
    expect(csv).toContain("'-5");
  });

  it("PDF: documento válido con varias páginas cuando la tabla es larga", () => {
    const doc = new PdfDocument("Al Toque — prueba");
    doc.heading("Reporte de evento");
    doc.paragraph("Pichanga con tildes: Ñandú, José, Peñarol.");
    doc.table(
      [
        { header: "#", width: 1 },
        { header: "Jugador", width: 4 },
      ],
      Array.from({ length: 120 }, (_, i) => [String(i + 1), `Jugador ${i + 1}`]),
    );
    const buf = doc.toBuffer();
    const text = buf.toString("latin1");
    expect(text.startsWith("%PDF-")).toBe(true);
    expect(text.trimEnd().endsWith("%%EOF")).toBe(true);
    expect((text.match(/\/Type \/Page\b/g) ?? []).length).toBeGreaterThan(1);
  });
});
