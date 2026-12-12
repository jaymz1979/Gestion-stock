import Decimal from "decimal.js";
import { and, eq } from "drizzle-orm";
import type { Unite } from "@/domain/article";
import type { MouvementEnregistre } from "@/domain/mouvement";
import { echec, succes, type Resultat } from "@/domain/resultat";
import { coutMoyen, type Valorisation } from "@/domain/valorisation";
import type { Db } from "@/server/db/client";
import { estViolationUnicite } from "@/server/db/erreurs";
import { article, lieu, mouvement, stock } from "@/server/db/schema";

export type Transaction = Parameters<Parameters<Db["transaction"]>[0]>[0];
export type LigneArticle = typeof article.$inferSelect;
export type LigneMouvement = typeof mouvement.$inferSelect;
type LigneLieu = typeof lieu.$inferSelect;

export const valorisationDe = (ligne: LigneArticle): Valorisation => ({
  quantiteTotale: new Decimal(ligne.quantiteTotale),
  valeurTotale: new Decimal(ligne.valeurTotale),
});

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

/** Résultat renvoyé au gérant, construit à partir de l'état après le mouvement. */
export function resultat(params: {
  mouvementId: string;
  unite: Unite;
  stockLieu: Decimal.Value;
  valorisation: Valorisation;
  valeur: Decimal.Value;
}): MouvementEnregistre {
  return {
    mouvementId: params.mouvementId,
    unite: params.unite,
    stockLieu: new Decimal(params.stockLieu).toString(),
    quantiteTotale: params.valorisation.quantiteTotale.toString(),
    coutMoyen: coutMoyen(params.valorisation).toString(),
    valeur: new Decimal(params.valeur).toString(),
  };
}

const CONFLIT_IDEMPOTENCE = echec(
  "CONFLIT_IDEMPOTENCE",
  "Cette saisie a déjà été envoyée avec d'autres valeurs : rechargez la page",
);

/**
 * Idempotence générique (pattern *Template Method* par composition) : une même clé ne produit
 * jamais deux mouvements. Le rejeu d'une saisie identique renvoie l'état courant ; une clé
 * réutilisée avec une autre saisie est refusée (jamais de faux succès). Gère aussi le double
 * envoi simultané (le second voit la contrainte d'unicité).
 */
export async function executerIdempotent<T>(options: {
  db: Db;
  idempotencyKey: string;
  /** La saisie correspond-elle au mouvement déjà enregistré avec cette clé ? */
  estMemeSaisie: (existant: LigneMouvement) => boolean;
  /** État courant à renvoyer lors d'un rejeu identique. */
  etatApres: (existant: LigneMouvement) => Promise<T>;
  executer: () => Promise<Resultat<T>>;
}): Promise<Resultat<T>> {
  const rejouer = async (): Promise<Resultat<T> | undefined> => {
    const [existant] = await options.db
      .select()
      .from(mouvement)
      .where(eq(mouvement.idempotencyKey, options.idempotencyKey));
    if (!existant) return undefined;
    if (!options.estMemeSaisie(existant)) return CONFLIT_IDEMPOTENCE;
    return succes(await options.etatApres(existant));
  };

  const deja = await rejouer();
  if (deja) return deja;
  try {
    return await options.executer();
  } catch (erreur) {
    if (estViolationUnicite(erreur, "mouvement_idempotency_unique")) {
      const rejeu = await rejouer();
      if (rejeu) return rejeu;
    }
    throw erreur;
  }
}

/** État courant d'un article et de son stock dans un lieu (pour un rejeu). */
export async function etatCourant(
  db: Db,
  existant: LigneMouvement,
  lieuId: string,
): Promise<MouvementEnregistre> {
  const [a] = await db.select().from(article).where(eq(article.id, existant.articleId));
  const [quantiteLieu] = await db
    .select({ quantite: stock.quantite })
    .from(stock)
    .where(and(eq(stock.articleId, existant.articleId), eq(stock.lieuId, lieuId)));
  return resultat({
    mouvementId: existant.id,
    unite: a.unite,
    stockLieu: quantiteLieu?.quantite ?? 0,
    valorisation: valorisationDe(a),
    valeur: existant.valeur,
  });
}
