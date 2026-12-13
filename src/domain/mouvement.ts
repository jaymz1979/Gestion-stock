import { z } from "zod";
import type { Unite } from "./article";
import { identifiant } from "./identifiant";

export const COMMENTAIRE_MAX = 500;

export const MOTIFS_SORTIE = ["VENTE", "CASSE_PERTE", "USAGE_INTERNE"] as const;
export type MotifSortie = (typeof MOTIFS_SORTIE)[number];

export const LIBELLES_MOTIF: Record<MotifSortie, string> = {
  VENTE: "Vente",
  CASSE_PERTE: "Casse ou perte",
  USAGE_INTERNE: "Usage interne",
};

/** Champs communs à toute saisie de mouvement, hors lieu(x). Quantité et prix restent du texte, validés selon l'unité. */
const saisieMouvement = {
  articleId: identifiant("Choisissez un article"),
  quantite: z.string({ error: "La quantité est obligatoire" }),
  commentaire: z
    .string()
    .trim()
    .max(COMMENTAIRE_MAX, `Le commentaire ne doit pas dépasser ${COMMENTAIRE_MAX} caractères`)
    .optional()
    .transform((c) => c || undefined),
  /** Généré à l'ouverture du formulaire : un rejeu ne crée pas de second mouvement. */
  idempotencyKey: identifiant("Formulaire invalide, rechargez la page"),
};

/** US-03 / RG-08 */
export const entreeSchema = z.object({
  ...saisieMouvement,
  lieuId: identifiant("Choisissez un lieu"),
  prixUnitaire: z.string({ error: "Le prix d'achat est obligatoire" }),
});
export type SaisieEntree = z.infer<typeof entreeSchema>;

/** US-04 / RG-11 */
export const sortieSchema = z.object({
  ...saisieMouvement,
  lieuId: identifiant("Choisissez un lieu"),
  motif: z.enum(MOTIFS_SORTIE, { error: "Choisissez un motif" }),
});
export type SaisieSortie = z.infer<typeof sortieSchema>;

/** US-05 / RG-14 : deux lieux distincts. */
export const transfertSchema = z
  .object({
    ...saisieMouvement,
    lieuSourceId: identifiant("Choisissez le lieu de départ"),
    lieuDestId: identifiant("Choisissez le lieu d'arrivée"),
  })
  .refine((t) => t.lieuSourceId !== t.lieuDestId, {
    error: "Le lieu d'arrivée doit être différent du lieu de départ",
  });
export type SaisieTransfert = z.infer<typeof transfertSchema>;

/** US-06 : annulation d'un mouvement (le mouvement inverse est calculé par le serveur). */
export const annulationSchema = z.object({
  mouvementId: identifiant("Mouvement introuvable"),
  idempotencyKey: identifiant("Formulaire invalide, rechargez la page"),
});
export type SaisieAnnulation = z.infer<typeof annulationSchema>;

/** Résultat d'une annulation. */
export type AnnulationEnregistree = {
  annulationId: string;
  typeAnnule: "ENTREE" | "SORTIE" | "TRANSFERT";
  reference: string;
  unite: Unite;
  quantite: string;
  quantiteTotale: string;
  coutMoyen: string;
};

/** Résultat d'un transfert : le stock des deux lieux après le déplacement. */
export type TransfertEnregistre = {
  mouvementId: string;
  unite: Unite;
  depart: { nom: string; stock: string };
  arrivee: { nom: string; stock: string };
  quantiteTotale: string;
};

/** Résultat d'un mouvement, pour informer le gérant. Décimaux normalisés (sans zéros inutiles). */
export type MouvementEnregistre = {
  mouvementId: string;
  unite: Unite;
  /** Stock de l'article dans le lieu concerné, après le mouvement. */
  stockLieu: string;
  quantiteTotale: string;
  coutMoyen: string;
  /** Valeur du mouvement : quantité × prix d'achat (entrée) ou × CMP (sortie). */
  valeur: string;
};
