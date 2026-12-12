import Decimal from "decimal.js";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import {
  transfertSchema,
  type SaisieTransfert,
  type TransfertEnregistre,
} from "@/domain/mouvement";
import { lireDecimal, validerQuantite } from "@/domain/quantite";
import { echec, succes, type Resultat } from "@/domain/resultat";
import { valider } from "@/domain/validation";
import { coutMoyen, stockInsuffisant } from "@/domain/valorisation";
import type { Db } from "@/server/db/client";
import { article, lieu, mouvement, stock } from "@/server/db/schema";
import { executerIdempotent, valorisationDe, type LigneMouvement } from "./commun";
import { verrouillerArticle, verrouillerDeuxLieuxActifs, type Transaction } from "../verrous";

/**
 * US-05 : déplace une quantité d'un lieu vers un autre.
 * RG-15 : jamais plus que le stock du départ ; RG-16 : une seule transaction (tout ou rien) ;
 * RG-17 : quantité et valeur totales de l'article inchangées (la valorisation n'est pas touchée).
 */
export async function enregistrerTransfert(
  db: Db,
  transfert: unknown,
): Promise<Resultat<TransfertEnregistre>> {
  const validation = valider(transfertSchema, transfert);
  if (!validation.ok) return validation;
  const saisie = validation.valeur;

  return executerIdempotent({
    db,
    idempotencyKey: saisie.idempotencyKey,
    estMemeSaisie: (existant) => estMemeTransfert(existant, saisie),
    etatApres: (existant) => etatCourant(db, existant, saisie.lieuSourceId, saisie.lieuDestId),
    executer: () =>
      db.transaction(async (tx) => {
        const cible = await verrouillerArticle(tx, saisie.articleId);
        if (!cible.ok) return cible;
        const lieux = await verrouillerDeuxLieuxActifs(tx, saisie.lieuSourceId, saisie.lieuDestId);
        if (!lieux.ok) return lieux;
        const [depart, destination] = lieux.valeur;

        const quantite = validerQuantite(saisie.quantite, cible.valeur.unite);
        if (!quantite.ok) return quantite;

        const stocks = await verrouillerStocks(tx, cible.valeur.id, [
          saisie.lieuSourceId,
          saisie.lieuDestId,
        ]);
        const disponible = stocks.get(saisie.lieuSourceId) ?? new Decimal(0);
        if (quantite.valeur.gt(disponible)) {
          return echec("STOCK_INSUFFISANT", stockInsuffisant(disponible, " au départ"));
        }

        const stockDepart = disponible.minus(quantite.valeur);
        await tx
          .update(stock)
          .set({ quantite: stockDepart.toString() })
          .where(and(eq(stock.articleId, cible.valeur.id), eq(stock.lieuId, saisie.lieuSourceId)));
        const [arrivee] = await tx
          .insert(stock)
          .values({
            articleId: cible.valeur.id,
            lieuId: saisie.lieuDestId,
            quantite: quantite.valeur.toString(),
          })
          .onConflictDoUpdate({
            target: [stock.articleId, stock.lieuId],
            set: { quantite: sql`${stock.quantite} + ${quantite.valeur.toString()}` },
          })
          .returning({ quantite: stock.quantite });

        // Valeur informative (le transfert ne modifie pas la valorisation de l'article).
        const valorisation = valorisationDe(cible.valeur);
        const cmp = coutMoyen(valorisation);
        const [cree] = await tx
          .insert(mouvement)
          .values({
            type: "TRANSFERT",
            articleId: cible.valeur.id,
            lieuSourceId: saisie.lieuSourceId,
            lieuDestId: saisie.lieuDestId,
            quantite: quantite.valeur.toString(),
            prixUnitaire: cmp.toDecimalPlaces(4, Decimal.ROUND_HALF_UP).toString(),
            valeur: quantite.valeur.times(cmp).toDecimalPlaces(4, Decimal.ROUND_HALF_UP).toString(),
            commentaire: saisie.commentaire,
            idempotencyKey: saisie.idempotencyKey,
          })
          .returning({ id: mouvement.id });

        return succes({
          mouvementId: cree.id,
          unite: cible.valeur.unite,
          depart: { nom: depart.nom, stock: stockDepart.toString() },
          arrivee: { nom: destination.nom, stock: new Decimal(arrivee.quantite).toString() },
          quantiteTotale: valorisation.quantiteTotale.toString(),
        });
      }),
  });
}

/** Verrouille les lignes de stock existantes des lieux, par identifiant de lieu croissant (ADR-0002). */
async function verrouillerStocks(
  tx: Transaction,
  articleId: string,
  lieuIds: string[],
): Promise<Map<string, Decimal>> {
  const lignes = await tx
    .select({ lieuId: stock.lieuId, quantite: stock.quantite })
    .from(stock)
    .where(and(eq(stock.articleId, articleId), inArray(stock.lieuId, lieuIds)))
    .orderBy(asc(stock.lieuId))
    .for("update");
  return new Map(lignes.map((l) => [l.lieuId, new Decimal(l.quantite)]));
}

function estMemeTransfert(existant: LigneMouvement, saisie: SaisieTransfert): boolean {
  const quantite = lireDecimal(saisie.quantite);
  return (
    existant.type === "TRANSFERT" &&
    existant.articleId === saisie.articleId &&
    existant.lieuSourceId === saisie.lieuSourceId &&
    existant.lieuDestId === saisie.lieuDestId &&
    quantite !== undefined &&
    quantite.eq(existant.quantite)
  );
}

/**
 * État courant des deux lieux d'un transfert déjà enregistré (rejeu identique : les lieux
 * de la saisie sont ceux du mouvement, vérifiés par estMemeTransfert).
 */
async function etatCourant(
  db: Db,
  existant: LigneMouvement,
  departId: string,
  arriveeId: string,
): Promise<TransfertEnregistre> {
  const lieuIds = [departId, arriveeId];
  const [[a], noms, quantites] = await Promise.all([
    db.select().from(article).where(eq(article.id, existant.articleId)),
    db.select({ id: lieu.id, nom: lieu.nom }).from(lieu).where(inArray(lieu.id, lieuIds)),
    db
      .select({ lieuId: stock.lieuId, quantite: stock.quantite })
      .from(stock)
      .where(and(eq(stock.articleId, existant.articleId), inArray(stock.lieuId, lieuIds))),
  ]);
  const etat = (id: string) => ({
    nom: noms.find((n) => n.id === id)?.nom ?? "",
    stock: new Decimal(quantites.find((q) => q.lieuId === id)?.quantite ?? 0).toString(),
  });
  return {
    mouvementId: existant.id,
    unite: a.unite,
    depart: etat(lieuIds[0]),
    arrivee: etat(lieuIds[1]),
    quantiteTotale: new Decimal(a.quantiteTotale).toString(),
  };
}
