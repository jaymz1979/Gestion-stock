import { z } from "zod";
import type { Unite } from "./article";
import { identifiant } from "./identifiant";
import type { MotifSortie } from "./mouvement";

/** Fuseau du commerce : une « journée » de l'historique est une journée à l'heure du Maroc. */
export const FUSEAU_HORAIRE = "Africa/Casablanca";

export const TAILLE_PAGE_HISTORIQUE = 50;

export const TYPES_MOUVEMENT = ["ENTREE", "SORTIE", "TRANSFERT", "ANNULATION"] as const;
export type TypeMouvement = (typeof TYPES_MOUVEMENT)[number];

export const LIBELLES_TYPE: Record<TypeMouvement, string> = {
  ENTREE: "Entrée",
  SORTIE: "Sortie",
  TRANSFERT: "Transfert",
  ANNULATION: "Annulation",
};

const jour = z.iso.date().optional().catch(undefined);

/**
 * RG-28 : filtres de l'historique, lus depuis l'URL. Valeurs invalides ignorées ;
 * une période saisie à l'envers (du > au) est remise dans l'ordre.
 */
export const filtresHistoriqueSchema = z
  .object({
    du: jour,
    au: jour,
    articleId: identifiant("Article invalide").optional().catch(undefined),
    lieuId: identifiant("Lieu invalide").optional().catch(undefined),
    type: z.enum(TYPES_MOUVEMENT).optional().catch(undefined),
    /** Traçabilité (US-06) : un mouvement et son annulation, indépendamment des autres filtres. */
    mouvementId: identifiant("Mouvement invalide").optional().catch(undefined),
    page: z.coerce.number().int().min(1).max(10_000).default(1).catch(1),
  })
  .transform((f) => (f.du && f.au && f.du > f.au ? { ...f, du: f.au, au: f.du } : f));

export type FiltresHistorique = z.output<typeof filtresHistoriqueSchema>;

/** RG-27 : une ligne de l'historique. Décimaux sérialisés en texte, date au format ISO. */
export type LigneHistorique = {
  id: string;
  creeLe: string;
  type: TypeMouvement;
  articleId: string;
  reference: string;
  designation: string;
  unite: Unite;
  lieuSource: string | null;
  lieuDest: string | null;
  quantite: string;
  valeur: string;
  motif: MotifSortie | null;
  commentaire: string | null;
  statut: "ACTIF" | "ANNULE";
  /** Pour une annulation : le mouvement qu'elle annule. */
  annuleMouvementId: string | null;
  /** Pour un mouvement annulé : l'annulation correspondante. */
  annulePar: string | null;
};

export type PageHistorique = {
  lignes: LigneHistorique[];
  total: number;
  page: number;
  nombrePages: number;
};
