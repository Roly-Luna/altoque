"use client";

import { Button } from "@/components/ui";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-md px-4 py-20 text-center">
      <h1 className="text-3xl font-extrabold">Algo salió mal</h1>
      <p className="mt-2 text-muted-fg">Es un problema nuestro, no tuyo. Inténtalo de nuevo en unos segundos.</p>
      <Button className="mt-6" onClick={reset}>
        Reintentar
      </Button>
    </main>
  );
}
