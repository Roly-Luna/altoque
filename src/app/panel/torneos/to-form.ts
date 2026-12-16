import type { TournamentRow } from "@/server/tournaments";
import type { TournamentFormValues } from "@/components/tournament-form";
import { toLimaParts } from "@/lib/format";

export function tournamentToForm(t: TournamentRow): TournamentFormValues {
  const start = toLimaParts(t.starts_at);
  return {
    name: t.name,
    venue: t.venue,
    address: t.address ?? "",
    district: t.district ?? "",
    mapsUrl: t.maps_url ?? "",
    fieldLabel: t.field_label ?? "",
    courtLabel: t.court_label ?? "",
    date: start.date,
    startTime: start.time,
    endTime: toLimaParts(t.ends_at).time,
    legs: t.legs,
    matchMinutes: t.match_minutes?.toString() ?? "",
    breakMinutes: String(t.break_minutes),
    teams: [],
  };
}
