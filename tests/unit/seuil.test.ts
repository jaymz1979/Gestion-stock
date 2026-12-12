import Decimal from "decimal.js";
import { describe, expect, it } from "vitest";
import { estEnAlerte, quantiteManquante, validerSeuil } from "@/domain/seuil";

const d = (v: string) => new Decimal(v);

describe("RG-29 validation du seuil", () => {
  it.each(["", "  ", undefined])("vide (%s) → aucun seuil", (saisie) => {
    expect(validerSeuil(saisie, "PIECE")).toEqual({ ok: true, valeur: null });
  });

  it.each([
    ["0", "PIECE", "0"],
    ["5", "PIECE", "5"],
    ["2,5", "METRE", "2.5"],
    ["0,125", "KG", "0.125"],
  ] as const)("%s (%s) → %s", (saisie, unite, attendu) => {
    const r = validerSeuil(saisie, unite);
    expect(r.ok && r.valeur?.toString()).toBe(attendu);
  });

  it.each([
    ["-1", "PIECE", "Le seuil doit être un nombre positif ou nul"],
    ["abc", "PIECE", "Le seuil doit être un nombre positif ou nul"],
    ["2,5", "PIECE", "Seuil entier attendu"],
    ["1,0001", "LITRE", "Le seuil a 3 décimales au plus"],
  ] as const)("refuse %s (%s)", (saisie, unite, message) => {
    const r = validerSeuil(saisie, unite);
    expect(!r.ok && r.erreur.message).toBe(message);
  });
});

describe("RG-30 / RG-33 alerte", () => {
  it.each([
    ["4", "5", true],
    ["5", "5", true],
    ["6", "5", false],
    ["0", "0", true],
  ])("stock %s, seuil %s → en alerte : %s", (stock, seuil, attendu) => {
    expect(estEnAlerte(d(stock), d(seuil))).toBe(attendu);
  });

  it("sans seuil, jamais en alerte (même à zéro)", () => {
    expect(estEnAlerte(d("0"), null)).toBe(false);
  });
});

describe("RG-31 quantité manquante", () => {
  it("seuil − stock", () => {
    expect(quantiteManquante(d("2.5"), d("10")).toString()).toBe("7.5");
  });

  it("nulle lorsque le stock est exactement au seuil", () => {
    expect(quantiteManquante(d("5"), d("5")).toString()).toBe("0");
  });
});
