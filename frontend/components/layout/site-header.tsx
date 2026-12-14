import Link from "next/link";
import { getCurrentUser, getOrganizerContext } from "@/lib/auth";
import { ButtonLink } from "@/components/ui/button";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";
import { UserMenu } from "./user-menu";
import { MobileNav } from "./mobile-nav";

const NAV = [
  { href: "/events", label: "Eventos" },
  { href: "/matches", label: "Resultados" },
  { href: "/#organizadores", label: "Para organizadores" },
  { href: "/pricing", label: "Planes" },
];

export async function SiteHeader() {
  const user = await getCurrentUser();
  const org = user ? await getOrganizerContext(user.id) : null;
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
        <MobileNav items={NAV} signedIn={!!user} />
        <Logo />
        <nav aria-label="Principal" className="ml-6 hidden items-center gap-1 md:flex">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className="rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1.5">
          <ThemeToggle />
          {user ? (
            <UserMenu
              user={{
                fullName: user.fullName,
                email: user.email,
                isAdmin: user.roles.includes("ADMIN"),
                isOrganizer: !!org,
              }}
            />
          ) : (
            <>
              <ButtonLink href="/login" variant="ghost" size="sm" className="hidden sm:inline-flex">
                Iniciar sesión
              </ButtonLink>
              <ButtonLink href="/register" size="sm">
                Crear cuenta
              </ButtonLink>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
