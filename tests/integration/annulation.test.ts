import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { filtresHistoriqueSchema } from "@/domain/historique";
import { article, mouvement, stock } from "@/server/db/schema";
import { consulterHistorique } from "@/server/services/historique-service";
import { desactiverLieu } from "@/server/services/lieu-service";
import { annulerMouvement } from "@/server/services/mouvements/annulation";
import { enregistrerSortie } from "@/server/services/mouvements/sortie";
import { enregistrerTransfert } from "@/server/services/mouvements/transfert";
import { utiliserDbDeTest } from "./db-test";
import { unArticle, uneEntree, unLieu } from "./fixtures";

const db = utiliserDbDeTest();

const annuler = (mouvementId: string) =>
  annulerMouvement(db, { mouvementId, idempotencyKey: randomUUID() });

async function sortie(articleId: string, lieuId: string, quantite: string) {
  const r = await enregistrerSortie(db, {
    articleId,
    lieuId,
    quantite,
    motif: "VENTE",
    idempotencyKey: randomUUID(),
  });
  if (!r.ok) throw new Error(r.erreur.message);
  return r.valeur;
}

async function stocks(articleId: string) {
  const lignes = await db.select().from(stock).where(eq(stock.articleId, articleId));
  return Object.fromEntries(lignes.map((l) => [l.lieuId, l.quantite]));
}

async function valorisation(articleId: string) {
  const [a] = await db.select().from(article).where(eq(article.id, articleId));
  return [a.quantiteTotale, a.valeurTotale];
}

const statut = async (id: string) =>
  (await db.select().from(mouvement).where(eq(mouvement.id, id)))[0].statut;

describe("US-06 Annuler un mouvement", () => {
  it("scénario de la spec : annulation d'une sortie de 3 → stock du Magasin +3, sortie « Annulé »", async () => {
    const marteau = await unArticle(db, "MAR-500");
    const magasin = await unLieu(db, "Magasin");
    await uneEntree(db, marteau.id, magasin.id, "20", "55");
    const s = await sortie(marteau.id, magasin.id, "3");

    const r = await annuler(s.mouvementId);

    expect(r.ok && r.valeur).toMatchObject({
      typeAnnule: "SORTIE",
      quantite: "3",
      quantiteTotale: "20",
      coutMoyen: "55",
    });
    expect(await stocks(marteau.id)).toEqual({ [magasin.id]: "20.000" });
    expect(await statut(s.mouvementId)).toBe("ANNULE");
    expect(await valorisation(marteau.id)).toEqual(["20.000", "1100.0000"]);
  });

  it("scénario de la spec : entrée de 10 suivie d'une sortie de 8 → refusée (RG-21), rien ne change", async () => {
    const marteau = await unArticle(db, "MAR-500");
    const magasin = await unLieu(db, "Magasin");
    const e = await uneEntree(db, marteau.id, magasin.id, "10", "50");
    await sortie(marteau.id, magasin.id, "8");
    const avant = [await stocks(marteau.id), await valorisation(marteau.id)];

    const r = await annuler(e.mouvementId);

    expect(r).toEqual({
      ok: false,
      erreur: {
        code: "ANNULATION_IMPOSSIBLE",
        message:
          "Annulation impossible : des sorties ont eu lieu depuis cette entrée. Corrigez plutôt par une sortie « Casse ou perte »",
      },
    });
    expect([await stocks(marteau.id), await valorisation(marteau.id)]).toEqual(avant);
    expect(await statut(e.mouvementId)).toBe("ACTIF");
  });

  it("scénario de la spec : entrée de 10 dont 8 transférées → « Stock insuffisant pour annuler » (RG-20)", async () => {
    const marteau = await unArticle(db, "MAR-500");
    const magasin = await unLieu(db, "Magasin");
    const depot = await unLieu(db, "Dépôt Nord");
    const e = await uneEntree(db, marteau.id, magasin.id, "10", "50");
    await enregistrerTransfert(db, {
      articleId: marteau.id,
      lieuSourceId: magasin.id,
      lieuDestId: depot.id,
      quantite: "8",
      idempotencyKey: randomUUID(),
    });

    const r = await annuler(e.mouvementId);

    expect(r).toEqual({
      ok: false,
      erreur: { code: "STOCK_INSUFFISANT", message: "Stock insuffisant pour annuler" },
    });
  });

  it("RG-21 : une sortie dans un AUTRE lieu bloque aussi (le CMP est commun à tous les lieux)", async () => {
    const marteau = await unArticle(db);
    const magasin = await unLieu(db, "Magasin");
    const depot = await unLieu(db, "Dépôt");
    await uneEntree(db, marteau.id, depot.id, "5", "40");
    const e = await uneEntree(db, marteau.id, magasin.id, "10", "60");
    await sortie(marteau.id, depot.id, "1");

    const r = await annuler(e.mouvementId);

    expect(!r.ok && r.erreur.code).toBe("ANNULATION_IMPOSSIBLE");
  });

  it("RG-21 : restauration exacte malgré une sortie AVANT l'entrée, des entrées APRÈS et une sortie annulée", async () => {
    const marteau = await unArticle(db);
    const lieu = await unLieu(db);
    await uneEntree(db, marteau.id, lieu.id, "10", "10");
    await sortie(marteau.id, lieu.id, "4");
    const avant = await valorisation(marteau.id);
    const e = await uneEntree(db, marteau.id, lieu.id, "5", "33.33");
    await uneEntree(db, marteau.id, lieu.id, "3", "7");
    const s = await sortie(marteau.id, lieu.id, "2");
    await annuler(s.mouvementId);
    await annuler((await uneEntree(db, marteau.id, lieu.id, "1", "99")).mouvementId);

    const r = await annuler(e.mouvementId);

    expect(r.ok).toBe(true);
    // État attendu : celui d'avant l'entrée, plus l'entrée de 3 à 7 (toutes les autres opérations sont neutralisées)
    expect(await valorisation(marteau.id)).toEqual(["9.000", (Number(avant[1]) + 21).toFixed(4)]);
  });

  it("scénario de la spec : double annulation refusée (RG-19)", async () => {
    const marteau = await unArticle(db);
    const lieu = await unLieu(db);
    const s =
      (await uneEntree(db, marteau.id, lieu.id, "5")) && (await sortie(marteau.id, lieu.id, "1"));
    await annuler(s.mouvementId);

    const r = await annuler(s.mouvementId);

    expect(r).toEqual({
      ok: false,
      erreur: { code: "DEJA_ANNULE", message: "Ce mouvement est déjà annulé" },
    });
  });

  it("RG-19 : une annulation ne peut pas être annulée", async () => {
    const marteau = await unArticle(db);
    const lieu = await unLieu(db);
    await uneEntree(db, marteau.id, lieu.id, "5");
    const s = await sortie(marteau.id, lieu.id, "1");
    const a = await annuler(s.mouvementId);

    const r = await annuler(a.ok ? a.valeur.annulationId : "");

    expect(!r.ok && r.erreur.code).toBe("ANNULATION_IMPOSSIBLE");
  });

  it("RG-21 : annulation d'une entrée non consommée → valorisation exactement comme avant", async () => {
    const marteau = await unArticle(db);
    const lieu = await unLieu(db);
    await uneEntree(db, marteau.id, lieu.id, "10", "50");
    const e2 = await uneEntree(db, marteau.id, lieu.id, "10", "60");

    const r = await annuler(e2.mouvementId);

    expect(r.ok && r.valeur.coutMoyen).toBe("50");
    expect(await valorisation(marteau.id)).toEqual(["10.000", "500.0000"]);
  });

  it("RG-18 : mouvement inverse tracé et lié ; l'origine n'est jamais supprimée", async () => {
    const marteau = await unArticle(db);
    const lieu = await unLieu(db);
    const e = await uneEntree(db, marteau.id, lieu.id, "4", "12.5");

    const r = await annuler(e.mouvementId);

    const tous = await db.select().from(mouvement);
    expect(tous).toHaveLength(2);
    const inverse = tous.find((m) => m.type === "ANNULATION");
    expect(inverse).toMatchObject({
      id: r.ok ? r.valeur.annulationId : "",
      annuleMouvementId: e.mouvementId,
      lieuSourceId: lieu.id,
      lieuDestId: null,
      quantite: "4.000",
      valeur: "50.0000",
    });
  });

  it("RG-22 : annulation d'un transfert → les deux lieux reviennent ensemble, valeur inchangée", async () => {
    const marteau = await unArticle(db);
    const depot = await unLieu(db, "Dépôt");
    const magasin = await unLieu(db, "Magasin");
    await uneEntree(db, marteau.id, depot.id, "10", "50");
    const t = await enregistrerTransfert(db, {
      articleId: marteau.id,
      lieuSourceId: depot.id,
      lieuDestId: magasin.id,
      quantite: "4",
      idempotencyKey: randomUUID(),
    });
    const valeurAvant = await valorisation(marteau.id);

    const r = await annuler(t.ok ? t.valeur.mouvementId : "");

    expect(r.ok).toBe(true);
    expect(await stocks(marteau.id)).toEqual({ [depot.id]: "10.000", [magasin.id]: "0.000" });
    expect(await valorisation(marteau.id)).toEqual(valeurAvant);
  });

  it("RG-22 : refuse d'annuler un transfert dont l'arrivée a déjà vendu le stock, sans rien modifier", async () => {
    const marteau = await unArticle(db);
    const depot = await unLieu(db, "Dépôt");
    const magasin = await unLieu(db, "Magasin");
    await uneEntree(db, marteau.id, depot.id, "10");
    const t = await enregistrerTransfert(db, {
      articleId: marteau.id,
      lieuSourceId: depot.id,
      lieuDestId: magasin.id,
      quantite: "4",
      idempotencyKey: randomUUID(),
    });
    await sortie(marteau.id, magasin.id, "3");
    const avant = await stocks(marteau.id);

    const r = await annuler(t.ok ? t.valeur.mouvementId : "");

    expect(!r.ok && r.erreur.message).toBe("Stock insuffisant pour annuler");
    expect(await stocks(marteau.id)).toEqual(avant);
  });

  it("refuse si un lieu concerné a été désactivé", async () => {
    const marteau = await unArticle(db);
    const lieu = await unLieu(db);
    await uneEntree(db, marteau.id, lieu.id, "2");
    const s = await sortie(marteau.id, lieu.id, "2");
    await desactiverLieu(db, lieu.id);

    const r = await annuler(s.mouvementId);

    expect(!r.ok && r.erreur.code).toBe("LIEU_INACTIF");
  });

  it.each([
    ["inconnu", randomUUID(), "INTROUVABLE"],
    ["malformé", "abc", "VALIDATION"],
  ])("refuse un mouvement %s", async (_cas, id, code) => {
    const r = await annuler(id);

    expect(!r.ok && r.erreur.code).toBe(code);
  });

  it("concurrence : deux annulations simultanées du même mouvement → une seule passe", async () => {
    const marteau = await unArticle(db);
    const lieu = await unLieu(db);
    await uneEntree(db, marteau.id, lieu.id, "5");
    const s = await sortie(marteau.id, lieu.id, "2");

    const resultats = await Promise.all([annuler(s.mouvementId), annuler(s.mouvementId)]);

    expect(resultats.filter((r) => r.ok)).toHaveLength(1);
    expect(await stocks(marteau.id)).toEqual({ [lieu.id]: "5.000" });
  });

  it("idempotence : un rejeu de la même demande renvoie le même résultat, sans 2e mouvement", async () => {
    const marteau = await unArticle(db);
    const lieu = await unLieu(db);
    await uneEntree(db, marteau.id, lieu.id, "5");
    const s = await sortie(marteau.id, lieu.id, "2");
    const saisie = { mouvementId: s.mouvementId, idempotencyKey: randomUUID() };

    const premier = await annulerMouvement(db, saisie);
    const rejeu = await annulerMouvement(db, saisie);

    expect(rejeu).toEqual(premier);
    expect(await db.select().from(mouvement).where(eq(mouvement.type, "ANNULATION"))).toHaveLength(
      1,
    );
  });
});

describe("US-08 Traçabilité d'une annulation (critère reporté de la PR #10)", () => {
  it("la sortie apparaît « Annulé », liée à son annulation, et inversement", async () => {
    const marteau = await unArticle(db);
    const lieu = await unLieu(db);
    await uneEntree(db, marteau.id, lieu.id, "5");
    const s = await sortie(marteau.id, lieu.id, "2");
    const a = await annuler(s.mouvementId);
    const annulationId = a.ok ? a.valeur.annulationId : "";

    const { lignes } = await consulterHistorique(db, filtresHistoriqueSchema.parse({}));

    expect(lignes.find((l) => l.id === s.mouvementId)).toMatchObject({
      statut: "ANNULE",
      annulePar: annulationId,
    });
    expect(lignes.find((l) => l.id === annulationId)).toMatchObject({
      type: "ANNULATION",
      annuleMouvementId: s.mouvementId,
    });
  });

  it("le filtre « mouvement » montre le mouvement et son annulation, même avec d'autres filtres absents de la page", async () => {
    const marteau = await unArticle(db);
    const lieu = await unLieu(db);
    await uneEntree(db, marteau.id, lieu.id, "5");
    const s = await sortie(marteau.id, lieu.id, "2");
    await annuler(s.mouvementId);

    const { lignes } = await consulterHistorique(
      db,
      filtresHistoriqueSchema.parse({ mouvementId: s.mouvementId }),
    );

    expect(lignes.map((l) => l.type)).toEqual(["ANNULATION", "SORTIE"]);
  });
});
