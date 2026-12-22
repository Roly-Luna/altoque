import "server-only";
import { CONTACT_EMAIL } from "@/lib/contact";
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
  /** Titular grande del correo. */
  title?: string;
  /** Párrafos del cuerpo. **texto** sale en negrita; todo lo demás se escapa. */
  lines: string[];
  /** Datos clave en una tabla: [etiqueta, valor]. */
  details?: [string, string][];
  /** Lista numerada (p. ej. quiénes van al partido). */
  list?: { title: string; items: string[] };
  action?: { label: string; url: string };
  /** Por qué recibe el correo (pie). */
  note?: string;
}

const TIMEOUT_MS = 6000;
const g = globalThis as unknown as { __altoqueMailer?: ReturnType<typeof nodemailer.createTransport>; __altoqueOutbox?: Mail[] };

const escape = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Escapa y convierte **texto** en negrita. */
const rich = (v: string) => escape(v).replace(/\*\*(.+?)\*\*/g, '<strong style="color:#0a2015">$1</strong>');
const plain = (v: string) => v.replace(/\*\*(.+?)\*\*/g, "$1");

const FONT = "font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export function renderMail(mail: Mail) {
  const text = [
    mail.title,
    ...mail.lines.map(plain),
    mail.details?.map(([k, v]) => `${k}: ${v}`).join("\n"),
    mail.list && [mail.list.title, ...mail.list.items.map((item, i) => `${i + 1}. ${item}`)].join("\n"),
    mail.action && `${mail.action.label}: ${mail.action.url}`,
    `Al Toque Fútbol. Soporte: ${CONTACT_EMAIL}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const title = mail.title ? `<h1 style="margin:0 0 14px;font-size:24px;line-height:1.25;color:#0a2015">${escape(mail.title)}</h1>` : "";
  const paragraphs = mail.lines.map((l) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.55;color:#24382d">${rich(l)}</p>`).join("");
  const details = mail.details?.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 18px;background:#f3faf5;border-radius:12px">${mail.details
        .map(
          ([k, v], i) =>
            `<tr><td style="padding:10px 14px;font-size:14px;color:#476053;${i ? "border-top:1px solid #d2e5d9;" : ""}white-space:nowrap;vertical-align:top">${escape(k)}</td><td style="padding:10px 14px;font-size:15px;font-weight:700;color:#0a2015;text-align:right;${i ? "border-top:1px solid #d2e5d9;" : ""}">${escape(v)}</td></tr>`,
        )
        .join("")}</table>`
    : "";
  const list = mail.list
    ? `<p style="margin:4px 0 8px;font-size:15px;font-weight:800;color:#0a2015">${escape(mail.list.title)}</p><ol style="margin:0 0 18px;padding-left:22px;font-size:15px;line-height:1.7;color:#24382d">${mail.list.items
        .map((item) => `<li>${escape(item)}</li>`)
        .join("")}</ol>`
    : "";
  const button = mail.action
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 6px"><tr><td style="background:#067a46;border-radius:999px"><a href="${escape(mail.action.url)}" style="display:inline-block;padding:14px 26px;color:#ffffff;font-size:16px;font-weight:800;text-decoration:none">${escape(mail.action.label)} →</a></td></tr></table>`
    : "";
  const note = escape(mail.note ?? "Recibes este correo por un pago registrado en Al Toque Fútbol.");
  const html = `<!doctype html><html lang="es"><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>
<body style="margin:0;background:#e9f3ec;${FONT};color:#0a2015">
<div style="max-width:560px;margin:0 auto;padding:24px 14px">
<div style="background:#067a46;border-radius:18px 18px 0 0;padding:18px 24px"><span style="font-size:20px;font-weight:800;color:#ffffff">⚽ Al Toque Fútbol</span><span style="font-size:20px;font-weight:800;color:#c8f536">.</span></div>
<div style="background:#ffffff;border-radius:0 0 18px 18px;padding:26px 24px">${title}${paragraphs}${details}${list}${button}</div>
<p style="color:#476053;font-size:12px;line-height:1.5;margin:16px 6px">${note}<br>¿Necesitas ayuda? Escríbenos a <a href="mailto:${CONTACT_EMAIL}" style="color:#067a46">${CONTACT_EMAIL}</a>.</p></div></body></html>`;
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
