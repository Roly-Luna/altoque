import "server-only";
import { NextResponse } from "next/server";
import { cookieOptions, createSessionToken, SESSION_COOKIE } from "./session";

interface SignedIn {
  id: string;
  session_version: number;
  created: boolean;
}

/** Destino tras entrar: la primera vez, a registrar dónde recibe los pagos. */
export const landing = (o: SignedIn) => (o.created ? "/panel/cobros?bienvenida=1" : "/panel");

export async function withSession(res: NextResponse, organizer: SignedIn, origin: string) {
  const { token, maxAge } = await createSessionToken(organizer.id, organizer.session_version);
  res.cookies.set(SESSION_COOKIE, token, cookieOptions(maxAge, origin));
  return res;
}
