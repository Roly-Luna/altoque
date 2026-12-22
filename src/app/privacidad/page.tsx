import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal-page";
import { CONTACT_EMAIL } from "@/lib/contact";

export const metadata: Metadata = { title: "Política de privacidad" };
export const dynamic = "force-static";

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Política de privacidad"
      updated="diciembre de 2026"
      summary={[
        "Pedimos solo lo necesario para organizar el partido: tu nombre, tu captura de pago y, si quieres, tu correo.",
        "Las capturas se borran solas unos días después del partido.",
        "En la lista pública solo sale tu nombre corto (por ejemplo, «Carlos R.»).",
        "No vendemos tus datos ni los usamos para publicidad.",
        "Puedes pedir ver, corregir o borrar tus datos cuando quieras.",
      ]}
    >
      <p>
        Esta política explica qué datos personales usa Al Toque Fútbol, para qué y cuáles son tus derechos, según la Ley N.º 29733, Ley de Protección
        de Datos Personales, y su Reglamento (Decreto Supremo N.º 016-2024-JUS).
      </p>

      <h2>1. Responsable</h2>
      <p>
        Al Toque Fútbol es responsable de los datos que se guardan en la aplicación. Puedes escribirnos a <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
      <p>
        Quien organiza un partido también usa los datos de sus jugadores (nombre, correo, captura) para su partido, y responde por el uso que les
        da.
      </p>

      <h2>2. Qué datos usamos y para qué</h2>
      <h3>Si eres jugador</h3>
      <ul>
        <li>
          <strong>Tu nombre y el de tus invitados</strong>, y si alguno juega de arquero: para armar la lista del partido.
        </li>
        <li>
          <strong>La captura de tu pago</strong>, el medio (Yape o Plin), el número de operación, el monto y la fecha del pago: para que quien
          organiza confirme que le pagaste y para evitar que una misma captura se use dos veces.
        </li>
        <li>
          <strong>Tu correo, solo si lo dejas</strong>: para avisarte cuando confirmen o rechacen tu pago y mandarte la lista de quiénes van.
        </li>
      </ul>
      <h3>Si organizas</h3>
      <ul>
        <li>Tu nombre y tu correo: para tu cuenta y para avisarte de los pagos nuevos.</li>
        <li>
          Tu contraseña, si la usas: se guarda cifrada con un método irreversible. Nadie puede leerla, tampoco nosotros. Si entras con Google, no
          recibimos tu contraseña de Google.
        </li>
        <li>Tu número de Yape o Plin, el nombre del titular y tu QR: se muestran a los jugadores para que te paguen.</li>
        <li>La captura con la que pagas tu plan: para confirmar que el pago llegó.</li>
      </ul>
      <h3>Cómo medimos el uso</h3>
      <p>
        Contamos de forma anónima cuántas personas entran, qué páginas y botones usan, desde qué tipo de equipo, de qué red llegan y si algo falla. Así
        sabemos qué mejorar. <strong>No usamos cookies para esto ni seguimos a nadie entre un día y otro.</strong>
      </p>
      <ul>
        <li>
          Para no contar dos veces a la misma persona creamos una huella que cambia cada día y no dice quién eres. No guardamos tu dirección de
          internet (IP). La huella se borra a los 90 días.
        </li>
        <li>Si la página falla, guardamos el error sin tus datos. Se borra 30 días después de la última vez que ocurrió.</li>
        <li>Si organizas, también anotamos qué días usaste tu panel.</li>
        <li>Si tu navegador pide que no te midan, no contamos tus visitas ni tus toques.</li>
      </ul>
      <p>No pedimos tu DNI, tu dirección ni datos de tu banco. Nunca te pediremos tus claves de Yape, Plin o del banco.</p>

      <h2>3. Quién ve tus datos</h2>
      <ul>
        <li>
          <strong>Quien organiza tu partido</strong> ve tu nombre, tu correo (si lo dejaste) y tu captura.
        </li>
        <li>
          <strong>Las demás personas</strong> solo ven la lista del partido con tu nombre corto (nombre e inicial del apellido), si eres arquero y si
          tu pago ya está confirmado. Nunca se muestran correos, montos ni capturas.
        </li>
        <li>Quien organiza puede compartir la lista del partido en su grupo de WhatsApp.</li>
      </ul>

      <h2>4. Con quién compartimos datos</h2>
      <p>No vendemos ni alquilamos tus datos. Solo los compartimos con los servicios que hacen funcionar Al Toque Fútbol:</p>
      <ul>
        <li>
          <strong>Amazon Web Services</strong>: aloja la aplicación y la base de datos.
        </li>
        <li>
          <strong>Google</strong>: envía los correos de aviso y, si eliges entrar con Google, confirma tu identidad.
        </li>
        <li>
          <strong>Adaption Labs</strong>: lee la imagen de tu captura para sacar el número de operación, el monto y la fecha. Solo recibe la imagen.
        </li>
      </ul>
      <p>
        Estos servicios pueden guardar los datos fuera del Perú (por ejemplo, en Estados Unidos). Al usar Al Toque Fútbol autorizas esta transferencia, que
        se hace solo para los fines de esta política.
      </p>
      <p>También entregaremos datos si una autoridad competente los pide conforme a ley.</p>

      <h2>5. Cuánto tiempo los guardamos</h2>
      <ul>
        <li>Las capturas de pago de los jugadores, la foto de la cancha y los logos se borran automáticamente 7 días después del partido o torneo.</li>
        <li>Las capturas de pago de los planes se borran 7 días después de revisarlas.</li>
        <li>
          El registro del pago (nombre, monto, medio y número de operación) se guarda mientras la cuenta de quien organiza exista, porque es su
          historial de cobros.
        </li>
        <li>Los datos de una cuenta de organizador se guardan mientras la cuenta exista. Si pides borrarla, la eliminamos junto con sus versus.</li>
      </ul>

      <h2>6. Cómo cuidamos tus datos</h2>
      <ul>
        <li>Todo viaja cifrado (HTTPS).</li>
        <li>Cada organizador solo puede ver los datos de sus propios partidos.</li>
        <li>La sesión se guarda en una cookie segura. No guardamos contraseñas ni sesiones en el navegador.</li>
      </ul>

      <h2>7. Cookies</h2>
      <p>
        Solo usamos una cookie necesaria para mantener tu sesión si organizas, y guardamos en tu navegador si prefieres el modo claro u oscuro. No
        usamos cookies de publicidad ni de seguimiento.
      </p>

      <h2>8. Tus derechos</h2>
      <p>Puedes pedir en cualquier momento:</p>
      <ul>
        <li>
          <strong>Acceso</strong>: saber qué datos tuyos tenemos.
        </li>
        <li>
          <strong>Rectificación</strong>: corregir datos equivocados.
        </li>
        <li>
          <strong>Cancelación</strong>: que borremos tus datos.
        </li>
        <li>
          <strong>Oposición</strong>: que dejemos de usarlos para algo en particular.
        </li>
        <li>Retirar tu consentimiento, por ejemplo para que no te escribamos más por correo.</li>
      </ul>
      <p>
        Escríbenos a <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> desde el correo relacionado con tus datos o indicando el partido y tu
        nombre. Te respondemos dentro de los plazos que fija la ley. Si no te respondemos o no estás conforme, puedes presentar un reclamo ante la
        Autoridad Nacional de Protección de Datos Personales del Ministerio de Justicia y Derechos Humanos.
      </p>

      <h2>9. Menores de edad</h2>
      <p>
        Si un jugador es menor de 14 años, debe inscribirlo su madre, padre o tutor. Al Toque Fútbol no está pensado para que menores creen cuentas de
        organizador.
      </p>

      <h2>10. Cambios</h2>
      <p>
        Si cambiamos esta política, actualizaremos la fecha de arriba y avisaremos en la aplicación si el cambio es importante. Consulta también los{" "}
        <Link href="/terminos">términos y condiciones</Link>.
      </p>
    </LegalPage>
  );
}
