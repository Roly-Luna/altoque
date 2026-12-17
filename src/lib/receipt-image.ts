// Procesamiento de la captura de pago EN EL NAVEGADOR (cero costo de servidor):
//  1. OCR con tesseract.js para leer el número de operación y el monto.
//  2. Compresión a JPEG (~100 KB) antes de subirla, para ocupar poco en la base de datos.
import { AMOUNT_HEADING, amountCandidates, extractOperationNumber, repairSmallSign, resolveAmount, type AmountCandidate } from "./receipt-parse";

export interface ReceiptScan {
  operationNumber: string | null;
  /** Montos posibles: `resolveAmount(amounts, total)` decide. Cambia si la persona cambia la cantidad de cupos. */
  amounts: AmountCandidate[];
}

type Box = { x0: number; y0: number; x1: number; y1: number };

/**
 * Lee la captura varias veces, de la lectura más barata a la más insistente, y para en cuanto tiene el
 * número de operación y un monto igual al esperado. Lanza un error si el lector no cargó (sin internet).
 */
export async function scanReceipt(file: File, expectedCents: number, onProgress?: (pct: number) => void): Promise<ReceiptScan> {
  const { createWorker, PSM } = await import("tesseract.js");
  let pass = 0;
  const worker = await createWorker("spa", 1, {
    logger: (m) => {
      if (m.status === "recognizing text") onProgress?.(Math.min(99, Math.round(((pass + m.progress) / 4) * 100)));
    },
  });
  const scan: ReceiptScan = { operationNumber: null, amounts: [] };
  /** Zonas donde puede estar el monto: la línea más alta y lo que va debajo del título. */
  const targets: { box: Box; pad: number }[] = [];
  const done = () => !!scan.operationNumber && resolveAmount(scan.amounts, expectedCents) === expectedCents;

  async function read(image: Blob | HTMLCanvasElement, mode: string, scale = 1): Promise<void> {
    await worker.setParameters({ tessedit_pageseg_mode: mode as (typeof PSM)["AUTO"], tessedit_char_whitelist: "" });
    const { data } = await worker.recognize(image, {}, { text: true, blocks: true });
    scan.operationNumber ??= extractOperationNumber(data.text);
    scan.amounts.push(...amountCandidates(data.text));
    pass++;

    // El monto es la línea con los dígitos más altos de la captura.
    const lines = (data.blocks ?? []).flatMap((b) => b.paragraphs).flatMap((p) => p.lines);
    let best: { box: Box; height: number; symbols: { text: string; height: number }[] } | null = null;
    let underHeading: Box | null = null;
    for (const line of lines) {
      const { x0, y0, x1, y1 } = line.bbox;
      if (AMOUNT_HEADING.test(line.text)) underHeading ??= { x0: Math.min(x0, 0), y0: y1 + (y1 - y0) * 0.15, x1: x1 * 2, y1: y1 + (y1 - y0) * 4 };
      const symbols = line.words.flatMap((w) => w.symbols).map((s) => ({ text: s.text, height: s.bbox.y1 - s.bbox.y0 }));
      const digits = symbols.filter((s) => /\d/.test(s.text));
      // Ni fechas, ni horas, ni números de operación.
      if (digits.length === 0 || digits.length < symbols.length / 2 || /:|\d{6}|[a-z]{2}/.test(line.text)) continue;
      const height = Math.max(...digits.map((d) => d.height));
      if (!best || height > best.height) best = { box: line.bbox, height, symbols };
    }
    const repaired = best && repairSmallSign(best.symbols);
    // Deducido por tamaño: cuenta como «likely», no como un «S/» leído.
    if (repaired) scan.amounts.push(...amountCandidates(repaired).map((c) => (c.trust === "sure" ? { ...c, trust: "likely" as const } : c)));
    for (const [box, pad] of [[underHeading, 0], [best?.box, 1]] as const) if (box) targets.push({ box: scaleBox(box, 1 / scale), pad });
  }

  try {
    // El modo por defecto (un solo bloque) pierde el «S/» pequeño que va junto al monto grande.
    await read(file, PSM.AUTO);
    if (done()) return scan;
    const enhanced = await render(file, { contrast: true });
    await read(enhanced.canvas, PSM.SPARSE_TEXT, enhanced.scale);
    if (done()) return scan;

    // Último intento: solo el monto, ampliado, sin el «S/» pequeño y limitado a los caracteres de un monto.
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_WORD, tessedit_char_whitelist: "S/0123456789.," });
    for (const { box, pad } of targets) {
      const crop = await render(file, { crop: box, pad });
      const isolated = isolateAmount(crop.canvas);
      if (!isolated) continue;
      const { data } = await worker.recognize(isolated);
      // Bajo un título para que también se acepte sin «S/».
      scan.amounts.push(...amountCandidates(`Monto\n${data.text}`));
    }
    pass++;
    if (!scan.operationNumber) await read((await render(file, { contrast: true, invert: true })).canvas, PSM.AUTO);
    return scan;
  } finally {
    await worker.terminate();
  }
}

const scaleBox = (b: Box, k: number): Box => ({ x0: b.x0 * k, y0: b.y0 * k, x1: b.x1 * k, y1: b.y1 * k });

/** Dibuja la captura (o un recorte) a buen tamaño, en grises y con el contraste estirado. */
async function render(file: File, options: { contrast?: boolean; invert?: boolean; crop?: Box; pad?: number }): Promise<{ canvas: HTMLCanvasElement; scale: number }> {
  const bitmap = await createImageBitmap(file);
  let sx = 0, sy = 0, sw = bitmap.width, sh = bitmap.height;
  let scale = Math.min(1600 / bitmap.width, 3);
  if (options.crop) {
    const { x0, y0, x1, y1 } = options.crop;
    const margin = (y1 - y0) * (options.pad ?? 0);
    sx = Math.max(0, x0 - margin * 1.2); // margen a la izquierda: ahí está el «S/»
    sy = Math.max(0, y0 - margin * 0.35);
    sw = Math.min(bitmap.width - sx, x1 - x0 + margin * 2.4);
    sh = Math.min(bitmap.height - sy, y1 - y0 + margin * 0.7);
    scale = Math.min(4, 1600 / sw, 260 / sh);
  }
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(sw * scale));
  canvas.height = Math.max(1, Math.round(sh * scale));
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const px = image.data;
  for (let i = 0; i < px.length; i += 4) {
    let gray = 0.3 * px[i]! + 0.59 * px[i + 1]! + 0.11 * px[i + 2]!;
    if (options.contrast) gray = (gray - 128) * 1.8 + 128; // Uint8Clamped recorta a 0–255
    px[i] = px[i + 1] = px[i + 2] = options.invert ? 255 - gray : gray;
  }
  ctx.putImageData(image, 0, 0);
  return { canvas, scale };
}

/**
 * Aísla el monto: se queda con el renglón más alto, quita por tamaño el «S/» pequeño de la izquierda y
 * lo devuelve en negro sobre blanco. Mira los píxeles, así que sirve aunque el OCR haya confundido el símbolo.
 */
function isolateAmount(source: HTMLCanvasElement): HTMLCanvasElement | null {
  const { width: w, height: h } = source;
  const px = source.getContext("2d")!.getImageData(0, 0, w, h).data;
  // El fondo es el gris más frecuente; tinta es lo que se aleja lo suficiente.
  const histogram = new Uint32Array(32);
  for (let i = 0; i < w * h; i++) histogram[px[i * 4]! >> 3]!++;
  const background = histogram.indexOf(Math.max(...histogram)) * 8 + 4;
  let far = 0;
  for (let i = 0; i < w * h; i++) far = Math.max(far, Math.abs(px[i * 4]! - background));
  const ink = (x: number, y: number) => Math.abs(px[(y * w + x) * 4]! - background) > far * 0.5;

  const runs = (size: number, filled: (i: number) => boolean) => {
    const out: [number, number][] = [];
    for (let i = 0, start = -1; i <= size; i++) {
      const on = i < size && filled(i);
      if (on && start < 0) start = i;
      if (!on && start >= 0) {
        out.push([start, i]);
        start = -1;
      }
    }
    return out;
  };
  // El borde de la tarjeta de Yape entra como una franja llena a los lados: se descarta.
  const solid = (x: number) => {
    let n = 0;
    for (let y = 0; y < h; y++) if (ink(x, y)) n++;
    return n > h * 0.85;
  };
  let from = 0, to = w;
  for (let x = 0; x < w * 0.25; x++) if (solid(x)) from = x + 3;
  for (let x = w - 1; x > w * 0.75; x--) if (solid(x)) to = x - 2;
  const rowHasInk = (y: number) => {
    for (let x = from; x < to; x++) if (ink(x, y)) return true;
    return false;
  };
  const row = runs(h, rowHasInk).sort((a, b) => b[1] - b[0] - (a[1] - a[0]))[0];
  if (!row || row[1] - row[0] < 12) return null;
  const [top, bottom] = row;

  const glyphs = runs(w, (x) => {
    if (x < from || x >= to) return false;
    for (let y = top; y < bottom; y++) if (ink(x, y)) return true;
    return false;
  }).map(([x0, x1]) => {
    let y0 = bottom, y1 = top;
    for (let y = top; y < bottom; y++) for (let x = x0; x < x1; x++) {
      if (!ink(x, y)) continue;
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y + 1);
    }
    return { x0, x1, height: y1 - y0 };
  });
  const tall = Math.max(...glyphs.map((g) => g.height));
  while (glyphs.length > 1 && glyphs[0]!.height < tall * 0.8) glyphs.shift();

  if (glyphs.length === 0) return null;
  const left = glyphs[0]!.x0, right = glyphs.at(-1)!.x1;
  const scale = 64 / (bottom - top);
  const pad = 24;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round((right - left) * scale) + pad * 2;
  canvas.height = 64 + pad * 2;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(source, left, top, right - left, bottom - top, pad, pad, canvas.width - pad * 2, 64);
  // Negro sobre blanco, con los bordes suaves: sirve igual para capturas claras y oscuras.
  const area = ctx.getImageData(pad, pad, canvas.width - pad * 2, 64);
  for (let i = 0; i < area.data.length; i += 4) {
    const strength = Math.min(1, Math.max(0, (Math.abs(area.data[i]! - background) / far - 0.25) / 0.5));
    area.data[i] = area.data[i + 1] = area.data[i + 2] = 255 * (1 - strength);
  }
  ctx.putImageData(area, pad, pad);
  return canvas;
}

/** Comprime bajando tamaño y calidad hasta que entre en maxBytes. */
export async function compressToFit(file: File, maxBytes: number, maxSide = 1200): Promise<Blob> {
  let side = maxSide;
  let blob: Blob = file;
  for (const quality of [0.75, 0.65, 0.55, 0.45]) {
    blob = await compressImage(file, side, quality);
    if (blob.size <= maxBytes) return blob;
    side = Math.round(side * 0.8);
  }
  throw new Error("La imagen es demasiado pesada. Prueba con otra.");
}

/** Reduce la imagen a un ancho máximo y la re-codifica como JPEG. */
export async function compressImage(file: File, maxSide = 1100, quality = 0.72): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  return blob && blob.size < file.size ? blob : file;
}
