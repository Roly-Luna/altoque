import { readJson, route } from "@backend/middleware/api";
import { createOrganizer } from "@backend/modules/organizers/organizer.service";

/** Convierte al usuario actual en organizador (misma cuenta, sin duplicados). */
export const POST = route("user", async ({ req, user }) => createOrganizer(user, await readJson(req)));
