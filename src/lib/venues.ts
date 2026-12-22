import { formatCourt } from "./format";

// Canchas más usadas: junta cómo escribió cada organizador el mismo local y la misma cancha.

/** Versus y torneos agrupados tal como se escribieron. */
export interface VenueRow {
  venue: string;
  address: string | null;
  district: string | null;
  maps_url: string | null;
  field_label: string | null;
  court_label: string | null;
  events: number;
  tournaments: number;
  players: number;
  last_at: Date;
}

export interface CourtUse {
  key: string;
  label: string;
  count: number;
}

export interface VenueUse {
  key: string;
  venue: string;
  address: string | null;
  district: string | null;
  /** Link que pegó quien organiza (el más reciente). null: solo se puede buscar por nombre. */
  maps_url: string | null;
  events: number;
  tournaments: number;
  /** events + tournaments */
  uses: number;
  players: number;
  courts: CourtUse[];
  /** Usos en los que no se escribió campo ni cancha. */
  unlabeled: number;
}

const plain = (text: string | null) => (text ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
/** «Cancha 4», «N° 4» y « 4 » son «4». */
const courtPart = (text: string | null) => (text ?? "").trim().replace(/^(campo|cancha|n[°º]|nro\.?|#)\s*(?=\S)/i, "").toUpperCase() || null;

/** «2C» cuando se entiende de un vistazo; con dos números («2» y «4») se escribe completo para no leer «24». */
function court(field: string | null, name: string | null): { key: string; label: string } | null {
  const f = courtPart(field);
  const c = courtPart(name);
  if (!f && !c) return null;
  const short = f && c && ((/^\d+$/.test(f) && /^\p{L}$/u.test(c)) || (/^\p{L}$/u.test(f) && /^\d+$/.test(c)));
  return { key: `${f ?? ""}|${c ?? ""}`, label: short ? `${f}${c}` : formatCourt(f, c) };
}

const mostUsed = (a: CourtUse, b: CourtUse) => b.count - a.count || a.label.localeCompare(b.label, "es", { numeric: true });

/** De más a menos usado. Un local sin distrito se junta con el del mismo nombre, si solo hay uno. */
export function venueUses(rows: VenueRow[]): VenueUse[] {
  const districts = new Map<string, Set<string>>();
  for (const r of rows) {
    const name = plain(r.venue);
    const known = districts.get(name) ?? new Set<string>();
    if (plain(r.district)) known.add(plain(r.district));
    districts.set(name, known);
  }

  const venues = new Map<string, VenueUse & { found: Map<string, CourtUse> }>();
  // Lo más reciente primero: de ahí salen el nombre, la dirección y el mapa que se muestran.
  for (const r of [...rows].sort((a, b) => b.last_at.getTime() - a.last_at.getTime())) {
    const name = plain(r.venue);
    const known = districts.get(name)!;
    const key = `${name}|${plain(r.district) || (known.size === 1 ? [...known][0] : "")}`;
    const v = venues.get(key) ?? { key, venue: r.venue.trim(), address: null, district: null, maps_url: null, events: 0, tournaments: 0, uses: 0, players: 0, courts: [], unlabeled: 0, found: new Map() };
    venues.set(key, v);
    v.address ??= r.address?.trim() || null;
    v.district ??= r.district?.trim() || null;
    v.maps_url ??= r.maps_url;
    const uses = r.events + r.tournaments;
    v.events += r.events;
    v.tournaments += r.tournaments;
    v.uses += uses;
    v.players += r.players;
    const used = court(r.field_label, r.court_label);
    if (!used) v.unlabeled += uses;
    else v.found.set(used.key, { ...used, count: (v.found.get(used.key)?.count ?? 0) + uses });
  }
  return [...venues.values()]
    .map(({ found, ...v }) => ({ ...v, courts: [...found.values()].sort(mostUsed) }))
    .sort((a, b) => b.uses - a.uses || b.players - a.players || a.venue.localeCompare(b.venue, "es"));
}
