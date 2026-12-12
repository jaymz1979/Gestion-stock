import { succes, type ErreurMetier, type Resultat } from "@/domain/resultat";

/** Code PostgreSQL d'une violation de contrainte d'unicité. */
const VIOLATION_UNICITE = "23505";

type ErreurPostgres = { code: string; constraint?: string };

/** Drizzle encapsule l'erreur du driver : on la cherche dans la chaîne des causes. */
function trouverErreurPostgres(erreur: unknown): ErreurPostgres | undefined {
  let courant: unknown = erreur;
  while (courant && typeof courant === "object") {
    const e = courant as { code?: unknown; constraint?: string; cause?: unknown };
    if (typeof e.code === "string" && /^[0-9A-Z]{5}$/.test(e.code)) {
      return { code: e.code, constraint: e.constraint };
    }
    courant = e.cause;
  }
  return undefined;
}

/** Code SQLSTATE PostgreSQL d'une erreur (ex. 23505), s'il y en a un. */
export const codePostgres = (erreur: unknown): string | undefined =>
  trouverErreurPostgres(erreur)?.code;

export function estViolationUnicite(erreur: unknown, contrainte: string): boolean {
  const pg = trouverErreurPostgres(erreur);
  return pg?.code === VIOLATION_UNICITE && pg.constraint === contrainte;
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
