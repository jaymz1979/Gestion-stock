import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { filtresHistoriqueSchema, TAILLE_PAGE_HISTORIQUE } from "@/domain/historique";
import { mouvement } from "@/server/db/schema";
import { consulterHistorique } from "@/server/services/historique-service";
import { enregistrerSortie } from "@/server/services/mouvements/sortie";
import { enregistrerTransfert } from "@/server/services/mouvements/transfert";
import { utiliserDbDeTest } from "./db-test";
import { unArticle, uneEntree, unLieu } from "./fixtures";

const db = utiliserDbDeTest();
const filtres = (brut: Record<string, string> = {}) => filtresHistoriqueSchema.parse(brut);

/** Date le mouvement à un instant donné (les services datent toujours à l'enregistrement). */
const dater = (id: string, instant: string) =>
  db
    .update(mouvement)
    .set({ creeLe: new Date(instant) })
    .where(eq(mouvement.id, id));

describe("US-08 Historique des mouvements", () => {
  it("scénario de la spec : MAR-500 en décembre → seuls ses mouvements de décembre", async () => {
    const marteau = await unArticle(db, "MAR-500");
    const vis = await unArticle(db, "VIS-4x40");
    const magasin = await unLieu(db);
    const datees: [string, string][] = [];
    for (const [a, mois] of [
      [marteau, "11"],
      [marteau, "12"],
      [vis, "11"],
      [vis, "12"],
    ] as const) {
      const r = await uneEntree(db, a.id, magasin.id, "1");
      datees.push([r.mouvementId, `2026-${mois}-15T12:00:00Z`]);
    }
    for (const [id, instant] of datees) await dater(id, instant);

    const page = await consulterHistorique(
      db,
      filtres({ articleId: marteau.id, du: "2026-12-01", au: "2026-12-31" }),
    );

    expect(page.lignes.map((l) => [l.reference, l.creeLe.slice(0, 7)])).toEqual([
      ["MAR-500", "2026-12"],
    ]);
  });

  it("RG-27 : date, type, article, lieux, quantité, valeur, motif, commentaire, statut", async () => {
    const marteau = await unArticle(db, "MAR");
    const magasin = await unLieu(db, "Magasin");
    const depot = await unLieu(db, "Dépôt");
    await uneEntree(db, marteau.id, magasin.id, "10", "50");
    await enregistrerSortie(db, {
      articleId: marteau.id,
      lieuId: magasin.id,
      quantite: "2",
      motif: "CASSE_PERTE",
      commentaire: "Tombé",
      idempotencyKey: randomUUID(),
    });
    await enregistrerTransfert(db, {
      articleId: marteau.id,
      lieuSourceId: magasin.id,
      lieuDestId: depot.id,
      quantite: "3",
      idempotencyKey: randomUUID(),
    });

    const { lignes } = await consulterHistorique(db, filtres());

    expect(
      lignes.map((l) => [
        l.type,
        l.lieuSource,
        l.lieuDest,
        l.quantite,
        l.valeur,
        l.motif,
        l.commentaire,
        l.statut,
      ]),
    ).toEqual([
      ["TRANSFERT", "Magasin", "Dépôt", "3", "150", null, null, "ACTIF"],
      ["SORTIE", "Magasin", null, "2", "100", "CASSE_PERTE", "Tombé", "ACTIF"],
      ["ENTREE", null, "Magasin", "10", "500", null, null, "ACTIF"],
    ]);
    expect(lignes[0]).toMatchObject({
      reference: "MAR",
      unite: "PIECE",
      annuleMouvementId: null,
      annulePar: null,
    });
    expect(new Date(lignes[0].creeLe).toISOString()).toBe(lignes[0].creeLe);
  });

  it("RG-28 : du plus récent au plus ancien", async () => {
    const marteau = await unArticle(db);
    const lieu = await unLieu(db);
    const ids: string[] = [];
    for (let i = 0; i < 3; i++)
      ids.push((await uneEntree(db, marteau.id, lieu.id, String(i + 1))).mouvementId);
    await dater(ids[0], "2026-12-03T10:00:00Z");
    await dater(ids[1], "2026-12-01T10:00:00Z");
    await dater(ids[2], "2026-12-02T10:00:00Z");

    const { lignes } = await consulterHistorique(db, filtres());

    expect(lignes.map((l) => l.quantite)).toEqual(["1", "3", "2"]);
  });

  it("filtre par lieu : au départ ou à l'arrivée", async () => {
    const marteau = await unArticle(db);
    const a = await unLieu(db, "A");
    const b = await unLieu(db, "B");
    const c = await unLieu(db, "C");
    await uneEntree(db, marteau.id, a.id, "10");
    await uneEntree(db, marteau.id, c.id, "10");
    await enregistrerTransfert(db, {
      articleId: marteau.id,
      lieuSourceId: a.id,
      lieuDestId: b.id,
      quantite: "1",
      idempotencyKey: randomUUID(),
    });

    const typesDansB = (await consulterHistorique(db, filtres({ lieuId: b.id }))).lignes.map(
      (l) => l.type,
    );
    const typesDansA = (await consulterHistorique(db, filtres({ lieuId: a.id }))).lignes.map(
      (l) => l.type,
    );

    expect(typesDansB).toEqual(["TRANSFERT"]);
    expect(typesDansA).toEqual(["TRANSFERT", "ENTREE"]);
  });

  it("filtre par type", async () => {
    const marteau = await unArticle(db);
    const lieu = await unLieu(db);
    await uneEntree(db, marteau.id, lieu.id, "5");
    await enregistrerSortie(db, {
      articleId: marteau.id,
      lieuId: lieu.id,
      quantite: "1",
      motif: "VENTE",
      idempotencyKey: randomUUID(),
    });

    const { lignes } = await consulterHistorique(db, filtres({ type: "SORTIE" }));

    expect(lignes.map((l) => l.type)).toEqual(["SORTIE"]);
  });

  it("la période suit le jour à l'heure du Maroc, bornes incluses", async () => {
    const marteau = await unArticle(db);
    const lieu = await unLieu(db);
    const [premier, dernier, hors] = [
      (await uneEntree(db, marteau.id, lieu.id, "1")).mouvementId,
      (await uneEntree(db, marteau.id, lieu.id, "2")).mouvementId,
      (await uneEntree(db, marteau.id, lieu.id, "3")).mouvementId,
    ];
    await dater(premier, "2026-12-01T00:00:00Z");
    await dater(dernier, "2026-12-31T22:00:00Z");
    await dater(hors, "2027-01-02T12:00:00Z");
    // Jour local attendu, calculé par la base de fuseaux de PostgreSQL (pas d'hypothèse sur le décalage)
    const [{ jour }] = (
      await db.execute(
        sql`select ((${"2026-12-31T22:00:00Z"}::timestamptz) at time zone 'Africa/Casablanca')::date::text as jour`,
      )
    ).rows as { jour: string }[];

    const { lignes } = await consulterHistorique(db, filtres({ du: "2026-12-01", au: jour }));

    expect(lignes.map((l) => l.quantite).sort()).toEqual(["1", "2"]);
  });

  it("filtres invalides ignorés ; période inversée remise dans l'ordre", () => {
    expect(filtres({ du: "2026-13-45", articleId: "x", type: "VOL", page: "-1" })).toEqual({
      page: 1,
    });
    expect(filtres({ du: "2026-12-31", au: "2026-12-01" })).toMatchObject({
      du: "2026-12-01",
      au: "2026-12-31",
    });
  });

  it("pagine par 50", async () => {
    const marteau = await unArticle(db);
    const lieu = await unLieu(db);
    for (let i = 0; i < TAILLE_PAGE_HISTORIQUE + 1; i++)
      await uneEntree(db, marteau.id, lieu.id, "1");

    const page2 = await consulterHistorique(db, filtres({ page: "2" }));

    expect(page2).toMatchObject({ total: 51, nombrePages: 2, page: 2 });
    expect(page2.lignes).toHaveLength(1);
  });
});
