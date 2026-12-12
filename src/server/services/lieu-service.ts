import { and, asc, eq, gt, sql } from "drizzle-orm";
import { estIdentifiantValide } from "@/domain/identifiant";
import { creerLieuSchema, nomLieuSchema, type Lieu } from "@/domain/lieu";
import { echec, succes, type ErreurMetier, type Resultat } from "@/domain/resultat";
import { valider } from "@/domain/validation";
import type { Db } from "@/server/db/client";
import { traduireUnicite } from "@/server/db/erreurs";
import { lieu, stock } from "@/server/db/schema";

const LIEU_EXISTANT: ErreurMetier = { code: "LIEU_EXISTANT", message: "Ce lieu existe déjà" };
const introuvable = () => echec("INTROUVABLE", "Lieu introuvable");

/** Mapper persistance → domaine : l'UI ne voit jamais une ligne de base. */
const versLieu = (ligne: typeof lieu.$inferSelect): Lieu => ({
  id: ligne.id,
  nom: ligne.nom,
  actif: ligne.actif,
});

/** US-01 / RG-01 */
export async function creerLieu(db: Db, entree: unknown): Promise<Resultat<Lieu>> {
  const validation = valider(creerLieuSchema, entree);
  if (!validation.ok) return validation;
  const resultat = await traduireUnicite(
    () => db.insert(lieu).values({ nom: validation.valeur.nom }).returning(),
    "lieu_nom_unique_ci",
    LIEU_EXISTANT,
  );
  return resultat.ok ? succes(versLieu(resultat.valeur[0])) : resultat;
}

/** US-01 / RG-01 */
export async function renommerLieu(db: Db, id: unknown, nom: unknown): Promise<Resultat<Lieu>> {
  if (!estIdentifiantValide(id)) return introuvable();
  const validation = valider(nomLieuSchema, nom);
  if (!validation.ok) return validation;
  const resultat = await traduireUnicite(
    () => db.update(lieu).set({ nom: validation.valeur }).where(eq(lieu.id, id)).returning(),
    "lieu_nom_unique_ci",
    LIEU_EXISTANT,
  );
  if (!resultat.ok) return resultat;
  const [modifie] = resultat.valeur;
  return modifie ? succes(versLieu(modifie)) : introuvable();
}

/**
 * US-01 / RG-02 : désactivation refusée tant que le lieu contient du stock.
 * Le lieu est verrouillé pour qu'aucun mouvement concurrent ne l'alimente pendant le contrôle.
 */
export async function desactiverLieu(db: Db, id: unknown): Promise<Resultat<Lieu>> {
  if (!estIdentifiantValide(id)) return introuvable();
  return db.transaction(async (tx) => {
    const [cible] = await tx.select().from(lieu).where(eq(lieu.id, id)).for("update");
    if (!cible) return introuvable();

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
    return succes(versLieu(modifie));
  });
}

/** RG-03 : par défaut, seuls les lieux actifs sont proposés. */
export async function listerLieux(
  db: Db,
  options: { inclureInactifs?: boolean } = {},
): Promise<Lieu[]> {
  const lignes = await db
    .select()
    .from(lieu)
    .where(options.inclureInactifs ? undefined : eq(lieu.actif, true))
    .orderBy(asc(lieu.nom));
  return lignes.map(versLieu);
}
