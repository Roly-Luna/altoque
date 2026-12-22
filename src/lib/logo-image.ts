// Quitar el fondo de un logo, en el navegador y sin servicios externos (lógica pura: se prueba sin imágenes).
// Sirve para logos sobre un color parejo (blanco, negro, etc.). Solo borra lo que toca el borde:
// el blanco que está DENTRO del escudo se conserva.

export interface Pixels {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/** Color más repetido en el borde, y qué parte del borde ocupa (0 a 1). */
export function borderColor({ data, width, height }: Pixels): { color: [number, number, number]; share: number; transparent: boolean } {
  const groups = new Map<number, { n: number; r: number; g: number; b: number }>();
  let total = 0;
  let clear = 0;
  const visit = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    total++;
    if (data[i + 3]! < 40) {
      clear++;
      return;
    }
    const [r, g, b] = [data[i]!, data[i + 1]!, data[i + 2]!];
    const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
    const group = groups.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    group.n++;
    group.r += r;
    group.g += g;
    group.b += b;
    groups.set(key, group);
  };
  for (let x = 0; x < width; x++) {
    visit(x, 0);
    visit(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    visit(0, y);
    visit(width - 1, y);
  }
  const top = [...groups.values()].sort((a, b) => b.n - a.n)[0];
  if (!top || clear > total / 2) return { color: [255, 255, 255], share: 0, transparent: true };
  return { color: [top.r / top.n, top.g / top.n, top.b / top.n], share: top.n / total, transparent: false };
}

/**
 * Vuelve transparente el fondo que toca el borde. strength: 0 (cuidadoso) a 100 (borra más).
 * Devuelve qué parte de la imagen se borró (0 a 1).
 */
export function removeBackground(pixels: Pixels, strength = 35): number {
  const { data, width, height } = pixels;
  const { color, transparent } = borderColor(pixels);
  if (transparent) return 0;
  const limit = 18 + strength * 1.6;
  const soft = limit * 1.5;
  const distance = (p: number) => {
    const i = p * 4;
    return data[i + 3]! < 40 ? 0 : Math.hypot(data[i]! - color[0], data[i + 1]! - color[1], data[i + 2]! - color[2]);
  };
  const total = width * height;
  const seen = new Uint8Array(total);
  const queue = new Int32Array(total);
  let tail = 0;
  const edge: number[] = [];
  const push = (p: number) => {
    if (seen[p]) return;
    const d = distance(p);
    if (d <= limit) {
      seen[p] = 1;
      queue[tail++] = p;
    } else if (d <= soft) {
      seen[p] = 2;
      edge.push(p);
    }
  };
  for (let x = 0; x < width; x++) {
    push(x);
    push((height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    push(y * width);
    push(y * width + width - 1);
  }
  for (let head = 0; head < tail; head++) {
    const p = queue[head]!;
    const x = p % width;
    if (x > 0) push(p - 1);
    if (x < width - 1) push(p + 1);
    if (p >= width) push(p - width);
    if (p < total - width) push(p + width);
  }
  // El contorno queda a medias, para que no se vea dentado. Se calcula antes de borrar.
  const alphas = edge.map((p) => Math.round(255 * ((distance(p) - limit) / (soft - limit))));
  for (let i = 0; i < tail; i++) data[queue[i]! * 4 + 3] = 0;
  edge.forEach((p, i) => (data[p * 4 + 3] = Math.min(data[p * 4 + 3]!, alphas[i]!)));
  return tail / total;
}

/** Rectángulo con contenido visible: sirve para centrar el logo solo. */
export function contentBox({ data, width, height }: Pixels) {
  let [x0, y0, x1, y1] = [width, height, -1, -1];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3]! < 40) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  return x1 < 0 ? { x: 0, y: 0, width, height } : { x: x0, y: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
}
