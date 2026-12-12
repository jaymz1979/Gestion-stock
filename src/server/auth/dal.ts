import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { lireConfigAuth } from "./config";
import {
  creerJeton,
  NOM_COOKIE_SESSION,
  optionsCookieSession,
  verifierJeton,
  type Session,
} from "./session";

/** Session courante, mémorisée pendant un rendu. */
export const lireSession = cache(async (): Promise<Session | null> => {
  const jeton = (await cookies()).get(NOM_COOKIE_SESSION)?.value;
  return verifierJeton(jeton, lireConfigAuth().secret);
});

/**
 * À appeler en tête de chaque Server Action et de chaque lecture de données.
 * Le proxy ne fait qu'un contrôle optimiste : la vraie protection est ici.
 */
export async function exigerSession(): Promise<Session> {
  const session = await lireSession();
  if (!session) redirect("/connexion");
  return session;
}

export async function ouvrirSession(session: Session): Promise<void> {
  const jeton = await creerJeton(session, lireConfigAuth().secret);
  (await cookies()).set(NOM_COOKIE_SESSION, jeton, optionsCookieSession);
}

export async function fermerSession(): Promise<void> {
  (await cookies()).delete(NOM_COOKIE_SESSION);
}
