import Decimal from "decimal.js";
import { eq, sql } from "drizzle-orm";
import { entreeSchema, type MouvementEnregistre, type SaisieEntree } from "@/domain/mouvement";
import { lireDecimal, validerPrixUnitaire, validerQuantite } from "@/domain/quantite";
import { succes, type Resultat } from "@/domain/resultat";
import { valider } from "@/domain/validation";
import { appliquerEntree } from "@/domain/valorisation";
import type { Db } from "@/server/db/client";
import { article, mouvement, stock } from "@/server/db/schema";
import {
  etatCourant,
  executerIdempotent,
  resultat,
  valorisationDe,
  type LigneMouvement,
} from "./commun";
import { verrouillerArticle, verrouillerLieuActif, type Transaction } from "../verrous";

/** US-03 : enregistre une réception de marchandise dans un lieu (valorisée au prix d'achat). */
export async function enregistrerEntree(
  db: Db,
  entree: unknown,
): Promise<Resultat<MouvementEnregistre>> {
  const validation = valider(entreeSchema, entree);
  if (!validation.ok) return validation;
  const saisie = validation.valeur;

  return executerIdempotent({
    db,
    idempotencyKey: saisie.idempotencyKey,
    estMemeSaisie: (existant) => estMemeEntree(existant, saisie),
    etatApres: (existant) => etatCourant(db, existant, saisie.lieuId),
    executer: () =>
      db.transaction(async (tx) => {
        const cible = await verrouillerArticle(tx, saisie.articleId);
        if (!cible.ok) return cible;
        const destination = await verrouillerLieuActif(tx, saisie.lieuId);
        if (!destination.ok) return destination;

        const quantite = validerQuantite(saisie.quantite, cible.valeur.unite);
        if (!quantite.ok) return quantite;
        const prix = validerPrixUnitaire(saisie.prixUnitaire);
        if (!prix.ok) return prix;

        const valeur = quantite.valeur.times(prix.valeur);
        const nouvelle = appliquerEntree(
          valorisationDe(cible.valeur),
          quantite.valeur,
          prix.valeur,
        );
        const stockLieu = await ajouterAuStock(tx, cible.valeur.id, saisie.lieuId, quantite.valeur);

        await tx
          .update(article)
          .set({
            quantiteTotale: nouvelle.quantiteTotale.toString(),
            valeurTotale: nouvelle.valeurTotale.toString(),
          })
          .where(eq(article.id, cible.valeur.id));

        const [cree] = await tx
          .insert(mouvement)
          .values({
            type: "ENTREE",
            articleId: cible.valeur.id,
            lieuDestId: saisie.lieuId,
            quantite: quantite.valeur.toString(),
            prixUnitaire: prix.valeur.toString(),
            valeur: valeur.toString(),
            commentaire: saisie.commentaire,
            idempotencyKey: saisie.idempotencyKey,
          })
          .returning({ id: mouvement.id });

        return succes(
          resultat({
            mouvementId: cree.id,
            unite: cible.valeur.unite,
            stockLieu,
            valorisation: nouvelle,
            valeur,
          }),
        );
      }),
  });
}

/** Ajoute la quantité au stock du lieu (création de la ligne si besoin) et renvoie le nouveau stock. */
async function ajouterAuStock(
  tx: Transaction,
  articleId: string,
  lieuId: string,
  quantite: Decimal,
): Promise<Decimal> {
  const [ligne] = await tx
    .insert(stock)
    .values({ articleId, lieuId, quantite: quantite.toString() })
    .onConflictDoUpdate({
      target: [stock.articleId, stock.lieuId],
      set: { quantite: sql`${stock.quantite} + ${quantite.toString()}` },
    })
    .returning({ quantite: stock.quantite });
  return new Decimal(ligne.quantite);
}

function estMemeEntree(existant: LigneMouvement, saisie: SaisieEntree): boolean {
  const quantite = lireDecimal(saisie.quantite);
  const prix = lireDecimal(saisie.prixUnitaire);
  return (
    existant.type === "ENTREE" &&
    existant.articleId === saisie.articleId &&
    existant.lieuDestId === saisie.lieuId &&
    quantite !== undefined &&
    quantite.eq(existant.quantite) &&
    prix !== undefined &&
    prix.eq(existant.prixUnitaire)
  );
}
