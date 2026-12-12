import { randomUUID } from "node:crypto";
import Decimal from "decimal.js";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { article, mouvement, stock } from "@/server/db/schema";
import { desactiverLieu } from "@/server/services/lieu-service";
import { enregistrerSortie } from "@/server/services/mouvements/sortie";
import { utiliserDbDeTest } from "./db-test";
import { unArticle, uneEntree, unLieu } from "./fixtures";

const db = utiliserDbDeTest();

const sortie = (articleId: string, lieuId: string, quantite: string, motif = "VENTE") => ({
  articleId,
  lieuId,
  quantite,
  motif,
  idempotencyKey: randomUUID(),
});

async function etatArticle(id: string) {
  const [a] = await db.select().from(article).where(eq(article.id, id));
  return a;
}

async function stockDans(articleId: string, lieuId: string) {
  const lignes = await db.select().from(stock).where(eq(stock.articleId, articleId));
  return lignes.find((l) => l.lieuId === lieuId)?.quantite;
}

describe("US-04 Enregistrer une sortie de stock", () => {
  it("scénario de la spec : 20 pièces, sortie de 3 en vente → 17 pièces", async () => {
    const marteau = await unArticle(db);
    const magasin = await unLieu(db);
    await uneEntree(db, marteau.id, magasin.id, "20", "55");

    const r = await enregistrerSortie(db, sortie(marteau.id, magasin.id, "3"));

    expect(r.ok && r.valeur).toMatchObject({
      stockLieu: "17",
      quantiteTotale: "17",
      coutMoyen: "55",
      valeur: "165",
    });
    expect(await stockDans(marteau.id, magasin.id)).toBe("17.000");
  });

  it("scénario de la spec : sortie du stock exact → 0, valeur de l'article à zéro", async () => {
    const marteau = await unArticle(db);
    const magasin = await unLieu(db);
    await uneEntree(db, marteau.id, magasin.id, "3", "33.33");

    const r = await enregistrerSortie(db, sortie(marteau.id, magasin.id, "3"));

    expect(r.ok && r.valeur.stockLieu).toBe("0");
    expect(await etatArticle(marteau.id)).toMatchObject({
      quantiteTotale: "0.000",
      valeurTotale: "0.0000",
    });
  });

  it("scénario de la spec : 2 pièces, sortie de 3 → « Stock insuffisant : 2 disponibles », rien ne change", async () => {
    const marteau = await unArticle(db);
    const magasin = await unLieu(db);
    await uneEntree(db, marteau.id, magasin.id, "2");

    const r = await enregistrerSortie(db, sortie(marteau.id, magasin.id, "3"));

    expect(r).toEqual({
      ok: false,
      erreur: { code: "STOCK_INSUFFISANT", message: "Stock insuffisant : 2 disponibles" },
    });
    expect(await stockDans(marteau.id, magasin.id)).toBe("2.000");
    expect(await db.select().from(mouvement).where(eq(mouvement.type, "SORTIE"))).toEqual([]);
  });

  it.each([
    ["1", "1 disponible"],
    ["2,5", "2,5 disponibles"],
  ])("accorde le message d'insuffisance (stock %s → « %s »)", async (stockInitial, attendu) => {
    const [cable] = await db
      .insert(article)
      .values({
        reference: "CAB",
        designation: "Câble",
        categorie: "QUINCAILLERIE",
        unite: "METRE",
      })
      .returning();
    const lieu = await unLieu(db);
    await uneEntree(db, cable.id, lieu.id, stockInitial);

    const r = await enregistrerSortie(db, sortie(cable.id, lieu.id, "10"));

    expect(!r.ok && r.erreur.message).toBe(`Stock insuffisant : ${attendu}`);
  });

  it("ne compte que le stock du lieu de sortie (RG-12)", async () => {
    const marteau = await unArticle(db);
    const magasin = await unLieu(db, "Magasin");
    const depot = await unLieu(db, "Dépôt");
    await uneEntree(db, marteau.id, depot.id, "50");

    const r = await enregistrerSortie(db, sortie(marteau.id, magasin.id, "1"));

    expect(!r.ok && r.erreur.message).toBe("Stock insuffisant : 0 disponible");
  });

  it("RG-13 : valorise au CMP commun et ne le modifie pas ; trace le motif et la valeur", async () => {
    const marteau = await unArticle(db);
    const magasin = await unLieu(db, "Magasin");
    const depot = await unLieu(db, "Dépôt");
    await uneEntree(db, marteau.id, magasin.id, "10", "50");
    await uneEntree(db, marteau.id, depot.id, "10", "60");

    const r = await enregistrerSortie(db, {
      ...sortie(marteau.id, magasin.id, "4", "CASSE_PERTE"),
      commentaire: "Manches cassés",
    });

    expect(r.ok && r.valeur).toMatchObject({
      coutMoyen: "55",
      valeur: "220",
      quantiteTotale: "16",
    });
    const [m] = await db.select().from(mouvement).where(eq(mouvement.type, "SORTIE"));
    expect(m).toMatchObject({
      lieuSourceId: magasin.id,
      lieuDestId: null,
      quantite: "4.000",
      prixUnitaire: "55.0000",
      valeur: "220.0000",
      motif: "CASSE_PERTE",
      commentaire: "Manches cassés",
    });
    expect(await etatArticle(marteau.id)).toMatchObject({
      quantiteTotale: "16.000",
      valeurTotale: "880.0000",
    });
  });

  it("après un stock vidé, une nouvelle entrée repart du nouveau prix d'achat", async () => {
    const marteau = await unArticle(db);
    const lieu = await unLieu(db);
    await uneEntree(db, marteau.id, lieu.id, "3", "33.33");
    await enregistrerSortie(db, sortie(marteau.id, lieu.id, "3"));

    const r = await uneEntree(db, marteau.id, lieu.id, "2", "40");

    expect(r.coutMoyen).toBe("40");
  });

  it.each([
    ["motif absent", { motif: undefined }, "VALIDATION"],
    ["motif inconnu", { motif: "VOL" }, "VALIDATION"],
    ["quantité nulle", { quantite: "0" }, "VALIDATION"],
    ["quantité décimale à la pièce", { quantite: "1,5" }, "VALIDATION"],
  ])("refuse : %s", async (_cas, surcharge, code) => {
    const marteau = await unArticle(db);
    const lieu = await unLieu(db);
    await uneEntree(db, marteau.id, lieu.id, "5");

    const r = await enregistrerSortie(db, { ...sortie(marteau.id, lieu.id, "1"), ...surcharge });

    expect(!r.ok && r.erreur.code).toBe(code);
  });

  it("accepte une quantité décimale au mètre", async () => {
    const [cable] = await db
      .insert(article)
      .values({
        reference: "CAB",
        designation: "Câble",
        categorie: "QUINCAILLERIE",
        unite: "METRE",
      })
      .returning();
    const lieu = await unLieu(db);
    await uneEntree(db, cable.id, lieu.id, "10", "6.2");

    const r = await enregistrerSortie(db, sortie(cable.id, lieu.id, "2,75"));

    expect(r.ok && r.valeur).toMatchObject({ stockLieu: "7.25", valeur: "17.05" });
  });

  it("refuse une sortie depuis un lieu désactivé", async () => {
    const depot = await unLieu(db);
    await desactiverLieu(db, depot.id);

    const r = await enregistrerSortie(db, sortie((await unArticle(db)).id, depot.id, "1"));

    expect(!r.ok && r.erreur.code).toBe("LIEU_INACTIF");
  });

  it("concurrence (ADR-0002) : deux sorties simultanées de 3 sur un stock de 5 → une seule passe", async () => {
    const marteau = await unArticle(db);
    const lieu = await unLieu(db);
    await uneEntree(db, marteau.id, lieu.id, "5");

    const resultats = await Promise.all([
      enregistrerSortie(db, sortie(marteau.id, lieu.id, "3")),
      enregistrerSortie(db, sortie(marteau.id, lieu.id, "3")),
    ]);

    expect(resultats.filter((r) => r.ok)).toHaveLength(1);
    expect(resultats.find((r) => !r.ok)).toMatchObject({
      erreur: { message: "Stock insuffisant : 2 disponibles" },
    });
    expect(await stockDans(marteau.id, lieu.id)).toBe("2.000");
  });

  it("concurrence : 10 sorties de 1 simultanées sur 10 → stock et valeur exactement à zéro", async () => {
    const marteau = await unArticle(db);
    const lieu = await unLieu(db);
    await uneEntree(db, marteau.id, lieu.id, "4", "10");
    await uneEntree(db, marteau.id, lieu.id, "6", "10.01");

    const resultats = await Promise.all(
      Array.from({ length: 10 }, () => enregistrerSortie(db, sortie(marteau.id, lieu.id, "1"))),
    );

    expect(resultats.every((r) => r.ok)).toBe(true);
    expect(await etatArticle(marteau.id)).toMatchObject({
      quantiteTotale: "0.000",
      valeurTotale: "0.0000",
    });
    const sorties = await db.select().from(mouvement).where(eq(mouvement.type, "SORTIE"));
    const totalSorti = sorties.reduce((t, m) => t.plus(m.valeur), new Decimal(0));
    expect(totalSorti.toString()).toBe("100.06");
  });

  it("idempotence : rejeu identique → un seul mouvement ; même clé avec un autre motif → refus", async () => {
    const marteau = await unArticle(db);
    const lieu = await unLieu(db);
    await uneEntree(db, marteau.id, lieu.id, "10");
    const saisie = sortie(marteau.id, lieu.id, "2");

    const premier = await enregistrerSortie(db, saisie);
    const rejeu = await enregistrerSortie(db, saisie);
    const autreMotif = await enregistrerSortie(db, { ...saisie, motif: "USAGE_INTERNE" });

    expect(rejeu).toEqual(premier);
    expect(!autreMotif.ok && autreMotif.erreur.code).toBe("CONFLIT_IDEMPOTENCE");
    expect(await stockDans(marteau.id, lieu.id)).toBe("8.000");
  });

  it("idempotence : une clé d'entrée réutilisée pour une sortie est refusée", async () => {
    const marteau = await unArticle(db);
    const lieu = await unLieu(db);
    const entree = await uneEntree(db, marteau.id, lieu.id, "10");
    const [m] = await db.select().from(mouvement).where(eq(mouvement.id, entree.mouvementId));

    const r = await enregistrerSortie(db, {
      ...sortie(marteau.id, lieu.id, "1"),
      idempotencyKey: m.idempotencyKey,
    });

    expect(!r.ok && r.erreur.code).toBe("CONFLIT_IDEMPOTENCE");
  });
});
