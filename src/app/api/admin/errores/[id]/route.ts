import { ownerRoute, readJson } from "@/server/http";
import { resolveAppError } from "@/server/insights";

/** Marca un error como resuelto o lo vuelve a dejar pendiente. */
export const PATCH = ownerRoute<{ id: string }>(async ({ req, params }) => resolveAppError(params.id, await readJson(req)));
