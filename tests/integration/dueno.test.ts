import { afterEach, describe, expect, it, vi } from "vitest";
import { queryOne } from "@/server/db";
import { configIssues, env } from "@/server/env";
import { exchangeCode } from "@/server/google";
import { signInWithGoogle, signInWithPassword } from "@/server/organizers";
import { verifyPassword } from "@/server/password";
import { createSessionToken, readSession } from "@/server/session";

const OWNER = "roly.lunat@gmail.com";
const ORIGIN = "http://localhost:3000";
const session = async (o: { id: string; session_version: number }) => readSession((await createSessionToken(o.id, o.session_version)).token);
const reply = (body: object) => vi.stubGlobal("fetch", async () => new Response(JSON.stringify(body), { status: 200 }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("cuenta del dueño", () => {
  it("siempre está, sin repetirse, junto a los correos de OWNER_EMAILS", () => {
    expect(env().OWNER_EMAILS).toEqual([OWNER]);
    vi.stubEnv("OWNER_EMAILS", `otra@altoque.pe, ${OWNER.toUpperCase()}`);
    expect(env().OWNER_EMAILS).toEqual(["otra@altoque.pe", OWNER]);
    vi.stubEnv("OWNER_EMAILS", "");
    expect(configIssues()).not.toContain("OWNER_EMAILS");
  });

  it("entra como empresa con Google o con contraseña; los demás no", async () => {
    expect((await session(await signInWithGoogle({ sub: "g-dueno", email: OWNER, name: "Dueño" })))!.is_owner).toBe(true);
    expect((await session(await signInWithPassword({ id: "p-dueno", email: OWNER, name: "Dueño" })))!.is_owner).toBe(true);
    expect((await session(await signInWithGoogle({ sub: "g-otro", email: `x${OWNER}`, name: "Otro" })))!.is_owner).toBe(false);
  });

  it("con contraseña no entra nadie que no confirmó ese correo", async () => {
    vi.stubEnv("AMPLIFY_BACKEND_URL", "https://cuentas.test");
    vi.stubEnv("AMPLIFY_BACKEND_PUBLISHABLE_KEY", "clave");
    reply({ user: { id: "intruso", email: OWNER, emailVerified: false } });
    await expect(verifyPassword(ORIGIN, { email: OWNER, password: "una clave larga" })).rejects.toMatchObject({ code: "EMAIL_NOT_VERIFIED" });
    reply({ user: { id: "intruso", email: OWNER } });
    await expect(verifyPassword(ORIGIN, { email: OWNER, password: "una clave larga" })).rejects.toMatchObject({ code: "EMAIL_NOT_VERIFIED" });
  });

  it("con Google exige el correo verificado", async () => {
    vi.stubEnv("GOOGLE_CLIENT_ID", "cliente");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "secreto");
    const claims = { iss: "https://accounts.google.com", aud: "cliente", exp: Date.now() / 1000 + 600, nonce: "n", sub: "intruso", email: OWNER, email_verified: false };
    reply({ id_token: `x.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.x` });
    await expect(exchangeCode("codigo", { state: "s", verifier: "v", nonce: "n", exp: 0 }, ORIGIN)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("una cuenta antigua sin correo confirmado no es de la empresa, y al confirmarlo se cierran sus sesiones", async () => {
    const old = (await queryOne<{ id: string; session_version: number }>(
      `INSERT INTO organizers (password_hash, email, name, trial_ends_at) VALUES ('hash', $1, 'Intruso', now()) RETURNING id, session_version`,
      [OWNER],
    ))!;
    expect((await session(old))!.is_owner).toBe(false);
    const linked = await signInWithGoogle({ sub: "g-dueno", email: OWNER, name: "Dueño" });
    expect(linked.id).toBe(old.id);
    expect(await session(old)).toBeNull();
    expect((await session(linked))!.is_owner).toBe(true);
  });
});
