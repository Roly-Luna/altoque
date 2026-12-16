import Link from "next/link";

/** Marca: balón lima con líneas de velocidad («al toque») sobre verde cancha. */
export function LogoMark({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={className}>
      <rect width="32" height="32" rx="9" fill="#0b5d3b" />
      <path d="M5.5 12.5h6M4 16h6.5M5.5 19.5h6" stroke="#c6f432" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="20" cy="16" r="7.2" fill="#c6f432" />
      <path d="m20 12.6 3.2 2.3-1.2 3.8h-4l-1.2-3.8Z" fill="#0b5d3b" />
    </svg>
  );
}

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2 font-bold tracking-tight" aria-label="Al Toque, inicio">
      <LogoMark />
      <span className="text-lg">
        Al Toque<span className="text-primary">.</span>
      </span>
    </Link>
  );
}
