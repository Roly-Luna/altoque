import { organizerRoute, readJson } from "@/server/http";
import { createEvent } from "@/server/events";

export const POST = organizerRoute(async ({ req, organizer }) => {
  const body = await readJson(req);
  const event = await createEvent(organizer, body, (body as { copyPhotoFrom?: unknown } | null)?.copyPhotoFrom);
  return { id: event.id, slug: event.slug };
});
