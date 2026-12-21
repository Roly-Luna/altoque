import { organizerRoute, readJson } from "@/server/http";
import { updateSchedule } from "@/server/tournaments";

/** Control del horario en vivo y reinicio de resultados. */
export const POST = organizerRoute<{ id: string }>(async ({ req, organizer, params }) => updateSchedule(organizer.id, params.id, await readJson(req)));
