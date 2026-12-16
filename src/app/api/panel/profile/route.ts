import { organizerRoute, readJson } from "@/server/http";
import { updateProfile } from "@/server/organizers";

export const PATCH = organizerRoute(async ({ req, organizer }) => updateProfile(organizer.id, await readJson(req)));
