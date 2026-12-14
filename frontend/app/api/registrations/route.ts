import { route } from "@backend/middleware/api";
import { listMyRegistrations } from "@backend/modules/participants/registration.service";

export const GET = route("user", async ({ user }) => listMyRegistrations(user.id));
