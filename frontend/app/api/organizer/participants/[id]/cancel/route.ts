import { route } from "@backend/middleware/api";
import { cancelRegistrationByOrganizer } from "@backend/modules/participants/registration.service";

export const POST = route<"organizer", { id: string }>("organizer", async ({ org, params }) => {
  await cancelRegistrationByOrganizer(org, params.id);
  return { ok: true };
});
