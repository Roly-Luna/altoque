// Esquemas Zod compartidos entre formularios (React Hook Form) y Route Handlers.
// El servidor SIEMPRE vuelve a validar con estos mismos esquemas.
import { z } from "zod";
import {
  FEET,
  FORMATS,
  MODALITIES,
  PAYMENT_METHOD_TYPES,
  POSITIONS,
  SKILL_LEVELS,
  SPORTS,
} from "./labels";
import { parseMoneyToCents } from "./format";

const trimmed = (max: number, label: string) =>
  z.string().trim().max(max, { error: `${label}: máximo ${max} caracteres` });

const requiredText = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .min(min, { error: min <= 1 ? `${label} es obligatorio` : `${label}: mínimo ${min} caracteres` })
    .max(max, { error: `${label}: máximo ${max} caracteres` });

const optionalText = (max: number, label: string) =>
  trimmed(max, label)
    .optional()
    .transform((value) => (value ? value : undefined));

// ---------------------------------------------------------------------------
// Autenticación
// ---------------------------------------------------------------------------

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, { error: "Ingresa tu correo" })
  .max(254, { error: "El correo es demasiado largo" })
  .pipe(z.email({ error: "Ingresa un correo válido (ej. nombre@dominio.com)" }));

/** Contraseña segura: 8+ caracteres, mayúscula, minúscula y número. */
export const passwordSchema = z
  .string()
  .min(8, { error: "La contraseña debe tener al menos 8 caracteres" })
  .max(128, { error: "La contraseña es demasiado larga" })
  .regex(/[a-z]/, { error: "Incluye al menos una letra minúscula" })
  .regex(/[A-Z]/, { error: "Incluye al menos una letra mayúscula" })
  .regex(/[0-9]/, { error: "Incluye al menos un número" });

export const registerSchema = z.object({
  fullName: requiredText(3, 120, "El nombre completo"),
  email: emailSchema,
  password: passwordSchema,
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, { error: "Ingresa tu contraseña" }).max(128),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z.object({
  token: z.string().min(20).max(200),
  password: passwordSchema,
});

// ---------------------------------------------------------------------------
// Perfil
// ---------------------------------------------------------------------------

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^9\d{8}$/, { error: "Ingresa un celular peruano de 9 dígitos que empiece con 9" });

export const profileSchema = z.object({
  fullName: requiredText(3, 120, "El nombre completo"),
  phone: z
    .union([phoneSchema, z.literal("")])
    .optional()
    .transform((v) => (v ? v : null)),
  district: optionalText(80, "Distrito").transform((v) => v ?? null),
  position: z.enum(POSITIONS).nullable().optional().transform((v) => v ?? null),
  dominantFoot: z.enum(FEET).nullable().optional().transform((v) => v ?? null),
  skillLevel: z.enum(SKILL_LEVELS).nullable().optional().transform((v) => v ?? null),
});
export type ProfileInput = z.input<typeof profileSchema>;

// ---------------------------------------------------------------------------
// Organizador
// ---------------------------------------------------------------------------

export const organizerSchema = z.object({
  name: requiredText(3, 120, "El nombre de la organización"),
});

// ---------------------------------------------------------------------------
// Eventos
// ---------------------------------------------------------------------------

const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { error: "Selecciona una fecha" });
const timeString = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: "Selecciona una hora" });

export const eventFormSchema = z
  .object({
    name: requiredText(4, 120, "El nombre"),
    description: trimmed(4000, "La descripción").default(""),
    sport: z.enum(SPORTS),
    modality: z.enum(MODALITIES),
    format: z.enum(FORMATS),
    date: dateString,
    startTime: timeString,
    endTime: timeString,
    venue: requiredText(2, 120, "La sede"),
    address: requiredText(4, 200, "La dirección"),
    district: optionalText(80, "El distrito"),
    price: z
      .string()
      .trim()
      .refine((v) => !Number.isNaN(parseMoneyToCents(v)), { error: "Ingresa un monto válido, ej. 15.00" })
      .refine((v) => parseMoneyToCents(v) <= 100_000, { error: "El precio máximo es S/ 1,000.00" }),
    maxParticipants: z
      .number({ error: "Ingresa un número" })
      .int()
      .min(2, { error: "Mínimo 2 participantes" })
      .max(500, { error: "Máximo 500 participantes" }),
    teamCount: z.number({ error: "Ingresa un número" }).int().min(0).max(64, { error: "Máximo 64 equipos" }),
    teamCapacity: z
      .number({ error: "Ingresa un número" })
      .int()
      .min(1, { error: "Mínimo 1 jugador por equipo" })
      .max(30, { error: "Máximo 30 jugadores por equipo" }),
    reservationMinutes: z
      .number({ error: "Ingresa un número" })
      .int()
      .min(10, { error: "Mínimo 10 minutos" })
      .max(2880, { error: "Máximo 48 horas" }),
  })
  .refine((v) => v.startTime !== v.endTime, {
    path: ["endTime"],
    error: "La hora de fin debe ser distinta a la de inicio",
  });
export type EventFormInput = z.input<typeof eventFormSchema>;
export type EventFormValues = z.output<typeof eventFormSchema>;

export const eventStatusActionSchema = z.object({
  action: z.enum(["publish", "start", "finish", "cancel", "unpublish"]),
});

export const duplicateEventSchema = z.object({
  shiftDays: z.number().int().min(0).max(365).default(7),
  copyTeams: z.boolean().default(true),
});

// ---------------------------------------------------------------------------
// Pagos
// ---------------------------------------------------------------------------

export const paymentMethodSchema = z.object({
  type: z.enum(PAYMENT_METHOD_TYPES),
  holderName: requiredText(3, 120, "El nombre del titular"),
  phoneNumber: phoneSchema,
  isActive: z.boolean().default(true),
});
export type PaymentMethodInput = z.input<typeof paymentMethodSchema>;

export const paymentSubmissionSchema = z.object({
  methodType: z.enum(PAYMENT_METHOD_TYPES),
  operationNumber: z
    .string()
    .trim()
    .max(40, { error: "Máximo 40 caracteres" })
    .regex(/^[A-Za-z0-9-]*$/, { error: "Solo letras, números y guiones" })
    .optional()
    .transform((v) => (v ? v : undefined)),
});

export const paymentReviewSchema = z
  .object({
    decision: z.enum(["approve", "reject", "refund"]),
    reason: optionalText(300, "El motivo"),
  })
  .refine((v) => v.decision !== "reject" || !!v.reason, {
    path: ["reason"],
    error: "Indica el motivo del rechazo para que el jugador pueda corregirlo",
  });

// ---------------------------------------------------------------------------
// Equipos y partidos
// ---------------------------------------------------------------------------

export const hexColor = z.string().regex(/^#[0-9A-Fa-f]{6}$/, { error: "Color inválido" });

export const teamSchema = z.object({
  name: requiredText(1, 60, "El nombre del equipo"),
  color: hexColor,
  capacity: z.number().int().min(1).max(30),
});
export type TeamInput = z.input<typeof teamSchema>;

export const teamAssignmentSchema = z.object({
  teamId: z.uuid().nullable(),
});

export const matchSchema = z
  .object({
    homeTeamId: z.uuid({ error: "Selecciona el equipo local" }),
    awayTeamId: z.uuid({ error: "Selecciona el equipo visitante" }),
    date: dateString,
    time: timeString,
    round: z.number().int().min(1).max(99).default(1),
    field: optionalText(60, "La cancha"),
  })
  .refine((v) => v.homeTeamId !== v.awayTeamId, {
    path: ["awayTeamId"],
    error: "Elige dos equipos distintos",
  });
export type MatchInput = z.input<typeof matchSchema>;

export const matchStatusActionSchema = z.object({
  action: z.enum(["start", "finish", "reopen", "cancel"]),
});

export const goalSchema = z.object({
  teamId: z.uuid(),
  scorerParticipantId: z.uuid().nullable().optional(),
  minute: z.number().int().min(0).max(200).nullable().optional(),
  isOwnGoal: z.boolean().default(false),
});

// ---------------------------------------------------------------------------
// Reportes y planes
// ---------------------------------------------------------------------------

export const exportSchema = z.object({ format: z.enum(["CSV", "PDF"]) });

export const platformOrderSchema = z.object({
  planCode: z.enum(["EVENT_SINGLE", "PRO_MONTHLY"]),
  eventId: z.uuid().optional(),
});

export const publicEventFiltersSchema = z.object({
  q: z.string().trim().max(80).optional(),
  district: z.string().trim().max(80).optional(),
  when: z.enum(["all", "today", "week", "weekend"]).optional(),
  maxPrice: z.coerce.number().int().min(0).max(100_000).optional(),
});
