import { adminDeleteItem } from "@/server/admin";
import { ownerRoute } from "@/server/http";

/** Elimina para siempre un versus o torneo de cualquier cuenta. */
export const DELETE = ownerRoute<{ kind: string; id: string }>(async ({ params }) => {
  await adminDeleteItem(params.kind, params.id);
  return { ok: true };
});
