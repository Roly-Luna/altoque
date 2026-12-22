// Nombres de las métricas propias. Los comparten el navegador, el servidor y /admin/metricas.
// Lista cerrada: el servidor descarta cualquier valor que no esté aquí.

/** metric_counts.name = 'view' y 'load' (tiempo de carga). */
export const PAGES = {
  inicio: "Portada",
  buscar: "Buscar partidos",
  versus: "Página del versus",
  torneo: "Página del torneo",
  pago: "Estado del pago",
  precios: "Precios",
  ayuda: "Ayuda",
  ingresar: "Ingresar",
  panel: "Panel",
  crear_versus: "Crear versus",
  crear_torneo: "Crear torneo",
  finanzas: "Finanzas",
  cobros: "Cobros",
  plan: "Mi plan",
  otra: "Otras",
} as const;
export type Page = keyof typeof PAGES;

/** metric_counts.name = 'source': de dónde llega cada visitante (una vez al día). */
export const SOURCES = { whatsapp: "WhatsApp", instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok", google: "Google", directo: "Directo", otro: "Otros" } as const;
export type Source = keyof typeof SOURCES;

/** metric_counts.name = 'device' (una vez al día por visitante). */
export const DEVICES = { celular: "Celular", tablet: "Tablet", computadora: "Computadora" } as const;
export type Device = keyof typeof DEVICES;

/** metric_counts.name = 'theme' (una vez al día por visitante). */
export const THEMES = { claro: "Claro", oscuro: "Oscuro" } as const;
export type Theme = keyof typeof THEMES;

/** metric_counts.name = 'action'. Las del servidor (*) se cuentan cuando de verdad ocurren. */
export const ACTIONS = {
  cta_organizar: "Tocó «Organizar gratis»",
  registro: "Creó su cuenta", // *
  versus_creado: "Creó un versus", // *
  torneo_creado: "Creó un torneo", // *
  compartir: "Compartió por WhatsApp",
  copiar_link: "Copió el link",
  abrir_maps: "Abrió Google Maps",
  empezo_pago: "Empezó a llenar su inscripción",
  eligio_captura: "Eligió su captura",
  pago_enviado: "Envió su pago", // *
  pago_aprobado: "Pago aprobado", // *
  sorteo: "Sorteó equipos", // *
  plan_enviado: "Pagó un plan", // *
} as const;
export type Action = keyof typeof ACTIONS;

/** Cuerpo de POST /api/m. */
export type Beacon =
  | { t: "view"; page: Page; ref?: string; theme?: Theme; ms?: number }
  | { t: "action"; action: Action }
  | { t: "error"; message: string; path: string };
