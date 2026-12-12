import Decimal from "decimal.js";
import { and, eq } from "drizzle-orm";
import { sortieSchema, type MouvementEnregistre, type SaisieSortie } from "@/domain/mouvement";
import { lireDecimal, validerQuantite } from "@/domain/quantite";
import { echec, succes, type Resultat } from "@/domain/resultat";
import { valider } from "@/domain/validation";
import { appliquerSortie, formaterQuantite } from "@/domain/valorisation";
import type { Db } from "@/server/db/client";
import { article, mouvement, stock } from "@/server/db/schema";
import {
  etatCourant,
  executerIdempotent,
  resultat,
  valorisationDe,
  verrouillerArticle,
  verrouillerLieuActif,
  type LigneMouvement,
  type Transaction,
} from "./commun";

/**
 * US-04 : enregistre une sortie (vente, casse, usage interne) depuis un lieu.
 * RG-12 : jamais plus que le stock du lieu ; RG-13 : valorisée au CMP, sans le modifier.
 */
export async function enregistrerSortie(
  db: Db,
  sortie: unknown,
): Promise<Resultat<MouvementEnregistre>> {
  const validation = valider(sortieSchema, sortie);
  if (!validation.ok) return validation;
  const saisie = validation.valeur;

  return executerIdempotent({
    db,
    idempotencyKey: saisie.idempotencyKey,
    estMemeSaisie: (existant) => estMemeSortie(existant, saisie),
    etatApres: (existant) => etatCourant(db, existant, saisie.lieuId),
    executer: () =>
      db.transaction(async (tx) => {
        const cible = await verrouillerArticle(tx, saisie.articleId);
        if (!cible.ok) return cible;
        const source = await verrouillerLieuActif(tx, saisie.lieuId);
        if (!source.ok) return source;

        const quantite = validerQuantite(saisie.quantite, cible.valeur.unite);
        if (!quantite.ok) return quantite;

        const disponible = await verrouillerStock(tx, cible.valeur.id, saisie.lieuId);
        if (quantite.valeur.gt(disponible)) {
          return echec("STOCK_INSUFFISANT", `Stock insuffisant : ${disponibles(disponible)}`);
        }

        const { apres, valeurSortie } = appliquerSortie(
          valorisationDe(cible.valeur),
          quantite.valeur,
        );
        const stockLieu = disponible.minus(quantite.valeur);

        await tx
          .update(stock)
          .set({ quantite: stockLieu.toString() })
          .where(and(eq(stock.articleId, cible.valeur.id), eq(stock.lieuId, saisie.lieuId)));
        await tx
          .update(article)
          .set({
            quantiteTotale: apres.quantiteTotale.toString(),
            valeurTotale: apres.valeurTotale.toString(),
          })
          .where(eq(article.id, cible.valeur.id));

        const cmp = valeurSortie.dividedBy(quantite.valeur);
        const [cree] = await tx
          .insert(mouvement)
          .values({
            type: "SORTIE",
            articleId: cible.valeur.id,
            lieuSourceId: saisie.lieuId,
            quantite: quantite.valeur.toString(),
            prixUnitaire: cmp.toDecimalPlaces(4, Decimal.ROUND_HALF_UP).toString(),
            valeur: valeurSortie.toString(),
            motif: saisie.motif,
            commentaire: saisie.commentaire,
            idempotencyKey: saisie.idempotencyKey,
          })
          .returning({ id: mouvement.id });

        return succes(
          resultat({
            mouvementId: cree.id,
            unite: cible.valeur.unite,
            stockLieu,
            valorisation: apres,
            valeur: valeurSortie,
          }),
        );
      }),
  });
}

/** Verrouille la ligne de stock (3e verrou, ADR-0002) et renvoie la quantité disponible (0 si absente). */
async function verrouillerStock(
  tx: Transaction,
  articleId: string,
  lieuId: string,
): Promise<Decimal> {
  const [ligne] = await tx
    .select({ quantite: stock.quantite })
    .from(stock)
    .where(and(eq(stock.articleId, articleId), eq(stock.lieuId, lieuId)))
    .for("update");
  return new Decimal(ligne?.quantite ?? 0);
}

/** « 2 disponibles », « 1 disponible », « 0 disponible » (accord français, pluriel à partir de 2). */
const disponibles = (quantite: Decimal) =>
  `${formaterQuantite(quantite)} ${quantite.gte(2) ? "disponibles" : "disponible"}`;

function estMemeSortie(existant: LigneMouvement, saisie: SaisieSortie): boolean {
  const quantite = lireDecimal(saisie.quantite);
  return (
    existant.type === "SORTIE" &&
    existant.articleId === saisie.articleId &&
    existant.lieuSourceId === saisie.lieuId &&
    existant.motif === saisie.motif &&
    quantite !== undefined &&
    quantite.eq(existant.quantite)
  );
}
