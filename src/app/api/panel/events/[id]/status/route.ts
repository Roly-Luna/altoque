import { organizerRoute, readJson } from "@/server/http";
import { changeEventStatus } from "@/server/events";

export const POST = organizerRoute<{ id: string }>(async ({ req, organizer, params }) => {
  const event = await changeEventStatus(organizer, params.id, await readJson(req));
  return { id: event.id, status: event.status };
});
