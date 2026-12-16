import { organizerRoute, readForm } from "@/server/http";
import { readLogo, removeTeam, updateTeam } from "@/server/tournaments";

export const PATCH = organizerRoute<{ id: string }>(async ({ req, organizer, params }) => {
  const form = await readForm(req);
  await updateTeam(organizer.id, params.id, form.get("name"), form.get("removeLogo") === "true" ? null : await readLogo(form.get("logo")));
  return { ok: true };
});

export const DELETE = organizerRoute<{ id: string }>(async ({ organizer, params }) => {
  await removeTeam(organizer.id, params.id);
  return { ok: true };
});
