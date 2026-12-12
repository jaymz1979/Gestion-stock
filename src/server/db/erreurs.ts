import { succes, type ErreurMetier, type Resultat } from "@/domain/resultat";

/** Code PostgreSQL d'une violation de contrainte d'unicité. */
const VIOLATION_UNICITE = "23505";

/** Drizzle encapsule l'erreur du driver : on cherche le code dans la chaîne des causes. */
export function estViolationUnicite(erreur: unknown, contrainte: string): boolean {
  let courant: unknown = erreur;
  while (courant && typeof courant === "object") {
    const e = courant as { code?: string; constraint?: string; cause?: unknown };
    if (e.code === VIOLATION_UNICITE) return e.constraint === contrainte;
    courant = e.cause;
  }
  return false;
}

/**
 * Exécute une écriture et traduit la violation d'une contrainte d'unicité donnée en erreur métier.
 * Toute autre erreur est propagée.
 */
export async function traduireUnicite<T>(
  ecriture: () => Promise<T>,
  contrainte: string,
  erreur: ErreurMetier,
): Promise<Resultat<T>> {
  try {
    return succes(await ecriture());
  } catch (e) {
    if (estViolationUnicite(e, contrainte)) return { ok: false, erreur };
    throw e;
  }
}
