// Política de retención de datos (ver docs/DATABASE.md, sección Retención).
//
//  1. Reportes exportados: se eliminan (archivo + fila) al vencer sus 7 días.
//  2. Comprobantes de pago: el ARCHIVO se purga RECEIPT_RETENTION_DAYS después
//     de que el evento finalizó o se canceló. La fila del comprobante queda con
//     purged_at y el registro financiero (participant_payments) NO se elimina.
//  3. Sesiones vencidas y tokens de recuperación usados/vencidos: se eliminan.
//  4. Correos de la bandeja local con más de 30 días: se eliminan.
//
// Nunca se eliminan pagos, pedidos de plataforma ni auditoría (obligaciones
// legales y contables). Por defecto se ejecuta en modo simulación (dry run).
import { env } from "../../config/env";
import { prisma } from "../../services/prisma";
import { deleteStoredFile } from "../../services/storage";
import { logger } from "../../utils/logger";

const DAY_MS = 24 * 60 * 60 * 1000;

export interface RetentionOptions {
  apply?: boolean;
  now?: Date;
  receiptRetentionDays?: number;
}

export async function runRetention(options: RetentionOptions = {}) {
  const apply = options.apply ?? false;
  const now = options.now ?? new Date();
  const receiptDays = options.receiptRetentionDays ?? env().RECEIPT_RETENTION_DAYS;
  const receiptCutoff = new Date(now.getTime() - receiptDays * DAY_MS);

  const expiredExports = await prisma.eventExport.findMany({
    where: { expiresAt: { lte: now } },
    select: { id: true, storageKey: true },
  });
  const purgeableReceipts = await prisma.paymentReceipt.findMany({
    where: {
      purgedAt: null,
      payment: {
        event: {
          OR: [
            { status: "FINISHED", finishedAt: { lte: receiptCutoff } },
            { status: "CANCELED", canceledAt: { lte: receiptCutoff } },
            { status: { in: ["FINISHED", "CANCELED"] }, finishedAt: null, canceledAt: null, endsAt: { lte: receiptCutoff } },
          ],
        },
      },
    },
    select: { id: true, storageKey: true },
  });
  const sessionWhere = { expiresAt: { lte: now } };
  const tokenWhere = { OR: [{ expiresAt: { lte: now } }, { usedAt: { not: null } }] };
  const mailWhere = { createdAt: { lte: new Date(now.getTime() - 30 * DAY_MS) } };
  const [sessions, tokens, mails] = await Promise.all([
    prisma.session.count({ where: sessionWhere }),
    prisma.passwordResetToken.count({ where: tokenWhere }),
    prisma.mailMessage.count({ where: mailWhere }),
  ]);

  const summary = {
    mode: apply ? ("apply" as const) : ("dry-run" as const),
    expiredExports: expiredExports.length,
    purgeableReceipts: purgeableReceipts.length,
    expiredSessions: sessions,
    staleResetTokens: tokens,
    oldMailMessages: mails,
    keptFinancialRecords: await prisma.participantPayment.count(),
  };

  if (apply) {
    for (const exp of expiredExports) {
      await deleteStoredFile(exp.storageKey);
      await prisma.eventExport.delete({ where: { id: exp.id } });
    }
    for (const receipt of purgeableReceipts) {
      await deleteStoredFile(receipt.storageKey);
      await prisma.paymentReceipt.update({ where: { id: receipt.id }, data: { purgedAt: now } });
    }
    await prisma.session.deleteMany({ where: sessionWhere });
    await prisma.passwordResetToken.deleteMany({ where: tokenWhere });
    await prisma.mailMessage.deleteMany({ where: mailWhere });
    await prisma.auditLog.create({
      data: { action: "retention.applied", entityType: "System", metadata: summary },
    });
  }
  logger.info("retention.run", summary);
  return summary;
}
