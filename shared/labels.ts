// Etiquetas en español para enumeraciones del dominio. Se mantienen como
// literales (no se importa el cliente Prisma) para poder usarlas en el navegador.

export const EVENT_STATUS = ["DRAFT", "PUBLISHED", "IN_PROGRESS", "FINISHED", "CANCELED"] as const;
export type EventStatusValue = (typeof EVENT_STATUS)[number];

export const REGISTRATION_STATUS = ["RESERVED", "PENDING_VALIDATION", "CONFIRMED", "CANCELED", "EXPIRED"] as const;
export type RegistrationStatusValue = (typeof REGISTRATION_STATUS)[number];

export const PAYMENT_STATUS = ["PENDING", "APPROVED", "REJECTED", "REFUNDED"] as const;
export type PaymentStatusValue = (typeof PAYMENT_STATUS)[number];

export const MATCH_STATUS = ["SCHEDULED", "IN_PROGRESS", "FINISHED", "CANCELED"] as const;
export type MatchStatusValue = (typeof MATCH_STATUS)[number];

export const SPORTS = ["FOOTBALL", "FUTSAL"] as const;
export const MODALITIES = ["F5", "F6", "F7", "F8", "F11"] as const;
export const FORMATS = ["PICHANGA", "TOURNAMENT"] as const;
export const PAYMENT_METHOD_TYPES = ["YAPE", "PLIN"] as const;
export const POSITIONS = ["GOALKEEPER", "DEFENDER", "MIDFIELDER", "FORWARD"] as const;
export const FEET = ["LEFT", "RIGHT", "BOTH"] as const;
export const SKILL_LEVELS = ["BEGINNER", "INTERMEDIATE", "ADVANCED"] as const;
export const WAITLIST_STATUS = ["WAITING", "OFFERED", "CLAIMED", "EXPIRED", "CANCELED"] as const;
export type WaitlistStatusValue = (typeof WAITLIST_STATUS)[number];

export const eventStatusLabel: Record<EventStatusValue, string> = {
  DRAFT: "Borrador",
  PUBLISHED: "Publicado",
  IN_PROGRESS: "En curso",
  FINISHED: "Finalizado",
  CANCELED: "Cancelado",
};

export const registrationStatusLabel: Record<RegistrationStatusValue, string> = {
  RESERVED: "Cupo reservado",
  PENDING_VALIDATION: "Pago en revisión",
  CONFIRMED: "Confirmado",
  CANCELED: "Cancelado",
  EXPIRED: "Reserva vencida",
};

export const paymentStatusLabel: Record<PaymentStatusValue, string> = {
  PENDING: "Pendiente",
  APPROVED: "Aprobado",
  REJECTED: "Rechazado",
  REFUNDED: "Reembolsado",
};

export const matchStatusLabel: Record<MatchStatusValue, string> = {
  SCHEDULED: "Programado",
  IN_PROGRESS: "En juego",
  FINISHED: "Finalizado",
  CANCELED: "Cancelado",
};

export const waitlistStatusLabel: Record<WaitlistStatusValue, string> = {
  WAITING: "En espera",
  OFFERED: "Cupo ofrecido",
  CLAIMED: "Inscrito",
  EXPIRED: "Oferta vencida",
  CANCELED: "Retirado",
};

export const sportLabel: Record<(typeof SPORTS)[number], string> = {
  FOOTBALL: "Fútbol",
  FUTSAL: "Futsal",
};

export const modalityLabel: Record<(typeof MODALITIES)[number], string> = {
  F5: "Fútbol 5",
  F6: "Fútbol 6",
  F7: "Fútbol 7",
  F8: "Fútbol 8",
  F11: "Fútbol 11",
};

export const formatLabel: Record<(typeof FORMATS)[number], string> = {
  PICHANGA: "Pichanga",
  TOURNAMENT: "Torneo (con tabla)",
};

export const paymentMethodLabel: Record<(typeof PAYMENT_METHOD_TYPES)[number], string> = {
  YAPE: "Yape",
  PLIN: "Plin",
};

export const positionLabel: Record<(typeof POSITIONS)[number], string> = {
  GOALKEEPER: "Arquero",
  DEFENDER: "Defensa",
  MIDFIELDER: "Mediocampista",
  FORWARD: "Delantero",
};

export const footLabel: Record<(typeof FEET)[number], string> = {
  LEFT: "Izquierdo",
  RIGHT: "Derecho",
  BOTH: "Ambos",
};

export const skillLabel: Record<(typeof SKILL_LEVELS)[number], string> = {
  BEGINNER: "Principiante",
  INTERMEDIATE: "Intermedio",
  ADVANCED: "Avanzado",
};

export const LIMA_DISTRICTS = [
  "Barranco",
  "Breña",
  "Chorrillos",
  "Jesús María",
  "La Molina",
  "La Victoria",
  "Lince",
  "Los Olivos",
  "Magdalena del Mar",
  "Miraflores",
  "Pueblo Libre",
  "San Borja",
  "San Isidro",
  "San Juan de Lurigancho",
  "San Juan de Miraflores",
  "San Miguel",
  "Santiago de Surco",
  "Surquillo",
  "Villa El Salvador",
  "Callao",
] as const;
