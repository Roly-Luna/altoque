import { organizerRoute, readForm } from "@/server/http";
import { setEventTeamLogo } from "@/server/events";
import { readImage } from "@/server/images";

/** Logo de un equipo del versus. */
export const POST = organizerRoute<{ id: string; position: string }>(async ({ req, organizer, params }) => {
  const form = await readForm(req);
  await setEventTeamLogo(organizer.id, params.id, Number(params.position), await readImage(form.get("logo"), 60_000, "el logo"));
  return { ok: true };
});

export const DELETE = organizerRoute<{ id: string; position: string }>(async ({ organizer, params }) => {
  await setEventTeamLogo(organizer.id, params.id, Number(params.position), null);
  return { ok: true };
});
