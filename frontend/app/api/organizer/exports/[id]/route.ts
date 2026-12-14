import { fileResponse, route } from "@backend/middleware/api";
import { getExportFile } from "@backend/modules/reports/report.service";

export const GET = route<"organizer", { id: string }>("organizer", async ({ org, params }) => {
  const { exp, buffer } = await getExportFile(org, params.id);
  return fileResponse(buffer, exp.format === "CSV" ? "text/csv; charset=utf-8" : "application/pdf", { fileName: exp.fileName });
});
