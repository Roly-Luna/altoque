import { ownerRoute, readJson } from "@/server/http";
import { grantOrganizer } from "@/server/plans";

/** Regala o quita días de prueba, o regala pases, a un organizador. */
export const PATCH = ownerRoute<{ id: string }>(async ({ req, params }) => grantOrganizer(params.id, await readJson(req)));
