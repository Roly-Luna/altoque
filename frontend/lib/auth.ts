// Ayudantes de sesión para Server Components y layouts (solo servidor).
import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, validateSessionToken, type AuthUser } from "@backend/modules/auth/session.service";
import { findOrganizerContext, type OrganizerContext } from "@backend/modules/organizers/organizer.service";

/** Sesión actual (memoizada por solicitud). No renueva: eso ocurre en la API. */
export const getSession = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return validateSessionToken(token, { renew: false });
});

export async function getCurrentUser(): Promise<AuthUser | null> {
  return (await getSession())?.user ?? null;
}

export async function requireUser(next = "/"): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

export const getOrganizerContext = cache(async (userId: string) => findOrganizerContext(userId));

/** Para páginas del dashboard: exige sesión y organización. */
export async function requireOrganizer(next = "/dashboard"): Promise<{ user: AuthUser; org: OrganizerContext }> {
  const user = await requireUser(next);
  const org = await getOrganizerContext(user.id);
  if (!org) redirect("/dashboard/onboarding");
  return { user, org };
}

/** Normaliza el destino post-login para evitar redirecciones abiertas. */
export function safeNext(value: string | string[] | undefined, fallback = "/"): string {
  const next = Array.isArray(value) ? value[0] : value;
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}
