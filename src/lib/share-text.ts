// Mensajes para WhatsApp (servidor y navegador). *texto* sale en negrita en WhatsApp.
import { TIME_ZONE, formatMoney } from "./format";

/** Enlace para abrir WhatsApp con el mensaje. api.whatsapp.com conserva los emojis (wa.me los rompe en algunos equipos). */
export function whatsappLink(text: string, phone?: string | null): string {
  const to = phone ? `phone=51${phone.replace(/\D/g, "").slice(-9)}&` : "";
  return `https://api.whatsapp.com/send?${to}text=${encodeURIComponent(text.normalize("NFC"))}`;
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

export interface AnnouncementInput {
  name: string;
  startsAt: Date | string;
  endsAt: Date | string;
  place: string;
  mapsUrl?: string | null;
  priceCents: number;
  yapePhone?: string | null;
  plinPhone?: string | null;
  holder?: string | null;
  notes?: string | null;
  free: number;
  url: string;
}

/** Anuncio del partido, al estilo de los grupos de pichanga. */
export function announcementText(e: AnnouncementInput): string {
  const pay = [e.yapePhone && `Yape ${e.yapePhone}`, e.plinPhone && e.plinPhone !== e.yapePhone && `Plin ${e.plinPhone}`].filter(Boolean).join(" / ");
  const lines = [
    `⚽ *${e.name}*`,
    `🗓️ ${shoutDay(e.startsAt)}`,
    `🏟️ ${e.place}`,
    `🕗 ${friendlyHours(e.startsAt, e.endsAt)}`,
    e.mapsUrl && `📍 ${e.mapsUrl}`,
    pay && `📱 ${pay}${e.holder ? ` - ${e.holder.toUpperCase()}` : ""}`,
    `💰 Cuota ${soles(e.priceCents)}`,
    e.notes && e.notes.split("\n").map((l) => l.trim()).filter(Boolean).join("\n"),
    e.free > 0 ? `🔥 Quedan ${e.free} ${e.free === 1 ? "cupo" : "cupos"}` : "⛔ Cupos llenos",
    "🚨 PRIORIDAD POR PAGO",
    `👉 Separa tu cupo y sube tu captura aquí: ${e.url}`,
  ];
  return lines.filter(Boolean).join("\n");
}

export interface RosterEntry {
  name: string;
  /** Pagó y fue aprobado. */
  paid: boolean;
  /** Nombre de quien lo inscribió, si es invitado. */
  by?: string;
}

/** Jugadores en el orden en que pagaron: cada pago aporta a quien pagó y a sus invitados. */
export function rosterEntries(registrations: { payer_name: string; guest_names: string[]; spots: number; status: string }[]): RosterEntry[] {
  return registrations
    .filter((r) => r.status !== "REJECTED")
    .flatMap((r) => {
      const paid = r.status === "APPROVED";
      const first = r.payer_name.split(" ")[0]!;
      const guests = Array.from({ length: Math.max(0, r.spots - 1) }, (_, i) => r.guest_names[i]?.trim() || `Invitado ${i + 1}`);
      return [{ name: r.payer_name, paid }, ...guests.map((g) => ({ name: g, paid, by: first }))];
    });
}

export interface RosterInput {
  name: string;
  startsAt: Date | string;
  endsAt: Date | string;
  place: string;
  capacity: number;
  entries: RosterEntry[];
  url: string;
}

/** Lista numerada para el grupo: confirmados, por confirmar y cupos libres. */
export function rosterText(r: RosterInput): string {
  const paid = r.entries.filter((e) => e.paid).length;
  const free = Math.max(0, r.capacity - r.entries.length);
  const rows = r.entries.map((e, i) => `${i + 1}. ${e.name}${e.by ? ` (inv. ${e.by})` : ""} ${e.paid ? "✅" : "⏳"}`);
  // Los cupos libres se muestran numerados (como en los grupos) solo si la lista no es muy larga.
  if (r.capacity <= 30) for (let i = r.entries.length; i < r.capacity; i++) rows.push(`${i + 1}.`);
  const pending = r.entries.length - paid;
  return [
    `⚽ *${r.name}*`,
    `🗓️ ${shoutDay(r.startsAt)} · 🕗 ${friendlyHours(r.startsAt, r.endsAt)}`,
    `🏟️ ${r.place}`,
    "",
    `📋 *LISTA* (${r.entries.length}/${r.capacity})`,
    ...rows,
    "",
    `✅ Pagó (${paid})${pending ? ` · ⏳ Por confirmar (${pending})` : ""}`,
    free > 0 ? `🔥 Quedan ${free} ${free === 1 ? "cupo" : "cupos"} 👉 ${r.url}` : "⛔ Lista llena",
  ].join("\n");
}

/** Aviso al jugador cuando su pago fue aprobado. */
export function approvedText(p: { name: string; event: string; when: string; url: string }): string {
  return `¡Hola ${p.name.split(" ")[0]}! ✅ Tu pago para *${p.event}* fue confirmado. Ya estás en la lista.\n🗓️ ${p.when}\nTu comprobante: ${p.url}`;
}
