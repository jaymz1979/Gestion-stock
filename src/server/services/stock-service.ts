import Decimal from "decimal.js";
import { and, asc, count, desc, eq, gt, inArray, sql, sum } from "drizzle-orm";
import type { Categorie } from "@/domain/article";
import {
  TAILLE_PAGE_STOCK,
  type FiltresStock,
  type LigneStock,
  type PageStock,
  type SyntheseStock,
  type TriStock,
} from "@/domain/stock";
import { coutMoyen } from "@/domain/valorisation";
import type { Db } from "@/server/db/client";
import { article, lieu, stock } from "@/server/db/schema";
import { correspondATexte } from "./criteres-article";

/**
 * Service de lecture (US-07) : ne modifie rien. Une page = 3 requêtes, quel que soit
 * le nombre d'articles affichés (comptage, articles de la page, stocks de ces articles).
 */

const ORDRE: Record<TriStock, ReturnType<typeof asc>[]> = {
  reference: [asc(article.reference)],
  valeur: [desc(article.valeurTotale), asc(article.reference)],
  quantite: [desc(article.quantiteTotale), asc(article.reference)],
};

/** RG-23 / RG-25 / RG-26 : vue Stock filtrée, triée et paginée. */
export async function consulterStock(db: Db, filtres: FiltresStock): Promise<PageStock> {
  const condition = and(
    filtres.inclureArchives ? undefined : eq(article.archive, false),
    filtres.categorie ? eq(article.categorie, filtres.categorie) : undefined,
    correspondATexte(filtres.texte),
    filtres.lieuId ? aDuStockDans(filtres.lieuId) : undefined,
  );

  const [{ total }] = await db.select({ total: count() }).from(article).where(condition);
  const nombrePages = Math.max(1, Math.ceil(total / TAILLE_PAGE_STOCK));
  const page = Math.min(filtres.page, nombrePages);

  const articles = await db
    .select()
    .from(article)
    .where(condition)
    .orderBy(...ORDRE[filtres.tri])
    .limit(TAILLE_PAGE_STOCK)
    .offset((page - 1) * TAILLE_PAGE_STOCK);

  const stocks = articles.length
    ? await db
        .select()
        .from(stock)
        .where(
          and(
            inArray(
              stock.articleId,
              articles.map((a) => a.id),
            ),
            gt(stock.quantite, "0"),
          ),
        )
    : [];

  const lignes = articles.map((a): LigneStock => {
    const valorisation = {
      quantiteTotale: new Decimal(a.quantiteTotale),
      valeurTotale: new Decimal(a.valeurTotale),
    };
    return {
      articleId: a.id,
      reference: a.reference,
      designation: a.designation,
      categorie: a.categorie,
      unite: a.unite,
      archive: a.archive,
      quantiteParLieu: Object.fromEntries(
        stocks
          .filter((s) => s.articleId === a.id)
          .map((s) => [s.lieuId, new Decimal(s.quantite).toString()]),
      ),
      quantiteTotale: valorisation.quantiteTotale.toString(),
      coutMoyen: coutMoyen(valorisation).toString(),
      valeur: valorisation.valeurTotale.toString(),
    };
  });

  return { lignes, total, page, nombrePages };
}

/** Filtre par lieu (RG-25) : l'article a une quantité strictement positive dans ce lieu. */
const aDuStockDans = (lieuId: string) =>
  sql`exists (select 1 from ${stock} where ${stock.articleId} = ${article.id}
      and ${stock.lieuId} = ${lieuId} and ${stock.quantite} > 0)`;

/**
 * RG-24 : valeur totale, par lieu et par catégorie.
 * La valeur d'un lieu est sa quantité × le CMP de l'article (CMP commun à tous les lieux, H3) ;
 * les calculs sont faits en décimal exact par PostgreSQL, l'arrondi n'intervient qu'à l'affichage.
 */
export async function syntheseStock(db: Db): Promise<SyntheseStock> {
  const valeurDansLieu = sql<string>`coalesce(sum(
    ${stock.quantite} * ${article.valeurTotale} / nullif(${article.quantiteTotale}, 0)
  ), 0)`;

  const [lieux, categories, [{ totale }], [{ nombreArticles }]] = await Promise.all([
    db
      .select({ lieuId: lieu.id, nom: lieu.nom, valeur: valeurDansLieu })
      .from(lieu)
      .leftJoin(stock, eq(stock.lieuId, lieu.id))
      .leftJoin(article, eq(article.id, stock.articleId))
      .where(eq(lieu.actif, true))
      .groupBy(lieu.id, lieu.nom)
      .orderBy(asc(lieu.nom)),
    db
      .select({ categorie: article.categorie, valeur: sum(article.valeurTotale) })
      .from(article)
      .groupBy(article.categorie)
      .orderBy(asc(article.categorie)),
    db.select({ totale: sum(article.valeurTotale) }).from(article),
    db.select({ nombreArticles: count() }).from(article).where(eq(article.archive, false)),
  ]);

  return {
    valeurTotale: new Decimal(totale ?? 0).toString(),
    nombreArticles,
    parLieu: lieux.map((l) => ({ ...l, valeur: new Decimal(l.valeur).toString() })),
    parCategorie: categories.map((c) => ({
      categorie: c.categorie as Categorie,
      valeur: new Decimal(c.valeur ?? 0).toString(),
    })),
  };
}
