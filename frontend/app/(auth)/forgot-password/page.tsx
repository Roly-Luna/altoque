import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "@/components/forms/forgot-password-form";
import { env } from "@backend/config/env";

export const metadata: Metadata = { title: "Recuperar contraseña" };
export const dynamic = "force-dynamic";

export default function ForgotPasswordPage() {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Recupera tu contraseña</h1>
        <p className="text-sm text-muted-foreground">Te enviaremos un enlace para crear una nueva.</p>
      </div>
      <ForgotPasswordForm devMailbox={env().ENABLE_DEV_MAILBOX && env().MAIL_DRIVER === "local"} />
      <p className="text-center text-sm">
        <Link href="/login" className="text-muted-foreground hover:text-foreground hover:underline">Volver a iniciar sesión</Link>
      </p>
    </div>
  );
}
