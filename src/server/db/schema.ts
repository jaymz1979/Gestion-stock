import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const categorieEnum = pgEnum("categorie", [
  "QUINCAILLERIE",
  "MENUISERIE",
  "JARDINAGE",
  "OUTILLAGE",
]);

export const uniteEnum = pgEnum("unite", ["PIECE", "LOT", "METRE", "KG", "LITRE"]);

export const typeMouvementEnum = pgEnum("type_mouvement", [
  "ENTREE",
  "SORTIE",
  "TRANSFERT",
  "ANNULATION",
]);

export const motifSortieEnum = pgEnum("motif_sortie", ["VENTE", "CASSE_PERTE", "USAGE_INTERNE"]);

export const statutMouvementEnum = pgEnum("statut_mouvement", ["ACTIF", "ANNULE"]);

/** Quantités : 3 décimales (H2). Valeurs et prix : 4 décimales (ADR-0002). */
const quantite = (name: string) => numeric(name, { precision: 14, scale: 3 });
const montant = (name: string) => numeric(name, { precision: 16, scale: 4 });

export const lieu = pgTable(
  "lieu",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    nom: text("nom").notNull(),
    actif: boolean("actif").notNull().default(true),
    creeLe: timestamp("cree_le", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("lieu_nom_unique_ci").on(sql`lower(${t.nom})`), // RG-01
    check("lieu_nom_longueur", sql`char_length(${t.nom}) between 1 and 50`),
  ],
);

export const article = pgTable(
  "article",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reference: text("reference").notNull(),
    designation: text("designation").notNull(),
    categorie: categorieEnum("categorie").notNull(),
    unite: uniteEnum("unite").notNull(),
    quantiteTotale: quantite("quantite_totale").notNull().default("0"),
    valeurTotale: montant("valeur_totale").notNull().default("0"),
    archive: boolean("archive").notNull().default(false),
    version: integer("version").notNull().default(1),
    creeLe: timestamp("cree_le", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("article_reference_unique_ci").on(sql`lower(${t.reference})`), // RG-04
    check("article_quantite_totale_positive", sql`${t.quantiteTotale} >= 0`),
    check("article_valeur_totale_positive", sql`${t.valeurTotale} >= 0`),
  ],
);

export const stock = pgTable(
  "stock",
  {
    articleId: uuid("article_id")
      .notNull()
      .references(() => article.id),
    lieuId: uuid("lieu_id")
      .notNull()
      .references(() => lieu.id),
    quantite: quantite("quantite").notNull().default("0"),
    seuil: quantite("seuil"),
  },
  (t) => [
    primaryKey({ columns: [t.articleId, t.lieuId] }),
    check("stock_quantite_positive", sql`${t.quantite} >= 0`), // H6 : filet de sécurité
    check("stock_seuil_positif", sql`${t.seuil} is null or ${t.seuil} >= 0`),
    index("stock_lieu_idx").on(t.lieuId),
  ],
);

export const mouvement = pgTable(
  "mouvement",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    type: typeMouvementEnum("type").notNull(),
    articleId: uuid("article_id")
      .notNull()
      .references(() => article.id),
    lieuSourceId: uuid("lieu_source_id").references(() => lieu.id),
    lieuDestId: uuid("lieu_dest_id").references(() => lieu.id),
    quantite: quantite("quantite").notNull(),
    prixUnitaire: montant("prix_unitaire").notNull(),
    valeur: montant("valeur").notNull(),
    motif: motifSortieEnum("motif"),
    commentaire: text("commentaire"),
    statut: statutMouvementEnum("statut").notNull().default("ACTIF"),
    annuleMouvementId: uuid("annule_mouvement_id"),
    idempotencyKey: uuid("idempotency_key").notNull(),
    creeLe: timestamp("cree_le", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({ columns: [t.annuleMouvementId], foreignColumns: [t.id] }),
    uniqueIndex("mouvement_annulation_unique").on(t.annuleMouvementId), // RG-19
    uniqueIndex("mouvement_idempotency_unique").on(t.idempotencyKey),
    check("mouvement_quantite_positive", sql`${t.quantite} > 0`),
    check("mouvement_lieux_coherents", sql`${t.lieuSourceId} is distinct from ${t.lieuDestId}`),
    index("mouvement_article_date_idx").on(t.articleId, t.creeLe),
    index("mouvement_date_idx").on(t.creeLe),
  ],
);
