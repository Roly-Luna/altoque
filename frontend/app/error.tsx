"use client";

import { Button, ButtonLink } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main id="contenido" className="flex min-h-[60dvh] flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-xl font-semibold">Algo salió mal</h1>
      <p className="max-w-sm text-sm text-muted-foreground">No pudimos cargar esta sección. Inténtalo de nuevo en unos segundos.</p>
      <div className="flex gap-2">
        <Button onClick={reset}>Reintentar</Button>
        <ButtonLink href="/" variant="outline">Ir al inicio</ButtonLink>
      </div>
    </main>
  );
}
