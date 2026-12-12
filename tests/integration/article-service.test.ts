import { describe, expect, it } from "vitest";
import {
  archiverArticle,
  creerArticle,
  modifierArticle,
  listerArticlesSelectionnables,
  rechercherArticles,
  trouverArticle,
} from "@/server/services/article-service";
import { article } from "@/server/db/schema";
import { utiliserDbDeTest } from "./db-test";
import { uneEntree, unArticle, unLieu } from "./fixtures";

const db = utiliserDbDeTest();

const vis = {
  reference: "VIS-4x40",
  designation: "Vis bois 4x40 (boîte de 200)",
  categorie: "QUINCAILLERIE",
  unite: "LOT",
};

describe("US-02 Gérer le catalogue d'articles", () => {
  it("crée un article avec un stock total à zéro", async () => {
    const resultat = await creerArticle(db, vis);

    expect(resultat.ok).toBe(true);
    if (!resultat.ok) return;
    expect(resultat.valeur).toMatchObject({
      reference: "VIS-4x40",
      categorie: "QUINCAILLERIE",
      unite: "LOT",
      archive: false,
    });
    expect(resultat.valeur.quantiteTotale).toBe("0.000");
  });

  it("refuse une référence en double, sans tenir compte de la casse (RG-04)", async () => {
    await creerArticle(db, vis);

    const resultat = await creerArticle(db, { ...vis, reference: "vis-4X40" });

    expect(resultat).toEqual({
      ok: false,
      erreur: { code: "REFERENCE_EXISTANTE", message: "Cette référence existe déjà" },
    });
  });

  it.each([
    ["sans référence", { ...vis, reference: "" }],
    ["référence avec espace", { ...vis, reference: "VIS 4x40" }],
    ["sans désignation", { ...vis, designation: " " }],
    ["catégorie inconnue", { ...vis, categorie: "PLOMBERIE" }],
    ["unité inconnue", { ...vis, unite: "BOITE" }],
  ])("refuse un article %s", async (_cas, entree) => {
    const resultat = await creerArticle(db, entree);

    expect(!resultat.ok && resultat.erreur.code).toBe("VALIDATION");
  });

  it("modifie la désignation, la catégorie et l'unité d'un article sans mouvement", async () => {
    const marteau = await unArticle(db);

    const resultat = await modifierArticle(db, marteau.id, {
      designation: "Marteau de menuisier 500 g",
      categorie: "MENUISERIE",
      unite: "LOT",
      version: marteau.version,
    });

    expect(resultat.ok && resultat.valeur).toMatchObject({
      designation: "Marteau de menuisier 500 g",
      categorie: "MENUISERIE",
      unite: "LOT",
      version: 2,
    });
  });

  it("refuse le changement d'unité après un mouvement (RG-05)", async () => {
    const marteau = await unArticle(db);
    await uneEntree(db, marteau.id, (await unLieu(db)).id, "3");

    const resultat = await modifierArticle(db, marteau.id, {
      designation: marteau.designation,
      categorie: marteau.categorie,
      unite: "METRE",
      version: marteau.version,
    });

    expect(!resultat.ok && resultat.erreur.code).toBe("UNITE_VERROUILLEE");
  });

  it("autorise les autres modifications après un mouvement si l'unité ne change pas", async () => {
    const marteau = await unArticle(db);
    await uneEntree(db, marteau.id, (await unLieu(db)).id, "3");

    const resultat = await modifierArticle(db, marteau.id, {
      designation: "Marteau 500 g manche bois",
      categorie: marteau.categorie,
      unite: marteau.unite,
      version: marteau.version,
    });

    expect(resultat.ok).toBe(true);
  });

  it("archive un article sans stock : il disparaît de la recherche par défaut (RG-06)", async () => {
    const marteau = await unArticle(db);

    expect((await archiverArticle(db, marteau.id)).ok).toBe(true);
    expect(await rechercherArticles(db)).toEqual([]);
    expect(await rechercherArticles(db, { inclureArchives: true })).toHaveLength(1);
  });

  it("refuse la modification d'un article archivé", async () => {
    const marteau = await unArticle(db);
    await archiverArticle(db, marteau.id);

    const resultat = await modifierArticle(db, marteau.id, {
      designation: "Autre",
      categorie: marteau.categorie,
      unite: marteau.unite,
      version: marteau.version + 1,
    });

    expect(!resultat.ok && resultat.erreur.code).toBe("ARTICLE_ARCHIVE");
  });

  it("refuse l'archivage d'un article qui a du stock (RG-06)", async () => {
    const marteau = await unArticle(db);
    await uneEntree(db, marteau.id, (await unLieu(db)).id, "3");

    const resultat = await archiverArticle(db, marteau.id);

    expect(!resultat.ok && resultat.erreur.code).toBe("ARTICLE_NON_VIDE");
  });

  it("refuse une modification fondée sur une version périmée (modification concurrente)", async () => {
    const marteau = await unArticle(db);
    const premier = { designation: "Onglet 1", categorie: marteau.categorie, unite: marteau.unite };
    expect((await modifierArticle(db, marteau.id, { ...premier, version: 1 })).ok).toBe(true);

    const second = await modifierArticle(db, marteau.id, {
      ...premier,
      designation: "Onglet 2",
      version: 1,
    });

    expect(!second.ok && second.erreur.code).toBe("CONFLIT_VERSION");
    expect((await trouverArticle(db, marteau.id))?.designation).toBe("Onglet 1");
  });

  it.each([
    ["modifier", (id: string) => modifierArticle(db, id, { ...vis, version: 1 })],
    ["archiver", (id: string) => archiverArticle(db, id)],
  ])("%s : un identifiant malformé est traité comme introuvable", async (_cas, operation) => {
    const resultat = await operation("abc");

    expect(!resultat.ok && resultat.erreur.code).toBe("INTROUVABLE");
  });

  it("trouverArticle renvoie undefined pour un identifiant malformé", async () => {
    expect(await trouverArticle(db, "abc")).toBeUndefined();
  });

  it("n'expose que les champs du domaine (pas de colonne technique de la base)", async () => {
    const resultat = await creerArticle(db, vis);

    expect(resultat.ok && Object.keys(resultat.valeur).sort()).toEqual([
      "archive",
      "categorie",
      "designation",
      "id",
      "quantiteTotale",
      "reference",
      "unite",
      "version",
    ]);
  });

  it("propose à la saisie TOUS les articles actifs, au-delà de la limite de la recherche", async () => {
    await db.insert(article).values(
      Array.from({ length: 101 }, (_, i) => ({
        reference: `ART-${String(i).padStart(3, "0")}`,
        designation: "Article",
        categorie: "OUTILLAGE" as const,
        unite: "PIECE" as const,
      })),
    );
    await archiverArticle(db, (await rechercherArticles(db, { texte: "ART-000" }))[0].id);

    const proposes = await listerArticlesSelectionnables(db);

    expect(proposes).toHaveLength(100);
    expect(proposes.map((a) => a.reference)).toContain("ART-100");
    expect(proposes.map((a) => a.reference)).not.toContain("ART-000");
    expect(Object.keys(proposes[0]).sort()).toEqual(["designation", "id", "reference", "unite"]);
  });

  describe("recherche (RG-07)", () => {
    it("trouve un article sans tenir compte des accents ni de la casse", async () => {
      await creerArticle(db, {
        reference: "SEC-01",
        designation: "Sécateur à lame franche",
        categorie: "JARDINAGE",
        unite: "PIECE",
      });

      const resultats = await rechercherArticles(db, { texte: "SECATEUR" });

      expect(resultats.map((a) => a.reference)).toEqual(["SEC-01"]);
    });

    it("cherche aussi dans la référence", async () => {
      await creerArticle(db, vis);
      await unArticle(db);

      expect((await rechercherArticles(db, { texte: "vis-4" })).map((a) => a.reference)).toEqual([
        "VIS-4x40",
      ]);
    });

    it("traite % et _ comme du texte, pas comme des jokers", async () => {
      await creerArticle(db, vis);

      expect(await rechercherArticles(db, { texte: "%" })).toEqual([]);
      expect(await rechercherArticles(db, { texte: "_" })).toEqual([]);
    });

    it("renvoie tous les articles actifs, triés par référence, sans texte", async () => {
      await creerArticle(db, vis);
      await unArticle(db);

      expect((await rechercherArticles(db)).map((a) => a.reference)).toEqual([
        "MAR-500",
        "VIS-4x40",
      ]);
    });
  });
});
