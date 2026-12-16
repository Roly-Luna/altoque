import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Alert, ButtonLink } from "@/components/ui";
import { SiteHeader } from "@/components/site-shell";
import { DevLoginButton } from "@/components/dev-login-button";
import { devLoginEnabled, env, googleConfigured } from "@/server/env";
import { currentOrganizer } from "@/server/session";

export const metadata: Metadata = { title: "Ingresar" };

const ERRORS: Record<string, string> = {
  cancelado: "Cancelaste el inicio de sesión con Google.",
  sesion_expirada: "La sesión de Google expiró. Inténtalo de nuevo.",
  cuenta_existente: "Ya existe una cuenta con ese correo. Entra con la misma cuenta de Google con la que te registraste.",
  correo_no_verificado: "Tu correo de Google no está verificado. Verifícalo en Google e inténtalo de nuevo.",
  google: "No pudimos completar el inicio de sesión con Google. Inténtalo de nuevo.",
  google_no_configurado: "El inicio de sesión con Google aún no está configurado (faltan GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET).",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await currentOrganizer()) redirect("/panel");
  const { error } = await searchParams;
  const h = await headers();
  const origin = env().APP_URL ?? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const showDev = devLoginEnabled(origin);

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-sm px-4 py-14">
        <h1 className="text-2xl font-bold tracking-tight">Ingresa a tu panel</h1>
        <p className="mt-2 text-muted-fg">
          Solo para organizadores. Tus jugadores pagan desde el link del evento, sin cuenta.
        </p>
        {error && ERRORS[error] && (
          <Alert tone="bad" className="mt-6">
            {ERRORS[error]}
          </Alert>
        )}
        <div className="mt-8 space-y-3">
          <ButtonLink href="/api/auth/google" prefetch={false} variant="outline" size="lg" className="w-full" aria-disabled={!googleConfigured()}>
            <GoogleIcon />
            Continuar con Google
          </ButtonLink>
          {showDev && <DevLoginButton />}
        </div>
        <p className="mt-6 text-xs text-muted-fg">
          Al continuar aceptas los <a href="/terminos" className="underline">términos y la política de privacidad</a>. Si es tu
          primera vez, se crea tu cuenta con 1 mes de prueba gratis.
        </p>
      </main>
    </>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7Z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.7-4.9h-4v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.3 14.4a7.2 7.2 0 0 1 0-4.7V6.6h-4a12 12 0 0 0 0 10.8l4-3Z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1C6.3 6.9 8.9 4.8 12 4.8Z" />
    </svg>
  );
}
