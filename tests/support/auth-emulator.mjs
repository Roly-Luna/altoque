// Emulador LOCAL de la autenticación administrada de Amplify (solo las rutas que usa src/server/password.ts).
// Sirve para Docker y las pruebas, sin cuenta de AWS. Los correos no se envían: se leen en /correos.
// Nunca se despliega: en Amplify, AMPLIFY_BACKEND_URL apunta al servicio real.
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";

const hash = (password, salt) => scryptSync(password, salt, 64);
const escape = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export function startAuthEmulator({ port = 0, publicUrl, storeFile } = {}) {
  const users = new Map(storeFile && existsSync(storeFile) ? JSON.parse(readFileSync(storeFile, "utf8")) : []);
  const save = () => storeFile && writeFileSync(storeFile, JSON.stringify([...users]));
  const tokens = new Map();
  const mails = [];
  let base = publicUrl;

  const mail = (to, subject, url) => mails.unshift({ to, subject, url, at: new Date().toISOString() });
  const sendVerification = (email, callbackURL) => {
    const token = randomBytes(24).toString("hex");
    tokens.set(token, { email, use: "verify" });
    mail(email, "Confirma tu correo en Al Toque Deportes", `${base}/auth/verify-email?token=${token}&callbackURL=${encodeURIComponent(callbackURL)}`);
  };
  const setPassword = (user, password) => {
    user.salt = randomBytes(16).toString("hex");
    user.hash = hash(password, user.salt).toString("hex");
  };

  const routes = {
    "/auth/sign-up/email"({ email, password, name, callbackURL }) {
      if (password.length < 10) return [400, { code: "PASSWORD_TOO_SHORT" }];
      // Con requireEmailVerification, un correo ya registrado recibe la misma respuesta.
      if (!users.has(email)) {
        const user = { id: randomUUID(), email, name, emailVerified: false };
        setPassword(user, password);
        users.set(email, user);
        save();
        sendVerification(email, callbackURL);
      }
      return [200, { token: null, user: { email, name } }];
    },
    "/auth/sign-in/email"({ email, password, callbackURL }) {
      const user = users.get(email);
      if (!user || !timingSafeEqual(hash(password, user.salt), Buffer.from(user.hash, "hex"))) return [401, { code: "INVALID_EMAIL_OR_PASSWORD" }];
      if (!user.emailVerified) {
        sendVerification(email, callbackURL);
        return [403, { code: "EMAIL_NOT_VERIFIED" }];
      }
      return [200, { token: randomUUID(), user: { id: user.id, email, name: user.name, emailVerified: true } }];
    },
    "/auth/send-verification-email"({ email, callbackURL }) {
      if (users.get(email)?.emailVerified === false) sendVerification(email, callbackURL);
      return [200, { status: true }];
    },
    "/auth/request-password-reset"({ email, redirectTo }) {
      if (users.has(email)) {
        const token = randomBytes(24).toString("hex");
        tokens.set(token, { email, use: "reset" });
        const url = new URL(redirectTo);
        url.searchParams.set("token", token);
        mail(email, "Cambia tu contraseña de Al Toque Deportes", url.toString());
      }
      return [200, { status: true }];
    },
    "/auth/reset-password"({ token, newPassword }) {
      const entry = tokens.get(token);
      if (entry?.use !== "reset") return [400, { code: "INVALID_TOKEN" }];
      tokens.delete(token);
      setPassword(users.get(entry.email), newPassword);
      save();
      return [200, { status: true }];
    },
  };

  const server = createServer(async (req, res) => {
    const url = new URL(req.url, "http://x");
    const json = (status, body) => res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
    if (url.pathname === "/correos") {
      const items = mails.map((m) => `<li><b>${escape(m.subject)}</b><br>Para: ${escape(m.to)} · ${m.at}${m.text ? `<pre style="white-space:pre-wrap;background:#f4f4f5;padding:8px">${escape(m.text)}</pre>` : "<br>"}<a href="${escape(m.url)}">Abrir enlace</a></li>`);
      return res
        .writeHead(200, { "Content-Type": "text/html; charset=utf-8" })
        .end(`<title>Correos locales</title><body style="font-family:system-ui;max-width:640px;margin:40px auto"><h1>Correos (solo local)</h1><ul>${items.join("") || "Aún no hay correos."}</ul>`);
    }
    // Correos propios de la app (avisos de pagos): MAIL_CAPTURE_URL apunta aquí en local.
    if (url.pathname === "/correos/app" && req.method === "POST") {
      let body = "";
      for await (const chunk of req) body += chunk;
      try {
        const m = JSON.parse(body);
        const link = /https?:\/\/\S+/.exec(String(m.text ?? ""))?.[0] ?? "";
        mails.unshift({ to: String(m.to), subject: String(m.subject), url: link, text: String(m.text ?? ""), at: new Date().toISOString() });
        return json(200, { ok: true });
      } catch {
        return json(400, { code: "BAD_BODY" });
      }
    }
    if (url.pathname === "/auth/verify-email") {
      const entry = tokens.get(url.searchParams.get("token"));
      if (entry?.use !== "verify") return json(400, { code: "INVALID_TOKEN" });
      users.get(entry.email).emailVerified = true;
      save();
      return res.writeHead(302, { Location: url.searchParams.get("callbackURL") }).end();
    }
    const route = req.method === "POST" && routes[url.pathname];
    if (!route) return json(404, { code: "NOT_FOUND" });
    if (req.headers.apikey !== "hpk_v1.local") return json(401, { code: "invalid_credential" });
    if (!req.headers.origin) return json(403, { code: "INVALID_ORIGIN" });
    let body = "";
    for await (const chunk of req) body += chunk;
    json(...route(JSON.parse(body)));
  });

  return new Promise((resolve) =>
    server.listen(port, () => {
      base ??= `http://localhost:${server.address().port}`;
      resolve({ url: base, mails, close: () => new Promise((done) => server.close(done)) });
    }),
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { url } = await startAuthEmulator({ port: Number(process.env.PORT ?? 3010), publicUrl: process.env.PUBLIC_URL, storeFile: process.env.STORE_FILE });
  console.log(`Emulador de cuentas en ${url} · correos en ${url}/correos`);
}
