import { route } from "@backend/middleware/api";
import { joinWaitlist, leaveWaitlist } from "@backend/modules/participants/registration.service";

export const POST = route<"user", { slug: string }>("user", async ({ user, params }) => {
  const entry = await joinWaitlist(user.id, params.slug);
  return { status: entry.status };
});

export const DELETE = route<"user", { slug: string }>("user", async ({ user, params }) => {
  await leaveWaitlist(user.id, params.slug);
  return { ok: true };
});
