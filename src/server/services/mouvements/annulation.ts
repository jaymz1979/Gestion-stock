import Decimal from "decimal.js";
import { and, eq, gt, sql } from "drizzle-orm";
import { annulationSchema, type AnnulationEnregistree } from "@/domain/mouvement";
import { echec, succes, type Resultat } from "@/domain/resultat";
import { valider } from "@/domain/validation";
import { annulerEntree, annulerSortie, coutMoyen, type Valorisation } from "@/domain/valorisation";
import type { Db } from "@/server/db/client";
import { article, mouvement, stock } from "@/server/db/schema";
import {
  verrouillerArticle,
  verrouillerDeuxLieuxActifs,
  verrouillerLieuActif,
  type LigneArticle,
  type Transaction,
} from "../verrous";
import { executerIdempotent, valorisationDe, type LigneMouvement } from "./commun";

const STOCK_INSUFFISANT = echec("STOCK_INSUFFISANT", "Stock insuffisant pour annuler");
const ENTREE_CONSOMMEE = echec(
  "ANNULATION_IMPOSSIBLE",
  "Annulation impossible : des sorties ont eu lieu depuis cette entrée. Corrigez plutôt par une sortie « Casse ou perte »",
);

/** Champ garanti par le type de mouvement (ex. lieu d'arrivée d'une entrée) : échec explicite sinon. */
function obligatoire<T>(valeur: T | null, champ: string, origine: LigneMouvement): T {
  if (valeur === null) {
    throw new Error(`Mouvement ${origine.id} (${origine.type}) incohérent : ${champ} absent`);
  }
  return valeur;
}

/** Ce qu'un cas d'annulation produit : la nouvelle valorisation et le mouvement inverse à tracer. */
type Inversion = {
  valorisation: Valorisation;
  lieuSourceId: string | null;
  lieuDestId: string | null;
  prixUnitaire: string;
  valeur: string;
};

/**
 * US-06 : annule un mouvement par un mouvement inverse (RG-18), jamais par suppression.
 * RG-19 : une seule fois, et jamais une annulation. RG-20 / RG-22 : refus si un stock devenait négatif.
 * Verrous (ADR-0002) : article, puis mouvement d'origine (statut relu sous verrou), puis lieux et stocks.
 */
export async function annulerMouvement(
  db: Db,
  entree: unknown,
): Promise<Resultat<AnnulationEnregistree>> {
  const validation = valider(annulationSchema, entree);
  if (!validation.ok) return validation;
  const saisie = validation.valeur;

  return executerIdempotent({
    db,
    idempotencyKey: saisie.idempotencyKey,
    estMemeSaisie: (existant) =>
      existant.type === "ANNULATION" && existant.annuleMouvementId === saisie.mouvementId,
    etatApres: (existant) => etatCourant(db, existant),
    executer: async () => {
      const [apercu] = await db
        .select({ articleId: mouvement.articleId })
        .from(mouvement)
        .where(eq(mouvement.id, saisie.mouvementId));
      if (!apercu) return echec("INTROUVABLE", "Mouvement introuvable");

      return db.transaction(async (tx) => {
        const cible = await verrouillerArticle(tx, apercu.articleId);
        if (!cible.ok) return cible;
        const [origine] = await tx
          .select()
          .from(mouvement)
          .where(eq(mouvement.id, saisie.mouvementId))
          .for("update");
        if (origine.type === "ANNULATION") {
          return echec("ANNULATION_IMPOSSIBLE", "Une annulation ne peut pas être annulée");
        }
        if (origine.statut === "ANNULE") {
          return echec("DEJA_ANNULE", "Ce mouvement est déjà annulé");
        }

        const inversion = await INVERSIONS[origine.type](tx, origine, cible.valeur);
        if (!inversion.ok) return inversion;
        const { valorisation, ...inverse } = inversion.valeur;

        await tx
          .update(article)
          .set({
            quantiteTotale: valorisation.quantiteTotale.toString(),
            valeurTotale: valorisation.valeurTotale.toString(),
          })
          .where(eq(article.id, cible.valeur.id));
        await tx.update(mouvement).set({ statut: "ANNULE" }).where(eq(mouvement.id, origine.id));
        const [annulation] = await tx
          .insert(mouvement)
          .values({
            type: "ANNULATION",
            articleId: cible.valeur.id,
            ...inverse,
            quantite: origine.quantite,
            annuleMouvementId: origine.id,
            idempotencyKey: saisie.idempotencyKey,
          })
          .returning({ id: mouvement.id });

        return succes(resultat(annulation.id, origine, cible.valeur, valorisation));
      });
    },
  });
}

/**
 * Stratégie d'inversion par type de mouvement (pattern *Strategy*) : chaque cas vérifie ses
 * conditions, met à jour les stocks et renvoie la valorisation et le mouvement inverse.
 */
const INVERSIONS: Record<
  "ENTREE" | "SORTIE" | "TRANSFERT",
  (tx: Transaction, origine: LigneMouvement, a: LigneArticle) => Promise<Resultat<Inversion>>
> = {
  /**
   * RG-21 : uniquement si aucune sortie (non annulée) de l'article n'a eu lieu depuis l'entrée,
   * dans aucun lieu (CMP commun) : la restauration est alors exacte. RG-20 : stock du lieu suffisant.
   */
  ENTREE: async (tx, origine, a) => {
    if (await sortiesDepuis(tx, origine)) return ENTREE_CONSOMMEE;
    const lieuId = obligatoire(origine.lieuDestId, "lieu d'arrivée", origine);
    const lieu = await verrouillerLieuActif(tx, lieuId);
    if (!lieu.ok) return lieu;
    const quantite = new Decimal(origine.quantite);
    if (!(await retirerDuStock(tx, a.id, lieuId, quantite))) return STOCK_INSUFFISANT;
    const { apres, valeurRetiree } = annulerEntree(
      valorisationDe(a),
      quantite,
      new Decimal(origine.prixUnitaire),
    );
    return succes({
      valorisation: apres,
      lieuSourceId: lieuId,
      lieuDestId: null,
      prixUnitaire: origine.prixUnitaire,
      valeur: valeurRetiree.toString(),
    });
  },

  /** Restitue la quantité au lieu de sortie, avec la valeur enregistrée sur la sortie. */
  SORTIE: async (tx, origine, a) => {
    const lieuId = obligatoire(origine.lieuSourceId, "lieu de départ", origine);
    const lieu = await verrouillerLieuActif(tx, lieuId);
    if (!lieu.ok) return lieu;
    const quantite = new Decimal(origine.quantite);
    await ajouterAuStock(tx, a.id, lieuId, quantite);
    return succes({
      valorisation: annulerSortie(valorisationDe(a), quantite, new Decimal(origine.valeur)),
      lieuSourceId: null,
      lieuDestId: lieuId,
      prixUnitaire: origine.prixUnitaire,
      valeur: origine.valeur,
    });
  },

  /** RG-22 : ramène la quantité de l'arrivée vers le départ, les deux côtés ensemble. */
  TRANSFERT: async (tx, origine, a) => {
    const depart = obligatoire(origine.lieuSourceId, "lieu de départ", origine);
    const arrivee = obligatoire(origine.lieuDestId, "lieu d'arrivée", origine);
    const lieux = await verrouillerDeuxLieuxActifs(tx, depart, arrivee);
    if (!lieux.ok) return lieux;
    const quantite = new Decimal(origine.quantite);
    if (!(await retirerDuStock(tx, a.id, arrivee, quantite))) return STOCK_INSUFFISANT;
    await ajouterAuStock(tx, a.id, depart, quantite);
    return succes({
      valorisation: valorisationDe(a),
      lieuSourceId: arrivee,
      lieuDestId: depart,
      prixUnitaire: origine.prixUnitaire,
      valeur: origine.valeur,
    });
  },
};

/**
 * Existe-t-il une sortie non annulée de l'article depuis ce mouvement ? Lu sous le verrou de
 * l'article : aucune sortie ne peut s'intercaler pendant l'annulation.
 */
async function sortiesDepuis(tx: Transaction, origine: LigneMouvement): Promise<boolean> {
  const [trouvee] = await tx
    .select({ id: mouvement.id })
    .from(mouvement)
    .where(
      and(
        eq(mouvement.articleId, origine.articleId),
        eq(mouvement.type, "SORTIE"),
        eq(mouvement.statut, "ACTIF"),
        gt(mouvement.creeLe, origine.creeLe),
      ),
    )
    .limit(1);
  return trouvee !== undefined;
}

/** Retire la quantité si le stock du lieu suffit (ligne verrouillée) ; `false` sinon, sans rien modifier. */
async function retirerDuStock(
  tx: Transaction,
  articleId: string,
  lieuId: string,
  quantite: Decimal,
): Promise<boolean> {
  const ligne = and(eq(stock.articleId, articleId), eq(stock.lieuId, lieuId));
  const [actuel] = await tx.select().from(stock).where(ligne).for("update");
  if (!actuel || quantite.gt(actuel.quantite)) return false;
  await tx
    .update(stock)
    .set({ quantite: new Decimal(actuel.quantite).minus(quantite).toString() })
    .where(ligne);
  return true;
}

async function ajouterAuStock(
  tx: Transaction,
  articleId: string,
  lieuId: string,
  quantite: Decimal,
): Promise<void> {
  await tx
    .insert(stock)
    .values({ articleId, lieuId, quantite: quantite.toString() })
    .onConflictDoUpdate({
      target: [stock.articleId, stock.lieuId],
      set: { quantite: sql`${stock.quantite} + ${quantite.toString()}` },
    });
}

function resultat(
  annulationId: string,
  origine: LigneMouvement,
  a: LigneArticle,
  valorisation: Valorisation,
): AnnulationEnregistree {
  return {
    annulationId,
    typeAnnule: origine.type as AnnulationEnregistree["typeAnnule"],
    reference: a.reference,
    unite: a.unite,
    quantite: new Decimal(origine.quantite).toString(),
    quantiteTotale: valorisation.quantiteTotale.toString(),
    coutMoyen: coutMoyen(valorisation).toString(),
  };
}

/** Rejeu identique : état courant de l'article et du mouvement annulé. */
async function etatCourant(db: Db, annulation: LigneMouvement): Promise<AnnulationEnregistree> {
  const [[origine], [a]] = await Promise.all([
    db
      .select()
      .from(mouvement)
      .where(
        eq(mouvement.id, obligatoire(annulation.annuleMouvementId, "mouvement annulé", annulation)),
      ),
    db.select().from(article).where(eq(article.id, annulation.articleId)),
  ]);
  return resultat(annulation.id, origine, a, valorisationDe(a));
}
