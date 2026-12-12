import { randomUUID } from "node:crypto";
import type { Db } from "@/server/db/client";
import { article, lieu, mouvement, stock } from "@/server/db/schema";

/**
 * Insertion directe en base, en attendant le MouvementService (US-03).
 * À remplacer par des appels au service dès qu'il existe.
 */
export async function insererStock(db: Db, articleId: string, lieuId: string, quantite: string) {
  await db.insert(stock).values({ articleId, lieuId, quantite });
  await db.insert(mouvement).values({
    type: "ENTREE",
    articleId,
    lieuDestId: lieuId,
    quantite,
    prixUnitaire: "10",
    valeur: "10",
    idempotencyKey: randomUUID(),
  });
}

export async function unLieu(db: Db, nom = "Magasin") {
  const [cree] = await db.insert(lieu).values({ nom }).returning();
  return cree;
}

export async function unArticle(db: Db, reference = "MAR-500") {
  const [cree] = await db
    .insert(article)
    .values({ reference, designation: "Marteau 500 g", categorie: "OUTILLAGE", unite: "PIECE" })
    .returning();
  return cree;
}
