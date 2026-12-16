// Validaciones compartidas: el navegador las usa para avisar y el servidor SIEMPRE las vuelve a aplicar.
import { z } from "zod";
import { parseMoneyToCents } from "./format";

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

// --- Eventos -------------------------------------------------------------------

export const eventSchema = z
  .object({
    name: text(3, 80, "El nombre"),
    venue: text(2, 80, "La cancha"),
    address: optionalText(120, "La dirección"),
    district: optionalText(60, "El distrito"),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { error: "Elige la fecha" }),
    startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: "Elige la hora de inicio" }),
    endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: "Elige la hora de fin" }),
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

// --- Pago del participante (sin cuenta) ----------------------------------------------

export const DOC_TYPES = ["DNI", "CE", "PASAPORTE"] as const;
export const DOC_LABELS: Record<(typeof DOC_TYPES)[number], string> = {
  DNI: "DNI",
  CE: "Carné de extranjería",
  PASAPORTE: "Pasaporte",
};
export const METHODS = ["YAPE", "PLIN"] as const;
export type PaymentMethod = (typeof METHODS)[number];
export const MAX_SPOTS = 10;

export const checkoutSchema = z
  .object({
    fullName: text(3, 80, "Tu nombre"),
    docType: z.enum(DOC_TYPES, { error: "Elige el tipo de documento" }),
    docNumber: z.string().trim().toUpperCase(),
    spots: z.coerce.number().int().min(1, { error: "Mínimo 1 cupo" }).max(MAX_SPOTS, { error: `Máximo ${MAX_SPOTS} cupos por pago` }),
    guests: z.array(z.string().trim().max(60, { error: "Máximo 60 caracteres" })).max(MAX_SPOTS - 1).default([]),
    method: z.enum(METHODS, { error: "Elige Yape o Plin" }),
    operationNumber: z
      .string()
      .trim()
      .transform((v) => v.replace(/[\s-]/g, "").toUpperCase())
      .pipe(z.string().regex(/^[A-Z0-9]{4,24}$/, { error: "Número de operación: 4 a 24 letras o números" })),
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
