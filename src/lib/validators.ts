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
/** Cupos que corresponden a la modalidad: fútbol 8 con 2 equipos → 16. null si no hay modalidad. */
export const modalityCapacity = (m: string | null, teams: number) => (m ? Number(m.slice(1)) * teams : null);

/** Sugerencias para autocompletar; se puede escribir otro distrito. */
export const LIMA_DISTRICTS = [
  "Barranco", "Breña", "Callao", "Chorrillos", "Jesús María", "La Molina", "La Victoria", "Lince", "Los Olivos",
  "Magdalena del Mar", "Miraflores", "Pueblo Libre", "San Borja", "San Isidro", "San Juan de Lurigancho",
  "San Juan de Miraflores", "San Miguel", "Santiago de Surco", "Surquillo", "Villa El Salvador",
];

// --- Eventos -------------------------------------------------------------------

export const MIN_EVENT_TEAMS = 2;
export const MAX_EVENT_TEAMS = 8;
export const MAX_EXTRAS = 8;
export const MAX_EXTRA_LENGTH = 30;

/** Equipo del que se copia el logo al reutilizar (debe ser de quien organiza). */
const logoFrom = z.uuid().nullish().transform((v) => v ?? null);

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
    notes: optionalText(500, "La información extra"),
    hasDrone: z.boolean().default(false),
    hasPhotos: z.boolean().default(false),
    /** Otras cosas que incluye: árbitro, chalecos, agua… */
    extras: z
      .array(text(2, MAX_EXTRA_LENGTH, "Lo que incluye"))
      .max(MAX_EXTRAS, { error: `Máximo ${MAX_EXTRAS} opciones` })
      .default([])
      .transform((list) => list.filter((v, i) => list.findIndex((x) => x.toLowerCase() === v.toLowerCase()) === i)),
    /** Funciones opcionales: marcador y equipos armados. */
    showScore: z.boolean().default(false),
    showLineup: z.boolean().default(false),
    /** Equipos del partido: el nombre es opcional y un equipo «completo» ya pagó por fuera. */
    teams: z
      .array(z.object({ name: z.preprocess((v) => v ?? "", optionalText(40, "El nombre del equipo")), fullPaid: z.boolean().default(false), logoFrom }))
      .min(MIN_EVENT_TEAMS, { error: `Mínimo ${MIN_EVENT_TEAMS} equipos` })
      .max(MAX_EVENT_TEAMS, { error: `Máximo ${MAX_EVENT_TEAMS} equipos` })
      .default([
        { name: null, fullPaid: false, logoFrom: null },
        { name: null, fullPaid: false, logoFrom: null },
      ]),
  })
  .refine((v) => v.startTime !== v.endTime, { path: ["endTime"], error: "La hora de fin debe ser distinta" })
  .refine((v) => v.capacity >= v.teams.length, { path: ["capacity"], error: "Debe haber al menos 1 jugador por equipo" })
  .refine(
    (v) => {
      const names = v.teams.map((t) => t.name?.toLowerCase()).filter(Boolean);
      return new Set(names).size === names.length;
    },
    { path: ["teams"], error: "Hay equipos con el mismo nombre" },
  )
  .refine((v) => v.teams.every((t) => !t.fullPaid || t.name), { path: ["teams"], error: "Ponle nombre al equipo que ya pagó completo" });
export type EventInput = z.input<typeof eventSchema>;

/** Jugadores por equipo: los cupos se reparten en partes iguales. */
export const playersPerTeam = (capacity: number, teams: number) => Math.max(1, Math.floor(capacity / Math.max(teams, 1)));
/** Cupos que ya están tomados por los equipos que pagaron completo. */
export const reservedSpots = (capacity: number, teams: { fullPaid: boolean }[]) =>
  Math.min(capacity, playersPerTeam(capacity, teams.length) * teams.filter((t) => t.fullPaid).length);

/** Prender o apagar funciones desde la página del versus. */
export const eventOptionsSchema = z.object({ showScore: z.boolean().optional(), showLineup: z.boolean().optional() });
export const eventScoreSchema = z.union([
  z.object({ position: z.number().int().min(1).max(MAX_EVENT_TEAMS), delta: z.union([z.literal(1), z.literal(-1)]) }),
  z.object({ reset: z.literal(true) }),
]);
/** Equipo de cada jugador, por pago. 0 = sin equipo. */
export const lineupSchema = z.object({
  lineup: z.array(z.object({ id: z.uuid(), teams: z.array(z.number().int().min(0).max(MAX_EVENT_TEAMS)).max(10) })).max(200),
});

export const eventStatusSchema = z.object({ action: z.enum(["close", "reopen", "cancel"]) });

// --- Pago del participante (sin cuenta) ----------------------------------------------

export const DOC_TYPES = ["DNI", "CE", "PASAPORTE"] as const;
export const DOC_LABELS: Record<(typeof DOC_TYPES)[number], string> = {
  DNI: "DNI",
  CE: "Carné de extranjería",
  PASAPORTE: "Pasaporte",
};
export const METHODS = ["YAPE", "PLIN"] as const;
/** MANUAL: jugador que quien organiza agregó a mano (le pagó directo, en efectivo o por fuera). */
export const METHOD_LABELS: Record<string, string> = { YAPE: "Yape", PLIN: "Plin", MANUAL: "Pagó directo" };
export type PaymentMethod = (typeof METHODS)[number];
export const MAX_SPOTS = 10;

const operationNumber = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s.\-]/g, "").toUpperCase())
  .pipe(z.string().regex(/^[A-Z0-9]{4,24}$/, { error: "No se pudo leer el número de operación de tu captura" }));
/** Monto leído de la captura. El servidor exige que sea igual al total. */
const receiptAmountCents = z.coerce.number().int().min(1, { error: "No se pudo leer el monto de tu captura" });

const keepersList = z
  .array(z.coerce.number().int().min(0).max(MAX_SPOTS - 1))
  .max(MAX_SPOTS)
  .default([])
  .transform((v) => [...new Set(v)].sort((a, b) => a - b));

export const keepersSchema = z.object({ keepers: keepersList });

export const registrationUpdateSchema = z.union([z.object({ paid: z.literal(true) }), keepersSchema]);

/** Jugadores que quien organiza agrega a mano. paid: false = todavía no paga (no ocupa cupo). */
export const manualPlayersSchema = z.object({
  paid: z.boolean().default(true),
  players: z
    .array(z.object({ name: text(2, 80, "El nombre"), keeper: z.boolean().default(false) }))
    .min(1, { error: "Escribe al menos un nombre" })
    .max(30, { error: "Máximo 30 jugadores a la vez" }),
});

export const checkoutSchema = z.object({
  fullName: text(3, 80, "Tu nombre"),
  spots: z.coerce.number().int().min(1, { error: "Mínimo 1 cupo" }).max(MAX_SPOTS, { error: `Máximo ${MAX_SPOTS} cupos por pago` }),
  guests: z.array(z.string().trim().max(60, { error: "Máximo 60 caracteres" })).max(MAX_SPOTS - 1).default([]),
  method: z.enum(METHODS, { error: "Elige Yape o Plin" }),
  operationNumber,
  receiptAmountCents,
  /** Opcional: para avisarle al jugador por correo cuando aprueben su pago. */
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, { error: "Correo demasiado largo" })
    .refine((v) => !v || z.email().safeParse(v).success, { error: "Escribe un correo válido o déjalo vacío" })
    .optional()
    .transform((v) => (v ? v : null)),
  /** Confirma que es otra persona con el mismo nombre que un pago anterior del evento. */
  sameNameOk: z.boolean().default(false),
  /** Quiénes juegan de arquero: 0 = quien paga, 1.. = sus invitados. */
  keepers: keepersList,
  acceptTerms: z.literal(true, { error: "Debes aceptar los términos y condiciones" }),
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

// --- Cuenta con correo y contraseña ---------------------------------------------------------

export const MIN_PASSWORD = 10;
const email = z.string({ error: "Escribe tu correo" }).trim().toLowerCase().max(254).pipe(z.email({ error: "Escribe un correo válido" }));
const COMMON = /^(1234567890|0123456789|qwertyuiop|password\d*|contrase(ñ|n)a\d*|altoque\d*|(.)\3+)$/i;
const newPassword = z
  .string({ error: "Escribe una contraseña" })
  .min(MIN_PASSWORD, { error: `Mínimo ${MIN_PASSWORD} caracteres` })
  .max(128, { error: "Máximo 128 caracteres" })
  .refine((v) => !COMMON.test(v), { error: "Es muy fácil de adivinar. Prueba con 3 palabras que solo tú asocies" });

export const emailSchema = z.object({ email });
export const loginSchema = z.object({ email, password: z.string({ error: "Escribe tu contraseña" }).min(1, { error: "Escribe tu contraseña" }).max(128) });
export const signUpSchema = z.object({ name: text(2, 80, "Tu nombre"), email, password: newPassword }).refine((v) => !v.password.toLowerCase().includes(v.email.split("@")[0]!), {
  path: ["password"],
  error: "No uses tu correo como contraseña",
});
export const resetSchema = z.object({ token: z.string().min(8).max(500), ref: z.string().max(1000).optional(), password: newPassword });

// --- Planes de Al Toque Deportes -----------------------------------------------------------------------

export const PLANS = ["MONTH", "EVENT", "TOURNAMENT"] as const;
export type Plan = (typeof PLANS)[number];
export const PLAN_LABELS: Record<Plan, string> = { MONTH: "Plan mensual", EVENT: "Pase por versus", TOURNAMENT: "Pase por torneo" };

export const planPaymentSchema = z.object({
  plan: z.enum(PLANS, { error: "Elige un plan" }),
  method: z.enum(METHODS, { error: "Elige Yape o Plin" }),
  operationNumber,
  receiptAmountCents,
});

const planPrice = z
  .string()
  .trim()
  .refine((v) => parseMoneyToCents(v) >= 100 && parseMoneyToCents(v) <= 100_000, { error: "Entre S/ 1 y S/ 1,000" });

export const settingsSchema = z
  .object({
    holderName: optionalText(80, "El titular"),
    yapePhone: optionalPhone,
    plinPhone: optionalPhone,
    priceMonth: planPrice,
    priceEvent: planPrice,
    priceTournament: planPrice,
    /** Días de prueba gratis para las cuentas nuevas. */
    trialDays: z.coerce.number({ error: "Ingresa los días" }).int({ error: "Días enteros" }).min(0, { error: "Mínimo 0" }).max(365, { error: "Máximo 365 días" }).optional(),
    /** También cambia la prueba de quienes la están usando ahora (sin plan pagado). */
    applyToTrials: z.boolean().default(false),
  })
  .refine((v) => !!v.yapePhone || !!v.plinPhone, { path: ["yapePhone"], error: "Registra al menos Yape o Plin" })
  .refine((v) => !!v.holderName, { path: ["holderName"], error: "Escribe el nombre del titular que verán al pagar" });

/** Acciones de la empresa sobre una cuenta de organizador. */
export const organizerGrantSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("trial"), days: z.number().int().min(-365, { error: "Máximo 365 días" }).max(365, { error: "Máximo 365 días" }).refine((d) => d !== 0, { error: "Elige cuántos días" }) }),
  z.object({
    action: z.literal("credits"),
    events: z.number().int().min(0).max(50, { error: "Máximo 50" }),
    tournaments: z.number().int().min(0).max(50, { error: "Máximo 50" }),
  }),
]);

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
    /** Al reutilizar: de qué equipo se copia cada logo, en el mismo orden. */
    logosFrom: z.array(logoFrom).max(MAX_TEAMS).default([]),
  })
  .refine(differentTimes, sameTimeError);

const goals = z.number({ error: "Ingresa los goles" }).int().min(0).max(99, { error: "Máximo 99 goles" });
export const matchSchema = z.union(
  [
    z.object({ homeGoals: goals, awayGoals: goals }),
    z.object({ homeGoals: z.null(), awayGoals: z.null() }),
    z.object({ move: z.enum(["up", "down"]) }),
    /** En vivo: empezar (0 - 0), sumar o quitar un gol, terminar. */
    z.object({ live: z.enum(["start", "finish"]) }),
    z.object({ goal: z.enum(["home", "away"]), delta: z.union([z.literal(1), z.literal(-1)]) }),
  ],
  { error: "Ingresa los goles de ambos equipos (0 a 99)" },
);

/** Horario del torneo: atraso en minutos, «empieza ahora» o volver a la hora original. */
export const scheduleSchema = z.union([
  z.object({ shift: z.number().int().min(-60).max(60) }),
  z.object({ startNow: z.literal(true) }),
  z.object({ onTime: z.literal(true) }),
  z.object({ resetResults: z.literal(true) }),
]);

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
