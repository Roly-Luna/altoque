// Envío de correos preparado para un proveedor real.
//  * MAIL_DRIVER=local   -> guarda el mensaje en la tabla mail_messages y se
//                           puede leer en /dev/mailbox (solo entorno local).
//  * MAIL_DRIVER=console -> registra en logs que se envió (sin el contenido).
// Para producción se añade un driver (SMTP, SES, Resend...) que implemente
// `MailDriver` sin cambiar los módulos que envían correos.
import { env } from "../../config/env";
import { prisma } from "../../services/prisma";
import { logger } from "../../utils/logger";

export interface MailMessageInput {
  to: string;
  subject: string;
  body: string;
  userId?: string | null;
}

interface MailDriver {
  send(message: MailMessageInput): Promise<void>;
}

const localDriver: MailDriver = {
  async send(message) {
    await prisma.mailMessage.create({
      data: { to: message.to, subject: message.subject, body: message.body, userId: message.userId ?? null },
    });
    logger.info("mail.stored_locally", { subject: message.subject });
  },
};

const consoleDriver: MailDriver = {
  async send(message) {
    logger.info("mail.sent_console", { subject: message.subject });
  },
};

export async function sendMail(message: MailMessageInput) {
  const driver = env().MAIL_DRIVER === "local" ? localDriver : consoleDriver;
  await driver.send(message);
}
