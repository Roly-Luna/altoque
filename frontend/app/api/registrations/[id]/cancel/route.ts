import { route } from "@backend/middleware/api";
import { cancelRegistrationByPlayer } from "@backend/modules/participants/registration.service";

export const POST = route<"user", { id: string }>("user", async ({ user, params }) => {
  await cancelRegistrationByPlayer(user.id, params.id);
  return { ok: true };
});
