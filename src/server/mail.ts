import "server-only";
import nodemailer from "nodemailer";
import { env } from "./env";

// Correos propios de la app (avisos de pagos). Los de la cuenta (confirmar correo, restablecer
// contraseña) los envía la autenticación de Amplify; Amplify no envía correos de la app, por eso
// aquí se usa un servidor SMTP propio (Gmail con contraseña de aplicación, Amazon SES, etc.).
//
// Un correo NUNCA hace fallar la operación: si no hay SMTP configurado o el envío falla, se
// registra y se sigue. Cada envío tiene un tiempo máximo para no demorar la respuesta.

export interface Mail {
  to: string;
  subject: string;
  /** Párrafos del cuerpo, en texto plano (se escapan en la versión HTML). */
  lines: string[];
  action?: { label: string; url: string };
}

const TIMEOUT_MS = 6000;
const g = globalThis as unknown as { __altoqueMailer?: ReturnType<typeof nodemailer.createTransport>; __altoqueOutbox?: Mail[] };

const escape = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function renderMail(mail: Mail) {
  const text = [...mail.lines, mail.action && `${mail.action.label}: ${mail.action.url}`, "Al Toque"].filter(Boolean).join("\n\n");
  const paragraphs = mail.lines.map((l) => `<p style="margin:0 0 14px;line-height:1.5">${escape(l)}</p>`).join("");
  const button = mail.action
    ? `<p style="margin:22px 0"><a href="${escape(mail.action.url)}" style="background:#16a34a;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:700;display:inline-block">${escape(mail.action.label)}</a></p>`
    : "";
  const html = `<!doctype html><html lang="es"><body style="margin:0;background:#f4f4f5;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#18181b">
<div style="max-width:520px;margin:0 auto;padding:24px"><div style="background:#fff;border-radius:16px;padding:24px">
<p style="margin:0 0 18px;font-weight:800;font-size:18px">⚽ Al Toque</p>${paragraphs}${button}</div>
<p style="color:#71717a;font-size:12px;margin:16px 4px">Recibes este correo por un pago registrado en Al Toque.</p></div></body></html>`;
  return { text, html };
}

function transporter() {
  const smtp = env().SMTP;
  if (!smtp) return null;
  g.__altoqueMailer ??= nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.port === 465,
    auth: smtp.user ? { user: smtp.user, pass: smtp.pass } : undefined,
    connectionTimeout: TIMEOUT_MS,
    greetingTimeout: TIMEOUT_MS,
    socketTimeout: TIMEOUT_MS,
  });
  return g.__altoqueMailer;
}

/** Correos enviados en las pruebas automáticas (solo NODE_ENV=test). */
export function testOutbox(): Mail[] {
  return (g.__altoqueOutbox ??= []);
}

async function deliver(mail: Mail) {
  const { text, html } = renderMail(mail);
  const { SMTP, MAIL_CAPTURE_URL } = env();
  const mailer = transporter();
  if (mailer && SMTP) {
    await mailer.sendMail({ from: SMTP.from, to: mail.to, subject: mail.subject, text, html });
    return true;
  }
  if (MAIL_CAPTURE_URL) {
    const res = await fetch(MAIL_CAPTURE_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ to: mail.to, subject: mail.subject, text, html }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return res.ok;
  }
  return false;
}

/** Envía los correos en paralelo. Devuelve cuántos salieron; nunca lanza. */
export async function sendMails(mails: Mail[]): Promise<number> {
  const valid = mails.filter((m) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.to));
  if (process.env.NODE_ENV === "test") {
    testOutbox().push(...valid);
    return valid.length;
  }
  const results = await Promise.all(
    valid.map((mail) =>
      Promise.race([deliver(mail), new Promise<boolean>((r) => setTimeout(() => r(false), TIMEOUT_MS + 500))]).catch((error: unknown) => {
        console.error(JSON.stringify({ level: "warn", message: "mail.failed", error: error instanceof Error ? error.message : String(error) }));
        return false;
      }),
    ),
  );
  return results.filter(Boolean).length;
}
