import { route } from "@backend/middleware/api";
import { getMyRegistration } from "@backend/modules/participants/registration.service";

export const GET = route<"user", { id: string }>("user", async ({ user, params }) => getMyRegistration(user.id, params.id));
