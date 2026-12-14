// Almacenamiento de archivos en disco (volumen Docker "uploads_data").
// Los archivos NUNCA se sirven estáticamente: cada descarga pasa por un Route
// Handler que verifica permisos. Las claves las genera el servidor.
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "../config/env";
import { AppError } from "../utils/errors";
import { sha256Hex } from "../utils/crypto";

export type UploadKind = "receipt" | "image";

const SIGNATURES: { mime: string; ext: string; test: (b: Buffer) => boolean }[] = [
  { mime: "image/jpeg", ext: "jpg", test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  {
    mime: "image/png",
    ext: "png",
    test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  {
    mime: "image/webp",
    ext: "webp",
    test: (b) => b.subarray(0, 4).toString("ascii") === "RIFF" && b.subarray(8, 12).toString("ascii") === "WEBP",
  },
  { mime: "application/pdf", ext: "pdf", test: (b) => b.subarray(0, 5).toString("ascii") === "%PDF-" },
];

const ALLOWED: Record<UploadKind, string[]> = {
  receipt: ["image/jpeg", "image/png", "image/webp", "application/pdf"],
  image: ["image/jpeg", "image/png", "image/webp"],
};

const KEY_PATTERN = /^[a-z]+(\/[a-z0-9-]+)*\/[a-z0-9-]+\.(jpg|png|webp|pdf|csv)$/;

export function uploadRoot(): string {
  return path.resolve(env().UPLOAD_DIR);
}

function resolveKey(key: string): string {
  if (!KEY_PATTERN.test(key)) throw new AppError("VALIDATION_ERROR", "Clave de archivo inválida.");
  const root = uploadRoot();
  const full = path.resolve(root, key);
  if (!full.startsWith(root + path.sep)) throw new AppError("FORBIDDEN", "Ruta de archivo no permitida.");
  return full;
}

export interface ValidatedFile {
  buffer: Buffer;
  mime: string;
  ext: string;
  size: number;
  sha256: string;
}

/**
 * Valida un archivo subido: tamaño máximo, tipo MIME declarado Y firma real
 * (magic bytes). No se confía en la extensión ni en el MIME del navegador.
 */
export async function validateUpload(file: unknown, kind: UploadKind): Promise<ValidatedFile> {
  if (!(file instanceof File) && !(file instanceof Blob)) {
    throw new AppError("VALIDATION_ERROR", "Adjunta un archivo.", { file: "Adjunta un archivo" });
  }
  const maxBytes = env().MAX_UPLOAD_MB * 1024 * 1024;
  if (file.size === 0) throw new AppError("VALIDATION_ERROR", "El archivo está vacío.", { file: "El archivo está vacío" });
  if (file.size > maxBytes) {
    throw new AppError("PAYLOAD_TOO_LARGE", `El archivo supera el máximo de ${env().MAX_UPLOAD_MB} MB.`, {
      file: `Máximo ${env().MAX_UPLOAD_MB} MB`,
    });
  }
  const allowed = ALLOWED[kind];
  if (file.type && !allowed.includes(file.type)) {
    throw new AppError("UNSUPPORTED_MEDIA", "Tipo de archivo no permitido.", { file: "Formato no permitido" });
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  const signature = SIGNATURES.find((s) => s.test(buffer));
  if (!signature || !allowed.includes(signature.mime)) {
    throw new AppError(
      "UNSUPPORTED_MEDIA",
      kind === "receipt" ? "Sube una imagen JPG, PNG, WEBP o un PDF." : "Sube una imagen JPG, PNG o WEBP.",
      { file: "Formato no permitido" },
    );
  }
  return { buffer, mime: signature.mime, ext: signature.ext, size: buffer.length, sha256: sha256Hex(buffer) };
}

/** Guarda bytes bajo un prefijo ("receipts/<orgId>") y devuelve la clave. */
export async function saveFile(prefix: string, data: Buffer, ext: string): Promise<string> {
  const key = `${prefix}/${randomUUID()}.${ext}`;
  const full = resolveKey(key);
  await mkdir(path.dirname(full), { recursive: true, mode: 0o750 });
  await writeFile(full, data, { mode: 0o640 });
  return key;
}

export async function readStoredFile(key: string): Promise<Buffer> {
  try {
    return await readFile(resolveKey(key));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      throw new AppError("NOT_FOUND", "El archivo ya no está disponible.");
    }
    throw error;
  }
}

export async function deleteStoredFile(key: string): Promise<boolean> {
  try {
    await rm(resolveKey(key));
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return false;
    throw error;
  }
}

export async function storedFileExists(key: string): Promise<boolean> {
  try {
    await stat(resolveKey(key));
    return true;
  } catch {
    return false;
  }
}

export function mimeForKey(key: string): string {
  const ext = key.split(".").pop();
  return (
    { jpg: "image/jpeg", png: "image/png", webp: "image/webp", pdf: "application/pdf", csv: "text/csv" }[ext ?? ""] ??
    "application/octet-stream"
  );
}
