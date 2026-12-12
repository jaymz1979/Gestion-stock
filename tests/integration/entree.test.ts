import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { article, mouvement, stock } from "@/server/db/schema";
import { archiverArticle } from "@/server/services/article-service";
import { desactiverLieu } from "@/server/services/lieu-service";
import { enregistrerEntree } from "@/server/services/mouvements/entree";
import { utiliserDbDeTest } from "./db-test";
import { unArticle, unLieu } from "./fixtures";

const db = utiliserDbDeTest();

const entree = (articleId: string, lieuId: string, quantite: string, prixUnitaire: string) => ({
  articleId,
  lieuId,
  quantite,
  prixUnitaire,
  idempotencyKey: randomUUID(),
});

async function etatArticle(id: string) {
  const [a] = await db.select().from(article).where(eq(article.id, id));
  return a;
}

describe("US-03 Enregistrer une entrée en stock", () => {
  it("scénario de la spec : 10 à 50 MAD puis 10 à 60 MAD → 20 pièces au CMP de 55 MAD", async () => {
    const marteau = await unArticle(db);
    const magasin = await unLieu(db);

    await enregistrerEntree(db, entree(marteau.id, magasin.id, "10", "50"));
    const resultat = await enregistrerEntree(db, entree(marteau.id, magasin.id, "10", "60"));

    expect(resultat.ok && resultat.valeur).toMatchObject({
      stockLieu: "20",
      quantiteTotale: "20",
      coutMoyen: "55",
    });
    expect(await etatArticle(marteau.id)).toMatchObject({
      quantiteTotale: "20.000",
      valeurTotale: "1100.0000",
    });
  });

  it("trace le mouvement avec sa valeur", async () => {
    const marteau = await unArticle(db);
    const magasin = await unLieu(db);

    const r = await enregistrerEntree(db, {
      ...entree(marteau.id, magasin.id, "3", "12,50"),
      commentaire: "  Livraison du lundi  ",
    });

    const [m] = await db
      .select()
      .from(mouvement)
      .where(eq(mouvement.id, r.ok ? r.valeur.mouvementId : ""));
    expect(m).toMatchObject({
      type: "ENTREE",
      lieuDestId: magasin.id,
      lieuSourceId: null,
      quantite: "3.000",
      prixUnitaire: "12.5000",
      valeur: "37.5000",
      commentaire: "Livraison du lundi",
      statut: "ACTIF",
    });
  });

  it("répartit le stock par lieu, avec une valorisation commune à tous les lieux (H3)", async () => {
    const marteau = await unArticle(db);
    const magasin = await unLieu(db, "Magasin");
    const depot = await unLieu(db, "Dépôt");

    await enregistrerEntree(db, entree(marteau.id, magasin.id, "4", "10"));
    const r = await enregistrerEntree(db, entree(marteau.id, depot.id, "6", "20"));

    expect(r.ok && r.valeur).toMatchObject({
      stockLieu: "6",
      quantiteTotale: "10",
      coutMoyen: "16",
    });
    expect(await db.select().from(stock)).toHaveLength(2);
  });

  it("accepte une quantité décimale pour un article au mètre", async () => {
    const [cable] = await db
      .insert(article)
      .values({
        reference: "CAB-2.5",
        designation: "Câble",
        categorie: "QUINCAILLERIE",
        unite: "METRE",
      })
      .returning();

    const r = await enregistrerEntree(db, entree(cable.id, (await unLieu(db)).id, "2,5", "8"));

    expect(r.ok && r.valeur.stockLieu).toBe("2.5");
  });

  it("refuse une quantité décimale pour un article à la pièce (RG-09)", async () => {
    const r = await enregistrerEntree(
      db,
      entree((await unArticle(db)).id, (await unLieu(db)).id, "2,5", "8"),
    );

    expect(!r.ok && r.erreur.message).toBe("Quantité entière attendue");
    expect(await db.select().from(mouvement)).toEqual([]);
  });

  it.each([
    ["quantité nulle", "0", "10"],
    ["quantité négative", "-1", "10"],
    ["prix négatif", "1", "-1"],
    ["prix à 3 décimales", "1", "1,999"],
  ])("refuse : %s, sans rien modifier", async (_cas, quantite, prix) => {
    const marteau = await unArticle(db);

    const r = await enregistrerEntree(
      db,
      entree(marteau.id, (await unLieu(db)).id, quantite, prix),
    );

    expect(r.ok).toBe(false);
    expect((await etatArticle(marteau.id)).quantiteTotale).toBe("0.000");
    expect(await db.select().from(stock)).toEqual([]);
  });

  it("refuse une entrée sur un article archivé", async () => {
    const marteau = await unArticle(db);
    await archiverArticle(db, marteau.id);

    const r = await enregistrerEntree(db, entree(marteau.id, (await unLieu(db)).id, "1", "1"));

    expect(!r.ok && r.erreur.code).toBe("ARTICLE_ARCHIVE");
  });

  it("refuse une entrée dans un lieu désactivé (RG-03)", async () => {
    const depot = await unLieu(db);
    await desactiverLieu(db, depot.id);

    const r = await enregistrerEntree(db, entree((await unArticle(db)).id, depot.id, "1", "1"));

    expect(!r.ok && r.erreur.code).toBe("LIEU_INACTIF");
  });

  it.each([
    ["article inconnu", { articleId: randomUUID() }, "INTROUVABLE"],
    ["lieu inconnu", { lieuId: randomUUID() }, "INTROUVABLE"],
    ["article non choisi", { articleId: "" }, "VALIDATION"],
    ["clé d'idempotence absente", { idempotencyKey: undefined }, "VALIDATION"],
  ])("refuse : %s", async (_cas, surcharge, code) => {
    const base = entree((await unArticle(db)).id, (await unLieu(db)).id, "1", "1");

    const r = await enregistrerEntree(db, { ...base, ...surcharge });

    expect(!r.ok && r.erreur.code).toBe(code);
  });

  it("est idempotente : le même envoi rejoué ne crée qu'un mouvement", async () => {
    const saisie = entree((await unArticle(db)).id, (await unLieu(db)).id, "5", "10");

    const premier = await enregistrerEntree(db, saisie);
    const rejeu = await enregistrerEntree(db, saisie);

    expect(rejeu).toEqual(premier);
    expect(await db.select().from(mouvement)).toHaveLength(1);
  });

  it.each([
    ["autre article", { autreArticle: true }],
    ["autre quantité", { quantite: "6" }],
    ["autre prix", { prixUnitaire: "11" }],
  ])(
    "refuse une clé déjà utilisée avec une autre saisie (%s) : jamais de faux succès",
    async (
      _cas,
      {
        autreArticle,
        ...difference
      }: { autreArticle?: boolean; quantite?: string; prixUnitaire?: string },
    ) => {
      const lieuId = (await unLieu(db)).id;
      const saisie = entree((await unArticle(db, "A1")).id, lieuId, "5", "10");
      await enregistrerEntree(db, saisie);
      const autre = await unArticle(db, "A2");

      const r = await enregistrerEntree(db, {
        ...saisie,
        ...difference,
        ...(autreArticle ? { articleId: autre.id } : {}),
      });

      expect(!r.ok && r.erreur.code).toBe("CONFLIT_IDEMPOTENCE");
      expect(await db.select().from(mouvement)).toHaveLength(1);
      expect((await etatArticle(autre.id)).quantiteTotale).toBe("0.000");
    },
  );

  it("considère « 5 » et « 5,000 » comme la même saisie lors d'un rejeu", async () => {
    const saisie = entree((await unArticle(db)).id, (await unLieu(db)).id, "5", "10");
    await enregistrerEntree(db, saisie);

    const rejeu = await enregistrerEntree(db, {
      ...saisie,
      quantite: "5,000",
      prixUnitaire: "10,00",
    });

    expect(rejeu.ok).toBe(true);
  });

  it("est idempotente même en cas de double envoi simultané", async () => {
    const saisie = entree((await unArticle(db)).id, (await unLieu(db)).id, "5", "10");

    const resultats = await Promise.all([
      enregistrerEntree(db, saisie),
      enregistrerEntree(db, saisie),
    ]);

    expect(resultats.every((r) => r.ok)).toBe(true);
    expect(await db.select().from(mouvement)).toHaveLength(1);
    expect((await db.select().from(stock))[0].quantite).toBe("5.000");
  });

  it("concurrence : 10 entrées simultanées sur le même article sont toutes comptées, sans dérive", async () => {
    const marteau = await unArticle(db);
    const magasin = await unLieu(db);

    await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        enregistrerEntree(db, entree(marteau.id, magasin.id, "1", String(10 + i))),
      ),
    );

    expect(await etatArticle(marteau.id)).toMatchObject({
      quantiteTotale: "10.000",
      valeurTotale: "145.0000",
    });
    expect((await db.select().from(stock))[0].quantite).toBe("10.000");
  });
});
