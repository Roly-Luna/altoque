import Link from "next/link";

/** Marca: balón de fútbol con líneas de velocidad («al toque») sobre verde cancha. */
export function LogoMark({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden className={className}>
      <rect width="64" height="64" rx="18" fill="#056b3d" />
      <path d="M8 25h10M5 32.5h10M8 40h10" stroke="#c8f536" strokeWidth="3.6" strokeLinecap="round" />
      <g className="origin-[40px_32.5px] transition-transform duration-700 group-hover:rotate-[360deg]">
        <circle cx="40" cy="32.5" r="19" fill="#c8f536" />
        <path d="m40 24.5 7.6 5.5-2.9 9h-9.400l-2.9-9Z" fill="#056b3d" />
        <path d="M40 24.5v-10M47.6 30l9.8-3.200M44.700 39l6 8.300M35.300 39l-6 8.300M32.400 30l-9.8-3.200" stroke="#056b3d" strokeWidth="2.8" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="group inline-flex shrink-0 items-center gap-2 font-display font-extrabold tracking-tight" aria-label="Al Toque Fútbol, inicio">
      <LogoMark />
      <span className="leading-none">
        <span className="block text-xl leading-none">
          Al Toque<span className="text-primary">.</span>
        </span>
        <span className="mt-0.5 block text-[11px] font-bold uppercase leading-none tracking-[0.3em] text-primary">Fútbol</span>
      </span>
    </Link>
  );
}
