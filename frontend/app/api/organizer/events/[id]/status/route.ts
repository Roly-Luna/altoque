import { readJson, route } from "@backend/middleware/api";
import { changeEventStatus } from "@backend/modules/events/event.service";

export const POST = route<"organizer", { id: string }>("organizer", async ({ req, org, params }) =>
  changeEventStatus(org, params.id, await readJson(req)),
);
