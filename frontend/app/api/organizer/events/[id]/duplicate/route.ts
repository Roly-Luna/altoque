import { readJson, route } from "@backend/middleware/api";
import { duplicateEvent } from "@backend/modules/events/event.service";

export const POST = route<"organizer", { id: string }>("organizer", async ({ req, org, params }) =>
  duplicateEvent(org, params.id, await readJson(req)),
);
