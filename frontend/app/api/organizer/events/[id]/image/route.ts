import { readForm, route } from "@backend/middleware/api";
import { removeEventImage, setEventImage } from "@backend/modules/events/event.service";

export const POST = route<"organizer", { id: string }>("organizer", async ({ req, org, params }) => {
  const form = await readForm(req);
  await setEventImage(org, params.id, form.get("file"));
  return { ok: true };
});

export const DELETE = route<"organizer", { id: string }>("organizer", async ({ org, params }) => {
  await removeEventImage(org, params.id);
  return { ok: true };
});
