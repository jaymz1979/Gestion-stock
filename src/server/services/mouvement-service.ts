import Decimal from "decimal.js";
import { and, eq, sql } from "drizzle-orm";
import { entreeSchema, type EntreeEnregistree, type SaisieEntree } from "@/domain/mouvement";
import { lireDecimal, validerPrixUnitaire, validerQuantite } from "@/domain/quantite";
import { echec, succes, type Resultat } from "@/domain/resultat";
import { valider } from "@/domain/validation";
import { appliquerEntree, coutMoyen, type Valorisation } from "@/domain/valorisation";
import type { Db } from "@/server/db/client";
import { estViolationUnicite } from "@/server/db/erreurs";
import { article, lieu, mouvement, stock } from "@/server/db/schema";

type Transaction = Parameters<Parameters<Db["transaction"]>[0]>[0];

const valorisationDe = (ligne: typeof article.$inferSelect): Valorisation => ({
  quantiteTotale: new Decimal(ligne.quantiteTotale),
  valeurTotale: new Decimal(ligne.valeurTotale),
});

/**
 * US-03 : enregistre une réception de marchandise dans un lieu.
 *
 * Concurrence (ADR-0002) : verrous pris toujours dans le même ordre — article (FOR UPDATE),
 * puis lieu (FOR SHARE, incompatible avec sa désactivation), puis ligne de stock.
 * Idempotence : une même clé ne produit jamais deux mouvements ; le rejeu d'une saisie identique
 * renvoie l'état courant, une clé réutilisée avec une autre saisie est refusée (jamais de faux succès).
 */
export async function enregistrerEntree(
  db: Db,
  entree: unknown,
): Promise<Resultat<EntreeEnregistree>> {
  const validation = valider(entreeSchema, entree);
  if (!validation.ok) return validation;
  const saisie = validation.valeur;

  const deja = await rejouer(db, saisie);
  if (deja) return deja;

  try {
    return await db.transaction(async (tx) => {
      const [cible] = await tx
        .select()
        .from(article)
        .where(eq(article.id, saisie.articleId))
        .for("update");
      if (!cible) return echec("INTROUVABLE", "Article introuvable");
      if (cible.archive) return echec("ARTICLE_ARCHIVE", "Cet article est archivé");

      const [destination] = await tx
        .select()
        .from(lieu)
        .where(eq(lieu.id, saisie.lieuId))
        .for("share");
      if (!destination) return echec("INTROUVABLE", "Lieu introuvable");
      if (!destination.actif) return echec("LIEU_INACTIF", "Ce lieu est désactivé");

      const quantite = validerQuantite(saisie.quantite, cible.unite);
      if (!quantite.ok) return quantite;
      const prix = validerPrixUnitaire(saisie.prixUnitaire);
      if (!prix.ok) return prix;

      const nouvelle = appliquerEntree(valorisationDe(cible), quantite.valeur, prix.valeur);
      const stockLieu = await ajouterAuStock(tx, cible.id, destination.id, quantite.valeur);

      await tx
        .update(article)
        .set({
          quantiteTotale: nouvelle.quantiteTotale.toString(),
          valeurTotale: nouvelle.valeurTotale.toString(),
        })
        .where(eq(article.id, cible.id));

      const [cree] = await tx
        .insert(mouvement)
        .values({
          type: "ENTREE",
          articleId: cible.id,
          lieuDestId: destination.id,
          quantite: quantite.valeur.toString(),
          prixUnitaire: prix.valeur.toString(),
          valeur: quantite.valeur.times(prix.valeur).toString(),
          commentaire: saisie.commentaire,
          idempotencyKey: saisie.idempotencyKey,
        })
        .returning({ id: mouvement.id });

      return succes({
        mouvementId: cree.id,
        unite: cible.unite,
        stockLieu: stockLieu.toString(),
        quantiteTotale: nouvelle.quantiteTotale.toString(),
        coutMoyen: coutMoyen(nouvelle).toString(),
      });
    });
  } catch (erreur) {
    // Deux envois simultanés de la même saisie : le second voit la contrainte d'unicité.
    if (estViolationUnicite(erreur, "mouvement_idempotency_unique")) {
      const rejeu = await rejouer(db, saisie);
      if (rejeu) return rejeu;
    }
    throw erreur;
  }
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

/**
 * Rejeu d'une saisie déjà enregistrée (même clé d'idempotence) : renvoie l'état courant si la saisie
 * est identique, une erreur si la clé est réutilisée avec d'autres valeurs. `undefined` si clé inconnue.
 */
async function rejouer(
  db: Db,
  saisie: SaisieEntree,
): Promise<Resultat<EntreeEnregistree> | undefined> {
  const [ligne] = await db
    .select({
      mouvement,
      unite: article.unite,
      stockLieu: stock.quantite,
      quantiteTotale: article.quantiteTotale,
      valeurTotale: article.valeurTotale,
    })
    .from(mouvement)
    .innerJoin(article, eq(article.id, mouvement.articleId))
    .innerJoin(
      stock,
      and(eq(stock.articleId, mouvement.articleId), eq(stock.lieuId, mouvement.lieuDestId)),
    )
    .where(eq(mouvement.idempotencyKey, saisie.idempotencyKey));
  if (!ligne) return undefined;

  if (!estMemeSaisie(ligne.mouvement, saisie)) {
    return echec(
      "CONFLIT_IDEMPOTENCE",
      "Cette saisie a déjà été envoyée avec d'autres valeurs : rechargez la page",
    );
  }
  const valorisation = {
    quantiteTotale: new Decimal(ligne.quantiteTotale),
    valeurTotale: new Decimal(ligne.valeurTotale),
  };
  return succes({
    mouvementId: ligne.mouvement.id,
    unite: ligne.unite,
    stockLieu: new Decimal(ligne.stockLieu).toString(),
    quantiteTotale: valorisation.quantiteTotale.toString(),
    coutMoyen: coutMoyen(valorisation).toString(),
  });
}

function estMemeSaisie(existant: typeof mouvement.$inferSelect, saisie: SaisieEntree): boolean {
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
