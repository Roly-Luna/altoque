import { organizerRoute, readJson } from "@/server/http";
import { updateEvent } from "@/server/events";

export const PATCH = organizerRoute<{ id: string }>(async ({ req, organizer, params }) => {
  const event = await updateEvent(organizer, params.id, await readJson(req));
  return { id: event.id, slug: event.slug };
});
