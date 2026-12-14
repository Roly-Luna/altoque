import { readJson, route } from "@backend/middleware/api";
import { createEvent, listOrganizerEvents } from "@backend/modules/events/event.service";

export const GET = route("organizer", async ({ req, org }) =>
  listOrganizerEvents(org, {
    status: req.nextUrl.searchParams.get("status") ?? undefined,
    q: req.nextUrl.searchParams.get("q") ?? undefined,
  }),
);

export const POST = route("organizer", async ({ req, org }) => createEvent(org, await readJson(req)));
