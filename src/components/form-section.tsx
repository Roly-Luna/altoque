import Link from "next/link";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Rich } from "./rich";
import { Alert, IconTile, type Tone } from "./ui";

/** Grupo de campos: en escritorio el título va a la izquierda y los campos a la derecha. */
export function FormSection({ icon, tone, title, children }: { icon: LucideIcon; tone?: Tone; title: string; children: ReactNode }) {
  return (
    <fieldset className="surface min-w-0 p-5 sm:p-6">
      <legend className="sr-only">{title}</legend>
      <div className="grid gap-5 lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-8">
        <p className="flex items-center gap-3 self-start lg:flex-col lg:items-start" aria-hidden>
          <IconTile icon={icon} tone={tone} />
          <span className="font-display text-lg font-bold">{title}</span>
        </p>
        <div className="min-w-0 space-y-4">{children}</div>
      </div>
    </fieldset>
  );
}

/** Error del formulario. Si hace falta un plan o los datos de cobro, ofrece el camino para resolverlo. */
export function FormError({ message }: { message: string }) {
  const fix = message.includes("«Mi plan»") ? { href: "/panel/plan", label: "Ver planes" } : message.includes("«Cobros»") ? { href: "/panel/cobros", label: "Ir a Cobros" } : null;
  return (
    <Alert tone="bad">
      <Rich text={message} strong="font-extrabold" />{" "}
      {fix && (
        <Link href={fix.href} className="font-bold underline">
          {fix.label}
        </Link>
      )}
    </Alert>
  );
}
