import Decimal from "decimal.js";
import { and, asc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { identifiant } from "@/domain/identifiant";
import { succes, type Resultat } from "@/domain/resultat";
import { validerSeuil, type SeuilLieu } from "@/domain/seuil";
import { valider } from "@/domain/validation";
import type { Db } from "@/server/db/client";
import { lieu, stock } from "@/server/db/schema";
import { verrouillerArticle, verrouillerLieuxActifs } from "./verrous";

const definitionSeuilsSchema = z.object({
  articleId: identifiant("Article introuvable"),
  seuils: z
    .array(z.object({ lieuId: identifiant("Lieu invalide"), seuil: z.string().optional() }))
    .max(100),
});

/**
 * US-09 / RG-29 : définit (ou retire, saisie vide) le seuil d'un article dans chaque lieu indiqué.
 * Une seule transaction : tous les seuils sont enregistrés, ou aucun si l'un est invalide.
 * Verrous dans l'ordre de l'ADR-0002 (article, puis lieux) : pas de conflit avec un mouvement concurrent,
 * qui ne modifie que la quantité de la ligne de stock.
 */
export async function definirSeuils(db: Db, entree: unknown): Promise<Resultat<SeuilLieu[]>> {
  const validation = valider(definitionSeuilsSchema, entree);
  if (!validation.ok) return validation;
  const { articleId, seuils } = validation.valeur;

  const resultat = await db.transaction(async (tx) => {
    const cible = await verrouillerArticle(tx, articleId);
    if (!cible.ok) return cible;
    const lieux = await verrouillerLieuxActifs(
      tx,
      seuils.map((s) => s.lieuId),
    );
    if (!lieux.ok) return lieux;

    const valides: { lieuId: string; seuil: Decimal | null }[] = [];
    for (const s of seuils) {
      const seuil = validerSeuil(s.seuil, cible.valeur.unite);
      if (!seuil.ok) return seuil;
      valides.push({ lieuId: s.lieuId, seuil: seuil.valeur });
    }

    for (const { lieuId, seuil } of valides) {
      if (seuil === null) {
        await tx
          .update(stock)
          .set({ seuil: null })
          .where(and(eq(stock.articleId, articleId), eq(stock.lieuId, lieuId)));
      } else {
        // Un seuil peut viser un lieu sans stock : la ligne est créée à quantité nulle.
        await tx
          .insert(stock)
          .values({ articleId, lieuId, quantite: "0", seuil: seuil.toString() })
          .onConflictDoUpdate({
            target: [stock.articleId, stock.lieuId],
            set: { seuil: seuil.toString() },
          });
      }
    }
    return succes(undefined);
  });
  if (!resultat.ok) return resultat;
  return succes(await lireSeuils(db, articleId));
}

/** Seuil et stock de l'article dans chaque lieu actif (fiche article). */
export async function lireSeuils(db: Db, articleId: string): Promise<SeuilLieu[]> {
  const lignes = await db
    .select({
      lieuId: lieu.id,
      lieu: lieu.nom,
      stock: sql<string>`coalesce(${stock.quantite}, 0)`,
      seuil: stock.seuil,
    })
    .from(lieu)
    .leftJoin(stock, and(eq(stock.lieuId, lieu.id), eq(stock.articleId, articleId)))
    .where(eq(lieu.actif, true))
    .orderBy(asc(lieu.nom));
  return lignes.map((l) => ({
    lieuId: l.lieuId,
    lieu: l.lieu,
    stock: new Decimal(l.stock).toString(),
    seuil: l.seuil === null ? null : new Decimal(l.seuil).toString(),
  }));
}
