import type { z } from "zod";
import { AppError } from "../utils/errors";

/** Valida con Zod y lanza un AppError 422 con errores por campo. */
export function parseInput<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = issue.path.join(".") || "_";
    fields[key] ??= issue.message;
  }
  throw new AppError("VALIDATION_ERROR", "Revisa los datos ingresados.", fields);
}

export const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Valida identificadores de ruta antes de consultar la BD. */
export function assertUuid(value: string, what = "El recurso") {
  if (!uuidPattern.test(value)) throw new AppError("NOT_FOUND", `${what} no existe o no tienes acceso.`);
  return value;
}
