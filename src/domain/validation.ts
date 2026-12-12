import type { z } from "zod";
import { echec, succes, type Resultat } from "./resultat";

/** Valide une entrée avec Zod et renvoie le premier message d'erreur lisible. */
export function valider<S extends z.ZodType>(schema: S, entree: unknown): Resultat<z.output<S>> {
  const resultat = schema.safeParse(entree);
  if (resultat.success) return succes(resultat.data);
  return echec("VALIDATION", resultat.error.issues[0]?.message ?? "Saisie invalide");
}
