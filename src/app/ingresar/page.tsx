import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { CalendarCheck, ScanText, Trophy } from "lucide-react";
import { Alert, ButtonLink } from "@/components/ui";
import { SiteHeader } from "@/components/site-shell";
import { AuthForms, Divider } from "@/components/auth-forms";
import { DevLoginButtons } from "@/components/dev-login-button";
import { devLoginEnabled, googleConfigured, passwordConfigured } from "@/server/env";
import { freeDaysText } from "@/lib/plan-status";
import { publicTrialDays } from "@/server/plans";
import { currentOrganizer } from "@/server/session";
import { originFrom } from "@/server/url";

export const metadata: Metadata = { title: "Ingresar" };

const ERRORS: Record<string, string> = {
  cancelado: "Cancelaste el inicio de sesión con Google.",
  sesion_expirada: "La sesión de Google expiró. Inténtalo de nuevo.",
  cuenta_existente: "Ya existe una cuenta con ese correo. Entra con la misma cuenta de Google con la que te registraste.",
  correo_no_verificado: "Tu correo de Google no está verificado. Verifícalo en Google e inténtalo de nuevo.",
  google: "No pudimos completar el inicio de sesión con Google. Inténtalo de nuevo.",
  google_no_configurado: "El acceso con Google aún no está disponible.",
};
const PERKS = [
  { icon: CalendarCheck, text: "Crea tu pichanga en un minuto y repítela cada semana" },
  { icon: ScanText, text: "Leemos el monto y la operación de cada captura" },
  { icon: Trophy, text: "Arma torneos con calendario y tabla automática" },
];

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; aviso?: string; crear?: string }> }) {
  if (await currentOrganizer()) redirect("/panel");
  const { error, aviso, crear } = await searchParams;
  const days = await publicTrialDays();
  const google = googleConfigured();
  const password = passwordConfigured();

  return (
    <>
      <SiteHeader action={<span />} />
      <main className="mx-auto grid max-w-5xl gap-10 px-4 py-8 sm:px-6 lg:grid-cols-2 lg:items-center lg:py-16">
        <section className="pitch hidden rounded-[2rem] p-10 lg:block">
          <h2 className="text-4xl font-extrabold text-balance">Tú pon la pelota. Nosotros cuidamos las cuentas.</h2>
          <ul className="mt-8 space-y-5">
            {PERKS.map((p) => (
              <li key={p.text} className="flex items-center gap-4 font-semibold">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-lime text-lime-fg">
                  <p.icon className="size-5.5" aria-hidden />
                </span>
                {p.text}
              </li>
            ))}
          </ul>
        </section>

        <section className="mx-auto w-full max-w-md">
          <h1 className="text-3xl font-extrabold">Organiza con Al Toque Fútbol</h1>
          <p className="mt-1 text-muted-fg">{days ? `Empiezas con ${freeDaysText(days)}, sin tarjeta. ` : ""}¿Solo vas a jugar? No necesitas cuenta: usa el link de tu versus.</p>
          <div className="surface mt-6 space-y-5 p-5 sm:p-6">
            {aviso === "confirmado" && <Alert tone="ok">¡Correo confirmado! Ya puedes entrar con tu contraseña.</Alert>}
            {error && ERRORS[error] && <Alert tone="bad">{ERRORS[error]}</Alert>}
            {google && (
              <ButtonLink href="/api/auth/google" prefetch={false} variant="outline" size="lg" className="w-full">
                <GoogleIcon />
                Continuar con Google
              </ButtonLink>
            )}
            {google && password && <Divider>o con tu correo</Divider>}
            {password && <AuthForms initialView={crear ? "signup" : "login"} />}
            {!google && !password && <Alert tone="warn">El acceso está en mantenimiento. Vuelve a intentarlo en unos minutos.</Alert>}
            {devLoginEnabled(originFrom(await headers())) && <DevLoginButtons />}
          </div>
          <p className="mt-4 text-center text-xs text-muted-fg">
            Al continuar aceptas los{" "}
            <a href="/terminos" className="font-semibold underline">
              términos
            </a>{" "}
            y la{" "}
            <a href="/privacidad" className="font-semibold underline">
              política de privacidad
            </a>
            .
          </p>
        </section>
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
