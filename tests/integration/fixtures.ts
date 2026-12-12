import { randomUUID } from "node:crypto";
import type { Db } from "@/server/db/client";
import { article, lieu } from "@/server/db/schema";
import { enregistrerEntree } from "@/server/services/mouvements/entree";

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

/** Met du stock en place par le vrai service : stock et valorisation restent cohérents. */
export async function uneEntree(
  db: Db,
  articleId: string,
  lieuId: string,
  quantite: string,
  prixUnitaire = "10",
) {
  const resultat = await enregistrerEntree(db, {
    articleId,
    lieuId,
    quantite,
    prixUnitaire,
    idempotencyKey: randomUUID(),
  });
  if (!resultat.ok) throw new Error(`Jeu de données invalide : ${resultat.erreur.message}`);
  return resultat.valeur;
}
