import { Flag } from "lucide-react";
import { SiteHeader } from "@/components/site-shell";
import { ButtonLink, IconTile } from "@/components/ui";

/** Link de algo que ya no existe: se explica en simple, sin un «404». Lo eliminado no deja rastro, por eso no se puede decir cuál de los dos fue. */
export function LinkEnded({ title }: { title: string }) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-md flex-col items-center px-4 py-20 text-center">
        <IconTile icon={Flag} />
        <h1 className="mt-4 text-3xl font-extrabold text-balance">{title}</h1>
        <p className="mt-2 text-muted-fg">Ya terminó o quien lo organiza lo eliminó. Si crees que es un error, pídele el link de nuevo.</p>
        <ButtonLink href="/eventos" className="mt-6">
          Ver otros versus
        </ButtonLink>
      </main>
    </>
  );
}
