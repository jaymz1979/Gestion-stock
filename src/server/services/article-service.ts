import Decimal from "decimal.js";
import { and, asc, eq, or, sql } from "drizzle-orm";
import {
  creerArticleSchema,
  echapperLike,
  modifierArticleSchema,
  type Article,
  type ArticleSelectionnable,
} from "@/domain/article";
import { estIdentifiantValide } from "@/domain/identifiant";
import { echec, succes, type Resultat } from "@/domain/resultat";
import { valider } from "@/domain/validation";
import type { Db } from "@/server/db/client";
import { traduireUnicite } from "@/server/db/erreurs";
import { article, mouvement } from "@/server/db/schema";

const RESULTATS_MAX = 100;
const introuvable = () => echec("INTROUVABLE", "Article introuvable");

/** Mapper persistance → domaine : l'UI ne voit jamais une ligne de base. */
const versArticle = (ligne: typeof article.$inferSelect): Article => ({
  id: ligne.id,
  reference: ligne.reference,
  designation: ligne.designation,
  categorie: ligne.categorie,
  unite: ligne.unite,
  quantiteTotale: ligne.quantiteTotale,
  archive: ligne.archive,
  version: ligne.version,
});

/** US-02 / RG-04 */
export async function creerArticle(db: Db, entree: unknown): Promise<Resultat<Article>> {
  const validation = valider(creerArticleSchema, entree);
  if (!validation.ok) return validation;
  const resultat = await traduireUnicite(
    () => db.insert(article).values(validation.valeur).returning(),
    "article_reference_unique_ci",
    { code: "REFERENCE_EXISTANTE", message: "Cette référence existe déjà" },
  );
  return resultat.ok ? succes(versArticle(resultat.valeur[0])) : resultat;
}

/**
 * US-02 / RG-05 : l'unité est verrouillée dès qu'un mouvement existe.
 * L'article est verrouillé pendant le contrôle, et la version lue à l'affichage
 * doit être la version courante (aucune modification concurrente écrasée).
 */
export async function modifierArticle(
  db: Db,
  id: unknown,
  entree: unknown,
): Promise<Resultat<Article>> {
  if (!estIdentifiantValide(id)) return introuvable();
  const validation = valider(modifierArticleSchema, entree);
  if (!validation.ok) return validation;
  const { version, ...modification } = validation.valeur;

  return db.transaction(async (tx) => {
    const [actuel] = await tx.select().from(article).where(eq(article.id, id)).for("update");
    if (!actuel) return introuvable();
    if (actuel.archive) {
      return echec("ARTICLE_ARCHIVE", "Un article archivé ne peut plus être modifié");
    }
    if (actuel.version !== version) {
      return echec(
        "CONFLIT_VERSION",
        "L'article a été modifié entre-temps : rechargez la page avant d'enregistrer",
      );
    }
    if (modification.unite !== actuel.unite && (await aDesMouvements(tx, id))) {
      return echec(
        "UNITE_VERROUILLEE",
        "L'unité ne peut plus être modifiée : l'article a déjà des mouvements",
      );
    }

    const [modifie] = await tx
      .update(article)
      .set({ ...modification, version: sql`${article.version} + 1` })
      .where(eq(article.id, id))
      .returning();
    return succes(versArticle(modifie));
  });
}

async function aDesMouvements(db: Pick<Db, "select">, articleId: string): Promise<boolean> {
  const [existant] = await db
    .select({ id: mouvement.id })
    .from(mouvement)
    .where(eq(mouvement.articleId, articleId))
    .limit(1);
  return existant !== undefined;
}

/** US-02 / RG-06 : archivage refusé tant que l'article a du stock. Idempotent. */
export async function archiverArticle(db: Db, id: unknown): Promise<Resultat<Article>> {
  if (!estIdentifiantValide(id)) return introuvable();
  return db.transaction(async (tx) => {
    const [actuel] = await tx.select().from(article).where(eq(article.id, id)).for("update");
    if (!actuel) return introuvable();
    if (actuel.archive) return succes(versArticle(actuel));
    if (new Decimal(actuel.quantiteTotale).gt(0)) {
      return echec("ARTICLE_NON_VIDE", "L'article a encore du stock");
    }
    const [modifie] = await tx
      .update(article)
      .set({ archive: true, version: sql`${article.version} + 1` })
      .where(eq(article.id, id))
      .returning();
    return succes(versArticle(modifie));
  });
}

export async function trouverArticle(db: Db, id: unknown): Promise<Article | undefined> {
  if (!estIdentifiantValide(id)) return undefined;
  const [trouve] = await db.select().from(article).where(eq(article.id, id));
  return trouve && versArticle(trouve);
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

  const lignes = await db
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
  return lignes.map(versArticle);
}

/**
 * Articles proposés à la saisie d'un mouvement : tous les articles actifs, sans limite
 * (contrairement à la recherche du catalogue), avec les seuls champs utiles.
 */
export async function listerArticlesSelectionnables(db: Db): Promise<ArticleSelectionnable[]> {
  return db
    .select({
      id: article.id,
      reference: article.reference,
      designation: article.designation,
      unite: article.unite,
    })
    .from(article)
    .where(eq(article.archive, false))
    .orderBy(asc(article.reference));
}
