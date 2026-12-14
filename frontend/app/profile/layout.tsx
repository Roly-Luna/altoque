import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { TabNav } from "@/components/ui/tab-nav";
import { requireUser } from "@/lib/auth";

export default async function ProfileLayout({ children }: { children: React.ReactNode }) {
  await requireUser("/profile");
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main id="contenido" className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <TabNav
          items={[
            { href: "/profile/registrations", label: "Mis inscripciones" },
            { href: "/profile", label: "Mi perfil", exact: true },
          ]}
        />
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
