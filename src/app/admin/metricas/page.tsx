import type { ReactNode } from "react";
import Link from "next/link";
import { Banknote, CalendarDays, CircleCheck, Crown, Download, Eye, Mail, MapPin, TriangleAlert, UserPlus, Users } from "lucide-react";
import { requireOwner } from "@/server/session";
import { insights, type Leaving } from "@/server/insights";
import { GrowthChart, HourChart } from "@/components/column-chart";
import { Bars, Cohorts, Funnel, HeatMap, MetricStat, Missing, Panel, Question, dayLabel, slotLabel } from "@/components/metrics";
import { Alert, PageHeader, buttonClasses, cn } from "@/components/ui";
import { formatMoney, formatShortDay, formatTime, mapsLink } from "@/lib/format";
import { MIN_SAMPLE, PERIODS, formatBytes, formatMinutes, parseDays, percentText, worstStep, type FunnelStep } from "@/lib/insights";

const count = (n: number, one: string, many: string) => `${n.toLocaleString("es-PE")} ${n === 1 ? one : many}`;
/** Desde aquí una página se siente lenta. */
const SLOW_MS = 3000;

function lossText(who: string, steps: FunnelStep[]) {
  const worst = worstStep(steps);
  if (worst === null) return null;
  const rate = percentText(steps[worst]!.value, steps[worst - 1]!.value);
  return `${who}: más se pierden al pasar de «${steps[worst - 1]!.label}» a «${steps[worst]!.label}» (sigue ${rate}).`;
}

function writeTo(o: Leaving) {
  const subject = "¿Te ayudamos con tu próximo versus?";
  const body = `Hola, ${o.name}:\n\nHace unos días que no te vemos por Al Toque Fútbol. ¿Algo no funcionó como esperabas? Respóndenos y te ayudamos a armar tu próximo versus.\n\nEl equipo de Al Toque Fútbol`;
  return `mailto:${encodeURIComponent(o.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export default async function MetricsPage({ searchParams }: { searchParams: Promise<{ dias?: string | string[] }> }) {
  await requireOwner();
  const days = parseDays((await searchParams).dias);
  const d = await insights(days);
  const { summary: s, repeated: rep } = d;
  const losses = [lossText("Organizadores", d.organizerSteps), lossText("Jugadores", d.playerSteps)].filter(Boolean);
  const usedCourts = d.venues
    .flatMap((v) => v.courts.map((c) => ({ key: `${v.key}|${c.key}`, label: `${c.label} · ${v.venue}`, value: c.count })))
    .sort((a, b) => b.value - a.value);
  const unlabeled = d.venues.reduce((sum, v) => sum + v.unlabeled, 0);
  const topVenue = d.venues[0];
  const topSlot = rep.slots[0];
  const topDistrict = rep.districts.find((x) => x.label);
  const topPrice = rep.prices[0];
  const topSource = d.sources[0];
  const topDevice = d.devices[0];
  const devices = d.devices.reduce((sum, x) => sum + x.count, 0);
  const sources = d.sources.reduce((sum, x) => sum + x.count, 0);
  const slow = d.loads.filter((l) => l.ms >= SLOW_MS);
  const images = d.storage.photos + d.storage.receipts + d.storage.logos + d.storage.qrs;
  const { medianMinutes, rejected, total: reviewed } = d.reviews;

  return (
    <div className="space-y-12">
      <PageHeader title="Métricas" text={`Del ${dayLabel(d.range.from).toLowerCase()} a hoy, comparado con los ${days} días anteriores.`}>
        <div className="flex flex-wrap items-center gap-2">
          <nav aria-label="Periodo" className="flex rounded-full bg-muted p-1">
            {PERIODS.map((p) => (
              <Link
                key={p}
                href={`/admin/metricas?dias=${p}`}
                scroll={false}
                aria-current={p === days ? "page" : undefined}
                className={cn("flex h-9 items-center rounded-full px-3.5 text-sm font-bold transition", p === days ? "bg-primary text-primary-fg" : "text-muted-fg hover:text-fg")}
              >
                {p} días
              </Link>
            ))}
          </nav>
          <a href={`/api/admin/metricas/csv?dias=${days}`} download className={buttonClasses("outline")}>
            <Download className="size-4" aria-hidden /> Excel (CSV)
          </a>
        </div>
      </PageHeader>

      {!d.measuredSince ? (
        <Alert>Todavía no se registran visitas. Las verás aquí apenas alguien entre a la app.</Alert>
      ) : (
        d.measuredSince > d.range.from && <Alert>{`Las visitas se miden desde el ${dayLabel(d.measuredSince).toLowerCase()}. Lo anterior no se puede recuperar.`}</Alert>
      )}

      <Question
        title="¿Cómo nos va?"
        answer={
          s.players.value > 0
            ? `${count(s.players.value, "jugador se inscribió", "jugadores se inscribieron")} y se ${s.moved_cents.value === 100 ? "movió" : "movieron"} ${formatMoney(s.moved_cents.value)} entre jugadores y organizadores.`
            : "Aún no hay jugadores inscritos en estos días. El primer paso es que un organizador cree su versus y comparta el link."
        }
      >
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <MetricStat icon={Eye} label="Visitantes" metric={s.visitors} detail="Quien vuelve otro día cuenta de nuevo." />
          <MetricStat icon={UserPlus} label="Cuentas nuevas" metric={s.accounts} />
          <MetricStat icon={CalendarDays} label="Versus creados" metric={s.events} detail={s.tournaments.value > 0 ? `Y ${count(s.tournaments.value, "torneo", "torneos")}.` : undefined} />
          <MetricStat icon={Users} label="Jugadores inscritos" metric={s.players} detail="Con pago aprobado." />
          <MetricStat icon={Banknote} tone="sky" label="Pagado a organizadores" metric={s.moved_cents} format={formatMoney} />
          <MetricStat icon={Crown} tone="sky" label="Tus ingresos por planes" metric={s.plan_cents} format={formatMoney} />
        </div>
      </Question>

      <Question title="¿Cómo crece?" answer="Elige qué ver y toca una columna para leer ese día. Hoy todavía va sumando.">
        <GrowthChart
          days={d.daily.map(({ day, visitors, accounts, events, players }) => ({ day, visitors, accounts, events, players }))}
          before={{ visitors: s.visitors.before, accounts: s.accounts.before, events: s.events.before, players: s.players.before }}
          comparable={{ visitors: s.visitors.change !== null, accounts: true, events: true, players: true }}
        />
      </Question>

      <Question title="¿Dónde se pierde la gente?" answer={losses.length > 0 ? losses.join(" ") : `Todavía hay pocos datos para decirlo: hacen falta al menos ${MIN_SAMPLE} personas en un paso.`}>
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Funnel title="Quien organiza" note="Cuentas creadas en estos días y hasta dónde llegaron." steps={d.organizerSteps} />
          <Funnel title="Quien juega" note="De ver un versus a tener su pago aprobado." steps={d.playerSteps} />
        </div>
      </Question>

      <Question
        title="¿Qué versus y torneos funcionan más?"
        answer={
          topSlot
            ? `Lo que más se repite: ${slotLabel(topSlot)}${topDistrict ? `, en ${topDistrict.label}` : ""}${topPrice ? `, a ${formatMoney(topPrice.cents)} por jugador` : ""}.`
            : "Cuando se creen versus en estos días, aquí verás qué distritos, horas y precios se repiten."
        }
      >
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <div className="grid min-w-0 gap-4">
            <Panel title="Versus con más inscritos" note="Jugadores con pago aprobado en estos días.">
              {d.topEvents.length === 0 ? (
                <Missing>Aún no hay inscritos en estos días.</Missing>
              ) : (
                <Ranking
                  items={d.topEvents.map((e) => ({
                    key: e.slug,
                    href: `/e/${e.slug}`,
                    name: e.name,
                    text: `${formatShortDay(e.starts_at)}, ${formatTime(e.starts_at)} · ${[e.venue, e.district].filter(Boolean).join(", ")} · ${e.organizer}`,
                    value: count(e.players, "inscrito", "inscritos"),
                    extra: `${e.filled}% lleno`,
                  }))}
                />
              )}
            </Panel>
            <Panel title="Días y horas de juego" note="Cuántos versus empiezan en cada hora. Más oscuro o más vivo, más versus.">
              <HeatMap slots={rep.slots} />
            </Panel>
          </div>
          <div className="grid min-w-0 gap-4">
            <Panel title="Torneos con más equipos" note="Creados en estos días.">
              {d.topTournaments.length === 0 ? (
                <Missing>Aún no se crean torneos en estos días.</Missing>
              ) : (
                <Ranking
                  items={d.topTournaments.map((t) => ({
                    key: t.slug,
                    href: `/t/${t.slug}`,
                    name: t.name,
                    text: `${formatShortDay(t.starts_at)} · ${[t.venue, t.district].filter(Boolean).join(", ")} · ${t.organizer}`,
                    value: count(t.teams, "equipo", "equipos"),
                  }))}
                />
              )}
            </Panel>
            <Panel title="Distritos" note="Versus creados en cada uno.">
              <Bars items={rep.districts.slice(0, 8).map((x) => ({ key: x.label ?? "-", label: x.label ?? "Sin distrito", value: x.count }))} empty="Aún no hay versus en estos días." />
            </Panel>
            <Panel title="Modalidad">
              <Bars items={rep.modalities.map((x) => ({ key: x.label ?? "-", label: x.label ?? "Sin indicar", value: x.count }))} empty="Aún no hay versus en estos días." />
            </Panel>
            <Panel title="Precio y tamaño" note="Los más usados.">
              {rep.prices.length === 0 ? (
                <Missing>Aún no hay versus en estos días.</Missing>
              ) : (
                <div className="grid gap-5 sm:grid-cols-2">
                  <Bars items={rep.prices.slice(0, 5).map((x) => ({ key: String(x.cents), label: formatMoney(x.cents), value: x.count }))} empty="" />
                  <Bars items={rep.sizes.slice(0, 5).map((x) => ({ key: String(x.capacity), label: `${x.capacity} cupos`, value: x.count }))} empty="" />
                </div>
              )}
            </Panel>
          </div>
        </div>
      </Question>

      <Question
        title="¿Qué canchas se usan más?"
        answer={
          topVenue
            ? `${topVenue.venue} va primero, con ${count(topVenue.uses, "uso", "usos")}${topVenue.courts[0] ? `. Ahí lo más usado es ${topVenue.courts[0].label}` : ""}.`
            : "0 canchas usadas en estos días. Aparecerán cuando se cree un versus o un torneo."
        }
      >
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Panel title="Locales más usados" note={`Versus y torneos creados en estos días, sin los cancelados.${d.venues.length > 10 ? ` Son ${d.venues.length} locales; estos son los 10 primeros.` : ""}`}>
            {d.venues.length === 0 ? (
              <Missing>0 locales por ahora.</Missing>
            ) : (
              <ol className="divide-y">
                {d.venues.slice(0, 10).map((v, n) => (
                  <li key={v.key} className="flex items-start gap-3 py-3">
                    <span className="w-5 shrink-0 text-right font-bold text-muted-fg tabular">{n + 1}</span>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-3">
                        <p className="min-w-0 font-bold wrap-anywhere">{v.venue}</p>
                        <p className="shrink-0 text-sm font-bold">{count(v.uses, "uso", "usos")}</p>
                      </div>
                      {(v.address || v.district) && <p className="text-sm text-muted-fg wrap-anywhere">{[v.address, v.district].filter(Boolean).join(", ")}</p>}
                      <p className="text-sm text-muted-fg">
                        {count(v.events, "versus", "versus")} · {count(v.tournaments, "torneo", "torneos")} · {count(v.players, "inscrito", "inscritos")}
                      </p>
                      <a href={mapsLink(v)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-primary hover:underline">
                        <MapPin className="size-4 shrink-0" aria-hidden /> {v.maps_url ? "Ver en Google Maps" : "Buscar en Google Maps"}
                      </a>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Panel>
          <Panel title="Campos y canchas más usados" note="Por ejemplo, «2C» es el campo 2, cancha C. Sale de lo que escribe quien organiza.">
            <Bars items={usedCourts.slice(0, 12)} empty="0 por ahora: nadie indicó campo o cancha en estos días." />
            {unlabeled > 0 && <p className="text-sm text-muted-fg">{unlabeled === 1 ? "1 uso no indica campo ni cancha." : `${unlabeled} usos no indican campo ni cancha.`}</p>}
          </Panel>
        </div>
      </Question>

      <Question
        title="¿Quiénes usan la app?"
        answer={
          d.active.month > 0
            ? `${count(d.active.month, "organizador entró", "organizadores entraron")} a su panel en los últimos 30 días, de ${count(d.active.total, "cuenta", "cuentas")} en total.`
            : `Hay ${count(d.active.total, "cuenta", "cuentas")} en total. Aún no se registra a nadie usando su panel.`
        }
      >
        <dl className="grid grid-cols-3 gap-3">
          {[
            ["Hoy", d.active.today],
            ["7 días", d.active.week],
            ["30 días", d.active.month],
          ].map(([label, value]) => (
            <div key={label} className="surface p-3.5 text-center sm:p-5">
              <dd className="font-display text-2xl font-bold">{value}</dd>
              <dt className="text-sm text-muted-fg">Activos {label === "Hoy" ? "hoy" : `en ${label}`}</dt>
            </div>
          ))}
        </dl>
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Panel title="¿Regresan?" note="De quienes crearon su cuenta cada semana, qué parte volvió a entrar.">
            <Cohorts rows={d.cohorts} />
          </Panel>
          <Panel title="Organizadores más activos" note="Por lo que crearon en estos días.">
            {d.topOrganizers.length === 0 ? (
              <Missing>Nadie usó su panel en estos días.</Missing>
            ) : (
              <Ranking
                items={d.topOrganizers.map((o) => ({
                  key: o.email,
                  name: o.name,
                  text: `${o.email}${o.days > 0 ? ` · entró ${count(o.days, "día", "días")}` : ""}`,
                  value: count(o.created, "creado", "creados"),
                  extra: count(o.players, "inscrito", "inscritos"),
                }))}
              />
            )}
          </Panel>
          <Panel
            title="Se están yendo"
            note={d.leaving.total > d.leaving.list.length ? `Crearon algo y llevan 14 días o más sin entrar. Son ${d.leaving.total}; estos son los más recientes.` : "Crearon algo y llevan 14 días o más sin entrar. Escríbeles y pregúntales qué faltó."}
            className="lg:col-span-2"
          >
            {d.leaving.list.length === 0 ? (
              <Missing>Nadie por ahora. Buena señal.</Missing>
            ) : (
              <ul className="divide-y">
                {d.leaving.list.map((o) => (
                  <li key={o.email} className="flex items-center gap-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold">{o.name}</p>
                      <p className="truncate text-sm text-muted-fg">{o.email}</p>
                      <p className="text-sm text-muted-fg">
                        Última vez: {dayLabel(o.last_day)} · creó {o.created}
                      </p>
                    </div>
                    <a href={writeTo(o)} aria-label={`Escribir a ${o.name}`} className={buttonClasses("outline", "sm")}>
                      <Mail className="size-4" aria-hidden /> Escribir
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </Question>

      <Question
        title="¿De dónde vienen y con qué entran?"
        answer={
          topSource?.count && topDevice?.count
            ? `Lo más común es llegar por ${topSource.label === "Directo" ? "link directo" : topSource.label} (${percentText(topSource.count, sources)}) y entrar con ${topDevice.label.toLowerCase()} (${percentText(topDevice.count, devices)}).`
            : "Aún no hay visitas medidas en estos días."
        }
      >
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Panel title="De dónde llegan" note="Cada visitante cuenta una vez al día. Con 0, nadie llegó por ahí. «Directo» es quien escribe la dirección o abre un link que no dice su origen. WhatsApp cuenta los links enviados con el botón «WhatsApp»; los copiados a mano salen como «Directo».">
            <Bars share items={d.sources.map((x) => ({ key: x.key, label: x.label, value: x.count }))} empty="Aún no hay visitas en estos días." />
          </Panel>
          <Panel title="Con qué entran">
            <Bars share items={d.devices.map((x) => ({ key: x.key, label: x.label, value: x.count }))} empty="Aún no hay visitas en estos días." />
            <div className="space-y-3 border-t pt-3">
              <p className="text-sm font-semibold">Fondo claro u oscuro</p>
              <Bars share items={d.themes.map((x) => ({ key: x.key, label: x.label, value: x.count }))} empty="" />
            </div>
          </Panel>
          <Panel title="A qué hora entran" note="Hora de Lima. Sirve para saber cuándo publicar.">
            <HourChart hours={d.hours} />
          </Panel>
          <Panel title="Páginas más vistas">
            <Bars items={d.pages.slice(0, 10).map((x) => ({ key: x.key, label: x.label, value: x.count }))} empty="Aún no hay visitas en estos días." />
          </Panel>
          <Panel title="Qué hacen" note="Cuántas veces pasó cada cosa." className="lg:col-span-2">
            <Bars items={d.actions.map((x) => ({ key: x.key, label: x.label, value: x.count }))} empty="Aún no se registran acciones en estos días." />
          </Panel>
        </div>
      </Question>

      <Question
        title="¿Va rápido?"
        answer={
          d.loads.length === 0
            ? "Aún no hay tiempos de carga medidos en estos días."
            : slow.length === 0
              ? "Sí: todas las páginas cargan en menos de 3 segundos."
              : `${count(slow.length, "página tarda", "páginas tardan")} 3 segundos o más. La más lenta: ${slow.reduce((a, b) => (b.ms > a.ms ? b : a)).label}.`
        }
      >
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Panel title="Tiempo de carga por página" note="Promedio.">
            {d.loads.length === 0 ? (
              <Missing>Se mide solo, cuando alguien abre una página.</Missing>
            ) : (
              <ul className="divide-y">
                {[...d.loads]
                  .sort((a, b) => b.ms - a.ms)
                  .map((l) => (
                    <li key={l.key} className="flex items-center justify-between gap-3 py-2 text-sm">
                      <span className="min-w-0 truncate font-medium">{l.label}</span>
                      <span className="flex shrink-0 items-center gap-2">
                        <strong className="tabular">{(l.ms / 1000).toFixed(1)} s</strong>
                        {l.ms >= SLOW_MS ? (
                          <span className="inline-flex w-20 items-center gap-1 font-semibold text-warn">
                            <TriangleAlert className="size-4" aria-hidden /> Lenta
                          </span>
                        ) : (
                          <span className="inline-flex w-20 items-center gap-1 font-semibold text-ok">
                            <CircleCheck className="size-4" aria-hidden /> Bien
                          </span>
                        )}
                      </span>
                    </li>
                  ))}
              </ul>
            )}
          </Panel>
          <div className="grid gap-4">
            <Panel title="Revisión de pagos">
              {reviewed === 0 ? (
                <Missing>Aún no se revisan pagos en estos días.</Missing>
              ) : (
                <dl className="space-y-2">
                  <Row label="La mitad se aprueba en" value={medianMinutes === null ? "Sin aprobados" : `${formatMinutes(medianMinutes)}${medianMinutes < 1 ? "" : " o menos"}`} />
                  <Row label="Pagos rechazados" value={`${percentText(rejected, reviewed)} (${rejected} de ${reviewed})`} />
                </dl>
              )}
            </Panel>
            <Panel title="Espacio usado" note="Las imágenes son lo que más pesa.">
              <dl className="space-y-2">
                <Row label="Base de datos completa" value={d.storage.database === null ? "No disponible" : formatBytes(d.storage.database)} />
                <Row label="Imágenes guardadas" value={formatBytes(images)} />
                <Row sub label="Capturas de pago" value={formatBytes(d.storage.receipts)} />
                <Row sub label="Fotos de canchas" value={formatBytes(d.storage.photos)} />
                <Row sub label="Logos" value={formatBytes(d.storage.logos)} />
                <Row sub label="Códigos QR" value={formatBytes(d.storage.qrs)} />
              </dl>
            </Panel>
          </div>
        </div>
      </Question>
    </div>
  );
}

function Row({ label, value, sub }: { label: string; value: ReactNode; sub?: boolean }) {
  return (
    <div className={cn("flex justify-between gap-3 text-sm", sub && "pl-4 text-muted-fg")}>
      <dt>{label}</dt>
      <dd className={cn("text-right tabular", !sub && "font-bold")}>{value}</dd>
    </div>
  );
}

function Ranking({ items }: { items: { key: string; href?: string; name: string; text: string; value: string; extra?: string }[] }) {
  return (
    <ol className="divide-y">
      {items.map((i, n) => (
        <li key={i.key} className="flex items-start gap-3 py-2.5">
          <span className="w-5 shrink-0 text-right font-bold text-muted-fg tabular">{n + 1}</span>
          <div className="min-w-0 flex-1">
            {i.href ? (
              <Link href={i.href} className="block truncate font-bold hover:text-primary hover:underline">
                {i.name}
              </Link>
            ) : (
              <p className="truncate font-bold">{i.name}</p>
            )}
            <p className="line-clamp-2 text-sm text-muted-fg wrap-anywhere">{i.text}</p>
          </div>
          <div className="shrink-0 text-right text-sm">
            <p className="font-bold">{i.value}</p>
            {i.extra && <p className="max-w-32 text-muted-fg">{i.extra}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}
