// Escudos para los equipos sin logo: 6 formas y 8 colores. La posición del equipo decide cuál le toca,
// así dos equipos del mismo partido nunca salen iguales. Se dibujan en 48 × 48 (en la página y en la imagen del campeón).

export const SHIELD_SHAPES = [
  "M24 3 42 9v14c0 11-7 18-18 22C13 41 6 34 6 23V9Z", // clásico
  "M24 3 43 14v20L24 45 5 34V14Z", // hexágono
  "M6 5h36v22c0 9-8 15-18 18C14 42 6 36 6 27Z", // recto
  "M24 3a21 21 0 1 1 0 42 21 21 0 0 1 0-42Z", // redondo
  "M24 2 46 24 24 46 2 24Z", // rombo
  "M5 9c7 1 13-1 19-6 6 5 12 7 19 6 1 17-4 30-19 36C9 39 4 26 5 9Z", // con puntas
] as const;

/** Fondo y franja. Todos con letra blanca legible, y distintos también para quien no distingue rojo y verde. */
export const SHIELD_COLORS = [
  ["#1d4ed8", "#3b6ef0"],
  ["#c2410c", "#e0602a"],
  ["#0f766e", "#17968c"],
  ["#be123c", "#dd3a60"],
  ["#6d28d9", "#8a4bee"],
  ["#374151", "#566274"],
  ["#a16207", "#c07d15"],
  ["#0e7490", "#1591b3"],
] as const;

export interface Shield {
  path: string;
  color: string;
  stripe: string;
  letters: string;
}

/** «Los Cracks» → «LC», «Barrio» → «B». */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const main = words.filter((w) => !/^(fc|cf|sc|de|del|la|las|los|el|y)$/i.test(w));
  const used = main.length ? main : words;
  return used
    .slice(0, 2)
    .map((w) => [...w][0]!.toUpperCase())
    .join("");
}

export function shieldFor(position: number, name: string): Shield {
  const i = Math.max(0, position - 1);
  const [color, stripe] = SHIELD_COLORS[i % SHIELD_COLORS.length]!;
  return { path: SHIELD_SHAPES[i % SHIELD_SHAPES.length]!, color, stripe, letters: initials(name) || String(position) };
}
