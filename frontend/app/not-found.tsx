import { ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/layout/logo";

export default function NotFound() {
  return (
    <main id="contenido" className="flex min-h-dvh flex-col items-center justify-center gap-6 px-4 text-center">
      <Logo />
      <div className="space-y-2">
        <p className="tabular text-sm font-medium text-muted-foreground">404</p>
        <h1 className="text-2xl font-semibold tracking-tight">No encontramos esta página</h1>
        <p className="max-w-sm text-muted-foreground">Puede que el enlace esté incompleto, que el evento ya no sea público o que no tengas acceso.</p>
      </div>
      <div className="flex gap-3">
        <ButtonLink href="/events">Ver eventos</ButtonLink>
        <ButtonLink href="/" variant="outline">Ir al inicio</ButtonLink>
      </div>
    </main>
  );
}
