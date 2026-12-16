import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/site-shell";

export const metadata: Metadata = { title: "Términos y privacidad" };
export const dynamic = "force-static";

export default function TermsPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-2xl px-4 py-10 [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-semibold [&_li]:mt-1 [&_p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5 text-[15px] leading-relaxed">
        <h1 className="text-2xl font-bold tracking-tight">Términos, condiciones y privacidad</h1>
        <p className="text-muted-fg">Última actualización: diciembre de 2026.</p>

        <h2>1. Qué es Al Toque</h2>
        <p>
          Al Toque es una herramienta para que organizadores de partidos de fútbol amateur («pichangas») publiquen sus eventos y
          reciban pagos de los participantes por Yape o Plin. El pago se hace directamente a la cuenta de Yape o Plin de quien
          organiza; Al Toque no recibe ni custodia dinero.
        </p>

        <h2>2. Pagos de los participantes</h2>
        <ul>
          <li>El cupo solo se asigna cuando se envía el pago con su captura y número de operación. No hay reservas.</li>
          <li>Quien organiza verifica el pago en su aplicación y lo aprueba o rechaza. Un pago rechazado libera el cupo.</li>
          <li>
            <strong>No se hacen cambios ni devoluciones</strong> desde Al Toque. Cualquier acuerdo excepcional es entre el
            participante y quien organiza.
          </li>
          <li>Enviar una captura falsa o reutilizar un número de operación es motivo de rechazo.</li>
          <li>Un pago puede cubrir varios cupos; los acompañantes sin nombre figuran como «Invitado 1», «Invitado 2», etc.</li>
        </ul>

        <h2>3. Datos que guardamos y para qué</h2>
        <ul>
          <li>Cuenta: nombre y correo. Quien organiza puede publicar números de Yape/Plin y QR.</li>
          <li>Participantes: documento, nombres de invitados, medio de pago y captura. El servidor lee el monto, la operación y, para Yape, el código de seguridad del comprobante.</li>
          <li>Desde los 7 días del final, al abrir el panel se eliminan por lotes partidos e inscripciones, excepto si hay pagos pendientes. Se conserva un resumen financiero sin datos de jugadores. No se borran cuentas ni torneos.</li>
          <li>Solo quien organiza el evento puede ver los documentos y las capturas. La página pública muestra únicamente los cupos disponibles.</li>
          <li>No vendemos ni compartimos tus datos con terceros.</li>
        </ul>

        <h2>4. Seguridad</h2>
        <p>
          Toda la información viaja cifrada (HTTPS) y se guarda en servidores de Amazon Web Services. Al Toque nunca pide tus
          claves de Yape, Plin ni de tu banco.
        </p>

        <h2>5. Organizadores</h2>
        <p>
          La cuenta se crea con correo y contraseña o Google y es personal. Quien organiza es
          responsable de la realización del evento y de la atención a sus participantes.
        </p>

        <h2>6. Tus derechos</h2>
        <p>
          Puedes pedir el acceso, la corrección o la eliminación de tus datos personales (Ley N.º 29733) escribiendo a quien
          organizó tu evento o a Al Toque.
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
