import { or, sql, type SQL } from "drizzle-orm";
import { echapperLike } from "@/domain/article";
import { article } from "@/server/db/schema";

/**
 * RG-07 : condition « référence ou désignation contient le texte », sans casse ni accents.
 * Partagée par la recherche du catalogue et la vue Stock. `undefined` si aucun texte.
 */
export function correspondATexte(texte: string | undefined): SQL | undefined {
  const saisie = texte?.trim();
  if (!saisie) return undefined;
  const motif = `%${echapperLike(saisie)}%`;
  const contient = (colonne: typeof article.reference | typeof article.designation) =>
    sql`unaccent(${colonne}) ilike unaccent(${motif})`;
  return or(contient(article.reference), contient(article.designation));
}
