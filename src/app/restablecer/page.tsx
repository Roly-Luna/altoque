import type { Metadata } from "next";
import { Alert, ButtonLink } from "@/components/ui";
import { ResetForm } from "@/components/auth-forms";
import { SiteHeader } from "@/components/site-shell";

// Sin «referrer»: el enlace lleva un token de un solo uso.
export const metadata: Metadata = { title: "Nueva contraseña", robots: { index: false }, referrer: "no-referrer" };

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string; ref?: string }> }) {
  const { token, ref } = await searchParams;
  return (
    <>
      <SiteHeader action={<span />} />
      <main className="mx-auto max-w-md px-4 py-12">
        <h1 className="text-3xl font-extrabold">Elige tu nueva contraseña</h1>
        <div className="surface mt-6 p-5 sm:p-6">
          {typeof token === "string" ? (
            <ResetForm token={token} refToken={typeof ref === "string" ? ref : undefined} />
          ) : (
            <div className="space-y-4">
              <Alert tone="bad">El enlace está incompleto o venció.</Alert>
              <ButtonLink href="/ingresar" className="w-full">
                Pedir uno nuevo
              </ButtonLink>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
