import type { TeamRow } from "@/server/tournaments";
import { cn } from "./ui";

/** Logo del equipo o, si no tiene, su inicial. */
export function TeamBadge({ team, className = "size-7" }: { team: TeamRow; className?: string }) {
  if (team.logo_v) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={`/api/logo/${team.id}?v=${team.logo_v}`} alt="" className={cn("shrink-0 rounded-full border bg-white object-contain", className)} />;
  }
  return (
    <span aria-hidden className={cn("inline-flex shrink-0 items-center justify-center rounded-full bg-violet-soft text-xs font-extrabold text-violet", className)}>
      {team.name.charAt(0).toUpperCase()}
    </span>
  );
}
