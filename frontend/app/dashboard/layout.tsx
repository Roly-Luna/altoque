import { SiteHeader } from "@/components/layout/site-header";
import { SidebarNav } from "@/components/dashboard/sidebar-nav";
import { getOrganizerContext, requireUser } from "@/lib/auth";
import { prisma } from "@backend/services/prisma";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/dashboard");
  const org = await getOrganizerContext(user.id);
  const pending = org ? await prisma.participantPayment.count({ where: { organizerId: org.organizerId, status: "PENDING" } }) : 0;
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col lg:flex-row">
        {org && <SidebarNav organizerName={org.organizerName} pendingPayments={pending} />}
        <main id="contenido" className="min-w-0 flex-1 px-4 py-8 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
