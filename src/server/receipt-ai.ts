import "server-only";
import { createHash } from "node:crypto";
import { env } from "./env";
import { decodeSigned, encodeSigned } from "./session";
import { limaDateTime } from "@/lib/format";

// Lectura de la captura con IA (Adaption Labs). Es más precisa que el OCR del navegador con capturas
// de bancos. Si no hay ADAPTION_API_KEY o todos los modelos fallan, el navegador usa su propio OCR.
//
// La lectura vuelve firmada y atada a los bytes de la imagen: al enviar el pago, el servidor usa
// estos valores en vez de los que diga el navegador.

/** Se prueban en orden; el siguiente solo si el anterior falla. */
const MODELS = ["gemma-4-26b-a4b-it", "gemma-4-31b-it", "qwen4-35b-a3b", "deepseek-v4.1-flash-1017"];
const TOTAL_MS = 25_000;
const PER_MODEL_MS = 15_000;
const TOKEN_MINUTES = 30;

const PROMPT = `Analyze this Peruvian payment receipt (Yape, Plin or a bank app).

Extract ONLY:
1. amount_pen: payment amount in Peruvian soles (PEN).
2. transaction_code: transaction or operation ID ("Nro. de operación", "Código de operación", "Número de operación").
3. date: payment date in YYYY-MM-DD format.
4. time: payment time in 12-hour "hh:mm AM" or "hh:mm PM" format.

Rules:
- Read the values exactly as displayed.
- Do not confuse the amount with balance or fees (comisión).
- Do not confuse the transaction code with phone numbers, account numbers or the security code.
- Do not invent missing information.
- Return null when a field cannot be identified.
- Preserve transaction codes as strings, including letters and leading zeros.
- Dates may use Spanish month names or abbreviations (ene, feb, mar, abr, may, jun, jul, ago, set/sep, oct, nov, dic); convert them to YYYY-MM-DD.
- Times may show "a. m." / "p. m."; convert them to "AM" / "PM" with two-digit hours and minutes (e.g. "01:28 PM"). Convert 24-hour clocks to 12-hour format.
- Return valid JSON only.

Expected format:
{"amount_pen": "250.00", "currency": "PEN", "transaction_code": "123456789", "date": "2026-01-31", "time": "09:05 AM", "found": true}`;

export interface AiReading {
  operationNumber: string | null;
  amountCents: number | null;
  date: string | null;
  time: string | null;
}

export const aiReaderConfigured = () => !!env().ADAPTION_API_KEY;

/** Huella de la imagen: liga la lectura a esa captura exacta. */
export const imageHash = (buffer: Buffer) => createHash("sha256").update(buffer).digest("base64url");

/** «17», «17.00», «S/ 1,200.50», 17 → céntimos. */
export function amountToCents(value: unknown): number | null {
  const text = String(value ?? "").replace(/[^\d.,]/g, "");
  const match = /^(\d{1,3}(?:,\d{3})+|\d{1,6})(?:[.,](\d{1,2}))?$/.exec(text);
  if (!match) return null;
  const cents = Number(match[1]!.replace(/,/g, "")) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return cents > 0 && cents <= 10_000_00 ? cents : null;
}

/** Normaliza la respuesta del modelo; descarta lo que no tenga la forma esperada. */
export function readingFromModel(raw: unknown): AiReading {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const code = String(o.transaction_code ?? "").replace(/[\s.\-]/g, "").toUpperCase();
  const date = String(o.date ?? "");
  const time = String(o.time ?? "").toUpperCase();
  return {
    operationNumber: /^[A-Z0-9]{4,24}$/.test(code) && code.replace(/\D/g, "").length >= 4 ? code : null,
    amountCents: amountToCents(o.amount_pen),
    date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null,
    time: /^\d{2}:\d{2} [AP]M$/.test(time) ? time : null,
  };
}

/** Texto de la respuesta: `output_text`, o el texto de los mensajes si no viene. */
function outputText(body: Record<string, unknown>): string {
  if (typeof body.output_text === "string" && body.output_text) return body.output_text;
  const items = Array.isArray(body.output) ? (body.output as Record<string, unknown>[]) : [];
  return items
    .flatMap((item) => (Array.isArray(item.content) ? (item.content as Record<string, unknown>[]) : []))
    .filter((part) => part.type === "output_text" && typeof part.text === "string")
    .map((part) => part.text as string)
    .join("");
}

async function callModel(model: string, imageUrl: string, timeoutMs: number): Promise<AiReading> {
  const { ADAPTION_API_KEY, ADAPTION_BASE_URL } = env();
  const res = await fetch(`${ADAPTION_BASE_URL}/api/v1/responses`, {
    method: "POST",
    headers: { Authorization: `Bearer ${ADAPTION_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      input: [
        {
          type: "message",
          role: "user",
          content: [
            { type: "input_text", text: PROMPT },
            { type: "input_image", image_url: imageUrl },
          ],
        },
      ],
      temperature: 0.1,
      // Los modelos que razonan (deepseek) gastan ~1.4k tokens antes del JSON.
      max_output_tokens: 3000,
    }),
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const text = outputText((await res.json()) as Record<string, unknown>);
  // Suelen envolver el JSON en un bloque ```json: se toma solo el objeto.
  if (!text.includes("{")) throw new Error("sin JSON en la respuesta");
  const reading = readingFromModel(JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)));
  if (!reading.operationNumber && !reading.amountCents) throw new Error("no encontró datos");
  return reading;
}

/** Lee la captura con el primer modelo que responda. null si no está configurado o todos fallan. */
export async function readReceiptWithAI(image: { buffer: Buffer; mime: string }): Promise<AiReading | null> {
  if (!aiReaderConfigured()) return null;
  const imageUrl = `data:${image.mime};base64,${image.buffer.toString("base64")}`;
  const deadline = Date.now() + TOTAL_MS;
  for (const model of MODELS) {
    const left = deadline - Date.now();
    if (left < 3000) break;
    try {
      return await callModel(model, imageUrl, Math.min(PER_MODEL_MS, left));
    } catch (error) {
      console.warn(JSON.stringify({ level: "warn", message: "receipt_ai.model_failed", model, error: error instanceof Error ? error.message : String(error) }));
    }
  }
  return null;
}

interface ReadingToken {
  h: string; // huella de la imagen
  s: string; // evento
  o: string | null;
  a: number | null;
  /** Fecha y hora del pago según la captura (ISO), o null. */
  p: string | null;
  e: number;
}

/** «2026-12-21» + «11:55 AM» → instante en hora de Lima. null si no es creíble (futuro o de hace más de 10 años).
 * Las fechas viejas se conservan: son las que hay que advertir a quien organiza. */
export function paidAtFrom(date: string | null, time: string | null, now = new Date()): Date | null {
  if (!date) return null;
  const m = time ? /^(\d{2}):(\d{2}) ([AP]M)$/.exec(time) : null;
  const hour = m ? (Number(m[1]) % 12) + (m[3] === "PM" ? 12 : 0) : 12;
  const at = limaDateTime(date, m ? `${String(hour).padStart(2, "0")}:${m[2]}` : "12:00");
  if (Number.isNaN(at.getTime()) || at.getTime() > now.getTime() + 86_400_000 || at.getTime() < now.getTime() - 3660 * 86_400_000) return null;
  return at;
}

export function signReading(slug: string, buffer: Buffer, reading: AiReading) {
  return encodeSigned({ h: imageHash(buffer), s: slug, o: reading.operationNumber, a: reading.amountCents, p: paidAtFrom(reading.date, reading.time)?.toISOString() ?? null, e: Date.now() + TOKEN_MINUTES * 60_000 } satisfies ReadingToken);
}

/** Valores leídos por la IA para ESTA imagen y ESTE evento, o null si el token no corresponde. */
export async function verifiedReading(token: unknown, slug: string, buffer: Buffer) {
  if (typeof token !== "string" || token.length > 2000) return null;
  const t = await decodeSigned<ReadingToken>(token);
  if (!t || t.s !== slug || typeof t.e !== "number" || t.e < Date.now() || t.h !== imageHash(buffer)) return null;
  return { operationNumber: t.o, amountCents: t.a, paidAt: t.p ? new Date(t.p) : null };
}
