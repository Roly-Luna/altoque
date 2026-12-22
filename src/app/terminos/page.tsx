import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal-page";
import { CONTACT_EMAIL } from "@/lib/contact";

export const metadata: Metadata = { title: "Términos y condiciones" };
export const dynamic = "force-static";

export default function TermsPage() {
  return (
    <LegalPage
      title="Términos y condiciones"
      updated="diciembre de 2026"
      summary={[
        "Al Toque Fútbol es una herramienta para organizar pichangas y torneos. No es un banco ni una pasarela de pagos.",
        "Pagas directo al Yape o Plin de quien organiza. Al Toque Fútbol no recibe ni guarda tu dinero.",
        "Tu cupo queda confirmado cuando quien organiza revisa que tu pago le llegó.",
        "Al Toque Fútbol no hace devoluciones: si el partido se cancela o no puedes ir, lo coordinas directo con quien organiza.",
        "Los planes para organizadores se pagan a mano por Yape o Plin. Nunca hay cobros automáticos.",
      ]}
    >
      <h2>1. Quiénes somos y qué hacemos</h2>
      <p>
        Al Toque Fútbol es una aplicación web que ayuda a organizadores de fútbol amateur a publicar partidos («pichangas») y torneos,
        compartir un link y llevar la lista de quienes pagaron. Puedes escribirnos a <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
      <p>Al usar Al Toque Fútbol aceptas estos términos. Si no estás de acuerdo, no uses la aplicación.</p>

      <h2>2. Para jugadores</h2>
      <h3>Cómo pagas tu cupo</h3>
      <ul>
        <li>No necesitas crear una cuenta. Entras al link del partido, escribes tu nombre, pagas en tu app y subes la captura.</li>
        <li>
          El dinero va <strong>directo a la cuenta de Yape o Plin de quien organiza</strong>. Al Toque Fútbol no recibe, no retiene y no transfiere dinero.
        </li>
        <li>
          Al Toque Fútbol lee la captura para sacar el número de operación, el monto y la fecha. <strong>No es una verificación bancaria</strong>: quien organiza
          confirma en su propia app que el dinero le llegó y recién ahí aprueba tu pago.
        </li>
        <li>Tu cupo queda separado mientras tu pago está por confirmar. Si quien organiza lo rechaza, verás el motivo y el cupo vuelve a quedar libre.</li>
        <li>Un pago puede cubrir a varias personas (tú y tus invitados). Puedes indicar quién juega de arquero.</li>
      </ul>
      <h3>Devoluciones y cambios</h3>
      <ul>
        <li>
          Al Toque Fútbol no recibe tu dinero, así que <strong>no hace devoluciones</strong>. Si el partido se cancela, coordina directo con quien organiza,
          que es quien recibió tu pago.
        </li>
        <li>Si no puedes ir, coordina con quien organiza. Cada organizador decide si acepta cambios de nombre o devoluciones.</li>
        <li>Esto no quita los derechos que te da la ley como consumidor.</li>
      </ul>
      <h3>Lo que no está permitido</h3>
      <ul>
        <li>Subir capturas falsas, editadas o de otro pago, o usar el mismo número de operación dos veces. Esos pagos se rechazan.</li>
        <li>Inscribirse con nombres ofensivos o haciéndose pasar por otra persona.</li>
      </ul>

      <h2>3. Para organizadores</h2>
      <ul>
        <li>Creas tu cuenta con Google o con tu correo y una contraseña. La cuenta es personal: cuida tu acceso.</li>
        <li>
          Tú eres quien ofrece el partido o torneo a los jugadores. Eres responsable de que se realice como lo publicaste (fecha, cancha, precio), de
          atender a tus jugadores y de <strong>coordinar con ellos cualquier devolución</strong>.
        </li>
        <li>Antes de aprobar un pago, revisa en tu app de Yape o Plin que te llegó. Al Toque Fútbol solo te ayuda a ordenarlo.</li>
        <li>Si agregas jugadores a mano (te pagaron en efectivo o por fuera), esa información es tuya y bajo tu responsabilidad.</li>
        <li>
          Solo usa los datos de tus jugadores (nombre, correo) para organizar tus partidos. No los vendas ni los uses para publicidad sin su
          permiso. Lee la <Link href="/privacidad">política de privacidad</Link>.
        </li>
      </ul>

      <h2>4. Planes de Al Toque Fútbol</h2>
      <ul>
        <li>Las cuentas nuevas pueden empezar con días de prueba gratis, sin tarjeta. La duración vigente está en Precios y en tu panel.</li>
        <li>
          Después, para crear versus o torneos nuevos eliges un plan mensual o un pase por versus o por torneo. Los precios vigentes están en{" "}
          <Link href="/precios">Precios</Link> e incluyen todo lo que pagas: no hay cobros escondidos ni automáticos.
        </li>
        <li>Pagas por Yape o Plin y subes tu captura. Activamos el plan cuando confirmamos a mano que el pago llegó. Si no llegó, lo rechazamos y te decimos por qué.</li>
        <li>Cuando el plan vence, tus versus y torneos ya creados siguen funcionando.</li>
        <li>Si eliminas un versus o torneo pagado con un pase antes de que empiece, te devolvemos el pase.</li>
        <li>Si pagaste un plan y no pudimos activarlo por un error nuestro, te devolvemos el dinero.</li>
      </ul>

      <h2>5. Disponibilidad y responsabilidad</h2>
      <ul>
        <li>Hacemos lo posible para que Al Toque Fútbol funcione siempre, pero puede haber fallas o mantenimientos. Si algo falla, escríbenos.</li>
        <li>Al Toque Fútbol no organiza los partidos y no responde por lo que pase en la cancha (lesiones, objetos perdidos, conducta de los asistentes).</li>
        <li>Nada en estos términos limita los derechos que te da el Código de Protección y Defensa del Consumidor (Ley N.º 29571).</li>
      </ul>

      <h2>6. Reclamos</h2>
      <p>
        Si tienes un problema con un pago, primero escríbele a quien organiza tu partido. Si el problema es con Al Toque Fútbol o con tu plan, escríbenos a{" "}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> contándonos qué pasó. Te respondemos lo antes posible. También puedes acudir al
        Indecopi.
      </p>

      <h2>7. Cambios a estos términos</h2>
      <p>
        Si cambiamos algo importante, lo avisaremos en la aplicación antes de que empiece a regir. Los pagos ya hechos se rigen por los términos
        vigentes cuando los hiciste.
      </p>

      <h2>8. Ley aplicable</h2>
      <p>Estos términos se rigen por las leyes de la República del Perú.</p>
    </LegalPage>
  );
}
