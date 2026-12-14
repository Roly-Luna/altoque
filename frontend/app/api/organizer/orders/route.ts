import { readJson, route } from "@backend/middleware/api";
import { getBillingOverview, requestPlatformOrder } from "@backend/modules/subscriptions/subscription.service";

export const GET = route("organizer", async ({ org }) => getBillingOverview(org));

export const POST = route("organizer", async ({ req, org }) => requestPlatformOrder(org, await readJson(req)));
