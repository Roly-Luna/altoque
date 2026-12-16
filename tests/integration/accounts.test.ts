import { afterAll, beforeAll, describe, expect, it } from "vitest";
// @ts-expect-error: módulo JS sin tipos, compartido con Docker.
import { startAuthEmulator } from "../support/auth-emulator.mjs";
import { NextRequest } from "next/server";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as register } from "@/app/api/auth/registro/route";
import { POST as forgot } from "@/app/api/auth/olvide/route";
import { POST as reset } from "@/app/api/auth/restablecer/route";
import { GET as google } from "@/app/api/auth/google/route";
import { query } from "@/server/db";
import { configIssues, env } from "@/server/env";
import { signInWithGoogle } from "@/server/organizers";
import { readSession } from "@/server/session";

const ORIGIN = "http://localhost:3000";
const PASSWORD = "cancha-lluvia-martes";
let emulator: { url: string; mails: { to: string; url: string }[]; close: () => Promise<void> };

const send = (route: typeof login, body: object) =>
  route(new NextRequest(`${ORIGIN}/api/x`, { method: "POST", headers: { "x-altoque": "1", host: "localhost:3000", "content-type": "application/json" }, body: JSON.stringify(body) }), {
    params: Promise.resolve({}),
  });
const cookie = (res: Response) => /at_session=([^;]+)/.exec(res.headers.get("set-cookie") ?? "")?.[1];
const confirm = () => fetch(emulator.mails[0]!.url, { redirect: "manual" });

beforeAll(async () => {
  emulator = await startAuthEmulator();
  process.env.AMPLIFY_BACKEND_URL = emulator.url;
  process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY = "hpk_v1.local";
});
afterAll(() => emulator.close());

async function verified(email: string) {
  expect((await send(register, { name: "Ana", email, password: PASSWORD })).status).toBe(201);
  await confirm();
}

describe("cuentas con correo y contraseña", () => {
  it("exige confirmar el correo antes de entrar y luego crea la cuenta con mes gratis", async () => {
    await send(register, { name: "Ana Pérez", email: "Ana@Correo.pe", password: PASSWORD });
    const before = await send(login, { email: "ana@correo.pe", password: PASSWORD });
    expect(before.status).toBe(403);
    expect((await before.json()).error.code).toBe("EMAIL_NOT_VERIFIED");
    expect(cookie(before)).toBeUndefined();

    const opened = await confirm();
    expect(opened.headers.get("location")).toBe(`${ORIGIN}/ingresar?aviso=confirmado`);
    const ok = await send(login, { email: "ana@correo.pe", password: PASSWORD });
    expect((await ok.json()).data.next).toContain("bienvenida");
    const organizer = await readSession(cookie(ok));
    expect(organizer).toMatchObject({ email: "ana@correo.pe", name: "Ana Pérez", is_owner: false });
  });

  it("nunca guarda la contraseña en nuestras tablas", async () => {
    await verified("seg@correo.pe");
    await send(login, { email: "seg@correo.pe", password: PASSWORD });
    expect(JSON.stringify(await query("SELECT * FROM organizers"))).not.toContain(PASSWORD);
  });

  it("rechaza contraseñas débiles o incorrectas", async () => {
    for (const password of ["corta", "1234567890", "aaaaaaaaaaaa"]) {
      expect((await send(register, { name: "Ana", email: "x@correo.pe", password })).status).toBe(422);
    }
    await verified("mal@correo.pe");
    expect((await send(login, { email: "mal@correo.pe", password: "otra-clave-larga" })).status).toBe(401);
  });

  it("Google y contraseña con el mismo correo son una sola cuenta", async () => {
    const g = await signInWithGoogle({ sub: "g-9", email: "dos@correo.pe", name: "Dos" });
    await verified("dos@correo.pe");
    const res = await send(login, { email: "dos@correo.pe", password: PASSWORD });
    expect((await readSession(cookie(res)))!.id).toBe(g.id);
    expect((await query("SELECT 1 FROM organizers")).length).toBe(1);
  });

  it("una cuenta de la versión anterior se recupera al confirmar el mismo correo", async () => {
    const [old] = (await query<{ id: string }>(
      `INSERT INTO organizers (email, name, holder_name, password_hash, trial_ends_at) VALUES ('antigua@correo.pe', 'Antigua', 'Antigua', 'sal:hash', now()) RETURNING id`,
    ));
    await verified("antigua@correo.pe");
    const res = await send(login, { email: "antigua@correo.pe", password: PASSWORD });
    expect(res.status).toBe(200);
    const rows = await query<{ id: string; session_version: number }>(`SELECT id, session_version FROM organizers WHERE email = 'antigua@correo.pe'`);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.id).toBe(old!.id);
    expect(rows[0]!.session_version).toBe(2); // se cerraron las sesiones previas
  });

  it("cambiar la contraseña cierra las sesiones abiertas", async () => {
    await verified("olv@correo.pe");
    const old = cookie(await send(login, { email: "olv@correo.pe", password: PASSWORD }));
    await send(forgot, { email: "olv@correo.pe" });
    const link = new URL(emulator.mails[0]!.url);
    const body = { token: link.searchParams.get("token"), ref: link.searchParams.get("ref"), password: "nueva-clave-segura" };
    expect((await send(reset, body)).status).toBe(201);
    expect(await readSession(old)).toBeNull();
    expect((await send(login, { email: "olv@correo.pe", password: PASSWORD })).status).toBe(401);
    expect((await send(login, { email: "olv@correo.pe", password: "nueva-clave-segura" })).status).toBe(200);
    expect((await send(reset, body)).status).toBe(409); // el enlace sirve una vez
  });

  it("no revela si un correo está registrado", async () => {
    const res = await send(forgot, { email: "nadie@correo.pe" });
    expect(res.status).toBe(201);
  });
});

describe("configuración incompleta (causa del error en /ingresar)", () => {
  const keep = { ...process.env };
  const restore = () => Object.assign(process.env, keep);

  it("sin AUTH_SECRET ni APP_URL válida, Google igual inicia y la sesión funciona", async () => {
    process.env.AUTH_SECRET = "corto";
    process.env.APP_URL = "no es una url";
    process.env.GOOGLE_CLIENT_ID = "id";
    process.env.GOOGLE_CLIENT_SECRET = "s";
    try {
      expect(configIssues()).toEqual(expect.arrayContaining(["AUTH_SECRET", "APP_URL"]));
      const res = await google(new NextRequest("http://interno:3000/api/auth/google", { headers: { host: "altoque.example", "x-forwarded-proto": "https" } }));
      const to = new URL(res.headers.get("location")!);
      expect(to.host).toBe("accounts.google.com");
      expect(to.searchParams.get("redirect_uri")).toBe("https://altoque.example/api/auth/google/callback");
      await verified("sin@correo.pe");
      expect(await readSession(cookie(await send(login, { email: "sin@correo.pe", password: PASSWORD })))).not.toBeNull();
    } finally {
      restore();
    }
  });

  it("en Amplify corrige un APP_URL de localhost o de otro subdominio", () => {
    process.env.AMPLIFY_BACKEND_BRANCH_ARN = "arn:aws:x";
    process.env.AMPLIFY_APP_URL = "https://altoque-49l6rl.amplify.app";
    try {
      for (const wrong of ["http://localhost:3000", "https://al-toque.amplify.app", "", "altoque-49l6rl.amplify.app/"]) {
        process.env.APP_URL = wrong;
        expect(env().APP_URL).toBe("https://altoque-49l6rl.amplify.app");
      }
      process.env.APP_URL = "https://altoque.pe/";
      expect(env().APP_URL).toBe("https://altoque.pe");
    } finally {
      delete process.env.AMPLIFY_BACKEND_BRANCH_ARN;
      delete process.env.AMPLIFY_APP_URL;
      restore();
    }
  });
});
