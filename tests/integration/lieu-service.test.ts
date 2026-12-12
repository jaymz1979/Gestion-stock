import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  creerLieu,
  desactiverLieu,
  listerLieux,
  renommerLieu,
} from "@/server/services/lieu-service";
import { enregistrerSortie } from "@/server/services/mouvements/sortie";
import { utiliserDbDeTest } from "./db-test";
import { uneEntree, unArticle, unLieu } from "./fixtures";

const db = utiliserDbDeTest();

describe("US-01 Gérer les lieux de stockage", () => {
  it("crée un lieu qui apparaît dans la liste des lieux actifs", async () => {
    const resultat = await creerLieu(db, { nom: "Dépôt Nord" });

    expect(resultat.ok).toBe(true);
    expect((await listerLieux(db)).map((l) => l.nom)).toEqual(["Dépôt Nord"]);
  });

  it("refuse un nom déjà utilisé, sans tenir compte de la casse (RG-01)", async () => {
    await creerLieu(db, { nom: "Magasin" });

    const resultat = await creerLieu(db, { nom: "magasin" });

    expect(resultat).toEqual({
      ok: false,
      erreur: { code: "LIEU_EXISTANT", message: "Ce lieu existe déjà" },
    });
  });

  it("supprime les espaces autour du nom", async () => {
    const resultat = await creerLieu(db, { nom: "  Atelier  " });

    expect(resultat.ok && resultat.valeur.nom).toBe("Atelier");
  });

  it.each([
    ["vide", ""],
    ["blanc", "   "],
    ["trop long", "x".repeat(51)],
  ])("refuse un nom %s (RG-01)", async (_cas, nom) => {
    const resultat = await creerLieu(db, { nom });

    expect(resultat.ok).toBe(false);
    expect(!resultat.ok && resultat.erreur.code).toBe("VALIDATION");
  });

  it("accepte un nom de 50 caractères exactement", async () => {
    expect((await creerLieu(db, { nom: "x".repeat(50) })).ok).toBe(true);
  });

  it("renomme un lieu, et refuse un renommage vers un nom existant", async () => {
    const depot = await unLieu(db, "Dépôt");
    await unLieu(db, "Magasin");

    expect((await renommerLieu(db, depot.id, "Dépôt Nord")).ok).toBe(true);
    const doublon = await renommerLieu(db, depot.id, "MAGASIN");
    expect(!doublon.ok && doublon.erreur.code).toBe("LIEU_EXISTANT");
  });

  it("désactive un lieu vide : il n'est plus proposé mais reste consultable (RG-03)", async () => {
    const depot = await unLieu(db, "Dépôt Nord");

    const resultat = await desactiverLieu(db, depot.id);

    expect(resultat.ok).toBe(true);
    expect(await listerLieux(db)).toEqual([]);
    expect((await listerLieux(db, { inclureInactifs: true }))[0].actif).toBe(false);
  });

  it("refuse la désactivation si le lieu contient du stock (RG-02)", async () => {
    const depot = await unLieu(db, "Dépôt Nord");
    const marteau = await unArticle(db);
    await uneEntree(db, marteau.id, depot.id, "5");

    const resultat = await desactiverLieu(db, depot.id);

    expect(resultat).toEqual({
      ok: false,
      erreur: { code: "LIEU_NON_VIDE", message: "Le lieu contient encore du stock" },
    });
  });

  it("autorise la désactivation si le stock du lieu est revenu à zéro", async () => {
    const depot = await unLieu(db, "Dépôt Nord");
    const marteau = await unArticle(db);
    await uneEntree(db, marteau.id, depot.id, "1");
    await enregistrerSortie(db, {
      articleId: marteau.id,
      lieuId: depot.id,
      quantite: "1",
      motif: "VENTE",
      idempotencyKey: randomUUID(),
    });

    expect((await desactiverLieu(db, depot.id)).ok).toBe(true);
  });

  it.each([
    ["renommer", () => renommerLieu(db, "abc", "Nouveau")],
    ["désactiver", () => desactiverLieu(db, "abc")],
    ["désactiver (id non textuel)", () => desactiverLieu(db, 42)],
  ])("%s : un identifiant malformé est traité comme introuvable", async (_cas, operation) => {
    const resultat = await operation();

    expect(!resultat.ok && resultat.erreur.code).toBe("INTROUVABLE");
  });

  it("signale un lieu introuvable", async () => {
    const resultat = await desactiverLieu(db, "00000000-0000-0000-0000-000000000000");

    expect(!resultat.ok && resultat.erreur.code).toBe("INTROUVABLE");
  });
});
