import { z } from "zod";

export const CATEGORIES = ["QUINCAILLERIE", "MENUISERIE", "JARDINAGE", "OUTILLAGE"] as const;
export const UNITES = ["PIECE", "LOT", "METRE", "KG", "LITRE"] as const;

export type Categorie = (typeof CATEGORIES)[number];
export type Unite = (typeof UNITES)[number];

export const LIBELLES_CATEGORIE: Record<Categorie, string> = {
  QUINCAILLERIE: "Quincaillerie",
  MENUISERIE: "Menuiserie",
  JARDINAGE: "Jardinage",
  OUTILLAGE: "Outillage",
};

export const LIBELLES_UNITE: Record<Unite, string> = {
  PIECE: "pièce",
  LOT: "lot",
  METRE: "mètre",
  KG: "kg",
  LITRE: "litre",
};

/** Article du catalogue, tel que l'application le manipule (indépendant de la base). */
export type Article = {
  id: string;
  reference: string;
  designation: string;
  categorie: Categorie;
  unite: Unite;
  /** Décimal sérialisé en texte (jamais de `number` pour une quantité). */
  quantiteTotale: string;
  archive: boolean;
  /** Numéro de version, pour détecter les modifications concurrentes. */
  version: number;
};

/** Ce dont un formulaire de mouvement a besoin pour proposer un article (ISP). */
export type ArticleSelectionnable = Pick<Article, "id" | "reference" | "designation" | "unite">;

/** Libellé d'une quantité avec son unité, accordé (règle française : pluriel à partir de 2). */
export function libelleUnite(unite: Unite, pluriel: boolean): string {
  if (unite === "KG") return "kg";
  return pluriel ? `${LIBELLES_UNITE[unite]}s` : LIBELLES_UNITE[unite];
}

/** RG-09 : les unités pièce et lot n'acceptent que des quantités entières. */
export const uniteEstEntiere = (unite: Unite) => unite === "PIECE" || unite === "LOT";

const reference = z
  .string({ error: "La référence est obligatoire" })
  .trim()
  .min(1, "La référence est obligatoire")
  .max(30, "La référence ne doit pas dépasser 30 caractères")
  .regex(/^\S+$/, "La référence ne doit pas contenir d'espace");

const designation = z
  .string({ error: "La désignation est obligatoire" })
  .trim()
  .min(1, "La désignation est obligatoire")
  .max(200, "La désignation ne doit pas dépasser 200 caractères");

const categorie = z.enum(CATEGORIES, { error: "Catégorie invalide" });
const unite = z.enum(UNITES, { error: "Unité invalide" });

/** RG-04 */
export const creerArticleSchema = z.object({ reference, designation, categorie, unite });
export type CreerArticle = z.infer<typeof creerArticleSchema>;

/**
 * La référence n'est pas modifiable : c'est l'identifiant métier de l'article.
 * La version lue à l'affichage permet de refuser une modification concurrente.
 */
export const modifierArticleSchema = z.object({
  designation,
  categorie,
  unite,
  version: z.coerce.number({ error: "Version invalide" }).int().positive("Version invalide"),
});
export type ModifierArticle = z.infer<typeof modifierArticleSchema>;

/** RG-07 : échappe les jokers SQL LIKE d'un texte saisi. */
export const echapperLike = (texte: string) => texte.replace(/[\\%_]/g, (c) => `\\${c}`);
