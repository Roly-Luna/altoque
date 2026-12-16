import "server-only";
import path from "node:path";
import { createWorker, PSM } from "tesseract.js";
import { extractAmountCents, extractOperationNumber, extractSecurityCode } from "@/lib/receipt-parse";
import { AppError } from "./errors";

export async function readReceipt(image: Buffer, yape: boolean) {
  const worker = await createWorker("spa", 1, {
    langPath: path.resolve("node_modules/@tesseract.js-data/spa/4.0.0_best_int"),
    cacheMethod: "none",
    errorHandler: () => console.error("receipt.ocr_failed"),
  });
  try {
    for (const mode of [PSM.AUTO, PSM.SPARSE_TEXT]) {
      await worker.setParameters({ tessedit_pageseg_mode: mode });
      const { data: { text } } = await worker.recognize(image);
      const securityCode = yape ? extractSecurityCode(text) : null;
      const operationNumber = extractOperationNumber(text);
      const receiptAmountCents = extractAmountCents(text);
      if (operationNumber && receiptAmountCents && (!yape || securityCode)) {
        return { securityCode, operationNumber, receiptAmountCents };
      }
    }
    throw new AppError("VALIDATION_ERROR", `No se pudo leer ${yape ? "el código de seguridad, " : ""}la operación o el monto. Sube la captura completa. No vuelvas a pagar.`);
  } finally {
    await worker.terminate();
  }
}
