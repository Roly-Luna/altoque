import { ownerRoute, readJson } from "@/server/http";
import { updateSettings } from "@/server/plans";

export const PATCH = ownerRoute(async ({ req }) => updateSettings(await readJson(req)));
