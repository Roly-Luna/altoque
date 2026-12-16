import { organizerRoute, readJson } from "@/server/http";
import { createTournament } from "@/server/tournaments";

export const POST = organizerRoute(async ({ req, organizer }) => createTournament(organizer, await readJson(req)));
