import { ownerRoute } from "@/server/http";
import { insights, insightsCsv } from "@/server/insights";
import { parseDays } from "@/lib/insights";

export const GET = ownerRoute(async ({ req }) => {
  const days = parseDays(req.nextUrl.searchParams.get("dias"));
  const data = await insights(days);
  return new Response(insightsCsv(data), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="al-toque-metricas-${data.range.today}-${days}-dias.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
});
