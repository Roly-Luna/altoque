import { Rich } from "@/components/rich";
import Link from "next/link";
import { Banknote, CalendarPlus, Check, ChevronDown, ChevronRight, Hourglass, Lightbulb, Plus, Repeat2, Users } from "lucide-react";
import { requireOrganizer, type Organizer } from "@/server/session";
import { listEvents, monthSummary, type EventWithStats } from "@/server/events";
import { purgeOldReceipts } from "@/server/registrations";
import { DateTile } from "@/components/event-row";
import { ButtonLink, EmptyState, PageHeader, Progress, Stat, StatusBadge, cn } from "@/components/ui";
import { formatMoney, formatShortDay, formatTimeRange } from "@/lib/format";

export default async function PanelHome() {
  const organizer = await requireOrganizer();
  // Limpieza perezosa: libera espacio de la BD sin tareas programadas.
  await purgeOldReceipts().catch(() => 0);
  const [{ upcoming, past }, month] = await Promise.all([listEvents(organizer.id), monthSummary(organizer.id)]);
  const pending = [...upcoming, ...past].filter((e) => e.pending_count > 0);
  const started = upcoming.length + past.length > 0;

  return (
    <div className="space-y-8">
      <PageHeader title={`Hola, ${organizer.name.split(" ")[0]}`} text={pending.length > 0 ? "Tienes pagos esperando tu revisión." : upcoming.length > 0 ? "Todo al día. Así van tus próximos partidos." : undefined}>
        <ButtonLink href="/panel/eventos/nuevo">
          <Plus className="size-5" aria-hidden /> Nuevo versus
        </ButtonLink>
      </PageHeader>

      {!started && <FirstSteps organizer={organizer} />}
      <QuickGuide open={!started} />

      <section aria-label="Resumen del mes" className="stagger grid grid-cols-3 gap-2 sm:gap-4">
        <Stat icon={Banknote} label="Cobrado este mes" value={formatMoney(month.approved_cents)} tone="sky" />
        <Stat icon={Users} label="Jugadores pagados" value={month.spots} />
        <Stat icon={Hourglass} label="Por validar" value={month.pending} tone="sun" className={month.pending > 0 ? "border-warn" : undefined} />
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-bold">Próximos partidos</h2>
        {upcoming.length === 0 ? (
          <EmptyState
            icon={CalendarPlus}
            title="No tienes partidos próximos"
            text={past.length > 0 ? "Repite uno de abajo en segundos, o crea uno nuevo." : "Crea el primero y comparte el link por WhatsApp."}
          />
        ) : (
          <ul className="stagger grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {upcoming.map((e) => (
              <EventCard key={e.id} event={e} />
            ))}
          </ul>
        )}
      </section>

      {past.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold">Anteriores</h2>
          <ul className="surface divide-y overflow-hidden">
            {past.map((e) => (
              <li key={e.id} className="flex items-center gap-3 p-3 pl-4 transition hover:bg-muted">
                <Link href={`/panel/eventos/${e.id}`} className="min-w-0 flex-1">
                  <p className="truncate font-bold">{e.name}</p>
                  <p className="text-sm text-muted-fg">
                    {formatShortDay(e.starts_at)} · {e.taken}/{e.capacity} jugadores · {formatMoney(e.approved_cents)}
                  </p>
                </Link>
                {e.pending_count > 0 && <span className="hidden rounded-full bg-warn-soft px-3 py-1 text-xs font-bold text-warn sm:block">{e.pending_count} por validar</span>}
                <ButtonLink href={`/panel/eventos/nuevo?desde=${e.id}`} variant="outline" size="sm">
                  <Repeat2 className="size-4" aria-hidden /> Reutilizar
                </ButtonLink>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

const GUIDE = [
  ["⚽", "Crea el partido", "Toca **«Nuevo versus»** y pon **cancha, hora, precio y cupos**. Si un equipo ya te pagó todo, márcalo como **«ya pagó completo»**."],
  ["📲", "Comparte el link", "Dentro del versus toca **«WhatsApp»**: el mensaje sale listo. **Cada jugador paga con su Yape o Plin** y sube su captura."],
  ["✅", "Aprueba los pagos", "Te llega un correo por cada pago. **Mira en tu Yape o Plin que llegó** y toca **«Aprobar»**."],
  ["🧤", "Arma la lista", "Toca **🧤** para el arquero. **«Agregar jugador»** es para quien te pagó en efectivo **o aún no paga**. Prende **«Armar equipos»** para sortearlos."],
  ["🏆", "Torneos en vivo", "Pulsa **«Empezar en vivo»** y anota cada gol con **«+ Gol»**. Todos ven el marcador al instante."],
] as const;

/** Guía rápida de cómo usar la app: abierta al empezar, plegada después. */
function QuickGuide({ open }: { open: boolean }) {
  return (
    <details open={open} className="surface group overflow-hidden">
      <summary className="flex list-none items-center gap-3 p-4 sm:px-5">
        <Lightbulb className="size-5 text-warn" aria-hidden />
        <span className="flex-1 font-display text-lg font-bold">Cómo usar Al Toque Deportes</span>
        <ChevronDown className="size-5 text-muted-fg transition group-open:rotate-180" aria-hidden />
      </summary>
      <ol className="grid gap-3 border-t p-4 sm:grid-cols-2 sm:px-5 lg:grid-cols-5">
        {GUIDE.map(([emoji, title, text], i) => (
          <li key={title} className="animate-rise rounded-2xl bg-muted p-4 transition hover:-translate-y-0.5 hover:bg-primary-soft" style={{ animationDelay: `${i * 70}ms` }}>
            <p className="flex items-center gap-2 font-bold">
              <span className="text-2xl" aria-hidden>
                {emoji}
              </span>
              {i + 1}. {title}
            </p>
            <p className="mt-1 text-sm text-muted-fg">
              <Rich text={text} />
            </p>
          </li>
        ))}
      </ol>
    </details>
  );
}

/** Guía de los primeros pasos: desaparece al crear el primer evento. */
function FirstSteps({ organizer }: { organizer: Organizer }) {
  const ready = !!organizer.yape_phone || !!organizer.plin_phone;
  const steps = [
    { done: ready, title: "Di dónde te pagan", text: "Tu número de Yape o Plin", href: "/panel/cobros" },
    { done: false, title: "Crea tu primer partido", text: "Cancha, hora, precio y cupos", href: ready ? "/panel/eventos/nuevo" : "/panel/cobros" },
    { done: false, title: "Comparte el link", text: "Te lo damos listo para WhatsApp", href: null },
  ];
  const current = ready ? 1 : 0;
  return (
    <section aria-label="Primeros pasos" className="pitch rounded-3xl p-5 sm:p-7">
      <h2 className="text-2xl font-extrabold">Empieza en 3 pasos</h2>
      <ol className="mt-5 grid gap-3 md:grid-cols-3">
        {steps.map((s, i) => {
          const body = (
            <>
              <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full font-extrabold", s.done || i === current ? "bg-lime text-lime-fg" : "bg-white/20")}>
                {s.done ? <Check className="size-5" strokeWidth={3} aria-label="Listo" /> : i + 1}
              </span>
              <span>
                <span className="block font-bold">{s.title}</span>
                <span className="text-sm text-white/85">{s.text}</span>
              </span>
              {i === current && <ChevronRight className="ml-auto size-5" aria-hidden />}
            </>
          );
          const style = cn("flex h-full items-center gap-3 rounded-2xl p-4", i === current ? "bg-white/20 ring-2 ring-lime transition hover:bg-white/30" : "bg-white/10");
          return <li key={s.title}>{i === current && s.href ? <Link href={s.href} className={style}>{body}</Link> : <div className={style}>{body}</div>}</li>;
        })}
      </ol>
    </section>
  );
}

function EventCard({ event: e }: { event: EventWithStats }) {
  return (
    <li>
      <Link href={`/panel/eventos/${e.id}`} className={cn("surface surface-link flex h-full flex-col gap-4 p-4", e.pending_count > 0 && "border-warn")}>
        <div className="flex gap-4">
          <DateTile date={e.starts_at} />
          <div className="min-w-0 flex-1">
            <p className="font-display truncate text-lg font-bold">{e.name}</p>
            <p className="text-sm text-muted-fg">{formatTimeRange(e.starts_at, e.ends_at)}</p>
            <p className="truncate text-sm text-muted-fg">{e.venue}</p>
          </div>
        </div>
        <div className="mt-auto space-y-2">
          <div className="flex items-baseline justify-between text-sm">
            <span className="font-bold tabular">
              {e.taken} de {e.capacity} cupos
            </span>
            <span className="text-muted-fg">{formatMoney(e.approved_cents)} cobrado</span>
          </div>
          <Progress value={e.taken} max={e.capacity} label={`${e.taken} de ${e.capacity} cupos`} />
        </div>
        {(e.status !== "OPEN" || e.pending_count > 0) && (
          <div className="flex flex-wrap items-center gap-2">
            {e.status !== "OPEN" && <StatusBadge status={e.status} />}
            {e.pending_count > 0 && (
              <span className="rounded-full bg-warn-soft px-3 py-1 text-xs font-bold text-warn">
                {e.pending_count} {e.pending_count === 1 ? "pago" : "pagos"} por validar
              </span>
            )}
          </div>
        )}
      </Link>
    </li>
  );
}
