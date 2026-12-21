import "server-only";
import { isUniqueViolation, queryOne } from "./db";
import { env } from "./env";
import { AppError } from "./errors";
import { decodeSigned, encodeSigned, type Organizer } from "./session";
import { parse } from "./validate";
import { dniConfirmSchema, dniSchema } from "@/lib/validators";

// DNI de la organizadora: una cuenta por persona. Si hay DNI_API_TOKEN se muestra el nombre del
// titular (consulta a decolecta.com, que publica los datos de RENIEC) para que confirme que es suyo.
// Paso 1 (lookup): valida y busca el nombre; devuelve un token firmado con el resultado.
// Paso 2 (confirm): guarda el DNI y el nombre del token. Así no se consulta dos veces.

const MAX_LOOKUPS = 5;
const TOKEN_MINUTES = 15;

interface DniToken {
  o: string;
  d: string;
  n: string | null;
  e: number;
}

/** Arma el nombre a partir de la respuesta del proveedor, con varios formatos posibles. */
export function nameFromProvider(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const s = (k: string) => (typeof b[k] === "string" ? (b[k] as string).trim() : "");
  const full = s("full_name") || s("nombreCompleto") || s("nombre_completo");
  const parts = [s("first_name") || s("nombres"), s("first_last_name") || s("apellidoPaterno") || s("apellido_paterno"), s("second_last_name") || s("apellidoMaterno") || s("apellido_materno")]
    .filter(Boolean)
    .join(" ");
  const name = (parts || full).replace(/\s+/g, " ").trim();
  return name ? name.slice(0, 120) : null;
}

async function lookupName(dni: string): Promise<string | null> {
  const token = env().DNI_API_TOKEN;
  if (!token) return null;
  try {
    const res = await fetch(`https://api.decolecta.com/v1/reniec/dni?numero=${dni}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
    if (res.status === 404 || res.status === 422) throw new AppError("VALIDATION_ERROR", "No encontramos ese DNI. Revisa los números.", { dni: "DNI no encontrado" });
    if (!res.ok) return null;
    return nameFromProvider(await res.json());
  } catch (error) {
    if (error instanceof AppError) throw error;
    // Si el proveedor no responde, se guarda el DNI sin nombre: no se bloquea a nadie.
    return null;
  }
}

async function assertFree(organizerId: string, dni: string) {
  const taken = await queryOne(`SELECT 1 FROM organizers WHERE dni = $1 AND id <> $2`, [dni, organizerId]);
  if (taken) throw new AppError("CONFLICT", "Ese DNI ya tiene una cuenta en Al Toque. Ingresa con esa cuenta o escríbenos si no es tuya.", { dni: "Ya registrado" });
}

export async function lookupDni(organizer: Organizer, input: unknown) {
  if (organizer.dni) throw new AppError("INVALID_STATE", "Tu DNI ya está registrado.");
  const { dni } = parse(dniSchema, input);
  await assertFree(organizer.id, dni);
  let name: string | null = null;
  if (env().DNI_API_TOKEN) {
    const row = await queryOne<{ dni_lookups: number }>(
      `UPDATE organizers SET dni_lookups = dni_lookups + 1 WHERE id = $1 AND dni_lookups < $2 RETURNING dni_lookups`,
      [organizer.id, MAX_LOOKUPS],
    );
    // Pasado el límite se guarda sin nombre: la cuenta de la empresa puede revisarlo después.
    if (row) name = await lookupName(dni);
  }
  const token = await encodeSigned({ o: organizer.id, d: dni, n: name, e: Date.now() + TOKEN_MINUTES * 60_000 } satisfies DniToken);
  return { dni, name, token };
}

export async function confirmDni(organizer: Organizer, input: unknown) {
  if (organizer.dni) throw new AppError("INVALID_STATE", "Tu DNI ya está registrado.");
  const { token } = parse(dniConfirmSchema, input);
  const data = await decodeSigned<DniToken>(token);
  if (!data || data.o !== organizer.id || data.e < Date.now() || !/^\d{8}$/.test(data.d)) {
    throw new AppError("VALIDATION_ERROR", "La verificación venció. Vuelve a escribir tu DNI.");
  }
  await assertFree(organizer.id, data.d);
  try {
    await queryOne(`UPDATE organizers SET dni = $2, dni_name = $3 WHERE id = $1 AND dni IS NULL`, [organizer.id, data.d, data.n]);
  } catch (error) {
    if (isUniqueViolation(error)) throw new AppError("CONFLICT", "Ese DNI ya tiene una cuenta en Al Toque.", { dni: "Ya registrado" });
    throw error;
  }
  return { ok: true };
}
