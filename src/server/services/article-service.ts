import Decimal from "decimal.js";
import { and, asc, eq, or, sql } from "drizzle-orm";
import { creerArticleSchema, echapperLike, modifierArticleSchema } from "@/domain/article";
import { echec, succes, type Resultat } from "@/domain/resultat";
import { valider } from "@/domain/validation";
import type { Db } from "@/server/db/client";
import { estViolationUnicite } from "@/server/db/erreurs";
import { article, mouvement } from "@/server/db/schema";

export type Article = typeof article.$inferSelect;

const RESULTATS_MAX = 100;

/** US-02 / RG-04 */
export async function creerArticle(db: Db, entree: unknown): Promise<Resultat<Article>> {
  const validation = valider(creerArticleSchema, entree);
  if (!validation.ok) return validation;
  try {
    const [cree] = await db.insert(article).values(validation.valeur).returning();
    return succes(cree);
  } catch (erreur) {
    if (estViolationUnicite(erreur, "article_reference_unique_ci")) {
      return echec("REFERENCE_EXISTANTE", "Cette référence existe déjà");
    }
    throw erreur;
  }
}

/**
 * US-02 / RG-05 : l'unité est verrouillée dès qu'un mouvement existe.
 * L'article est verrouillé pour qu'aucun mouvement ne soit créé pendant le contrôle.
 */
export async function modifierArticle(
  db: Db,
  id: string,
  entree: unknown,
): Promise<Resultat<Article>> {
  const validation = valider(modifierArticleSchema, entree);
  if (!validation.ok) return validation;
  const modification = validation.valeur;

  return db.transaction(async (tx) => {
    const [actuel] = await tx.select().from(article).where(eq(article.id, id)).for("update");
    if (!actuel) return echec("INTROUVABLE", "Article introuvable");
    if (actuel.archive)
      return echec("ARTICLE_ARCHIVE", "Un article archivé ne peut plus être modifié");

    if (modification.unite !== actuel.unite) {
      const [dejaMouvemente] = await tx
        .select({ id: mouvement.id })
        .from(mouvement)
        .where(eq(mouvement.articleId, id))
        .limit(1);
      if (dejaMouvemente) {
        return echec(
          "UNITE_VERROUILLEE",
          "L'unité ne peut plus être modifiée : l'article a déjà des mouvements",
        );
      }
    }

    const [modifie] = await tx
      .update(article)
      .set({ ...modification, version: sql`${article.version} + 1` })
      .where(eq(article.id, id))
      .returning();
    return succes(modifie);
  });
}

/** US-02 / RG-06 : archivage refusé tant que l'article a du stock. */
export async function archiverArticle(db: Db, id: string): Promise<Resultat<Article>> {
  return db.transaction(async (tx) => {
    const [actuel] = await tx.select().from(article).where(eq(article.id, id)).for("update");
    if (!actuel) return echec("INTROUVABLE", "Article introuvable");
    if (actuel.archive) return succes(actuel);
    if (new Decimal(actuel.quantiteTotale).gt(0)) {
      return echec("ARTICLE_NON_VIDE", "L'article a encore du stock");
    }
    const [modifie] = await tx
      .update(article)
      .set({ archive: true, version: sql`${article.version} + 1` })
      .where(eq(article.id, id))
      .returning();
    return succes(modifie);
  });
}

export async function trouverArticle(db: Db, id: string): Promise<Article | undefined> {
  const [trouve] = await db.select().from(article).where(eq(article.id, id));
  return trouve;
}

/** US-02 / RG-07 : recherche sur la référence et la désignation, sans casse ni accents. */
export async function rechercherArticles(
  db: Db,
  options: { texte?: string; inclureArchives?: boolean } = {},
): Promise<Article[]> {
  const texte = options.texte?.trim();
  const motif = texte ? `%${echapperLike(texte)}%` : undefined;
  const correspond = (colonne: typeof article.reference | typeof article.designation) =>
    sql`unaccent(${colonne}) ilike unaccent(${motif})`;

  return db
    .select()
    .from(article)
    .where(
      and(
        options.inclureArchives ? undefined : eq(article.archive, false),
        motif ? or(correspond(article.reference), correspond(article.designation)) : undefined,
      ),
    )
    .orderBy(asc(article.reference))
    .limit(RESULTATS_MAX);
}
