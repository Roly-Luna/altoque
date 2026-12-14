import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/forms/login-form";
import { getCurrentUser, safeNext } from "@/lib/auth";
import { env } from "@backend/config/env";

export const metadata: Metadata = { title: "Iniciar sesión" };
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next, "/events");
  if (await getCurrentUser()) redirect(next);
  const showDemo = env().ENABLE_DEV_MAILBOX;
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Inicia sesión</h1>
        <p className="text-sm text-muted-foreground">
          ¿No tienes cuenta?{" "}
          <Link href={`/register?next=${encodeURIComponent(next)}`} className="font-medium text-foreground underline-offset-4 hover:underline">
            Créala gratis
          </Link>
        </p>
      </div>
      <LoginForm next={next} />
      {showDemo && (
        <div className="rounded-md border border-dashed border-border-strong p-3 text-xs text-muted-foreground">
          <p className="font-medium text-foreground">Cuentas de demostración (solo entorno local)</p>
          <p className="mt-1">Organizador: organizador@altoque.local</p>
          <p>Jugador: jugador@altoque.local</p>
          <p>Contraseña: AlToque123</p>
        </div>
      )}
    </div>
  );
}
