// Procesamiento de la captura de pago EN EL NAVEGADOR (cero costo de servidor):
//  1. OCR con tesseract.js para leer el número de operación y el monto.
//  2. Compresión a JPEG (~100 KB) antes de subirla, para ocupar poco en la base de datos.
import { extractAmountCents, extractOperationNumber } from "./receipt-parse";

export interface ReceiptScan {
  operationNumber: string | null;
  amountCents: number | null;
}

/** Lee la captura. Si el OCR falla (sin internet, imagen ilegible), devuelve nulos y el usuario escribe el número. */
export async function scanReceipt(file: File, onProgress?: (pct: number) => void): Promise<ReceiptScan> {
  try {
    const { createWorker } = await import("tesseract.js");
    const worker = await createWorker("spa", 1, {
      logger: (m) => {
        if (m.status === "recognizing text") onProgress?.(Math.round(m.progress * 100));
      },
    });
    try {
      const { data } = await worker.recognize(file);
      return { operationNumber: extractOperationNumber(data.text), amountCents: extractAmountCents(data.text) };
    } finally {
      await worker.terminate();
    }
  } catch {
    return { operationNumber: null, amountCents: null };
  }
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
