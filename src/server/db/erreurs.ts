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
