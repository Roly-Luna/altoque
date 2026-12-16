import { organizerRoute, readJson } from "@/server/http";
import { deleteEvent, updateEvent } from "@/server/events";

export const PATCH = organizerRoute<{ id: string }>(async ({ req, organizer, params }) => {
  const event = await updateEvent(organizer, params.id, await readJson(req));
  return { id: event.id, slug: event.slug };
});

export const DELETE = organizerRoute<{ id: string }>(async ({ organizer, params }) => {
  await deleteEvent(organizer.id, params.id);
  return { ok: true };
});
