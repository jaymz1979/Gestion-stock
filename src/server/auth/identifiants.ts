import bcrypt from "bcryptjs";
import { timingSafeEqual } from "node:crypto";
import type { ConfigAuth } from "./config";
import { PAGE_ACCUEIL } from "./routes";

/** Comparaison en temps constant, pour ne pas révéler l'identifiant par la durée de réponse. */
function egaliteConstante(a: string, b: string): boolean {
  const ta = Buffer.from(a);
  const tb = Buffer.from(b);
  return ta.length === tb.length && timingSafeEqual(ta, tb);
}

/**
 * Vérifie l'identifiant et le mot de passe. Le hash est toujours calculé,
 * même si l'identifiant est faux, pour que les deux cas prennent le même temps.
 */
export async function verifierIdentifiants(
  identifiant: string,
  motDePasse: string,
  config: Pick<ConfigAuth, "identifiant" | "hashMotDePasse">,
): Promise<boolean> {
  const motDePasseOk = await bcrypt.compare(motDePasse, config.hashMotDePasse);
  const identifiantOk = egaliteConstante(
    identifiant.trim().toLowerCase(),
    config.identifiant.toLowerCase(),
  );
  return motDePasseOk && identifiantOk;
}

/** Destination après connexion : uniquement un chemin interne, jamais une URL externe. */
export function destinationSure(depuis: string | undefined | null): string {
  if (!depuis || !depuis.startsWith("/") || depuis.startsWith("//") || depuis.startsWith("/\\")) {
    return PAGE_ACCUEIL;
  }
  return depuis;
}
