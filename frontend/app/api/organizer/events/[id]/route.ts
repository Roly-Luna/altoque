import { readJson, route } from "@backend/middleware/api";
import { getEventOverview, updateEvent } from "@backend/modules/events/event.service";

export const GET = route<"organizer", { id: string }>("organizer", async ({ org, params }) => getEventOverview(org, params.id));

export const PATCH = route<"organizer", { id: string }>("organizer", async ({ req, org, params }) =>
  updateEvent(org, params.id, await readJson(req)),
);
