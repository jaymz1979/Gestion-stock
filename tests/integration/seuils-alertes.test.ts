import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { article } from "@/server/db/schema";
import { compterAlertes, listerAlertes } from "@/server/services/alertes-service";
import { archiverArticle } from "@/server/services/article-service";
import { desactiverLieu } from "@/server/services/lieu-service";
import { enregistrerSortie } from "@/server/services/mouvements/sortie";
import { enregistrerTransfert } from "@/server/services/mouvements/transfert";
import { definirSeuils, lireSeuils } from "@/server/services/seuils-service";
import { utiliserDbDeTest } from "./db-test";
import { unArticle, uneEntree, unLieu } from "./fixtures";

const db = utiliserDbDeTest();

const seuil = (articleId: string, lieuId: string, valeur: string) =>
  definirSeuils(db, { articleId, seuils: [{ lieuId, seuil: valeur }] });

const sortie = (articleId: string, lieuId: string, quantite: string) =>
  enregistrerSortie(db, {
    articleId,
    lieuId,
    quantite,
    motif: "VENTE",
    idempotencyKey: randomUUID(),
  });

const enAlerte = async () => (await listerAlertes(db)).map((a) => `${a.reference} / ${a.lieu}`);

describe("US-09 Définir des seuils (RG-29)", () => {
  it("définit, modifie puis retire un seuil (saisie vide)", async () => {
    const marteau = await unArticle(db);
    const magasin = await unLieu(db, "Magasin");
    await uneEntree(db, marteau.id, magasin.id, "6");

    await seuil(marteau.id, magasin.id, "5");
    expect((await lireSeuils(db, marteau.id))[0]).toMatchObject({ seuil: "5", stock: "6" });
    await seuil(marteau.id, magasin.id, "8");
    expect((await lireSeuils(db, marteau.id))[0].seuil).toBe("8");
    await seuil(marteau.id, magasin.id, "");
    expect((await lireSeuils(db, marteau.id))[0]).toMatchObject({ seuil: null, stock: "6" });
  });

  it("accepte un seuil pour un lieu où l'article n'a jamais eu de stock (stock 0)", async () => {
    const marteau = await unArticle(db);
    const atelier = await unLieu(db, "Atelier");

    const r = await seuil(marteau.id, atelier.id, "3");

    expect(r.ok && r.valeur).toEqual([
      { lieuId: atelier.id, lieu: "Atelier", stock: "0", seuil: "3" },
    ]);
  });

  it("lit un seuil par lieu actif, sans stock ni seuil à zéro / vide", async () => {
    const marteau = await unArticle(db);
    await unLieu(db, "B");
    await unLieu(db, "A");

    expect((await lireSeuils(db, marteau.id)).map((l) => [l.lieu, l.stock, l.seuil])).toEqual([
      ["A", "0", null],
      ["B", "0", null],
    ]);
  });

  it("enregistre tous les seuils ou aucun (un seuil invalide annule l'ensemble)", async () => {
    const marteau = await unArticle(db);
    const a = await unLieu(db, "A");
    const b = await unLieu(db, "B");

    const r = await definirSeuils(db, {
      articleId: marteau.id,
      seuils: [
        { lieuId: a.id, seuil: "4" },
        { lieuId: b.id, seuil: "2,5" },
      ],
    });

    expect(!r.ok && r.erreur.message).toBe("Seuil entier attendu");
    expect((await lireSeuils(db, marteau.id)).every((l) => l.seuil === null)).toBe(true);
  });

  it.each([
    ["article archivé", "ARTICLE_ARCHIVE"],
    ["lieu désactivé", "LIEU_INACTIF"],
  ])("refuse : %s", async (cas, code) => {
    const marteau = await unArticle(db);
    const lieu = await unLieu(db);
    if (cas === "article archivé") await archiverArticle(db, marteau.id);
    else await desactiverLieu(db, lieu.id);

    const r = await seuil(marteau.id, lieu.id, "1");

    expect(!r.ok && r.erreur.code).toBe(code);
  });

  it("ne perd ni le seuil ni les quantités quand un seuil et des mouvements sont simultanés", async () => {
    const marteau = await unArticle(db);
    const magasin = await unLieu(db, "Magasin");
    await uneEntree(db, marteau.id, magasin.id, "10");

    await Promise.all([
      seuil(marteau.id, magasin.id, "4"),
      sortie(marteau.id, magasin.id, "1"),
      sortie(marteau.id, magasin.id, "2"),
      uneEntree(db, marteau.id, magasin.id, "5"),
    ]);

    expect((await lireSeuils(db, marteau.id))[0]).toMatchObject({ stock: "12", seuil: "4" });
  });
});

describe("US-09 Alertes de réapprovisionnement", () => {
  it("scénario de la spec : seuil 5, stock 6, sortie de 1 → « MAR-500 / Magasin » en alerte", async () => {
    const marteau = await unArticle(db, "MAR-500");
    const magasin = await unLieu(db, "Magasin");
    await uneEntree(db, marteau.id, magasin.id, "6");
    await seuil(marteau.id, magasin.id, "5");
    expect(await enAlerte()).toEqual([]);

    await sortie(marteau.id, magasin.id, "1");

    expect(await enAlerte()).toEqual(["MAR-500 / Magasin"]);
  });

  it("scénario de la spec : stock 5 pour un seuil de 5, entrée de 1 → fin d'alerte (RG-33)", async () => {
    const marteau = await unArticle(db, "MAR-500");
    const magasin = await unLieu(db, "Magasin");
    await uneEntree(db, marteau.id, magasin.id, "5");
    await seuil(marteau.id, magasin.id, "5");
    expect(await enAlerte()).toEqual(["MAR-500 / Magasin"]);

    await uneEntree(db, marteau.id, magasin.id, "1");

    expect(await enAlerte()).toEqual([]);
  });

  it("scénario de la spec : sans seuil, un stock à 0 n'est pas en alerte", async () => {
    const vis = await unArticle(db, "VIS-4x40");
    const magasin = await unLieu(db, "Magasin");
    await uneEntree(db, vis.id, magasin.id, "3");
    await sortie(vis.id, magasin.id, "3");

    expect(await enAlerte()).toEqual([]);
  });

  it("RG-31 : article, lieu, stock, seuil et quantité manquante (décimaux)", async () => {
    const [cable] = await db
      .insert(article)
      .values({
        reference: "CAB",
        designation: "Câble",
        categorie: "QUINCAILLERIE",
        unite: "METRE",
      })
      .returning();
    const depot = await unLieu(db, "Dépôt");
    await uneEntree(db, cable.id, depot.id, "2,5");
    await seuil(cable.id, depot.id, "10");

    expect(await listerAlertes(db)).toEqual([
      {
        articleId: cable.id,
        reference: "CAB",
        designation: "Câble",
        unite: "METRE",
        lieuId: depot.id,
        lieu: "Dépôt",
        stock: "2.5",
        seuil: "10",
        manquant: "7.5",
      },
    ]);
  });

  it("alerte par lieu : un transfert peut déclencher l'alerte au départ et la lever à l'arrivée", async () => {
    const marteau = await unArticle(db, "MAR");
    const depot = await unLieu(db, "Dépôt");
    const magasin = await unLieu(db, "Magasin");
    await uneEntree(db, marteau.id, depot.id, "10");
    await definirSeuils(db, {
      articleId: marteau.id,
      seuils: [
        { lieuId: depot.id, seuil: "6" },
        { lieuId: magasin.id, seuil: "2" },
      ],
    });
    expect(await enAlerte()).toEqual(["MAR / Magasin"]);

    await enregistrerTransfert(db, {
      articleId: marteau.id,
      lieuSourceId: depot.id,
      lieuDestId: magasin.id,
      quantite: "5",
      idempotencyKey: randomUUID(),
    });

    expect(await enAlerte()).toEqual(["MAR / Dépôt"]);
  });

  it("ignore les lieux désactivés ; trie par lieu puis par référence ; compteur identique à la liste", async () => {
    const a1 = await unArticle(db, "B-ART");
    const a2 = await unArticle(db, "A-ART");
    const atelier = await unLieu(db, "Atelier");
    const magasin = await unLieu(db, "Magasin");
    const ancien = await unLieu(db, "Ancien");
    for (const a of [a1, a2]) for (const l of [atelier, magasin]) await seuil(a.id, l.id, "1");
    await seuil(a1.id, ancien.id, "1");
    await desactiverLieu(db, ancien.id);

    expect(await enAlerte()).toEqual([
      "A-ART / Atelier",
      "B-ART / Atelier",
      "A-ART / Magasin",
      "B-ART / Magasin",
    ]);
    expect(await compterAlertes(db)).toBe(4);
  });

  it("borne la liste à la limite demandée, dans le même ordre ; le compteur garde le total", async () => {
    const a1 = await unArticle(db, "B-ART");
    const a2 = await unArticle(db, "A-ART");
    const atelier = await unLieu(db, "Atelier");
    const magasin = await unLieu(db, "Magasin");
    for (const a of [a1, a2]) for (const l of [atelier, magasin]) await seuil(a.id, l.id, "1");

    const apercu = await listerAlertes(db, { limite: 3 });

    expect(apercu.map((a) => `${a.reference} / ${a.lieu}`)).toEqual([
      "A-ART / Atelier",
      "B-ART / Atelier",
      "A-ART / Magasin",
    ]);
    expect(await compterAlertes(db)).toBe(4);
    expect(await listerAlertes(db, { limite: 10 })).toHaveLength(4);
  });
});
