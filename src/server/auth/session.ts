import { jwtVerify, SignJWT } from "jose";

export const NOM_COOKIE_SESSION = "session";

/** RG-35 : la session expire après 8 heures d'inactivité (renouvelée à chaque requête). */
export const DUREE_INACTIVITE_SECONDES = 8 * 60 * 60;

export type Session = { identifiant: string };

const cle = (secret: string) => new TextEncoder().encode(secret);

export async function creerJeton(session: Session, secret: string): Promise<string> {
  return new SignJWT({ sub: session.identifiant })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${DUREE_INACTIVITE_SECONDES}s`)
    .sign(cle(secret));
}

/** Renvoie la session si le jeton est authentique et non expiré, sinon `null`. */
export async function verifierJeton(
  jeton: string | undefined,
  secret: string,
): Promise<Session | null> {
  if (!jeton) return null;
  try {
    const { payload } = await jwtVerify(jeton, cle(secret), { algorithms: ["HS256"] });
    return typeof payload.sub === "string" ? { identifiant: payload.sub } : null;
  } catch {
    return null;
  }
}

export const optionsCookieSession = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
  maxAge: DUREE_INACTIVITE_SECONDES,
} as const;
