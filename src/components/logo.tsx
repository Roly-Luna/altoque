import Link from "next/link";

/** Marca: una pelota con tres deportes (fútbol, básquet y vóley) y líneas de velocidad, porque es «al toque». */
export function LogoMark({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden className={className}>
      <rect width="64" height="64" rx="18" fill="#056b3d" />
      <path d="M9 25h11M6 32.5h11M9 40h11" stroke="#c8f536" strokeWidth="3.6" strokeLinecap="round" />
      <g className="origin-[41px_32.5px] transition-transform duration-700 group-hover:rotate-[360deg]">
      <path d="M41 32.5V13.5a19 19 0 0 1 16.5 28.5Z" fill="#ff8a3d" />
      <path d="M41 32.5 57.5 42a19 19 0 0 1-33 0Z" fill="#ffffff" />
      <path d="M41 32.5 24.5 42A19 19 0 0 1 41 13.5Z" fill="#c8f536" />
      <g fill="none" stroke="#056b3d" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M41 13.5v19l16.5 9.5M41 32.5 24.5 42" />
      <path d="M47.5 15c-.5 7 3 12.5 11.5 14.5" />
      <path d="M31 48.5c4-6 14-8 21.5-2.5M38 51c2-2.5 6-3.5 9.5-2.5" />
      </g>
      <path d="m31.5 22.5 4.800 2.700-.6 5.400-5.400 1-2.5-4.900Z" fill="#056b3d" />
      </g>
    </svg>
  );
}

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="group inline-flex shrink-0 items-center gap-2 font-display font-extrabold tracking-tight" aria-label="Al Toque Deportes, inicio">
      <LogoMark />
      <span className="leading-none">
        <span className="block text-xl leading-none">
          Al Toque<span className="text-primary">.</span>
        </span>
        <span className="mt-0.5 block text-[11px] font-bold uppercase leading-none tracking-[0.19em] text-primary">Deportes</span>
      </span>
    </Link>
  );
}
