import { organizerRoute, readJson } from "@/server/http";
import { reviewPayment } from "@/server/registrations";

export const POST = organizerRoute<{ id: string }>(async ({ req, organizer, params }) =>
  reviewPayment(organizer.id, params.id, await readJson(req)),
);
