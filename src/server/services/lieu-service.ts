import { and, asc, eq, gt, sql } from "drizzle-orm";
import { creerLieuSchema, nomLieuSchema } from "@/domain/lieu";
import { echec, succes, type Resultat } from "@/domain/resultat";
import { valider } from "@/domain/validation";
import type { Db } from "@/server/db/client";
import { estViolationUnicite } from "@/server/db/erreurs";
import { lieu, stock } from "@/server/db/schema";

export type Lieu = typeof lieu.$inferSelect;

const MESSAGE_LIEU_EXISTANT = "Ce lieu existe déjà";

/** US-01 / RG-01 */
export async function creerLieu(db: Db, entree: unknown): Promise<Resultat<Lieu>> {
  const validation = valider(creerLieuSchema, entree);
  if (!validation.ok) return validation;
  try {
    const [cree] = await db.insert(lieu).values({ nom: validation.valeur.nom }).returning();
    return succes(cree);
  } catch (erreur) {
    if (estViolationUnicite(erreur, "lieu_nom_unique_ci")) {
      return echec("LIEU_EXISTANT", MESSAGE_LIEU_EXISTANT);
    }
    throw erreur;
  }
}

/** US-01 / RG-01 */
export async function renommerLieu(db: Db, id: string, nom: unknown): Promise<Resultat<Lieu>> {
  const validation = valider(nomLieuSchema, nom);
  if (!validation.ok) return validation;
  try {
    const [modifie] = await db
      .update(lieu)
      .set({ nom: validation.valeur })
      .where(eq(lieu.id, id))
      .returning();
    return modifie ? succes(modifie) : echec("INTROUVABLE", "Lieu introuvable");
  } catch (erreur) {
    if (estViolationUnicite(erreur, "lieu_nom_unique_ci")) {
      return echec("LIEU_EXISTANT", MESSAGE_LIEU_EXISTANT);
    }
    throw erreur;
  }
}

/**
 * US-01 / RG-02 : désactivation refusée tant que le lieu contient du stock.
 * Le lieu est verrouillé pour qu'aucun mouvement concurrent ne l'alimente pendant le contrôle.
 */
export async function desactiverLieu(db: Db, id: string): Promise<Resultat<Lieu>> {
  return db.transaction(async (tx) => {
    const [cible] = await tx.select().from(lieu).where(eq(lieu.id, id)).for("update");
    if (!cible) return echec("INTROUVABLE", "Lieu introuvable");

    const [avecStock] = await tx
      .select({ existe: sql<number>`1` })
      .from(stock)
      .where(and(eq(stock.lieuId, id), gt(stock.quantite, "0")))
      .limit(1);
    if (avecStock) return echec("LIEU_NON_VIDE", "Le lieu contient encore du stock");

    const [modifie] = await tx
      .update(lieu)
      .set({ actif: false })
      .where(eq(lieu.id, id))
      .returning();
    return succes(modifie);
  });
}

/** RG-03 : par défaut, seuls les lieux actifs sont proposés. */
export async function listerLieux(db: Db, options: { inclureInactifs?: boolean } = {}) {
  return db
    .select()
    .from(lieu)
    .where(options.inclureInactifs ? undefined : eq(lieu.actif, true))
    .orderBy(asc(lieu.nom));
}
