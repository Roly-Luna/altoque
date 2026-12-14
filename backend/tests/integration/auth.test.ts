// Flujo 1: registro e inicio de sesión (sesiones del lado del servidor).
import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@backend/services/prisma";
import { loginUser, registerUser } from "@backend/modules/auth/auth.service";
import { revokeSessionToken, validateSessionToken } from "@backend/modules/auth/session.service";
import { createOrganizer, findOrganizerContext } from "@backend/modules/organizers/organizer.service";
import { expectAppError, makeUser, PASSWORD, resetDatabase } from "../support/fixtures";

beforeAll(resetDatabase);

describe("registro e inicio de sesión", () => {
  it("registra un jugador, guarda la contraseña con hash y crea una sesión válida", async () => {
    const { user, session } = await registerUser({
      fullName: "Ana Torres",
      email: "Ana.Torres@Test.local",
      password: PASSWORD,
    });
    expect(user.email).toBe("ana.torres@test.local");
    expect(user.roles).toEqual(["PLAYER"]);

    const stored = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(stored.passwordHash).not.toContain(PASSWORD);
    expect(stored.passwordHash.startsWith("$argon2id$")).toBe(true);

    // La BD guarda solo el HMAC del token, nunca el token en claro.
    const row = await prisma.session.findFirstOrThrow({ where: { userId: user.id } });
    expect(row.tokenHash).not.toBe(session.token);

    const active = await validateSessionToken(session.token, { renew: false });
    expect(active?.user.id).toBe(user.id);
  });

  it("rechaza correos duplicados y contraseñas débiles", async () => {
    await expectAppError(
      registerUser({ fullName: "Ana Otra", email: "ana.torres@test.local", password: PASSWORD }),
      "CONFLICT",
    );
    await expectAppError(registerUser({ fullName: "Débil", email: "debil@test.local", password: "123" }), "VALIDATION_ERROR");
  });

  it("inicia sesión con credenciales correctas y falla con incorrectas sin revelar cuál falló", async () => {
    const u = await makeUser();
    const { session } = await loginUser({ email: u.email, password: PASSWORD });
    expect(await validateSessionToken(session.token, { renew: false })).not.toBeNull();

    const wrong = (await expectAppError(loginUser({ email: u.email, password: "otra-clave-123" }), "INVALID_CREDENTIALS")) as Error;
    const missing = (await expectAppError(
      loginUser({ email: "noexiste@test.local", password: "otra-clave-123" }),
      "INVALID_CREDENTIALS",
    )) as Error;
    expect(wrong.message).toBe(missing.message);
  });

  it("cerrar sesión invalida el token", async () => {
    const u = await makeUser();
    await revokeSessionToken(u.token);
    expect(await validateSessionToken(u.token, { renew: false })).toBeNull();
    expect(await validateSessionToken("token-inventado", { renew: false })).toBeNull();
  });
});

describe("creación de organizador", () => {
  it("convierte a un jugador en organizador sin duplicar la cuenta", async () => {
    const u = await makeUser("Carlos Organizador");
    expect(await findOrganizerContext(u.id)).toBeNull();

    await createOrganizer(u, { name: "Pichangas de Prueba" });
    const ctx = await findOrganizerContext(u.id);
    expect(ctx?.organizerName).toBe("Pichangas de Prueba");
    expect(ctx?.memberRole).toBe("OWNER");

    const stored = await prisma.user.findUniqueOrThrow({ where: { id: u.id } });
    expect(stored.roles).toEqual(expect.arrayContaining(["PLAYER", "ORGANIZER"]));
    expect(await prisma.user.count({ where: { email: u.email } })).toBe(1);

    // Suscripción de demostración: sin cobros reales.
    const sub = await prisma.subscription.findFirstOrThrow({ where: { organizerId: ctx!.organizerId }, include: { plan: true } });
    expect(sub.plan.code).toBe("DEMO");

    // Es idempotente: una segunda llamada no crea otra organización.
    await createOrganizer(u, { name: "Otra" });
    expect(await prisma.organizerMember.count({ where: { userId: u.id } })).toBe(1);
  });
});
