CREATE TYPE "public"."categorie" AS ENUM('QUINCAILLERIE', 'MENUISERIE', 'JARDINAGE', 'OUTILLAGE');--> statement-breakpoint
CREATE TYPE "public"."motif_sortie" AS ENUM('VENTE', 'CASSE_PERTE', 'USAGE_INTERNE');--> statement-breakpoint
CREATE TYPE "public"."statut_mouvement" AS ENUM('ACTIF', 'ANNULE');--> statement-breakpoint
CREATE TYPE "public"."type_mouvement" AS ENUM('ENTREE', 'SORTIE', 'TRANSFERT', 'ANNULATION');--> statement-breakpoint
CREATE TYPE "public"."unite" AS ENUM('PIECE', 'LOT', 'METRE', 'KG', 'LITRE');--> statement-breakpoint
CREATE TABLE "article" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reference" text NOT NULL,
	"designation" text NOT NULL,
	"categorie" "categorie" NOT NULL,
	"unite" "unite" NOT NULL,
	"quantite_totale" numeric(14, 3) DEFAULT '0' NOT NULL,
	"valeur_totale" numeric(16, 4) DEFAULT '0' NOT NULL,
	"archive" boolean DEFAULT false NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"cree_le" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "article_quantite_totale_positive" CHECK ("article"."quantite_totale" >= 0),
	CONSTRAINT "article_valeur_totale_positive" CHECK ("article"."valeur_totale" >= 0)
);
--> statement-breakpoint
CREATE TABLE "lieu" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nom" text NOT NULL,
	"actif" boolean DEFAULT true NOT NULL,
	"cree_le" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lieu_nom_longueur" CHECK (char_length("lieu"."nom") between 1 and 50)
);
--> statement-breakpoint
CREATE TABLE "mouvement" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"type" "type_mouvement" NOT NULL,
	"article_id" uuid NOT NULL,
	"lieu_source_id" uuid,
	"lieu_dest_id" uuid,
	"quantite" numeric(14, 3) NOT NULL,
	"prix_unitaire" numeric(16, 4) NOT NULL,
	"valeur" numeric(16, 4) NOT NULL,
	"motif" "motif_sortie",
	"commentaire" text,
	"statut" "statut_mouvement" DEFAULT 'ACTIF' NOT NULL,
	"annule_mouvement_id" uuid,
	"idempotency_key" uuid NOT NULL,
	"cree_le" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "mouvement_quantite_positive" CHECK ("mouvement"."quantite" > 0),
	CONSTRAINT "mouvement_lieux_coherents" CHECK ("mouvement"."lieu_source_id" is distinct from "mouvement"."lieu_dest_id")
);
--> statement-breakpoint
CREATE TABLE "stock" (
	"article_id" uuid NOT NULL,
	"lieu_id" uuid NOT NULL,
	"quantite" numeric(14, 3) DEFAULT '0' NOT NULL,
	"seuil" numeric(14, 3),
	CONSTRAINT "stock_article_id_lieu_id_pk" PRIMARY KEY("article_id","lieu_id"),
	CONSTRAINT "stock_quantite_positive" CHECK ("stock"."quantite" >= 0),
	CONSTRAINT "stock_seuil_positif" CHECK ("stock"."seuil" is null or "stock"."seuil" >= 0)
);
--> statement-breakpoint
ALTER TABLE "mouvement" ADD CONSTRAINT "mouvement_article_id_article_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."article"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mouvement" ADD CONSTRAINT "mouvement_lieu_source_id_lieu_id_fk" FOREIGN KEY ("lieu_source_id") REFERENCES "public"."lieu"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mouvement" ADD CONSTRAINT "mouvement_lieu_dest_id_lieu_id_fk" FOREIGN KEY ("lieu_dest_id") REFERENCES "public"."lieu"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mouvement" ADD CONSTRAINT "mouvement_annule_mouvement_id_mouvement_id_fk" FOREIGN KEY ("annule_mouvement_id") REFERENCES "public"."mouvement"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock" ADD CONSTRAINT "stock_article_id_article_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."article"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock" ADD CONSTRAINT "stock_lieu_id_lieu_id_fk" FOREIGN KEY ("lieu_id") REFERENCES "public"."lieu"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "article_reference_unique_ci" ON "article" USING btree (lower("reference"));--> statement-breakpoint
CREATE UNIQUE INDEX "lieu_nom_unique_ci" ON "lieu" USING btree (lower("nom"));--> statement-breakpoint
CREATE UNIQUE INDEX "mouvement_annulation_unique" ON "mouvement" USING btree ("annule_mouvement_id");--> statement-breakpoint
CREATE UNIQUE INDEX "mouvement_idempotency_unique" ON "mouvement" USING btree ("idempotency_key");--> statement-breakpoint
CREATE INDEX "mouvement_article_date_idx" ON "mouvement" USING btree ("article_id","cree_le");--> statement-breakpoint
CREATE INDEX "mouvement_date_idx" ON "mouvement" USING btree ("cree_le");--> statement-breakpoint
CREATE INDEX "stock_lieu_idx" ON "stock" USING btree ("lieu_id");