import { ButtonLink } from "@/components/ui";
import { SiteHeader } from "@/components/site-shell";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-md px-4 py-20 text-center">
        <p className="font-display text-8xl font-extrabold text-primary">404</p>
        <h1 className="mt-3 text-3xl font-extrabold">No encontramos esta página</h1>
        <p className="mt-2 text-muted-fg">Revisa el link que te compartieron o pídeselo de nuevo a quien organiza.</p>
        <ButtonLink href="/" variant="outline" className="mt-6">
          Ir al inicio
        </ButtonLink>
      </main>
    </>
  );
}
