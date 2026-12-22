import { describe, expect, it } from "vitest";
import { borderColor, contentBox, removeBackground, type Pixels } from "@/lib/logo-image";
import { initials, SHIELD_COLORS, shieldFor } from "@/lib/shields";
import { modalityCapacity } from "@/lib/validators";
import { tiedForFirst, isFinished, computeStandings } from "@/lib/tournament";

/** Dibuja con letras: «.» blanco, «R» rojo, «g» blanco con ruido de JPG. */
function image(rows: string[]): Pixels {
  const colors: Record<string, number[]> = { ".": [255, 255, 255, 255], R: [200, 20, 30, 255], g: [246, 248, 244, 255], " ": [0, 0, 0, 0] };
  return { data: new Uint8ClampedArray(rows.flatMap((r) => [...r].flatMap((c) => colors[c]!))), width: rows[0]!.length, height: rows.length };
}
const alpha = (p: Pixels) => Array.from({ length: p.height }, (_, y) => Array.from({ length: p.width }, (_, x) => (p.data[(y * p.width + x) * 4 + 3]! > 40 ? "#" : ".")).join(""));

describe("quitar el fondo del logo", () => {
  it("borra el fondo de afuera y conserva el blanco de adentro", () => {
    const p = image([".g.....", ".RRRRR.", ".R...R.", ".R.g.R.", ".R...R.", ".RRRRR.", "....g.."]);
    expect(borderColor(p).share).toBeGreaterThan(0.6);
    expect(removeBackground(p)).toBeCloseTo(24 / 49);
    expect(alpha(p)).toEqual([".......", ".#####.", ".#####.", ".#####.", ".#####.", ".#####.", "......."]);
    expect(contentBox(p)).toEqual({ x: 1, y: 1, width: 5, height: 5 });
  });

  it("no toca un logo que ya viene sin fondo", () => {
    const p = image(["     ", " RRR ", " R.R ", " RRR ", "     "]);
    const before = alpha(p);
    expect(removeBackground(p, 100)).toBe(0);
    expect(alpha(p)).toEqual(before);
  });
});

describe("escudos", () => {
  it("usa las iniciales y no repite escudo entre equipos vecinos", () => {
    expect([initials("Los Cracks"), initials("Real Coda FC"), initials("barrio"), initials("FC")]).toEqual(["C", "RC", "B", "F"]);
    const all = Array.from({ length: 16 }, (_, i) => shieldFor(i + 1, "X")).map((s) => s.path + s.color);
    expect(new Set(all).size).toBe(16);
    expect(shieldFor(1, "").letters).toBe("1");
  });

  it("todos los colores contrastan con la letra blanca (4.5 o más)", () => {
    const channel = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
    for (const [hex] of SHIELD_COLORS) {
      const [r, g, b] = [1, 3, 5].map((i) => channel(parseInt(hex.slice(i, i + 2), 16)));
      expect(1.05 / (0.2126 * r! + 0.7152 * g! + 0.0722 * b! + 0.05), hex).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("reglas", () => {
  it("los cupos salen de la modalidad", () => {
    expect([modalityCapacity("F8", 2), modalityCapacity("F11", 2), modalityCapacity("F5", 3), modalityCapacity("", 2)]).toEqual([16, 22, 15, null]);
  });

  it("detecta el final y un empate total en el primer lugar", () => {
    const teams = [{ id: "a", name: "A" }, { id: "b", name: "B" }];
    const match = (h: number | null, a: number | null, live = false) => [{ home_team_id: "a", away_team_id: "b", home_goals: h, away_goals: a, live }];
    expect(isFinished(match(1, 1, true))).toBe(false);
    expect(isFinished(match(null, null))).toBe(false);
    expect(isFinished(match(1, 1))).toBe(true);
    expect(tiedForFirst(computeStandings(teams, match(1, 1)))).toBe(true);
    expect(tiedForFirst(computeStandings(teams, match(2, 1)))).toBe(false);
  });
});
