import { eq } from "drizzle-orm";
import { echec, succes, type Resultat } from "@/domain/resultat";
import type { Db } from "@/server/db/client";
import { article, lieu } from "@/server/db/schema";

export type Transaction = Parameters<Parameters<Db["transaction"]>[0]>[0];
export type LigneArticle = typeof article.$inferSelect;
type LigneLieu = typeof lieu.$inferSelect;

/**
 * Verrous (ADR-0002), toujours pris dans cet ordre par tous les cas d'usage pour éviter
 * les interblocages : 1) article FOR UPDATE, 2) lieu(x) FOR SHARE, 3) ligne(s) de stock.
 */
export async function verrouillerArticle(
  tx: Transaction,
  articleId: string,
): Promise<Resultat<LigneArticle>> {
  const [cible] = await tx.select().from(article).where(eq(article.id, articleId)).for("update");
  if (!cible) return echec("INTROUVABLE", "Article introuvable");
  if (cible.archive) return echec("ARTICLE_ARCHIVE", "Cet article est archivé");
  return succes(cible);
}

/** FOR SHARE : bloque une désactivation concurrente du lieu (RG-02 / RG-03). */
export async function verrouillerLieuActif(
  tx: Transaction,
  lieuId: string,
): Promise<Resultat<LigneLieu>> {
  const [cible] = await tx.select().from(lieu).where(eq(lieu.id, lieuId)).for("share");
  if (!cible) return echec("INTROUVABLE", "Lieu introuvable");
  if (!cible.actif) return echec("LIEU_INACTIF", "Ce lieu est désactivé");
  return succes(cible);
}

/**
 * Verrouille deux lieux actifs, toujours par identifiant croissant (ordre global fixe, pour
 * qu'aucun couple de transactions ne puisse s'attendre mutuellement), et les rend dans l'ordre demandé.
 */
export async function verrouillerDeuxLieuxActifs(
  tx: Transaction,
  premierId: string,
  secondId: string,
): Promise<Resultat<[LigneLieu, LigneLieu]>> {
  const [plusPetit, plusGrand] = [premierId, secondId].sort();
  const a = await verrouillerLieuActif(tx, plusPetit);
  if (!a.ok) return a;
  const b = await verrouillerLieuActif(tx, plusGrand);
  if (!b.ok) return b;
  return succes(premierId === plusPetit ? [a.valeur, b.valeur] : [b.valeur, a.valeur]);
}

/** Verrouille des lieux actifs par identifiant croissant (ordre global fixe) ; rendus dans cet ordre. */
export async function verrouillerLieuxActifs(
  tx: Transaction,
  lieuIds: string[],
): Promise<Resultat<LigneLieu[]>> {
  const verrouilles: LigneLieu[] = [];
  for (const id of [...new Set(lieuIds)].sort()) {
    const r = await verrouillerLieuActif(tx, id);
    if (!r.ok) return r;
    verrouilles.push(r.valeur);
  }
  return succes(verrouilles);
}
