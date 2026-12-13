import Decimal from "decimal.js";
import { describe, expect, it } from "vitest";
import { filtresStockSchema, TAILLE_PAGE_STOCK } from "@/domain/stock";
import { article } from "@/server/db/schema";
import { archiverArticle, creerArticle } from "@/server/services/article-service";
import { desactiverLieu } from "@/server/services/lieu-service";
import { consulterStock, syntheseStock } from "@/server/services/stock-service";
import { utiliserDbDeTest } from "./db-test";
import { unArticle, uneEntree, unLieu } from "./fixtures";

const db = utiliserDbDeTest();
const filtres = (brut: Record<string, string> = {}) => filtresStockSchema.parse(brut);

async function unArticleDe(reference: string, categorie: string, unite = "PIECE") {
  const r = await creerArticle(db, {
    reference,
    designation: `Article ${reference}`,
    categorie,
    unite,
  });
  if (!r.ok) throw new Error(r.erreur.message);
  return r.valeur;
}

describe("US-07 Consulter le stock et sa valeur", () => {
  it("scénario de la spec : 12 pièces au CMP de 55 MAD → valeur 660 MAD", async () => {
    const marteau = await unArticle(db, "MAR-500");
    const magasin = await unLieu(db, "Magasin");
    await uneEntree(db, marteau.id, magasin.id, "6", "50");
    await uneEntree(db, marteau.id, magasin.id, "6", "60");

    const { lignes } = await consulterStock(db, filtres());

    expect(lignes[0]).toMatchObject({
      reference: "MAR-500",
      quantiteTotale: "12",
      coutMoyen: "55",
      valeur: "660",
      quantiteParLieu: { [magasin.id]: "12" },
    });
  });

  it("affiche la quantité dans chaque lieu (RG-23)", async () => {
    const cable = await unArticleDe("CAB", "QUINCAILLERIE", "METRE");
    const magasin = await unLieu(db, "Magasin");
    const depot = await unLieu(db, "Dépôt Nord");
    await uneEntree(db, cable.id, magasin.id, "25,5");
    await uneEntree(db, cable.id, depot.id, "100");

    const [ligne] = (await consulterStock(db, filtres())).lignes;

    expect(ligne.quantiteParLieu).toEqual({ [magasin.id]: "25.5", [depot.id]: "100" });
    expect(ligne.quantiteTotale).toBe("125.5");
  });

  it("affiche un article sans stock, à zéro et sans coût moyen", async () => {
    await unArticle(db);

    const [ligne] = (await consulterStock(db, filtres())).lignes;

    expect(ligne).toMatchObject({
      quantiteTotale: "0",
      coutMoyen: "0",
      valeur: "0",
      quantiteParLieu: {},
    });
  });

  describe("filtres (RG-25)", () => {
    it("scénario de la spec : seuls les articles ayant du stock au Dépôt Nord", async () => {
      const magasin = await unLieu(db, "Magasin");
      const depot = await unLieu(db, "Dépôt Nord");
      const auDepot = await unArticleDe("A-DEPOT", "OUTILLAGE");
      const auMagasin = await unArticleDe("B-MAGASIN", "OUTILLAGE");
      await unArticleDe("C-SANS-STOCK", "OUTILLAGE");
      await uneEntree(db, auDepot.id, depot.id, "1");
      await uneEntree(db, auMagasin.id, magasin.id, "1");

      const { lignes } = await consulterStock(db, filtres({ lieuId: depot.id }));

      expect(lignes.map((l) => l.reference)).toEqual(["A-DEPOT"]);
    });

    it("filtre par catégorie et par texte (sans accents)", async () => {
      await unArticleDe("SEC-01", "JARDINAGE");
      await creerArticle(db, {
        reference: "SEC-02",
        designation: "Sécateur",
        categorie: "JARDINAGE",
        unite: "PIECE",
      });
      await unArticleDe("MAR-01", "OUTILLAGE");

      expect((await consulterStock(db, filtres({ categorie: "JARDINAGE" }))).total).toBe(2);
      expect(
        (
          await consulterStock(db, filtres({ categorie: "JARDINAGE", texte: "secateur" }))
        ).lignes.map((l) => l.reference),
      ).toEqual(["SEC-02"]);
    });

    it("trie par valeur puis par quantité, décroissantes", async () => {
      const lieu = await unLieu(db);
      const cher = await unArticleDe("A-CHER", "OUTILLAGE");
      const nombreux = await unArticleDe("B-NOMBREUX", "OUTILLAGE");
      await uneEntree(db, cher.id, lieu.id, "1", "1000");
      await uneEntree(db, nombreux.id, lieu.id, "50", "1");

      const parValeur = await consulterStock(db, filtres({ tri: "valeur" }));
      const parQuantite = await consulterStock(db, filtres({ tri: "quantite" }));

      expect(parValeur.lignes.map((l) => l.reference)).toEqual(["A-CHER", "B-NOMBREUX"]);
      expect(parQuantite.lignes.map((l) => l.reference)).toEqual(["B-NOMBREUX", "A-CHER"]);
    });

    it("masque les articles archivés par défaut (RG-26)", async () => {
      const ancien = await unArticleDe("ANCIEN", "OUTILLAGE");
      await archiverArticle(db, ancien.id);

      expect((await consulterStock(db, filtres())).total).toBe(0);
      expect((await consulterStock(db, filtres({ inclureArchives: "1" }))).lignes[0].archive).toBe(
        true,
      );
    });

    it("tronque une recherche trop longue au lieu de l'ignorer", () => {
      expect(filtresStockSchema.parse({ texte: "x".repeat(150) }).texte).toHaveLength(100);
    });

    it("ignore les filtres invalides au lieu d'échouer", () => {
      expect(
        filtres({
          lieuId: "pas-un-uuid",
          categorie: "PLOMBERIE",
          tri: "prix",
          page: "-3",
          inclureArchives: "oui",
        }),
      ).toEqual({ tri: "reference", page: 1, inclureArchives: false });
    });
  });

  it("pagine par 50 et ramène une page trop grande à la dernière page", async () => {
    await db.insert(article).values(
      Array.from({ length: TAILLE_PAGE_STOCK + 1 }, (_, i) => ({
        reference: `ART-${String(i).padStart(3, "0")}`,
        designation: "Article",
        categorie: "OUTILLAGE" as const,
        unite: "PIECE" as const,
      })),
    );

    const premiere = await consulterStock(db, filtres());
    const audela = await consulterStock(db, filtres({ page: "99" }));

    expect(premiere).toMatchObject({ total: 51, nombrePages: 2, page: 1 });
    expect(premiere.lignes).toHaveLength(50);
    expect(audela.page).toBe(2);
    expect(audela.lignes.map((l) => l.reference)).toEqual(["ART-050"]);
  });

  it("ne fait pas de requête par article (pas de N+1)", async () => {
    const lieu = await unLieu(db);
    for (let i = 0; i < 5; i++) {
      const a = await unArticleDe(`N1-${i}`, "OUTILLAGE");
      await uneEntree(db, a.id, lieu.id, "1");
    }
    let requetes = 0;
    const espion = new Proxy(db, {
      get(cible, prop, recepteur) {
        if (prop === "select") requetes++;
        return Reflect.get(cible, prop, recepteur);
      },
    });

    await consulterStock(espion, filtres());

    expect(requetes).toBe(3);
  });
});

describe("US-07 Tableau de bord (RG-24)", () => {
  it("scénario de la spec : valeur totale = somme par lieu = somme par catégorie", async () => {
    const magasin = await unLieu(db, "Magasin");
    const depot = await unLieu(db, "Dépôt Nord");
    const marteau = await unArticleDe("MAR", "OUTILLAGE");
    const cable = await unArticleDe("CAB", "QUINCAILLERIE", "METRE");
    const lasure = await unArticleDe("LAS", "MENUISERIE", "LITRE");
    await uneEntree(db, marteau.id, magasin.id, "10", "50");
    await uneEntree(db, marteau.id, depot.id, "10", "60");
    await uneEntree(db, cable.id, depot.id, "100", "6.20");
    await uneEntree(db, cable.id, magasin.id, "25,5", "6.80");
    await uneEntree(db, lasure.id, magasin.id, "7,5", "68");
    await uneEntree(db, lasure.id, depot.id, "4", "72");

    const s = await syntheseStock(db);
    const somme = (valeurs: string[]) => valeurs.reduce((t, v) => t.plus(v), new Decimal(0));

    expect(s.valeurTotale).toBe("2691.4");
    expect(somme(s.parLieu.map((l) => l.valeur)).toFixed(2)).toBe("2691.40");
    expect(somme(s.parCategorie.map((c) => c.valeur)).toFixed(2)).toBe("2691.40");
    // Ordre des catégories : celui de leur déclaration (le même que dans les formulaires)
    expect(s.parCategorie).toEqual([
      { categorie: "QUINCAILLERIE", valeur: "793.4" },
      { categorie: "MENUISERIE", valeur: "798" },
      { categorie: "OUTILLAGE", valeur: "1100" },
    ]);
  });

  it("valorise chaque lieu au coût moyen commun de l'article (H3)", async () => {
    const magasin = await unLieu(db, "Magasin");
    const depot = await unLieu(db, "Dépôt Nord");
    const marteau = await unArticleDe("MAR", "OUTILLAGE");
    await uneEntree(db, marteau.id, magasin.id, "10", "50");
    await uneEntree(db, marteau.id, depot.id, "10", "60");

    const { parLieu } = await syntheseStock(db);

    // CMP 55 : chaque lieu vaut 10 × 55, et non son prix d'achat propre (500 / 600)
    expect(parLieu).toEqual([
      { lieuId: depot.id, nom: "Dépôt Nord", valeur: "550" },
      { lieuId: magasin.id, nom: "Magasin", valeur: "550" },
    ]);
  });

  it("affiche les lieux actifs vides à zéro et ignore les lieux désactivés", async () => {
    await unLieu(db, "Atelier");
    const ancien = await unLieu(db, "Ancien");
    await desactiverLieu(db, ancien.id);

    const s = await syntheseStock(db);

    expect(s).toMatchObject({ valeurTotale: "0", parCategorie: [] });
    expect(s.parLieu.map((l) => [l.nom, l.valeur])).toEqual([["Atelier", "0"]]);
  });

  it("compte les articles actifs, archivés exclus, quels que soient les filtres de la vue", async () => {
    await unArticleDe("MAR", "OUTILLAGE");
    await unArticleDe("CAB", "QUINCAILLERIE", "METRE");
    const ancien = await unArticleDe("OLD", "OUTILLAGE");
    await archiverArticle(db, ancien.id);

    const s = await syntheseStock(db);

    expect(s.nombreArticles).toBe(2);
  });

  it("compte zéro article sur une base vide", async () => {
    expect((await syntheseStock(db)).nombreArticles).toBe(0);
  });

  it("reste exact avec des CMP non ronds (pas d'écart à l'affichage)", async () => {
    const lieu1 = await unLieu(db, "L1");
    const lieu2 = await unLieu(db, "L2");
    const lieu3 = await unLieu(db, "L3");
    const a = await unArticleDe("TIERS", "OUTILLAGE");
    await uneEntree(db, a.id, lieu1.id, "1", "10");
    await uneEntree(db, a.id, lieu2.id, "1", "10");
    await uneEntree(db, a.id, lieu3.id, "1", "10.01");

    const s = await syntheseStock(db);
    const sommeLieux = s.parLieu.reduce((t, l) => t.plus(l.valeur), new Decimal(0));

    expect(sommeLieux.toFixed(2)).toBe(new Decimal(s.valeurTotale).toFixed(2));
  });
});
