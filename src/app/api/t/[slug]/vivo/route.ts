import { NextResponse } from "next/server";
import { publicRoute } from "@/server/http";
import { notFound } from "@/server/errors";
import { getPublicTournament, liveSnapshot } from "@/server/tournaments";

/** Marcador en vivo: lo consulta la página pública cada pocos segundos. El CDN responde a la mayoría (2 s). */
export const GET = publicRoute<{ slug: string }>(async ({ params }) => {
  const detail = await getPublicTournament(params.slug);
  if (!detail) throw notFound("El torneo");
  return NextResponse.json({ data: liveSnapshot(detail) }, { headers: { "Cache-Control": "public, max-age=0, s-maxage=2" } });
});
