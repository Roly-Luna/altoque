import { shieldFor } from "@/lib/shields";
import { cn } from "./ui";

export interface BadgeTeam {
  id: string | null;
  name: string | null;
  position: number;
  logo_v: number | null;
}

/** Logo del equipo o, si no tiene, un escudo con sus iniciales. */
export function TeamBadge({ team, className = "size-8" }: { team: BadgeTeam; className?: string }) {
  if (team.logo_v && team.id) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={`/api/logo/${team.id}?v=${team.logo_v}`} alt="" className={cn("shrink-0 rounded-lg object-contain", className)} />;
  }
  return <ShieldIcon position={team.position} name={team.name ?? ""} className={className} />;
}

export function ShieldIcon({ position, name, className }: { position: number; name: string; className?: string }) {
  const s = shieldFor(position, name);
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={cn("shrink-0 drop-shadow-sm", className)}>
      <path d={s.path} fill={s.color} stroke="#fff" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M13 32h22" stroke={s.stripe} strokeWidth="5" strokeLinecap="round" />
      <text x="24" y="24" textAnchor="middle" dominantBaseline="central" fill="#fff" fontWeight="800" fontSize={s.letters.length > 1 ? 16 : 20} fontFamily="var(--font-display)">
        {s.letters}
      </text>
    </svg>
  );
}
