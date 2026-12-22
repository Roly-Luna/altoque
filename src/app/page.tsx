import { Rich } from "@/components/rich";
import { CalendarPlus, Check, CheckCircle2, ChartColumn, Link2, ListChecks, Mail, MapPin, Radio, Repeat2, ScanText, ShieldCheck, Shuffle, Smartphone, UserPlus, Users, Wallet } from "lucide-react";
import { ButtonLink, IconTile } from "@/components/ui";
import { freeDaysText } from "@/lib/plan-status";
import { publicTrialDays } from "@/server/plans";
import { SiteFooter, SiteHeader } from "@/components/site-shell";

// Se sirve ya hecha desde el CDN y se rehace como mucho una vez por minuto, para mostrar los días gratis reales.
export const revalidate = 60;

const STEPS = [
  { icon: CalendarPlus, tone: "green", title: "Crea tu partido", text: "Pones **cancha, hora, precio y cupos**. Si hay dron o fotos, lo marcas." },
  { icon: Link2, tone: "sky", title: "Comparte el link", text: "Te damos el **mensaje listo para WhatsApp**. Nadie tiene que crear cuenta." },
  { icon: Wallet, tone: "violet", title: "Te pagan por Yape o Plin", text: "Cada uno paga **desde su celular, directo a tu número**, y sube su captura aquí." },
  { icon: ShieldCheck, tone: "sun", title: "Confirmas y listo", text: "Ves que te llegó y tocas **Aprobar**. La **lista se arma sola**." },
] as const;

const EXTRAS = [
  { icon: ListChecks, tone: "green", title: "La lista se arma sola", text: "Quién **pagó ✅**, quién **falta ⏳** y quién va al **arco 🧤**. La mandas al grupo con un toque." },
  { icon: UserPlus, tone: "sky", title: "¿Te pagaron en efectivo?", text: "Lo **agregas a mano** y entra a la lista como pagado." },
  { icon: Shuffle, tone: "violet", title: "Equipos con nombre o sorteados", text: "Pon **2, 3 o más equipos**. Si un equipo **ya pagó completo**, reservas sus cupos." },
  { icon: Radio, tone: "bad", title: "Torneos con marcador en vivo", text: "Anotas cada gol desde tu celular y **todos lo ven al instante**." },
  { icon: Repeat2, tone: "green", title: "Repite sin volver a escribir", text: "**Copia el partido** de la semana pasada con un toque." },
  { icon: ChartColumn, tone: "sky", title: "Cuánto ganaste, sin Excel", text: "Lo cobrado por **día, semana o mes**, por Yape, Plin y efectivo." },
] as const;

const PLAYERS = [
  { icon: Users, title: "Sin crear cuenta", text: "Entras al link que te mandaron y pones **tu nombre**." },
  { icon: Smartphone, title: "Pagas con tu Yape o Plin", text: "Desde **tu celular**, como siempre. **Aquí solo subes la captura.**" },
  { icon: Mail, title: "Te avisamos por correo", text: "Cuando **confirman tu pago**, con la lista de quiénes van." },
  { icon: ListChecks, title: "Ves quiénes van", text: "La **lista del partido**, con arqueros y rivales." },
] as const;

export default async function HomePage() {
  const days = await publicTrialDays();
  return (
    <>
      <SiteHeader action={<ButtonLink href="/ingresar" size="sm" className="ml-1">Ingresar</ButtonLink>} />
      <main>
        <section className="pitch-live overflow-hidden">
          <FieldLines />
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-[1.15fr_1fr] lg:py-24">
            <div className="stagger text-center lg:text-left">
              <h1 className="text-5xl font-extrabold leading-[1.02] text-balance sm:text-6xl lg:text-7xl">
                Tu pichanga llena y pagada, <span className="text-lime">al toque</span>
              </h1>
              <p className="mx-auto mt-5 max-w-lg text-lg text-white/90 text-pretty lg:mx-0">
                Crea tu versus o torneo en minutos, comparte el link y recibe los pagos en tu Yape o Plin.
              </p>
              <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center lg:justify-start">
                <ButtonLink data-track="cta_organizar" href="/ingresar?crear=1" variant="lime" size="lg" className="shine w-full sm:w-auto">
                  {days ? "Organizar gratis" : "Organizar mi partido"}
                </ButtonLink>
                <ButtonLink href="/eventos" size="lg" variant="ghost" className="w-full border border-white/45 text-white hover:bg-white/15 sm:w-auto">
                  Buscar un partido
                </ButtonLink>
              </div>
              <p className="mt-4 text-sm text-white/85">{days ? `${freeDaysText(days)}, sin tarjeta.` : "Sin tarjeta y sin comisión por jugador."} En celular y computadora.</p>
            </div>
            <Phone />
          </div>
        </section>

        <div className="mx-auto max-w-6xl space-y-20 px-4 pt-16 sm:px-6 lg:pt-24">
          <section aria-labelledby="como">
            <h2 id="como" className="text-3xl font-extrabold sm:text-4xl">
              Así funciona
            </h2>
            <p className="mt-2 text-lg text-muted-fg">
              Cuatro pasos y tu partido está listo. <Rich text="El dinero **va directo a tu Yape o Plin**: Al Toque Fútbol **no cobra ni toca la plata** de nadie." />
            </p>
            <ol className="stagger mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((step, i) => (
                <li key={step.title} className="reveal surface surface-link p-6">
                  <div className="flex items-center justify-between">
                    <IconTile icon={step.icon} tone={step.tone} />
                    <span className="font-display text-4xl font-extrabold text-primary/30" aria-hidden>
                      {i + 1}
                    </span>
                  </div>
                  <h3 className="mt-4 text-lg font-bold">{step.title}</h3>
                  <p className="mt-1 text-muted-fg">
                    <Rich text={step.text} />
                  </p>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="extras">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 id="extras" className="text-3xl font-extrabold text-balance sm:text-4xl">
                  Menos trabajo cada semana
                </h2>
                <p className="mt-2 text-lg text-muted-fg">Lo que antes hacías entre el chat, la libreta y la calculadora.</p>
              </div>
              <ButtonLink href="/precios" variant="outline">
                Ver precios
              </ButtonLink>
            </div>
            <ul className="stagger mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {EXTRAS.map((e) => (
                <li key={e.title} className="reveal surface surface-link flex items-start gap-4 p-5">
                  <IconTile icon={e.icon} tone={e.tone} className="size-12" />
                  <div>
                    <h3 className="text-lg font-bold">{e.title}</h3>
                    <p className="mt-0.5 text-muted-fg">
                      <Rich text={e.text} />
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="jugadores" className="pitch rounded-3xl p-6 sm:p-10">
            <div className="grid gap-8 lg:grid-cols-[1fr_1.5fr] lg:items-center">
              <div>
                <p className="font-semibold text-lime">¿Solo vas a jugar?</p>
                <h2 id="jugadores" className="mt-1 text-3xl font-extrabold text-balance sm:text-4xl">
                  Pagas en un minuto, sin cuenta
                </h2>
                <ButtonLink href="/eventos" variant="lime" className="mt-6">
                  Buscar un partido
                </ButtonLink>
              </div>
              <ul className="grid gap-3 sm:grid-cols-2">
                {PLAYERS.map((p) => (
                  <li key={p.title} className="reveal rounded-2xl bg-white/10 p-5 backdrop-blur transition hover:-translate-y-1 hover:bg-white/15">
                    <p.icon className="size-6 text-lime" aria-hidden />
                    <h3 className="mt-3 text-lg font-bold">{p.title}</h3>
                    <p className="mt-0.5 text-white/85">
                      <Rich text={p.text} strong="font-bold text-white" />
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

/** Líneas de cancha y pelotas flotando detrás del título (decorativo). */
function FieldLines() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <svg className="absolute left-1/2 top-1/2 h-[140%] -translate-x-1/2 -translate-y-1/2 opacity-[0.12]" viewBox="0 0 600 400" fill="none" stroke="white" strokeWidth="3">
        <rect x="10" y="10" width="580" height="380" rx="6" />
        <line x1="300" y1="10" x2="300" y2="390" />
        <circle cx="300" cy="200" r="58" />
        <circle cx="300" cy="200" r="4" fill="white" />
        <rect x="10" y="120" width="70" height="160" />
        <rect x="520" y="120" width="70" height="160" />
      </svg>
      {[
        { emoji: "⚽", left: "6%", top: "18%", size: "text-2xl", delay: "0s" },
        { emoji: "⚽", left: "88%", top: "12%", size: "text-2xl", delay: "1.5s" },
        { emoji: "⚽", left: "46%", top: "82%", size: "text-3xl", delay: "3s" },
      ].map((b) => (
        <span key={b.left} className={`absolute animate-float opacity-30 ${b.size}`} style={{ left: b.left, top: b.top, animationDelay: b.delay }}>
          {b.emoji}
        </span>
      ))}
    </div>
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
