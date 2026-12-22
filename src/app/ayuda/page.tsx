import { Rich } from "@/components/rich";
import type { Metadata } from "next";
import { ChevronDown, Mail } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site-shell";
import { ButtonLink, IconTile } from "@/components/ui";
import { freeDaysText } from "@/lib/plan-status";
import { publicTrialDays } from "@/server/plans";
import { CONTACT_EMAIL } from "@/lib/contact";

// Como la portada: ya hecha en el CDN, y se rehace como mucho una vez por minuto.
export const revalidate = 60;
export const metadata: Metadata = { title: "Ayuda", description: "Respuestas para quienes juegan y para quienes organizan." };

const topics = (days: number | null) => [
  {
    title: "Voy a jugar",
    items: [
      ["¿Necesito crear una cuenta?", "No. Abre el link que te pasaron, pon tus datos, paga y sube la captura."],
      ["¿Cómo pago?", "Toca «Copiar» junto al número, abre Yape o Plin, paga el monto exacto y toma captura de la pantalla de confirmación. Luego vuelve al link y súbela."],
      ["No lee bien mi captura", "Sube la captura original y completa, sin recortar y sin fotografiar la pantalla. Si dice que el monto no coincide, revisa cuántos jugadores marcaste."],
      ["¿Puedo pagar por mis amigos?", "Sí. Sube la cantidad de jugadores con el botón «+» y haz un solo pago por el total."],
      ["¿Cómo sé si ya estoy inscrito?", "Al enviar tu pago se abre una página con el estado. Guarda ese link: ahí verás cuando quien organiza lo confirme."],
      ["¿Funciona en celular y computadora?", "Sí, en los dos. Se abre desde el navegador, no instalas nada."],
      ["¿Hay fondo oscuro?", "Sí. Toca el botón de luna o sol, arriba en la página."],
      ["¿Me devuelven el dinero si no voy o se cancela?", "Al Toque Fútbol no recibe tu dinero ni hace devoluciones. El pago va directo a quien organiza, así que coordina con esa persona."],
    ],
  },
  {
    title: "Organizo partidos",
    items: [
      ["¿Al Toque Fútbol recibe el dinero de mis jugadores?", "No. Va directo a tu Yape o Plin y no cobramos comisión."],
      ["¿Al Toque Fútbol verifica que el pago llegó?", "No. Leemos la captura, pero no tenemos acceso a tu cuenta. Antes de aprobar, busca la operación en tu app."],
      ["¿Cómo repito mi partido de cada semana?", "En tu panel, toca «Reutilizar» en el partido anterior. Solo revisas la fecha."],
      ["¿Cuánto cuesta?", `${days ? `Empiezas con **${freeDaysText(days)}**, sin tarjeta. Después eliges` : "Eliges"} el plan mensual, con versus y torneos ilimitados, o un pase para un solo versus o torneo. Mira los montos en «Precios».`],
      ["¿Qué pasa cuando termina mi prueba o mi plan?", "Lo que ya creaste sigue funcionando. Solo necesitas un plan o un pase para crear algo nuevo."],
      ["¿Se borran las fotos y capturas?", "Sí, **7 días después** del partido o torneo se borran las capturas, la foto de la cancha y los logos. **Los pagos, montos y resultados se conservan.** Si necesitas una captura, guárdala antes."],
      ["¿Cómo pago mi plan?", "En «Mi plan», por Yape o Plin. Revisamos el pago a mano y activamos tu plan al confirmarlo."],
      ["No me llega el correo de confirmación", "Mira en Spam y pide otro desde «Enviar otra vez». El enlace vence en 1 hora."],
    ],
  },
];

export default async function HelpPage() {
  const days = await publicTrialDays();
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <h1 className="text-4xl font-extrabold">¿En qué te ayudamos?</h1>
        <div className="mt-8 grid items-start gap-8 lg:grid-cols-2">
          {topics(days).map((topic) => (
            <section key={topic.title} className="space-y-3">
              <h2 className="text-xl font-bold">{topic.title}</h2>
              {topic.items.map(([question, answer]) => (
                <details key={question} className="surface group overflow-hidden">
                  <summary className="flex list-none items-center justify-between gap-3 p-4 font-semibold hover:bg-muted [&::-webkit-details-marker]:hidden">
                    {question}
                    <ChevronDown className="size-5 shrink-0 text-muted-fg transition group-open:rotate-180" aria-hidden />
                  </summary>
                  <p className="animate-fade px-4 pb-4 text-muted-fg">
                    <Rich text={answer!} />
                  </p>
                </details>
              ))}
            </section>
          ))}
        </div>
        <a href={`mailto:${CONTACT_EMAIL}`} className="surface surface-link mt-8 flex items-center gap-4 p-4 sm:p-5">
          <IconTile icon={Mail} tone="sky" />
          <span className="min-w-0">
            <span className="block font-bold">¿No encontraste tu respuesta? Escríbenos</span>
            <span className="block break-words font-semibold text-primary">{CONTACT_EMAIL}</span>
          </span>
        </a>
        <div className="pitch mt-8 flex flex-col items-center justify-between gap-4 rounded-3xl p-8 text-center sm:flex-row sm:text-left">
          <p className="font-display text-2xl font-bold">¿Listo para tu próxima pichanga?</p>
          <ButtonLink data-track="cta_organizar" href="/ingresar?crear=1" variant="lime" size="lg">
            {days ? "Organizar gratis" : "Organizar mi partido"}
          </ButtonLink>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
