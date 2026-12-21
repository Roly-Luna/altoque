import { organizerRoute, readJson } from "@/server/http";
import { addManualPlayers } from "@/server/registrations";

/** Quien organiza agrega jugadores que le pagaron directo. */
export const POST = organizerRoute<{ id: string }>(async ({ req, organizer, params }) => addManualPlayers(organizer.id, params.id, await readJson(req)));
