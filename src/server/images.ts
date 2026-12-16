import { AppError } from "./errors";

// Valida imágenes por su contenido real (firma binaria), no por el nombre ni el MIME declarado.
const SIGNATURES: { mime: string; test: (b: Buffer) => boolean }[] = [
  { mime: "image/jpeg", test: (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: "image/png", test: (b) => b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { mime: "image/webp", test: (b) => b.length > 12 && b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP" },
];

export async function readImage(file: FormDataEntryValue | null, maxBytes: number, label: string) {
  if (!(file instanceof Blob) || file.size === 0) {
    throw new AppError("VALIDATION_ERROR", `Adjunta ${label}.`, { file: `Adjunta ${label}` });
  }
  if (file.size > maxBytes) {
    throw new AppError("PAYLOAD_TOO_LARGE", `La imagen supera ${Math.round(maxBytes / 1000)} KB.`, { file: "Imagen demasiado grande" });
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  const signature = SIGNATURES.find((s) => s.test(buffer));
  if (!signature) {
    throw new AppError("UNSUPPORTED_MEDIA", "Sube una imagen JPG, PNG o WEBP.", { file: "Formato no permitido" });
  }
  return { buffer, mime: signature.mime };
}
