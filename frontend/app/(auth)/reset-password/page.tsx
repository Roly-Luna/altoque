import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { ResetPasswordForm } from "@/components/forms/reset-password-form";

export const metadata: Metadata = { title: "Nueva contraseña" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Crea una nueva contraseña</h1>
      {token ? (
        <ResetPasswordForm token={token} />
      ) : (
        <div className="space-y-4">
          <Alert tone="warning" title="Enlace incompleto">Abre el enlace completo que recibiste por correo o solicita uno nuevo.</Alert>
          <ButtonLink href="/forgot-password" variant="outline" className="w-full">Solicitar un enlace nuevo</ButtonLink>
        </div>
      )}
    </div>
  );
}
