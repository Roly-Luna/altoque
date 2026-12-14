import { route } from "@backend/middleware/api";
import { registerForEvent } from "@backend/modules/participants/registration.service";

export const POST = route<"user", { slug: string }>("user", async ({ user, params }) => {
  const participant = await registerForEvent(user.id, params.slug);
  return { id: participant.id, status: participant.status, expiresAt: participant.expiresAt };
});
