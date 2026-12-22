// Mensajes para WhatsApp (servidor y navegador). *texto* sale en negrita en WhatsApp.
import { TIME_ZONE, formatMoney } from "./format";

/**
 * Enlace para abrir WhatsApp con el mensaje. api.whatsapp.com conserva los emojis (wa.me los rompe en algunos equipos).
 * WhatsApp no avisa de dónde viene quien toca el link: «?de=wa» en nuestros links permite contarlo en /admin/metricas.
 */
export function whatsappLink(text: string): string {
  const marked = text.normalize("NFC").replace(/https?:\/\/[^\s/]+\/[et]\/[\w-]+(?=\s|$)/g, "$&?de=wa");
  return `https://api.whatsapp.com/send?text=${encodeURIComponent(marked)}`;
}

const parts = (d: Date | string) => {
  const p = new Intl.DateTimeFormat("es-PE", {
    timeZone: TIME_ZONE,
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "numeric",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(d));
  const get = (type: string) => p.find((x) => x.type === type)?.value ?? "";
  return { weekday: get("weekday"), date: `${get("day")}/${get("month")}/${get("year")}`, hour: Number(get("hour")) % 24, minute: get("minute") };
};

/** "VIERNES 18/12/26" */
export function shoutDay(d: Date | string): string {
  const p = parts(d);
  return `${p.weekday.toUpperCase()} ${p.date}`;
}

/** "8 a 9 pm", "11:30 am a 1 pm" */
export function friendlyHours(start: Date | string, end: Date | string): string {
  const one = (d: Date | string) => {
    const p = parts(d);
    const h = p.hour % 12 || 12;
    return { text: p.minute === "00" ? `${h}` : `${h}:${p.minute}`, period: p.hour < 12 ? "am" : "pm" };
  };
  const a = one(start);
  const b = one(end);
  return a.period === b.period ? `${a.text} a ${b.text} ${b.period}` : `${a.text} ${a.period} a ${b.text} ${b.period}`;
}

const soles = (cents: number) => (cents % 100 === 0 ? `${cents / 100} soles` : formatMoney(cents));
const shortMoney = (cents: number) => (cents % 100 === 0 ? `S/ ${cents / 100}` : formatMoney(cents));

/** "Martes 22 de diciembre" */
export function longDay(d: Date | string): string {
  const text = new Intl.DateTimeFormat("es-PE", { timeZone: TIME_ZONE, weekday: "long", day: "numeric", month: "long" }).format(new Date(d)).replace(",", "");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export interface ShareTeam {
  name: string | null;
  /** Ya pagó completo por fuera: sus cupos están reservados. */
  fullPaid: boolean;
}

/** Nombre para mostrar: los equipos sin nombre se numeran. */
export const teamLabel = (t: { name: string | null }, i: number) => t.name?.trim() || `Equipo ${i + 1}`;

/** Con dos equipos, "A vs. B". Con más no juegan todos a la vez: "A, B y C". */
export function rivalsText(teams: { name: string | null }[]): string {
  const names = teams.map(teamLabel);
  return names.length <= 2 ? names.join(" vs. ") : `${names.slice(0, -1).join(", ")} y ${names.at(-1)}`;
}

/** "🆚 Papis Galácticos FC vs. Equipo 2", solo si algún equipo tiene nombre. */
function versusLine(teams: ShareTeam[] | undefined): string | null {
  if (!teams?.some((t) => t.name)) return null;
  return teams.length > 2 ? `🆚 ${teams.length} equipos: ${rivalsText(teams)}` : `🆚 ${rivalsText(teams)}`;
}

export interface AnnouncementInput {
  name: string;
  startsAt: Date | string;
  endsAt: Date | string;
  place: string;
  mapsUrl?: string | null;
  priceCents: number;
  notes?: string | null;
  hasDrone?: boolean;
  hasPhotos?: boolean;
  /** Otras cosas que incluye. */
  extras?: string[];
  teams?: ShareTeam[];
  free: number;
  url: string;
}

/**
 * Anuncio para el grupo: corto y claro. No lleva el número de Yape o Plin: todos pagan desde el link,
 * así cada pago queda con su captura y entra solo a la lista.
 */
export function announcementText(e: AnnouncementInput): string {
  const extras = [e.hasDrone && "📹 Con dron", e.hasPhotos && "📸 Con fotos", ...(e.extras ?? []).map((x) => `✨ ${x}`)].filter(Boolean).join(" · ");
  const notes = e.notes?.split("\n").map((l) => l.trim()).filter(Boolean).join("\n");
  const lines = [
    `⚽ *${e.name}*`,
    "",
    `🗓️ ${longDay(e.startsAt)}`,
    `🕖 ${friendlyHours(e.startsAt, e.endsAt)}`,
    `📍 ${e.place}`,
    e.mapsUrl ? `🗺️ ${e.mapsUrl}` : null,
    `💰 ${shortMoney(e.priceCents)} por persona`,
    extras || null,
    versusLine(e.teams),
    notes ? `ℹ️ ${notes}` : null,
    e.free > 0 ? `🔥 ${e.free === 1 ? "Queda 1 cupo" : `Quedan ${e.free} cupos`}` : "⛔ Cupos llenos",
    "",
    "👉 *Separa tu cupo aquí:* pagas desde tu celular y subes la captura 👇",
    e.url,
  ];
  return lines.filter((l): l is string => typeof l === "string").join("\n");
}

export interface RosterEntry {
  name: string;
  /** Pagó y fue aprobado. */
  paid: boolean;
  /** Anotado a mano y todavía no paga: no tiene cupo. */
  unpaid?: boolean;
  /** Equipo que le tocó (posición), 0 = sin equipo. */
  team?: number;
  /** Juega de arquero. */
  keeper?: boolean;
  /** Nombre de quien lo inscribió, si es invitado. */
  by?: string;
}

interface RosterSource {
  payer_name: string;
  guest_names: string[];
  spots: number;
  status: string;
  keepers?: number[];
  team_slots?: number[];
}

/** ✅ pagó · ⏳ por confirmar · 💸 falta pagar */
export const entryMark = (e: RosterEntry) => (e.unpaid ? "💸" : e.paid ? "✅" : "⏳");

/** Cupos que quedan para quien pague: quienes no pagan no ocupan cupo. */
export const freeSpots = (open: number, entries: RosterEntry[]) => Math.max(0, open - entries.filter((e) => !e.unpaid).length);

/** Jugadores en el orden en que pagaron: cada pago aporta a quien pagó y a sus invitados. */
export function rosterEntries(registrations: RosterSource[]): RosterEntry[] {
  return registrations
    .filter((r) => r.status !== "REJECTED")
    .flatMap((r) => {
      const paid = r.status === "APPROVED";
      const unpaid = r.status === "UNPAID";
      const team = (i: number) => r.team_slots?.[i] ?? 0;
      const keepers = new Set(r.keepers ?? []);
      const first = r.payer_name.split(" ")[0]!;
      const guests = Array.from({ length: Math.max(0, r.spots - 1) }, (_, i) => r.guest_names[i]?.trim() || `Invitado ${i + 1}`);
      return [
        { name: r.payer_name, paid, unpaid, team: team(0), keeper: keepers.has(0) },
        ...guests.map((g, i) => ({ name: g, paid, unpaid, team: team(i + 1), keeper: keepers.has(i + 1), by: first })),
      ];
    });
}

/** Nombre corto para mostrar en público: "Carlos Ramírez" → "Carlos R." */
export function publicName(name: string): string {
  const parts = name.trim().split(/\s+/);
  return parts.length > 1 ? `${parts[0]} ${parts[1]!.charAt(0).toUpperCase()}.` : parts[0]!;
}

export interface RosterInput {
  name: string;
  startsAt: Date | string;
  endsAt: Date | string;
  place: string;
  priceCents?: number;
  capacity: number;
  /** Cupos tomados por equipos que pagaron completo. */
  reserved?: number;
  teams?: ShareTeam[];
  entries: RosterEntry[];
  url: string;
}

const rosterLine = (e: RosterEntry, i: number) => `${i + 1}. ${e.name}${e.by ? ` (inv. ${e.by})` : ""} ${e.keeper ? "🧤" : ""}${entryMark(e)}`;

/** Lista numerada para el grupo, al estilo de las pichangas: confirmados, por confirmar, cupos libres y rivales. */
export function rosterText(r: RosterInput): string {
  const open = Math.max(0, r.capacity - (r.reserved ?? 0));
  const paid = r.entries.filter((e) => e.paid).length;
  const free = freeSpots(open, r.entries);
  const unpaid = r.entries.filter((e) => e.unpaid).length;
  const rows = r.entries.map(rosterLine);
  // Los cupos libres se muestran numerados (como en los grupos) solo si la lista no es muy larga.
  if (open <= 30) for (let i = r.entries.length; i < open; i++) rows.push(`${i + 1}.`);
  const pending = r.entries.length - paid - unpaid;
  const rivals = (r.teams ?? []).map((t, i) => ({ ...t, label: teamLabel(t, i) })).filter((t) => t.fullPaid);
  return [
    `⚽ *${r.name}*`,
    `🗓️ ${shoutDay(r.startsAt)}`,
    `🏟️ ${r.place}`,
    `🕗 ${friendlyHours(r.startsAt, r.endsAt)}`,
    r.priceCents ? `💰 Cuota ${soles(r.priceCents)}` : null,
    "🚨 PRIORIDAD POR PAGO",
    "",
    ...rows,
    ...rivals.flatMap((t) => ["", "            🆚", "", `*${t.label.toUpperCase()}*`]),
    "",
    `✅ Pagó (${paid})${pending ? ` · ⏳ Por confirmar (${pending})` : ""}${unpaid ? ` · 💸 Falta pagar (${unpaid})` : ""}${r.entries.some((e) => e.keeper) ? " · 🧤 Arquero" : ""}`,
    free > 0 ? `🔥 ${free === 1 ? "Queda 1 cupo" : `Quedan ${free} cupos`} 👉 ${r.url}` : "⛔ Lista llena",
  ]
    .filter((l) => l !== null)
    .join("\n");
}

/** Equipos armados (sorteo), listos para mandar al grupo. */
export function lineupText(name: string, teams: { label: string; players: RosterEntry[] }[]): string {
  return [
    `⚽ *${name}* · Equipos`,
    ...teams.flatMap((t) => ["", `*${t.label.toUpperCase()}*`, ...t.players.map((p, i) => `${i + 1}. ${p.name}${p.keeper ? " 🧤" : ""}`)]),
  ].join("\n");
}
