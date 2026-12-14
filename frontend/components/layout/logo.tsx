import Link from "next/link";
import { cn } from "@/lib/cn";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("size-8", className)}>
      <rect width="32" height="32" rx="8" className="fill-primary" />
      <rect x="6.5" y="8.5" width="19" height="15" rx="2" fill="none" stroke="#bbf7d0" strokeWidth="1.6" />
      <line x1="16" y1="8.5" x2="16" y2="23.5" stroke="#bbf7d0" strokeWidth="1.6" />
      <circle cx="16" cy="16" r="3.2" fill="none" stroke="#bbf7d0" strokeWidth="1.6" />
      <circle cx="16" cy="16" r="1.1" fill="#4ade80" />
    </svg>
  );
}

export function Logo({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2 font-semibold tracking-tight", className)} aria-label="Al Toque — inicio">
      <LogoMark />
      <span className="text-lg">Al Toque</span>
    </Link>
  );
}
