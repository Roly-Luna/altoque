import { CalendarPlus, Check, CheckCircle2, ChartColumn, Link2, MapPin, Repeat2, ScanText, ShieldCheck, Trophy, Wallet } from "lucide-react";
import { ButtonLink, IconTile } from "@/components/ui";
import { SiteFooter, SiteHeader } from "@/components/site-shell";

// Página estática: se sirve desde el CDN, sin cómputo ni base de datos.
export const dynamic = "force-static";

const STEPS = [
  { icon: CalendarPlus, tone: "green", title: "Crea tu pichanga", text: "Cancha, hora, precio y cupos. La próxima semana la repites con un toque." },
  { icon: Link2, tone: "sky", title: "Comparte el link", text: "Mándalo al grupo de WhatsApp. Nadie tiene que crear cuenta." },
  { icon: Wallet, tone: "violet", title: "Te pagan por Yape o Plin", text: "Directo a tu número. Suben su captura y se lee sola." },
  { icon: ShieldCheck, tone: "sun", title: "Confirma y a jugar", text: "Revisas que el dinero llegó y apruebas. Ya sabes quién va." },
] as const;

const EXTRAS = [
  { icon: Repeat2, tone: "green", title: "Repite sin volver a escribir", text: "Copia el partido anterior con su cancha, precio y foto." },
  { icon: Trophy, tone: "violet", title: "Torneos que se arman solos", text: "Pones los equipos y tu reserva; salen el calendario y la tabla." },
  { icon: ChartColumn, tone: "sky", title: "Cuánto ganaste, sin Excel", text: "Lo cobrado por día, semana o mes, separado por Yape y Plin." },
] as const;

export default function HomePage() {
  return (
    <>
      <SiteHeader action={<ButtonLink href="/ingresar" size="sm" className="ml-1">Ingresar</ButtonLink>} />
      <main>
        <section className="pitch overflow-hidden">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-[1.15fr_1fr] lg:py-24">
            <div className="stagger text-center lg:text-left">
              <h1 className="text-5xl font-extrabold leading-[1.02] text-balance sm:text-6xl lg:text-7xl">
                Tu pichanga llena y pagada, <span className="text-lime">al toque</span>
              </h1>
              <p className="mx-auto mt-5 max-w-lg text-lg text-white/90 text-pretty lg:mx-0">
                Publica el partido, comparte un link y recibe los pagos en tu Yape o Plin. Se acabó perseguir al que no pagó.
              </p>
              <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center lg:justify-start">
                <ButtonLink href="/ingresar?crear=1" variant="lime" size="lg" className="w-full sm:w-auto">
                  Organizar gratis
                </ButtonLink>
                <ButtonLink href="/eventos" size="lg" variant="ghost" className="w-full border border-white/45 text-white hover:bg-white/15 sm:w-auto">
                  Buscar un partido
                </ButtonLink>
              </div>
              <p className="mt-4 text-sm text-white/85">Primer mes gratis, sin tarjeta.</p>
            </div>
            <Phone />
          </div>
        </section>

        <div className="mx-auto max-w-6xl space-y-20 px-4 pt-16 sm:px-6 lg:pt-24">
          <section aria-labelledby="como">
            <h2 id="como" className="text-3xl font-extrabold sm:text-4xl">
              Así funciona
            </h2>
            <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((step, i) => (
                <li key={step.title} className="surface p-6">
                  <div className="flex items-center justify-between">
                    <IconTile icon={step.icon} tone={step.tone} />
                    <span className="font-display text-4xl font-extrabold text-border-strong" aria-hidden>
                      {i + 1}
                    </span>
                  </div>
                  <h3 className="mt-4 text-lg font-bold">{step.title}</h3>
                  <p className="mt-1 text-muted-fg">{step.text}</p>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="extras" className="grid gap-10 lg:grid-cols-[1fr_1.4fr] lg:items-center">
            <div>
              <h2 id="extras" className="text-3xl font-extrabold text-balance sm:text-4xl">
                Menos trabajo cada semana
              </h2>
              <p className="mt-3 text-lg text-muted-fg">Lo que antes hacías entre el chat, la libreta y la calculadora.</p>
              <ButtonLink href="/precios" variant="outline" className="mt-6">
                Ver precios
              </ButtonLink>
            </div>
            <ul className="space-y-3">
              {EXTRAS.map((e) => (
                <li key={e.title} className="surface flex items-center gap-4 p-5">
                  <IconTile icon={e.icon} tone={e.tone} className="size-13" />
                  <div>
                    <h3 className="text-lg font-bold">{e.title}</h3>
                    <p className="text-muted-fg">{e.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

/** Muestra de lo que ve quien paga (decorativa). */
function Phone() {
  return (
    <div aria-hidden className="relative mx-auto w-full max-w-[19rem]">
      <div className="absolute -bottom-6 -left-16 z-10 hidden sm:block">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/pelota.webp" alt="" width={80} height={80} className="size-20 animate-bounce-ball drop-shadow-xl" />
      </div>
      <div className="animate-rise rounded-[2.5rem] border-8 border-[#04331d] bg-card p-5 text-fg shadow-2xl">
        <p className="font-display text-xl font-extrabold">Pichanga martes</p>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-fg">
          <MapPin className="size-4" /> Surquillo, 8:00 p. m.
        </p>
        <div className="mt-4 rounded-3xl bg-[#742284] p-4 text-center text-white">
          <p className="text-xs">Paga exactamente</p>
          <p className="font-display text-3xl font-extrabold">S/ 15.00</p>
        </div>
        <div className="mt-3 flex items-center gap-3 rounded-2xl bg-primary-soft p-3 text-sm font-semibold text-ok">
          <ScanText className="size-5 shrink-0" /> Captura leída, el monto coincide
        </div>
        <div className="mt-4 flex items-center justify-between text-sm font-bold">
          <span>12 de 14 cupos</span>
          <Check className="size-5 text-ok" strokeWidth={3} />
        </div>
        <div className="mt-2 h-3 overflow-hidden rounded-full bg-muted">
          <div className="h-full w-[86%] origin-left animate-grow-x rounded-full bg-primary [animation-delay:0.4s]" />
        </div>
      </div>
      <div className="absolute -right-2 -top-4 flex animate-pop items-center gap-2 rounded-full bg-lime px-4 py-2 text-sm font-extrabold text-lime-fg shadow-xl [animation-delay:0.9s] sm:-right-10">
        <CheckCircle2 className="size-5" /> Carlos pagó
      </div>
    </div>
  );
}
