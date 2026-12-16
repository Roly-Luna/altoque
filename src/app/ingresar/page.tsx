import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Alert, ButtonLink } from "@/components/ui";
import { SiteHeader } from "@/components/site-shell";
import { DevLoginButton } from "@/components/dev-login-button";
import { devLoginEnabled, env, googleConfigured } from "@/server/env";
import { currentOrganizer, returnPath } from "@/server/session";
import { EmailForm } from "@/components/email-form";

export const metadata: Metadata = { title: "Ingresar" };

const ERRORS: Record<string, string> = {
  cancelado: "Cancelaste el inicio de sesión con Google.",
  sesion_expirada: "La sesión de Google expiró. Inténtalo de nuevo.",
  cuenta_existente: "Ya existe una cuenta con ese correo. Usa el método con el que te registraste.",
  correo_no_verificado: "Tu correo de Google no está verificado. Verifícalo en Google e inténtalo de nuevo.",
  google: "No pudimos completar el inicio de sesión con Google. Inténtalo de nuevo.",
  google_no_configurado: "El inicio de sesión con Google aún no está configurado (faltan GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET).",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const params = await searchParams;
  const next = returnPath(params.next);
  const { error } = params;
  const h = await headers();
  let signedIn = false;
  let showDev = false;
  try {
    const origin = env().APP_URL ?? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
    showDev = devLoginEnabled(origin);
    signedIn = !!(await currentOrganizer());
  } catch (cause) {
    console.error("login.unavailable", cause instanceof Error && cause.message);
    return <><SiteHeader /><main className="mx-auto max-w-sm space-y-5 px-4 py-14">
      <Alert tone="warn">El acceso no está disponible por ahora. Puedes seguir viendo partidos sin iniciar sesión.</Alert>
      <ButtonLink href="/eventos">Ver partidos</ButtonLink>
    </main></>;
  }
  if (signedIn) redirect(next);

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-sm px-4 py-14">
        <h1 className="text-3xl font-bold tracking-tight">{next.startsWith("/e/") ? "Únete al partido" : "Tu cuenta de Al Toque"}</h1>
        {next.startsWith("/e/") && <p className="mt-2 text-muted-fg">Al ingresar volverás al partido para pagar tu cupo.</p>}
        {error && Object.hasOwn(ERRORS, error) && (
          <Alert tone="bad" className="mt-6">
            {ERRORS[error]}
          </Alert>
        )}
        <div className="mt-8 space-y-3">
          <EmailForm next={next} />
          {googleConfigured() && <ButtonLink href={`/api/auth/google?next=${encodeURIComponent(next)}`} prefetch={false} variant="outline" size="lg" className="w-full">
            <GoogleIcon />
            Continuar con Google
          </ButtonLink>}
          {showDev && <DevLoginButton next={next} />}
        </div>
        <p className="mt-6 text-xs text-muted-fg">
          Al continuar aceptas los <a href="/terminos" className="underline">términos y la política de privacidad</a>.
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
