import type { BrowserItem } from "@/components/items-browser";

/** Algo eliminado: solo queda su nombre, lugar y fecha. */
export const deletedItem = (d: { id: string; name: string; venue: string; starts_at: Date; ends_at: Date }): BrowserItem => ({
  id: d.id,
  href: null,
  reuse: null,
  name: d.name,
  venue: d.venue,
  startsAt: d.starts_at.toISOString(),
  endsAt: d.ends_at.toISOString(),
  state: "deleted",
  tags: [{ text: "Eliminado", tone: "bad" }],
  progress: null,
});
