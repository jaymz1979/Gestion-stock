import Decimal from "decimal.js";
import { and, asc, count, eq, isNotNull, lte } from "drizzle-orm";
import { quantiteManquante, type Alerte } from "@/domain/seuil";
import type { Db } from "@/server/db/client";
import { article, lieu, stock } from "@/server/db/schema";

/**
 * RG-30 : en alerte quand le stock d'un lieu est inférieur ou égal à son seuil.
 * Seuls les articles actifs dans les lieux actifs comptent. Condition unique, partagée
 * par la liste et le compteur, pour qu'ils ne puissent jamais diverger.
 */
const EN_ALERTE = and(
  isNotNull(stock.seuil),
  lte(stock.quantite, stock.seuil),
  eq(article.archive, false),
  eq(lieu.actif, true),
);

/**
 * RG-31 : liste « À réapprovisionner », triée par lieu puis par référence.
 * `limite` borne la lecture (aperçu du tableau de bord) ; le total reste donné par `compterAlertes`.
 */
export async function listerAlertes(
  db: Db,
  { limite }: { limite?: number } = {},
): Promise<Alerte[]> {
  const requete = db
    .select({
      articleId: article.id,
      reference: article.reference,
      designation: article.designation,
      unite: article.unite,
      lieuId: lieu.id,
      lieu: lieu.nom,
      stock: stock.quantite,
      seuil: stock.seuil,
    })
    .from(stock)
    .innerJoin(article, eq(article.id, stock.articleId))
    .innerJoin(lieu, eq(lieu.id, stock.lieuId))
    .where(EN_ALERTE)
    .orderBy(asc(lieu.nom), asc(article.reference))
    .$dynamic();
  const lignes = await (limite === undefined ? requete : requete.limit(limite));

  return lignes.map((l) => {
    const quantite = new Decimal(l.stock);
    const seuil = new Decimal(l.seuil ?? 0);
    return {
      ...l,
      stock: quantite.toString(),
      seuil: seuil.toString(),
      manquant: quantiteManquante(quantite, seuil).toString(),
    };
  });
}

/** RG-32 : nombre d'alertes en cours (tableau de bord et menu). */
export async function compterAlertes(db: Db): Promise<number> {
  const [{ total }] = await db
    .select({ total: count() })
    .from(stock)
    .innerJoin(article, eq(article.id, stock.articleId))
    .innerJoin(lieu, eq(lieu.id, stock.lieuId))
    .where(EN_ALERTE);
  return total;
}
