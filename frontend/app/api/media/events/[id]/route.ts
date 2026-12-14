import { fileResponse, route } from "@backend/middleware/api";
import { prisma } from "@backend/services/prisma";
import { mimeForKey, readStoredFile } from "@backend/services/storage";
import { notFound } from "@backend/utils/errors";
import { assertUuid } from "@backend/validators/parse";
import { findOrganizerContext } from "@backend/modules/organizers/organizer.service";

/** Imagen del evento: pública si el evento es público; en borrador solo para su organizador. */
export const GET = route<"optional", { id: string }>("optional", async ({ params, user }) => {
  const event = await prisma.event.findUnique({
    where: { id: assertUuid(params.id, "La imagen") },
    select: { imageKey: true, status: true, organizerId: true },
  });
  if (!event?.imageKey) throw notFound("La imagen");
  if (event.status === "DRAFT") {
    const ctx = user ? await findOrganizerContext(user.id) : null;
    if (ctx?.organizerId !== event.organizerId) throw notFound("La imagen");
  }
  return fileResponse(await readStoredFile(event.imageKey), mimeForKey(event.imageKey), {
    cache: event.status === "DRAFT" ? "private" : "public",
  });
});
