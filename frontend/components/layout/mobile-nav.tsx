"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu as MenuIcon, X } from "lucide-react";

export function MobileNav({ items, signedIn }: { items: { href: string; label: string }[]; signedIn: boolean }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setOpen(false), [pathname]);

  return (
    <div className="md:hidden">
      <button
        type="button"
        className="-ml-2 inline-flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
        aria-expanded={open}
        aria-controls="mobile-nav"
        aria-label={open ? "Cerrar menú" : "Abrir menú"}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? <X className="size-5" /> : <MenuIcon className="size-5" />}
      </button>
      {open && (
        <nav id="mobile-nav" aria-label="Móvil" className="absolute inset-x-0 top-16 z-40 border-b border-border bg-background px-4 pb-4 pt-2 shadow-md">
          <ul className="flex flex-col">
            {items.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="block rounded-md px-3 py-3 text-sm font-medium hover:bg-muted">
                  {item.label}
                </Link>
              </li>
            ))}
            {!signedIn && (
              <li>
                <Link href="/login" className="block rounded-md px-3 py-3 text-sm font-medium hover:bg-muted">
                  Iniciar sesión
                </Link>
              </li>
            )}
          </ul>
        </nav>
      )}
    </div>
  );
}
