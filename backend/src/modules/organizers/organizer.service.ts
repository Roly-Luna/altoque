// Organizadores = tenants. La identidad del organizador SIEMPRE se obtiene de
// la sesión (membresía en BD), nunca de un organizer_id enviado por el cliente.
import { prisma } from "../../services/prisma";
import { audit } from "../../services/audit";
import { forbidden } from "../../utils/errors";
import { uniqueSlug } from "../../utils/slug";
import { organizerSchema } from "@shared/validators";
import { parseInput } from "../../validators/parse";
import type { OrganizerMemberRole } from "../../generated/prisma/client";
import type { AuthUser } from "../auth/session.service";

export interface OrganizerContext {
  userId: string;
  organizerId: string;
  organizerName: string;
  memberRole: OrganizerMemberRole;
}

/** Devuelve el organizador del usuario (primera membresía) o null. */
export async function findOrganizerContext(userId: string): Promise<OrganizerContext | null> {
  const membership = await prisma.organizerMember.findFirst({
    where: { userId },
    orderBy: { createdAt: "asc" },
    include: { organizer: { select: { id: true, name: true } } },
  });
  if (!membership) return null;
  return {
    userId,
    organizerId: membership.organizer.id,
    organizerName: membership.organizer.name,
    memberRole: membership.role,
  };
}

export async function requireOrganizerContext(userId: string): Promise<OrganizerContext> {
  const ctx = await findOrganizerContext(userId);
  if (!ctx) throw forbidden("Primero crea tu organización para administrar eventos.");
  return ctx;
}

/**
 * Convierte a un jugador en organizador sin duplicar la cuenta: crea la
 * organización, la membresía OWNER, agrega el rol ORGANIZER y una suscripción
 * de demostración.
 */
export async function createOrganizer(user: AuthUser, input: unknown) {
  const data = parseInput(organizerSchema, input);
  const existing = await findOrganizerContext(user.id);
  if (existing) return existing;

  const demoPlan = await prisma.plan.findUnique({ where: { code: "DEMO" } });

  const organizer = await prisma.$transaction(async (tx) => {
    const created = await tx.organizer.create({
      data: {
        name: data.name,
        slug: uniqueSlug(data.name),
        ownerId: user.id,
        members: { create: { userId: user.id, role: "OWNER" } },
      },
    });
    const current = await tx.user.findUniqueOrThrow({ where: { id: user.id }, select: { roles: true } });
    if (!current.roles.includes("ORGANIZER")) {
      await tx.user.update({ where: { id: user.id }, data: { roles: { set: [...current.roles, "ORGANIZER"] } } });
    }
    if (demoPlan) {
      await tx.subscription.create({
        data: { organizerId: created.id, planId: demoPlan.id, status: "DEMO", currentPeriodStart: new Date() },
      });
    }
    await audit(tx, {
      organizerId: created.id,
      actorId: user.id,
      action: "organizer.created",
      entityType: "Organizer",
      entityId: created.id,
    });
    return created;
  });

  return {
    userId: user.id,
    organizerId: organizer.id,
    organizerName: organizer.name,
    memberRole: "OWNER" as const,
  };
}
