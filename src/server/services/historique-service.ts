import Decimal from "decimal.js";
import { and, count, desc, eq, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import {
  FUSEAU_HORAIRE,
  TAILLE_PAGE_HISTORIQUE,
  type FiltresHistorique,
  type PageHistorique,
} from "@/domain/historique";
import type { Db } from "@/server/db/client";
import { article, lieu, mouvement } from "@/server/db/schema";

const source = alias(lieu, "lieu_source");
const destination = alias(lieu, "lieu_dest");
const annulation = alias(mouvement, "annulation");

/**
 * Début d'une journée à l'heure du commerce, en instant absolu. Les jours saisis sont convertis
 * en bornes une seule fois : la comparaison porte sur la colonne brute, donc l'index est utilisé
 * (mesuré : 0,5 ms au lieu de 52 ms sur 300 000 mouvements).
 */
const debutDuJour = (jour: string, decalageJours = 0) =>
  sql`((${jour}::date + ${decalageJours}::int)::timestamp at time zone ${FUSEAU_HORAIRE})`;

/**
 * US-08 : historique des mouvements (service de lecture). RG-28 : du plus récent au plus ancien,
 * filtrable par période, article, lieu (départ ou arrivée) et type. 2 requêtes par page.
 */
export async function consulterHistorique(
  db: Db,
  filtres: FiltresHistorique,
): Promise<PageHistorique> {
  const condition = and(
    filtres.du ? sql`${mouvement.creeLe} >= ${debutDuJour(filtres.du)}` : undefined,
    filtres.au ? sql`${mouvement.creeLe} < ${debutDuJour(filtres.au, 1)}` : undefined,
    filtres.mouvementId
      ? or(
          eq(mouvement.id, filtres.mouvementId),
          eq(mouvement.annuleMouvementId, filtres.mouvementId),
        )
      : undefined,
    filtres.articleId ? eq(mouvement.articleId, filtres.articleId) : undefined,
    filtres.lieuId
      ? or(eq(mouvement.lieuSourceId, filtres.lieuId), eq(mouvement.lieuDestId, filtres.lieuId))
      : undefined,
    filtres.type ? eq(mouvement.type, filtres.type) : undefined,
  );

  const [{ total }] = await db.select({ total: count() }).from(mouvement).where(condition);
  const nombrePages = Math.max(1, Math.ceil(total / TAILLE_PAGE_HISTORIQUE));
  const page = Math.min(filtres.page, nombrePages);

  const lignes = await db
    .select({
      id: mouvement.id,
      creeLe: mouvement.creeLe,
      type: mouvement.type,
      articleId: article.id,
      reference: article.reference,
      designation: article.designation,
      unite: article.unite,
      lieuSource: source.nom,
      lieuDest: destination.nom,
      quantite: mouvement.quantite,
      valeur: mouvement.valeur,
      motif: mouvement.motif,
      commentaire: mouvement.commentaire,
      statut: mouvement.statut,
      annuleMouvementId: mouvement.annuleMouvementId,
      annulePar: annulation.id,
    })
    .from(mouvement)
    .innerJoin(article, eq(article.id, mouvement.articleId))
    .leftJoin(source, eq(source.id, mouvement.lieuSourceId))
    .leftJoin(destination, eq(destination.id, mouvement.lieuDestId))
    .leftJoin(annulation, eq(annulation.annuleMouvementId, mouvement.id))
    .where(condition)
    .orderBy(desc(mouvement.creeLe), desc(mouvement.id))
    .limit(TAILLE_PAGE_HISTORIQUE)
    .offset((page - 1) * TAILLE_PAGE_HISTORIQUE);

  return {
    lignes: lignes.map((l) => ({
      ...l,
      creeLe: l.creeLe.toISOString(),
      quantite: new Decimal(l.quantite).toString(),
      valeur: new Decimal(l.valeur).toString(),
    })),
    total,
    page,
    nombrePages,
  };
}
