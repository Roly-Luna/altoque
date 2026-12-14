import { readJson, route } from "@backend/middleware/api";
import { createEventExport, listEventExports } from "@backend/modules/reports/report.service";

export const GET = route<"organizer", { id: string }>("organizer", async ({ org, params }) => listEventExports(org, params.id));

export const POST = route<"organizer", { id: string }>("organizer", async ({ req, org, params }) => {
  const exp = await createEventExport(org, params.id, await readJson(req));
  return { id: exp.id, fileName: exp.fileName, expiresAt: exp.expiresAt };
});
