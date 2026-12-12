import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { article, mouvement, stock } from "@/server/db/schema";
import { desactiverLieu } from "@/server/services/lieu-service";
import { enregistrerSortie } from "@/server/services/mouvements/sortie";
import { enregistrerTransfert } from "@/server/services/mouvements/transfert";
import { utiliserDbDeTest } from "./db-test";
import { unArticle, uneEntree, unLieu } from "./fixtures";

const db = utiliserDbDeTest();

const transfert = (
  articleId: string,
  lieuSourceId: string,
  lieuDestId: string,
  quantite: string,
) => ({
  articleId,
  lieuSourceId,
  lieuDestId,
  quantite,
  idempotencyKey: randomUUID(),
});

async function stocks(articleId: string) {
  const lignes = await db.select().from(stock).where(eq(stock.articleId, articleId));
  return Object.fromEntries(lignes.map((l) => [l.lieuId, l.quantite]));
}

async function valorisation(articleId: string) {
  const [a] = await db.select().from(article).where(eq(article.id, articleId));
  return { quantiteTotale: a.quantiteTotale, valeurTotale: a.valeurTotale };
}

/** 10 au Dépôt Nord (à 50) et 2 au Magasin (à 56) : CMP 51. */
async function situationDeLaSpec() {
  const marteau = await unArticle(db);
  const depot = await unLieu(db, "Dépôt Nord");
  const magasin = await unLieu(db, "Magasin");
  await uneEntree(db, marteau.id, depot.id, "10", "50");
  await uneEntree(db, marteau.id, magasin.id, "2", "56");
  return { marteau, depot, magasin };
}

describe("US-05 Transférer du stock entre deux lieux", () => {
  it("scénario de la spec : 5 du Dépôt Nord vers le Magasin → 5 et 7, total 12", async () => {
    const { marteau, depot, magasin } = await situationDeLaSpec();

    const r = await enregistrerTransfert(db, transfert(marteau.id, depot.id, magasin.id, "5"));

    expect(r.ok && r.valeur).toMatchObject({
      depart: { nom: "Dépôt Nord", stock: "5" },
      arrivee: { nom: "Magasin", stock: "7" },
      quantiteTotale: "12",
    });
    expect(await stocks(marteau.id)).toEqual({ [depot.id]: "5.000", [magasin.id]: "7.000" });
  });

  it("RG-17 : quantité et valeur totales de l'article inchangées", async () => {
    const { marteau, depot, magasin } = await situationDeLaSpec();
    const avant = await valorisation(marteau.id);

    await enregistrerTransfert(db, transfert(marteau.id, depot.id, magasin.id, "5"));

    expect(await valorisation(marteau.id)).toEqual(avant);
  });

  it("trace un seul mouvement TRANSFERT, valorisé au CMP pour information", async () => {
    const { marteau, depot, magasin } = await situationDeLaSpec();

    await enregistrerTransfert(db, {
      ...transfert(marteau.id, depot.id, magasin.id, "5"),
      commentaire: "Réassort",
    });

    const transferts = await db.select().from(mouvement).where(eq(mouvement.type, "TRANSFERT"));
    expect(transferts).toHaveLength(1);
    expect(transferts[0]).toMatchObject({
      lieuSourceId: depot.id,
      lieuDestId: magasin.id,
      quantite: "5.000",
      prixUnitaire: "51.0000",
      valeur: "255.0000",
      commentaire: "Réassort",
    });
  });

  it("crée la ligne de stock à l'arrivée si le lieu n'avait pas cet article", async () => {
    const { marteau, depot } = await situationDeLaSpec();
    const atelier = await unLieu(db, "Atelier");

    const r = await enregistrerTransfert(db, transfert(marteau.id, depot.id, atelier.id, "3"));

    expect(r.ok && r.valeur.arrivee).toEqual({ nom: "Atelier", stock: "3" });
  });

  it("transfère tout le stock du départ (le départ tombe à 0)", async () => {
    const { marteau, depot, magasin } = await situationDeLaSpec();

    const r = await enregistrerTransfert(db, transfert(marteau.id, depot.id, magasin.id, "10"));

    expect(r.ok && r.valeur.depart.stock).toBe("0");
  });

  it("scénario de la spec : même lieu → refusé", async () => {
    const { marteau, magasin } = await situationDeLaSpec();

    const r = await enregistrerTransfert(db, transfert(marteau.id, magasin.id, magasin.id, "1"));

    expect(r).toEqual({
      ok: false,
      erreur: {
        code: "VALIDATION",
        message: "Le lieu d'arrivée doit être différent du lieu de départ",
      },
    });
  });

  it("scénario de la spec : 1 au départ, transfert de 5 → refusé, aucun stock modifié", async () => {
    const marteau = await unArticle(db);
    const depot = await unLieu(db, "Dépôt Nord");
    const magasin = await unLieu(db, "Magasin");
    await uneEntree(db, marteau.id, depot.id, "1");

    const r = await enregistrerTransfert(db, transfert(marteau.id, depot.id, magasin.id, "5"));

    expect(r).toEqual({
      ok: false,
      erreur: { code: "STOCK_INSUFFISANT", message: "Stock insuffisant au départ : 1 disponible" },
    });
    expect(await stocks(marteau.id)).toEqual({ [depot.id]: "1.000" });
    expect(await db.select().from(mouvement).where(eq(mouvement.type, "TRANSFERT"))).toEqual([]);
  });

  it("refuse si le départ n'a aucun stock de l'article", async () => {
    const marteau = await unArticle(db);
    const a = await unLieu(db, "A");
    const b = await unLieu(db, "B");

    const r = await enregistrerTransfert(db, transfert(marteau.id, a.id, b.id, "1"));

    expect(!r.ok && r.erreur.message).toBe("Stock insuffisant au départ : 0 disponible");
  });

  describe("identifiants non canoniques (revue PR #8)", () => {
    it("accepte des identifiants en majuscules comme leurs équivalents en minuscules", async () => {
      const { marteau, depot, magasin } = await situationDeLaSpec();

      const r = await enregistrerTransfert(
        db,
        transfert(marteau.id.toUpperCase(), depot.id.toUpperCase(), magasin.id, "5"),
      );

      expect(r.ok && r.valeur).toMatchObject({ depart: { stock: "5" }, arrivee: { stock: "7" } });
    });

    it("refuse le même lieu écrit avec une casse différente (RG-14, message métier)", async () => {
      const { marteau, magasin } = await situationDeLaSpec();

      const r = await enregistrerTransfert(
        db,
        transfert(marteau.id, magasin.id, magasin.id.toUpperCase(), "1"),
      );

      expect(!r.ok && r.erreur.message).toBe(
        "Le lieu d'arrivée doit être différent du lieu de départ",
      );
    });

    it("reconnaît un rejeu identique envoyé avec une autre casse (pas de faux conflit)", async () => {
      const { marteau, depot, magasin } = await situationDeLaSpec();
      const saisie = transfert(marteau.id, depot.id, magasin.id, "2");
      const premier = await enregistrerTransfert(db, saisie);

      const rejeu = await enregistrerTransfert(db, {
        ...saisie,
        articleId: saisie.articleId.toUpperCase(),
        lieuSourceId: saisie.lieuSourceId.toUpperCase(),
        idempotencyKey: saisie.idempotencyKey.toUpperCase(),
      });

      expect(rejeu).toEqual(premier);
    });
  });

  it.each([
    ["départ désactivé", "depart"],
    ["arrivée désactivée", "arrivee"],
  ])("refuse : %s, sans rien modifier (RG-16)", async (_cas, quel) => {
    const { marteau, depot, magasin } = await situationDeLaSpec();
    const atelier = await unLieu(db, "Atelier");
    await desactiverLieu(db, atelier.id);
    const [source, dest] = quel === "depart" ? [atelier.id, magasin.id] : [depot.id, atelier.id];
    const avant = await stocks(marteau.id);

    const r = await enregistrerTransfert(db, transfert(marteau.id, source, dest, "1"));

    expect(!r.ok && r.erreur.code).toBe("LIEU_INACTIF");
    expect(await stocks(marteau.id)).toEqual(avant);
  });

  it.each([
    ["quantité nulle", "0"],
    ["quantité décimale à la pièce", "1,5"],
  ])("refuse : %s", async (_cas, quantite) => {
    const { marteau, depot, magasin } = await situationDeLaSpec();

    const r = await enregistrerTransfert(db, transfert(marteau.id, depot.id, magasin.id, quantite));

    expect(!r.ok && r.erreur.code).toBe("VALIDATION");
  });

  it("concurrence : transfert et sortie simultanés sur un départ de 5 (3 + 3) → un seul passe", async () => {
    const marteau = await unArticle(db);
    const depot = await unLieu(db, "Dépôt");
    const magasin = await unLieu(db, "Magasin");
    await uneEntree(db, marteau.id, depot.id, "5");

    const resultats = await Promise.all([
      enregistrerTransfert(db, transfert(marteau.id, depot.id, magasin.id, "3")),
      enregistrerSortie(db, {
        articleId: marteau.id,
        lieuId: depot.id,
        quantite: "3",
        motif: "VENTE",
        idempotencyKey: randomUUID(),
      }),
    ]);

    expect(resultats.filter((r) => r.ok)).toHaveLength(1);
    const s = await stocks(marteau.id);
    expect(s[depot.id]).toBe("2.000");
  });

  it("concurrence : 20 transferts croisés A↔B simultanés → aucun interblocage, total conservé", async () => {
    const marteau = await unArticle(db);
    const a = await unLieu(db, "A");
    const b = await unLieu(db, "B");
    await uneEntree(db, marteau.id, a.id, "50", "10");
    await uneEntree(db, marteau.id, b.id, "50", "10");

    const resultats = await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        enregistrerTransfert(
          db,
          i % 2 ? transfert(marteau.id, a.id, b.id, "1") : transfert(marteau.id, b.id, a.id, "2"),
        ),
      ),
    );

    expect(resultats.every((r) => r.ok)).toBe(true);
    const s = await stocks(marteau.id);
    expect(s).toEqual({ [a.id]: "60.000", [b.id]: "40.000" });
    expect(await valorisation(marteau.id)).toEqual({
      quantiteTotale: "100.000",
      valeurTotale: "1000.0000",
    });
  });

  it("idempotence : rejeu identique → un seul transfert ; même clé vers un autre lieu → refus", async () => {
    const { marteau, depot, magasin } = await situationDeLaSpec();
    const atelier = await unLieu(db, "Atelier");
    const saisie = transfert(marteau.id, depot.id, magasin.id, "4");

    const premier = await enregistrerTransfert(db, saisie);
    const rejeu = await enregistrerTransfert(db, saisie);
    const autre = await enregistrerTransfert(db, { ...saisie, lieuDestId: atelier.id });

    expect(rejeu).toEqual(premier);
    expect(!autre.ok && autre.erreur.code).toBe("CONFLIT_IDEMPOTENCE");
    expect(await stocks(marteau.id)).toEqual({ [depot.id]: "6.000", [magasin.id]: "6.000" });
  });
});
