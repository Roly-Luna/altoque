import { readJson, route } from "@backend/middleware/api";
import { createPaymentMethod, listPaymentMethods } from "@backend/modules/payments/payment-method.service";

export const GET = route("organizer", async ({ org }) => listPaymentMethods(org));

export const POST = route("organizer", async ({ req, org }) => createPaymentMethod(org, await readJson(req)));
