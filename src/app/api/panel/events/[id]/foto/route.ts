import { organizerRoute, readForm } from "@/server/http";
import { readImage } from "@/server/images";
import { setEventPhoto } from "@/server/events";

export const POST = organizerRoute<{ id: string }>(async ({ req, organizer, params }) => {
  const form = await readForm(req);
  await setEventPhoto(organizer.id, params.id, await readImage(form.get("file"), 300_000, "la foto de la cancha"));
  return { ok: true };
});

export const DELETE = organizerRoute<{ id: string }>(async ({ organizer, params }) => {
  await setEventPhoto(organizer.id, params.id, null);
  return { ok: true };
});
