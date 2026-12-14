import { route } from "@backend/middleware/api";
import { listOrganizerPayments } from "@backend/modules/payments/payment.service";

export const GET = route("organizer", async ({ req, org }) =>
  listOrganizerPayments(org, {
    status: req.nextUrl.searchParams.get("status") ?? undefined,
    eventId: req.nextUrl.searchParams.get("eventId") ?? undefined,
  }),
);
