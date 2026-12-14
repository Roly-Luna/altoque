import type { Metadata } from "next";
import { PaymentsSection } from "@/components/dashboard/payments-section";
import { requireOrganizer } from "@/lib/auth";
import { loadOwnedEvent } from "../load";

export const metadata: Metadata = { title: "Pagos del evento" };
export const dynamic = "force-dynamic";

export default async function EventPaymentsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ status?: string }> }) {
  const { id } = await params;
  const { status } = await searchParams;
  const { org } = await requireOrganizer(`/dashboard/events/${id}/payments`);
  await loadOwnedEvent(org, id);
  return <PaymentsSection org={org} eventId={id} status={status} base={`/dashboard/events/${id}/payments`} />;
}
