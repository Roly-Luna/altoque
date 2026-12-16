import Link from "next/link";

/** Marca: balón lima con líneas de velocidad («al toque») sobre verde cancha. */
export function LogoMark({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={className}>
      <rect width="32" height="32" rx="9" fill="#056b3d" />
      <path d="M5.5 12.5h6M4 16h6.5M5.5 19.5h6" stroke="#c8f536" strokeWidth="1.8" strokeLinecap="round" />
      <g className="origin-[20px_16px] transition-transform duration-500 group-hover:rotate-[144deg]">
        <circle cx="20" cy="16" r="7.2" fill="#c8f536" />
        <path d="m20 12.6 3.2 2.3-1.2 3.8h-4l-1.2-3.8Z" fill="#056b3d" />
      </g>
    </svg>
  );
}

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex shrink-0 items-center group gap-2 font-display font-extrabold tracking-tight" aria-label="Al Toque, inicio">
      <LogoMark />
      <span className="text-xl">
        Al Toque<span className="text-primary">.</span>
      </span>
    </Link>
  );
}
