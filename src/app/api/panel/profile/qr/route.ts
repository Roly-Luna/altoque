import { organizerRoute, readForm } from "@/server/http";
import { readImage } from "@/server/images";
import { setQr } from "@/server/organizers";

export const POST = organizerRoute(async ({ req, organizer }) => {
  const form = await readForm(req);
  await setQr(organizer.id, await readImage(form.get("file"), 300_000, "la imagen del QR"));
  return { ok: true };
});

export const DELETE = organizerRoute(async ({ organizer }) => {
  await setQr(organizer.id, null);
  return { ok: true };
});
