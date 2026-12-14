import type { Metadata } from "next";
import Link from "next/link";
import { Goal } from "lucide-react";
import { EmptyState, PageHeader, Section } from "@/components/ui/feedback";
import { MatchList } from "@/components/events/event-results";
import { listPublicMatches } from "@backend/modules/events/public.service";

export const metadata: Metadata = { title: "Partidos y resultados" };
export const dynamic = "force-dynamic";

type Matches = Awaited<ReturnType<typeof listPublicMatches>>["results"];

function Grouped({ matches }: { matches: Matches }) {
  const byEvent = new Map<string, { name: string; slug: string; venue: string; items: Matches }>();
  for (const m of matches) {
    const g = byEvent.get(m.event.slug) ?? { name: m.event.name, slug: m.event.slug, venue: m.event.venue, items: [] };
    g.items.push(m);
    byEvent.set(m.event.slug, g);
  }
  return (
    <div className="space-y-6">
      {[...byEvent.values()].map((g) => (
        <div key={g.slug} className="space-y-2">
          <p className="text-sm">
            <Link href={`/events/${g.slug}`} className="font-medium hover:underline">{g.name}</Link>
            <span className="text-muted-foreground"> · {g.venue}</span>
          </p>
          <MatchList matches={g.items} showGoals={false} />
        </div>
      ))}
    </div>
  );
}

export default async function MatchesPage() {
  const { live, upcoming, results } = await listPublicMatches();
  const empty = live.length + upcoming.length + results.length === 0;
  return (
    <div className="mx-auto max-w-4xl space-y-10 px-4 py-10 sm:px-6">
      <PageHeader title="Partidos y resultados" description="Marcadores de las pichangas y torneos públicos." />
      {empty && <EmptyState icon={<Goal />} title="Todavía no hay partidos programados" />}
      {live.length > 0 && (
        <Section title="En juego">
          <Grouped matches={live} />
        </Section>
      )}
      {upcoming.length > 0 && (
        <Section title="Próximos partidos">
          <Grouped matches={upcoming} />
        </Section>
      )}
      {results.length > 0 && (
        <Section title="Resultados recientes">
          <Grouped matches={results} />
        </Section>
      )}
    </div>
  );
}
