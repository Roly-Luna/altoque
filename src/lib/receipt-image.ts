// Procesamiento de la captura de pago EN EL NAVEGADOR (cero costo de servidor):
//  1. OCR con tesseract.js para leer el número de operación y el monto.
//  2. Compresión a JPEG (~100 KB) antes de subirla, para ocupar poco en la base de datos.
import { extractAmountCents, extractOperationNumber } from "./receipt-parse";

export interface ReceiptScan {
  operationNumber: string | null;
  amountCents: number | null;
}

/**
 * Lee la captura. El número de operación no se puede escribir a mano, así que si falta algún dato
 * se intenta otra vez con la imagen ampliada y en alto contraste. Devuelve null en lo que no pudo leer.
 * Lanza un error si el lector no cargó (sin internet).
 */
export async function scanReceipt(file: File, onProgress?: (pct: number) => void): Promise<ReceiptScan> {
  const { createWorker, PSM } = await import("tesseract.js");
  const worker = await createWorker("spa", 1, {
    logger: (m) => {
      if (m.status === "recognizing text") onProgress?.(Math.round(m.progress * 100));
    },
  });
  try {
    const read = async (image: Blob | HTMLCanvasElement, mode: (typeof PSM)["AUTO"] | (typeof PSM)["SPARSE_TEXT"]): Promise<ReceiptScan> => {
      // El modo por defecto (un solo bloque) pierde el «S/» pequeño que va junto al monto grande.
      await worker.setParameters({ tessedit_pageseg_mode: mode });
      const { data } = await worker.recognize(image);
      return { operationNumber: extractOperationNumber(data.text), amountCents: extractAmountCents(data.text) };
    };
    const first = await read(file, PSM.AUTO);
    if (first.operationNumber && first.amountCents) return first;
    const second = await read(await highContrast(file), PSM.SPARSE_TEXT);
    return { operationNumber: first.operationNumber ?? second.operationNumber, amountCents: first.amountCents ?? second.amountCents };
  } finally {
    await worker.terminate();
  }
}

/** Escala a ~1600 px de ancho, pasa a grises y estira el contraste (ayuda con texto claro o capturas chicas). */
async function highContrast(file: File): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1600 / bitmap.width, 3);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const px = image.data;
  for (let i = 0; i < px.length; i += 4) {
    const gray = 0.3 * px[i]! + 0.59 * px[i + 1]! + 0.11 * px[i + 2]!;
    px[i] = px[i + 1] = px[i + 2] = (gray - 128) * 1.8 + 128; // Uint8Clamped recorta a 0–255
  }
  ctx.putImageData(image, 0, 0);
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
