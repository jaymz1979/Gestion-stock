import { NextResponse, type NextRequest } from "next/server";
import { configAuth } from "@/server/auth/config";
import { PAGE_ACCUEIL, PAGE_CONNEXION } from "@/server/auth/routes";
import {
  creerJeton,
  NOM_COOKIE_SESSION,
  optionsCookieSession,
  verifierJeton,
} from "@/server/auth/session";

/**
 * Contrôle optimiste (cookie seul, sans base) : redirige vers la connexion
 * et renouvelle la session à chaque requête (RG-35, expiration après 8 h d'inactivité).
 * La protection effective reste exigerSession() dans les actions et les lectures.
 */
export async function proxy(requete: NextRequest) {
  const { secret } = configAuth();
  const chemin = requete.nextUrl.pathname;
  const session = await verifierJeton(requete.cookies.get(NOM_COOKIE_SESSION)?.value, secret);

  if (chemin === PAGE_CONNEXION) {
    return session
      ? NextResponse.redirect(new URL(PAGE_ACCUEIL, requete.nextUrl))
      : NextResponse.next();
  }

  if (!session) {
    const url = new URL(PAGE_CONNEXION, requete.nextUrl);
    url.searchParams.set("depuis", chemin + requete.nextUrl.search);
    return NextResponse.redirect(url);
  }

  const reponse = NextResponse.next();
  reponse.cookies.set(NOM_COOKIE_SESSION, await creerJeton(session, secret), optionsCookieSession);
  return reponse;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|ico)$).*)"],
};
