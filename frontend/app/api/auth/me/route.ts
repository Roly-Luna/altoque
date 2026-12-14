import { route } from "@backend/middleware/api";
import { findOrganizerContext } from "@backend/modules/organizers/organizer.service";

/** Usuario actual. También renueva la cookie de sesión cuando corresponde. */
export const GET = route("optional", async ({ user }) => {
  if (!user) return { user: null };
  const org = await findOrganizerContext(user.id);
  return { user, organizer: org ? { id: org.organizerId, name: org.organizerName, role: org.memberRole } : null };
});
