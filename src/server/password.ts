import "server-only";
import { AppError } from "./errors";
import { env, passwordConfigured } from "./env";

// Cuentas con correo y contraseña sobre la autenticación administrada de AWS Amplify (Better Auth).
// Amplify guarda la contraseña con hash y sal en nuestra base de datos y envía los correos de
// confirmación y de cambio de contraseña. Nuestra app nunca la guarda ni la registra en logs.
// Todo se llama desde el servidor: el navegador solo habla con /api/auth/*.

interface AuthReply {
  user?: { id: string; email: string; name?: string; emailVerified?: boolean };
}

async function call(path: string, origin: string, body: object): Promise<AuthReply> {
  if (!passwordConfigured()) {
    throw new AppError("INVALID_STATE", "El acceso con contraseña aún no está disponible. Entra con Google.");
  }
  const { BACKEND_URL, BACKEND_KEY } = env();
  let response: Response;
  try {
    response = await fetch(`${BACKEND_URL}/auth${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: BACKEND_KEY!, Origin: origin, "X-AmplifyGen3-Locale": "es" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
  } catch {
    throw new AppError("INTERNAL", "El servicio de cuentas no responde. Inténtalo en un momento.");
  }
  const reply = (await response.json().catch(() => null)) as (AuthReply & { code?: string; error?: { code?: string } }) | null;
  if (response.ok) return reply ?? {};
  throw toAppError(reply?.code ?? reply?.error?.code ?? "", response.status);
}

function toAppError(code: string, status: number): AppError {
  switch (code) {
    case "INVALID_EMAIL_OR_PASSWORD":
      return new AppError("UNAUTHENTICATED", "El correo o la contraseña no son correctos.");
    case "EMAIL_NOT_VERIFIED":
      return new AppError("EMAIL_NOT_VERIFIED", "Falta confirmar tu correo. Te enviamos un enlace nuevo: ábrelo y vuelve a entrar.");
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
    case "USER_ALREADY_EXISTS":
      return new AppError("CONFLICT", "Ya existe una cuenta con ese correo. Entra o cambia tu contraseña.");
    case "PASSWORD_TOO_SHORT":
    case "PASSWORD_TOO_LONG":
      return new AppError("VALIDATION_ERROR", "Usa una contraseña de 10 a 128 caracteres.", { password: "De 10 a 128 caracteres" });
    case "INVALID_TOKEN":
      return new AppError("INVALID_STATE", "El enlace ya se usó o venció. Pide uno nuevo.");
  }
  if (status === 429) return new AppError("RATE_LIMITED", "Demasiados intentos. Espera un minuto.");
  // Solo el código: nunca el cuerpo, que podría incluir el correo.
  console.error(JSON.stringify({ level: "error", message: "auth.password_failed", status, code }));
  return new AppError("INTERNAL", "No pudimos completar la operación. Inténtalo de nuevo.");
}

const afterVerify = (origin: string) => `${origin}/ingresar?aviso=confirmado`;

export async function signUp(origin: string, input: { name: string; email: string; password: string }) {
  await call("/sign-up/email", origin, { ...input, callbackURL: afterVerify(origin) });
}

export interface PasswordProfile {
  id: string;
  email: string;
  name: string;
}

export async function verifyPassword(origin: string, input: { email: string; password: string }): Promise<PasswordProfile> {
  const { user } = await call("/sign-in/email", origin, { ...input, callbackURL: afterVerify(origin) });
  if (!user?.id || !user.email) throw new AppError("INTERNAL", "No pudimos completar la operación. Inténtalo de nuevo.");
  // Doble seguro: sin correo confirmado no se entra ni se enlaza con una cuenta existente.
  if (user.emailVerified !== true) throw toAppError("EMAIL_NOT_VERIFIED", 403);
  const email = user.email.toLowerCase();
  return { id: user.id, email, name: user.name?.trim().slice(0, 80) || email.split("@")[0]! };
}

export async function resendVerification(origin: string, email: string) {
  await call("/send-verification-email", origin, { email, callbackURL: afterVerify(origin) });
}

/** `ref` viaja firmado en el enlace: permite cerrar las sesiones abiertas cuando se cambie la contraseña. */
export async function requestReset(origin: string, email: string, ref: string) {
  await call("/request-password-reset", origin, { email, redirectTo: `${origin}/restablecer?ref=${encodeURIComponent(ref)}` });
}

export async function resetPassword(origin: string, token: string, newPassword: string) {
  await call("/reset-password", origin, { token, newPassword });
}
