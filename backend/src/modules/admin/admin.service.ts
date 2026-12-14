// Vista de administración de la plataforma (rol ADMIN). Solo lectura y datos
// agregados: no expone comprobantes ni datos personales de jugadores.
import { prisma } from "../../services/prisma";
import { forbidden } from "../../utils/errors";
import type { AuthUser } from "../auth/session.service";

export function assertAdmin(user: AuthUser) {
  if (!user.roles.includes("ADMIN")) throw forbidden("Solo administradores de la plataforma.");
}

export async function getPlatformOverview(user: AuthUser) {
  assertAdmin(user);
  const [users, organizers, events, ordersPending, recentAudit] = await Promise.all([
    prisma.user.count(),
    prisma.organizer.findMany({
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        createdAt: true,
        owner: { select: { fullName: true } },
        _count: { select: { events: true, members: true } },
        subscriptions: { orderBy: { createdAt: "desc" }, take: 1, select: { status: true, plan: { select: { name: true } } } },
      },
    }),
    prisma.event.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.platformOrder.count({ where: { status: "PENDING" } }),
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 15,
      select: { id: true, action: true, entityType: true, createdAt: true, organizer: { select: { name: true } } },
    }),
  ]);
  return {
    users,
    organizers,
    eventsByStatus: Object.fromEntries(events.map((e) => [e.status, e._count._all])) as Record<string, number>,
    ordersPending,
    recentAudit,
  };
}
