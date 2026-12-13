import { z } from "zod";
import { CATEGORIES, type Categorie, type Unite } from "./article";
import { identifiant } from "./identifiant";

export const TAILLE_PAGE_STOCK = 50;

export const TRIS_STOCK = ["reference", "valeur", "quantite"] as const;
export type TriStock = (typeof TRIS_STOCK)[number];

export const LIBELLES_TRI: Record<TriStock, string> = {
  reference: "Référence",
  valeur: "Valeur (décroissante)",
  quantite: "Quantité (décroissante)",
};

/**
 * RG-25 / RG-26 : filtres de la vue Stock, lus depuis l'URL.
 * Toute valeur invalide est ignorée (filtre absent) plutôt que de provoquer une erreur.
 */
export const filtresStockSchema = z.object({
  texte: z
    .string()
    .trim()
    .transform((t) => t.slice(0, 100))
    .optional()
    .catch(undefined),
  lieuId: identifiant("Lieu invalide").optional().catch(undefined),
  categorie: z.enum(CATEGORIES).optional().catch(undefined),
  tri: z.enum(TRIS_STOCK).default("reference").catch("reference"),
  page: z.coerce.number().int().min(1).max(10_000).default(1).catch(1),
  inclureArchives: z
    .enum(["1"])
    .optional()
    .catch(undefined)
    .transform((v) => v === "1"),
});

export type FiltresStock = z.output<typeof filtresStockSchema>;

/** RG-23 : une ligne de la vue Stock. Décimaux sérialisés en texte. */
export type LigneStock = {
  articleId: string;
  reference: string;
  designation: string;
  categorie: Categorie;
  unite: Unite;
  archive: boolean;
  /** Quantité par identifiant de lieu (lieux sans stock absents). */
  quantiteParLieu: Record<string, string>;
  quantiteTotale: string;
  coutMoyen: string;
  /** Quantité totale × CMP : égale à la valeur totale exacte de l'article. */
  valeur: string;
};

export type PageStock = {
  lignes: LigneStock[];
  /** Nombre total d'articles correspondant aux filtres (toutes pages). */
  total: number;
  page: number;
  nombrePages: number;
};

/** RG-24 : synthèse du tableau de bord. */
export type SyntheseStock = {
  valeurTotale: string;
  /** Articles actifs (non archivés), indépendamment des filtres de la vue Stock. */
  nombreArticles: number;
  parLieu: { lieuId: string; nom: string; valeur: string }[];
  parCategorie: { categorie: Categorie; valeur: string }[];
};
