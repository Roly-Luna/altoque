import { randomUUID } from "node:crypto";
import { query, queryOne } from "@/server/db";
import { createEvent } from "@/server/events";
import { signInWithGoogle } from "@/server/organizers";
import { readSession, createSessionToken } from "@/server/session";
import { submitPayment } from "@/server/registrations";
import { toLimaParts } from "@/lib/format";

/** JPEG mínimo válido por firma (suficiente para la validación de bytes). */
export const JPEG = { buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46]), mime: "image/jpeg" };

let dniSeq = 10_000_000 + Math.floor(Math.random() * 80_000_000);
export const nextDni = () => String(dniSeq++);

export async function makeOrganizer(opts: { yape?: string | null; email?: string; dni?: string | null } = {}) {
  const sub = randomUUID();
  const created = await signInWithGoogle({ sub, email: opts.email ?? `${sub.slice(0, 8)}@gmail.com`, name: "Ana Pérez" });
  const yape = opts.yape === undefined ? "987654321" : opts.yape;
  const dni = opts.dni === undefined ? nextDni() : opts.dni;
  await query(`UPDATE organizers SET yape_phone = $2, holder_name = 'Ana P.', dni = $3 WHERE id = $1`, [created.id, yape, dni]);
  const organizer = await readSession((await createSessionToken(created.id, created.session_version)).token);
  return organizer!;
}

export function futureInput(overrides: Record<string, unknown> = {}) {
  const start = toLimaParts(new Date(Date.now() + 3 * 86_400_000));
  return { name: "Pichanga martes", venue: "La Bombonera", date: start.date, startTime: "20:00", endTime: "21:00", price: "15", capacity: 4, ...overrides };
}

export async function makeEvent(overrides: Record<string, unknown> = {}) {
  const organizer = await makeOrganizer();
  const event = await createEvent(organizer, futureInput(overrides));
  return { organizer, event };
}

let op = 100000;
export function payment(overrides: Record<string, unknown> = {}) {
  return {
    fullName: "Carlos Ramírez",
    docType: "DNI",
    docNumber: "71234567",
    spots: 1,
    guests: [],
    method: "YAPE",
    operationNumber: String(op++),
    receiptAmountCents: 1500 * Number(overrides.spots ?? 1),
    acceptTerms: true,
    ...overrides,
  };
}

export const pay = (slug: string, overrides: Record<string, unknown> = {}) => submitPayment(slug, payment(overrides), JPEG);

export const registration = (code: string) => queryOne<Record<string, unknown>>(`SELECT * FROM registrations WHERE code = $1`, [code]);
