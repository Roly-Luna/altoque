import { CalendarPlus, Link2, ShieldCheck, Smartphone } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { SiteFooter, SiteHeader } from "@/components/site-shell";
import { LogoMark } from "@/components/logo";

// Página estática: se sirve desde el CDN, sin cómputo ni base de datos.
export const dynamic = "force-static";

const STEPS = [
  { icon: CalendarPlus, title: "Crea tu pichanga", text: "Cancha, fecha, hora, precio y cupos. La semana siguiente la reutilizas con un clic." },
  { icon: Link2, title: "Comparte el link", text: "Por WhatsApp. Tus jugadores no necesitan crear cuenta." },
  { icon: Smartphone, title: "Cobra por Yape o Plin", text: "Pagan por ellos y sus invitados, suben la captura y el número de operación se completa solo." },
  { icon: ShieldCheck, title: "Valida y listo", text: "Revisas el pago en tu app y lo apruebas. Sin reservas: o pagan o no hay cupo." },
];

export default function HomePage() {
  return (
    <>
      <SiteHeader action={<ButtonLink href="/ingresar" variant="outline" size="sm">Ingresar</ButtonLink>} />
      <main className="mx-auto max-w-3xl px-4">
        <section className="py-14 text-center sm:py-20">
          <LogoMark className="mx-auto size-14" />
          <h1 className="mx-auto mt-6 max-w-xl text-3xl font-bold tracking-tight text-balance sm:text-5xl">
            Tu pichanga llena y pagada, <span className="text-primary">al toque</span>.
          </h1>
          <p className="mx-auto mt-4 max-w-lg text-lg text-muted-fg text-pretty">
            Publica tu partido, comparte un link y recibe los pagos por Yape o Plin. Todo desde el celular.
          </p>
          <div className="mt-8 flex flex-col items-center gap-2">
            <ButtonLink href="/ingresar" size="lg">
              Empieza gratis con Google
            </ButtonLink>
            <span className="text-sm text-muted-fg">1 mes de prueba gratis · sin tarjeta</span>
          </div>
        </section>

        <section aria-labelledby="como" className="pb-6">
          <h2 id="como" className="sr-only">
            Cómo funciona
          </h2>
          <ol className="grid gap-3 sm:grid-cols-2">
            {STEPS.map((step, i) => (
              <li key={step.title} className="rounded-xl border p-5">
                <div className="flex items-center gap-3">
                  <span className="flex size-9 items-center justify-center rounded-lg bg-lime text-lime-fg">
                    <step.icon className="size-5" aria-hidden />
                  </span>
                  <span className="text-sm font-semibold text-muted-fg">Paso {i + 1}</span>
                </div>
                <h3 className="mt-3 font-semibold">{step.title}</h3>
                <p className="mt-1 text-sm text-muted-fg">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
