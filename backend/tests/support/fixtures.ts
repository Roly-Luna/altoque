// Fábricas de datos para las pruebas de integración. Todo pasa por los
// servicios reales (validación, autorización y transacciones incluidas).
import { prisma } from "@backend/services/prisma";
import { registerUser } from "@backend/modules/auth/auth.service";
import { createOrganizer, requireOrganizerContext, type OrganizerContext } from "@backend/modules/organizers/organizer.service";
import { changeEventStatus, createEvent } from "@backend/modules/events/event.service";
import { createPaymentMethod } from "@backend/modules/payments/payment-method.service";
import { toLimaParts } from "@shared/format";
import type { EventFormInput } from "@shared/validators";

let counter = 0;
const unique = () => `${Date.now().toString(36)}${(counter++).toString(36)}`;

/** Vacía todas las tablas de la BD de pruebas (excepto el historial de migraciones). */
export async function resetDatabase() {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (tables.length > 0) {
    await prisma.$executeRawUnsafe(
      `TRUNCATE TABLE ${tables.map((t) => `"public"."${t.tablename}"`).join(", ")} RESTART IDENTITY CASCADE`,
    );
  }
  await prisma.plan.create({
    data: {
      code: "DEMO",
      name: "Demostración",
      description: "Plan de pruebas",
      priceCents: 0,
      priceWithIgvCents: 0,
      interval: "MONTHLY",
      features: [],
      maxPublishedEvents: null,
      isPublic: false,
    },
  });
  await prisma.plan.create({
    data: {
      code: "EVENT_SINGLE",
      name: "Evento individual",
      description: "Plan de pruebas",
      priceCents: 1000,
      priceWithIgvCents: 1180,
      interval: "ONE_TIME",
      features: [],
      maxPublishedEvents: 1,
    },
  });
  await prisma.plan.create({
    data: {
      code: "PRO_MONTHLY",
      name: "Plan Pro",
      description: "Plan de pruebas",
      priceCents: 4000,
      priceWithIgvCents: 4720,
      interval: "MONTHLY",
      features: [],
      maxPublishedEvents: null,
    },
  });
}

export const PASSWORD = "ClaveSegura123";

export async function makeUser(name = "Jugador Prueba") {
  const email = `u${unique()}@test.local`;
  const { user, session } = await registerUser({ fullName: name, email, password: PASSWORD });
  return { ...user, email, token: session.token };
}

export async function makeOrganizer(name = "Organizador Prueba") {
  const user = await makeUser(name);
  await createOrganizer(user, { name: `Org ${unique()}` });
  const ctx = await requireOrganizerContext(user.id);
  await createPaymentMethod(ctx, { type: "YAPE", holderName: "Titular Prueba", phoneNumber: "987654321" });
  return { user, ctx };
}

/** Fecha (YYYY-MM-DD, hora de Lima) a `days` días de hoy. */
export function limaDate(days: number) {
  return toLimaParts(new Date(Date.now() + days * 24 * 60 * 60 * 1000)).date;
}

export function eventInput(overrides: Partial<EventFormInput> = {}): EventFormInput {
  return {
    name: `Pichanga de prueba ${unique()}`,
    description: "Evento de prueba",
    sport: "FOOTBALL",
    modality: "F7",
    format: "PICHANGA",
    date: limaDate(5),
    startTime: "20:00",
    endTime: "22:00",
    venue: "Cancha de prueba",
    address: "Av. Prueba 123",
    district: "Miraflores",
    price: "15.00",
    maxParticipants: 14,
    teamCount: 2,
    teamCapacity: 7,
    reservationMinutes: 60,
    ...overrides,
  } as EventFormInput;
}

export async function makePublishedEvent(ctx: OrganizerContext, overrides: Partial<EventFormInput> = {}) {
  const event = await createEvent(ctx, eventInput(overrides));
  return changeEventStatus(ctx, event.id, { action: "publish" });
}

/** PNG mínimo válido (firma correcta) para simular una captura de Yape/Plin. */
export function pngFile(name = "captura.png") {
  const bytes = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    "base64",
  );
  return new File([bytes], name, { type: "image/png" });
}

/** Espera que la promesa falle con el código de error de dominio indicado. */
export async function expectAppError(promise: Promise<unknown>, code: string) {
  try {
    await promise;
  } catch (error) {
    const actual = (error as { code?: string }).code;
    if (actual !== code) throw new Error(`Se esperaba ${code} y se obtuvo ${actual ?? String(error)}`);
    return error;
  }
  throw new Error(`Se esperaba el error ${code}, pero la operación tuvo éxito`);
}
