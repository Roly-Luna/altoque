import type { z } from "zod";
import { AppError } from "./errors";

/** Valida con Zod y convierte los errores en un 422 con mensaje por campo. */
export function parse<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = issue.path.join(".") || "form";
    fields[key] ??= issue.message;
  }
  throw new AppError("VALIDATION_ERROR", Object.values(fields)[0] ?? "Revisa los datos.", fields);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function assertUuid(id: string, what: string) {
  if (!UUID.test(id)) throw new AppError("NOT_FOUND", `${what} no existe o no tienes acceso.`);
}
