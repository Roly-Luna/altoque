import { ownerRoute, readJson } from "@/server/http";
import { reviewPlanPayment } from "@/server/plans";

export const POST = ownerRoute<{ id: string }>(async ({ req, params }) => reviewPlanPayment(params.id, await readJson(req)));
