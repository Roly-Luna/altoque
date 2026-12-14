import type { Prisma } from "../generated/prisma/client";
import type { Tx } from "./prisma";

export interface AuditEntry {
  organizerId?: string | null;
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Prisma.InputJsonValue;
}

/** Registra una acción relevante. Nunca incluir datos personales en metadata. */
export async function audit(tx: Tx, entry: AuditEntry) {
  await tx.auditLog.create({
    data: {
      organizerId: entry.organizerId ?? null,
      actorId: entry.actorId ?? null,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId ?? null,
      metadata: entry.metadata ?? {},
    },
  });
}
