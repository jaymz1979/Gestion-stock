import { z } from "zod";
import type { Unite } from "./article";

export const COMMENTAIRE_MAX = 500;

/** Saisie d'une entrée en stock (US-03). Quantité et prix restent du texte, validés selon l'unité. */
export const entreeSchema = z.object({
  articleId: z.uuid({ error: "Choisissez un article" }),
  lieuId: z.uuid({ error: "Choisissez un lieu" }),
  quantite: z.string({ error: "La quantité est obligatoire" }),
  prixUnitaire: z.string({ error: "Le prix d'achat est obligatoire" }),
  commentaire: z
    .string()
    .trim()
    .max(COMMENTAIRE_MAX, `Le commentaire ne doit pas dépasser ${COMMENTAIRE_MAX} caractères`)
    .optional()
    .transform((c) => c || undefined),
  /** Généré à l'ouverture du formulaire : un rejeu ne crée pas de second mouvement. */
  idempotencyKey: z.uuid({ error: "Formulaire invalide, rechargez la page" }),
});

export type SaisieEntree = z.infer<typeof entreeSchema>;

/** Résultat d'une entrée, pour informer le gérant. Décimaux normalisés (sans zéros inutiles). */
export type EntreeEnregistree = {
  mouvementId: string;
  unite: Unite;
  /** Stock de l'article dans le lieu, après l'entrée. */
  stockLieu: string;
  quantiteTotale: string;
  coutMoyen: string;
};
