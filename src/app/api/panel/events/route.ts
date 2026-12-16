import { organizerRoute, readJson } from "@/server/http";
import { createEvent } from "@/server/events";

export const POST = organizerRoute(async ({ req, organizer }) => {
  const event = await createEvent(organizer, await readJson(req));
  return { id: event.id, slug: event.slug };
});
