// Validaciones compartidas: el navegador las usa para avisar y el servidor SIEMPRE las vuelve a aplicar.
import { z } from "zod";
import { parseMoneyToCents } from "./format";
import { MAX_MATCH_MINUTES, MAX_TEAMS, MIN_MATCH_MINUTES } from "./tournament";

const text = (min: number, max: number, label: string) =>
  z
    .string({ error: `${label} es obligatorio` })
    .trim()
    .min(min, { error: min <= 1 ? `${label} es obligatorio` : `${label}: mínimo ${min} caracteres` })
    .max(max, { error: `${label}: máximo ${max} caracteres` });

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, { error: `${label}: máximo ${max} caracteres` })
    .optional()
    .transform((v) => (v ? v : null));

export const phoneSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/\s/g, ""))
  .pipe(z.string().regex(/^9\d{8}$/, { error: "Celular de 9 dígitos que empiece con 9" }));

const optionalPhone = z
  .union([z.literal(""), phoneSchema])
  .optional()
  .transform((v) => (v ? v : null));

// --- Lugar (eventos y torneos) --------------------------------------------------

/** Extrae el link de Google Maps del texto pegado («Compartir» suele incluir el nombre del lugar). */
export function googleMapsUrl(value: string): string | null {
  const raw = /https?:\/\/\S+/i.exec(value)?.[0];
  if (!raw) return null;
  try {
    const url = new URL(raw);
    url.protocol = "https:";
    const { hostname: host, pathname } = url;
    const google = /^(www\.|maps\.)?google\.([a-z]{2,3}|com?\.[a-z]{2})$/.test(host);
    const ok =
      host === "maps.app.goo.gl" ||
      (host === "goo.gl" && pathname.startsWith("/maps")) ||
      (google && (host.startsWith("maps.") || pathname.startsWith("/maps")));
    return ok ? url.toString() : null;
  } catch {
    return null;
  }
}

const placeFields = {
  venue: text(2, 80, "El local"),
  address: optionalText(120, "La dirección"),
  district: optionalText(60, "El distrito"),
  mapsUrl: z
    .string()
    .trim()
    .max(600, { error: "El link es demasiado largo" })
    .refine((v) => !v || (googleMapsUrl(v)?.length ?? 501) <= 500, { error: "Pega un link de Google Maps (Compartir → Copiar link)" })
    .optional()
    .transform((v) => (v ? googleMapsUrl(v) : null)),
  // Aceptan «2» o «Campo 2»: se guarda solo el identificador.
  fieldLabel: optionalText(20, "El campo").transform((v) => v?.replace(/^campo\s+/i, "") ?? null),
  courtLabel: optionalText(20, "La cancha").transform((v) => v?.replace(/^cancha\s+/i, "") ?? null),
};

const scheduleFields = {
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { error: "Elige la fecha" }),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: "Elige la hora de inicio" }),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: "Elige la hora de fin" }),
};

export const MODALITIES = ["F5", "F6", "F7", "F8", "F11"] as const;
export const modalityLabel = (m: string) => `Fútbol ${m.slice(1)}`;

/** Sugerencias para autocompletar; se puede escribir otro distrito. */
export const LIMA_DISTRICTS = [
  "Barranco", "Breña", "Callao", "Chorrillos", "Jesús María", "La Molina", "La Victoria", "Lince", "Los Olivos",
  "Magdalena del Mar", "Miraflores", "Pueblo Libre", "San Borja", "San Isidro", "San Juan de Lurigancho",
  "San Juan de Miraflores", "San Miguel", "Santiago de Surco", "Surquillo", "Villa El Salvador",
];

// --- Eventos -------------------------------------------------------------------

export const eventSchema = z
  .object({
    name: text(3, 80, "El nombre"),
    ...placeFields,
    ...scheduleFields,
    modality: z
      .enum(["", ...MODALITIES])
      .optional()
      .transform((v) => v || null),
    price: z
      .string()
      .trim()
      .refine((v) => !Number.isNaN(parseMoneyToCents(v)), { error: "Monto válido, ej. 15 o 12.50" })
      .refine((v) => parseMoneyToCents(v) >= 100, { error: "Mínimo S/ 1.00" })
      .refine((v) => parseMoneyToCents(v) <= 100_000, { error: "Máximo S/ 1,000.00" }),
    capacity: z.coerce
      .number({ error: "Ingresa un número" })
      .int({ error: "Número entero" })
      .min(2, { error: "Mínimo 2 cupos" })
      .max(200, { error: "Máximo 200 cupos" }),
    notes: optionalText(500, "Las indicaciones"),
  })
  .refine((v) => v.startTime !== v.endTime, { path: ["endTime"], error: "La hora de fin debe ser distinta" });
export type EventInput = z.input<typeof eventSchema>;

export const eventStatusSchema = z.object({ action: z.enum(["close", "reopen", "cancel"]) });

// --- Pago del participante -----------------------------------------------------------

export const DOC_TYPES = ["DNI", "CE", "PASAPORTE"] as const;
export const DOC_LABELS: Record<(typeof DOC_TYPES)[number], string> = {
  DNI: "DNI",
  CE: "Carné de extranjería",
  PASAPORTE: "Pasaporte",
};
export const METHODS = ["YAPE", "PLIN"] as const;
export type PaymentMethod = (typeof METHODS)[number];
export const MAX_SPOTS = 10;

export const participantSchema = z
  .object({
    fullName: text(3, 80, "Tu nombre"),
    docType: z.enum(DOC_TYPES, { error: "Elige el tipo de documento" }),
    docNumber: z.string().trim().toUpperCase(),
    spots: z.coerce.number().int().min(1, { error: "Mínimo 1 cupo" }).max(MAX_SPOTS, { error: `Máximo ${MAX_SPOTS} cupos por pago` }),
    guests: z.array(z.string().trim().max(60, { error: "Máximo 60 caracteres" })).max(MAX_SPOTS - 1).default([]),
    method: z.enum(METHODS, { error: "Elige Yape o Plin" }),
    acceptTerms: z.literal(true, { error: "Debes aceptar los términos y condiciones" }),
  })
  .superRefine((v, ctx) => {
    const rules: Record<string, [RegExp, string]> = {
      DNI: [/^\d{8}$/, "El DNI tiene 8 dígitos"],
      CE: [/^[A-Z0-9]{9,12}$/, "Carné de extranjería: 9 a 12 caracteres"],
      PASAPORTE: [/^[A-Z0-9]{6,12}$/, "Pasaporte: 6 a 12 letras o números"],
    };
    const [pattern, message] = rules[v.docType]!;
    if (!pattern.test(v.docNumber)) ctx.addIssue({ code: "custom", path: ["docNumber"], message });
  });

export const checkoutSchema = participantSchema.safeExtend({
  operationNumber: z.string().regex(/^\d{4,20}$/, "No se pudo leer el número de operación de tu captura"),
  securityCode: z.string().regex(/^\d{3}$/).nullish(),
  receiptAmountCents: z.coerce.number().int().min(1, "No se pudo leer el monto de tu captura"),
}).refine((v) => v.method !== "YAPE" || !!v.securityCode, {
  path: ["securityCode"], message: "No se pudo leer el código de seguridad de Yape.",
});
export type CheckoutInput = z.input<typeof checkoutSchema>;

export const reviewSchema = z
  .object({
    decision: z.enum(["approve", "reject"]),
    reason: optionalText(160, "El motivo"),
  })
  .refine((v) => v.decision !== "reject" || !!v.reason, {
    path: ["reason"],
    error: "Indica el motivo para que el participante lo sepa",
  });

// --- Perfil / datos de cobro ------------------------------------------------------------

export const profileSchema = z
  .object({
    name: text(2, 80, "Tu nombre"),
    holderName: optionalText(80, "El titular"),
    yapePhone: optionalPhone,
    plinPhone: optionalPhone,
  })
  .refine((v) => !!v.yapePhone || !!v.plinPhone, { path: ["yapePhone"], error: "Registra al menos Yape o Plin" })
  .refine((v) => !!v.holderName, { path: ["holderName"], error: "Escribe el nombre del titular que verá el participante" });

// --- Torneos ----------------------------------------------------------------------------

export const teamNameSchema = text(1, 40, "El nombre del equipo");

const tournamentBase = z.object({
  name: text(3, 80, "El nombre"),
  ...placeFields,
  ...scheduleFields,
  legs: z.coerce.number().pipe(z.union([z.literal(1), z.literal(2)], { error: "Elige solo ida o ida y vuelta" })),
  /** null = automático */
  matchMinutes: z
    .number({ error: "Ingresa los minutos" })
    .int({ error: "Minutos enteros" })
    .min(MIN_MATCH_MINUTES, { error: `Mínimo ${MIN_MATCH_MINUTES} min` })
    .max(MAX_MATCH_MINUTES, { error: `Máximo ${MAX_MATCH_MINUTES} min` })
    .nullable(),
  breakMinutes: z.number({ error: "Ingresa los minutos" }).int({ error: "Minutos enteros" }).min(0, { error: "Mínimo 0" }).max(30, { error: "Máximo 30 min" }),
});

const differentTimes = (v: { startTime: string; endTime: string }) => v.startTime !== v.endTime;
const sameTimeError = { path: ["endTime"], error: "La hora de fin debe ser distinta" };

export const tournamentUpdateSchema = tournamentBase.refine(differentTimes, sameTimeError);
export const tournamentSchema = tournamentBase
  .extend({
    teams: z
      .array(teamNameSchema)
      .min(2, { error: "Agrega al menos 2 equipos" })
      .max(MAX_TEAMS, { error: `Máximo ${MAX_TEAMS} equipos` })
      .refine((t) => new Set(t.map((n) => n.toLowerCase())).size === t.length, { error: "Hay equipos con el mismo nombre" }),
  })
  .refine(differentTimes, sameTimeError);

const goals = z.number({ error: "Ingresa los goles" }).int().min(0).max(99, { error: "Máximo 99 goles" });
export const matchSchema = z.union(
  [
    z.object({ homeGoals: goals, awayGoals: goals }),
    z.object({ homeGoals: z.null(), awayGoals: z.null() }),
    z.object({ move: z.enum(["up", "down"]) }),
  ],
  { error: "Ingresa los goles de ambos equipos (0 a 99)" },
);

// --- Explorador público y finanzas ----------------------------------------------------------

const firstOf = <T extends z.ZodType>(schema: T) => z.preprocess((v) => (Array.isArray(v) ? v[0] : v), schema);

export const publicFiltersSchema = z.object({
  q: firstOf(z.string().trim().max(60).optional().catch(undefined)),
  district: firstOf(z.string().trim().max(60).optional().catch(undefined)),
  when: firstOf(z.enum(["today", "week", "weekend"]).optional().catch(undefined)),
  maxPrice: firstOf(z.coerce.number().int().min(1).max(1000).optional().catch(undefined)),
});

export const PERIODS = ["dia", "semana", "mes"] as const;
export type Period = (typeof PERIODS)[number];
