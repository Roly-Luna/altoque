import { Camera, Sparkles, Video } from "lucide-react";
import { cn } from "./ui";

const COLORS = ["bg-primary-soft text-ok", "bg-warn-soft text-warn", "bg-sky-soft text-sky", "bg-violet-soft text-violet"];

/** Lo que incluye el versus: cada cosa con su propio color. */
export function EventExtras({ drone, photos, extras }: { drone: boolean; photos: boolean; extras: string[] }) {
  const chip = "inline-flex animate-pop items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold";
  return (
    <span className="flex flex-wrap items-center gap-2">
      {drone && (
        <span className={cn(chip, "bg-violet-soft text-violet")}>
          <Video className="size-4" aria-hidden /> Con dron
        </span>
      )}
      {photos && (
        <span className={cn(chip, "bg-sky-soft text-sky")}>
          <Camera className="size-4" aria-hidden /> Con fotos
        </span>
      )}
      {extras.map((e, i) => (
        <span key={e} className={cn(chip, COLORS[i % COLORS.length])} style={{ animationDelay: `${(i + 1) * 60}ms` }}>
          <Sparkles className="size-4" aria-hidden /> {e}
        </span>
      ))}
    </span>
  );
}
