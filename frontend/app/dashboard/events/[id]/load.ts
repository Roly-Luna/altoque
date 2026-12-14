import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { getOwnedEvent } from "@backend/modules/events/event.service";
import { isAppError } from "@backend/utils/errors";
import type { OrganizerContext } from "@backend/modules/organizers/organizer.service";

/** Carga un evento del organizador o responde 404 (también ante acceso cruzado). */
export const loadOwnedEvent = cache(async (org: OrganizerContext, id: string) => {
  try {
    return await getOwnedEvent(org, id);
  } catch (error) {
    if (isAppError(error) && error.code === "NOT_FOUND") notFound();
    throw error;
  }
});
