import { organizerRoute, readForm } from "@/server/http";
import { addTeam, readLogo } from "@/server/tournaments";

export const POST = organizerRoute<{ id: string }>(async ({ req, organizer, params }) => {
  const form = await readForm(req);
  return addTeam(organizer.id, params.id, form.get("name"), await readLogo(form.get("logo")));
});
