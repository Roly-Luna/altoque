import { organizerRoute, readJson } from "@/server/http";
import { deleteTournament, updateTournament } from "@/server/tournaments";

export const PATCH = organizerRoute<{ id: string }>(async ({ req, organizer, params }) => updateTournament(organizer.id, params.id, await readJson(req)));

export const DELETE = organizerRoute<{ id: string }>(async ({ organizer, params }) => {
  await deleteTournament(organizer.id, params.id);
  return { ok: true };
});
