import Decimal from "decimal.js";
import { describe, expect, it } from "vitest";
import { lireDecimal, validerPrixUnitaire, validerQuantite } from "@/domain/quantite";
import {
  appliquerEntree,
  coutMoyen,
  formaterMontant,
  formaterQuantite,
  formaterQuantiteUnite,
} from "@/domain/valorisation";

const d = (v: string) => new Decimal(v);

describe("lecture des nombres saisis", () => {
  it.each([
    ["2,5", "2.5"],
    ["2.5", "2.5"],
    [" 1 000 ", "1000"],
    ["0", "0"],
  ])("%s → %s", (saisie, attendu) => {
    expect(lireDecimal(saisie)?.toString()).toBe(attendu);
  });

  it.each(["", "-1", "1e5", "abc", "1,2,3", "Infinity"])("refuse %s", (saisie) => {
    expect(lireDecimal(saisie)).toBeUndefined();
  });
});

describe("RG-08 / RG-09 quantité", () => {
  it("refuse une quantité décimale pour une unité à la pièce", () => {
    const r = validerQuantite("2,5", "PIECE");
    expect(!r.ok && r.erreur.message).toBe("Quantité entière attendue");
  });

  it("accepte 3 décimales pour le mètre, le kg et le litre", () => {
    for (const unite of ["METRE", "KG", "LITRE"] as const) {
      expect(validerQuantite("2,125", unite).ok).toBe(true);
    }
  });

  it("refuse 4 décimales", () => {
    expect(validerQuantite("1,0001", "KG").ok).toBe(false);
  });

  it.each(["0", "0,000", "-3", "", "abc"])(
    "refuse une quantité non strictement positive : %s",
    (q) => {
      expect(validerQuantite(q, "KG").ok).toBe(false);
    },
  );

  it("refuse une quantité démesurée", () => {
    expect(validerQuantite("1000000001", "PIECE").ok).toBe(false);
  });
});

describe("RG-08 prix d'achat", () => {
  it("accepte un prix nul (marchandise offerte)", () => {
    expect(validerPrixUnitaire("0").ok).toBe(true);
  });

  it("refuse plus de 2 décimales", () => {
    expect(validerPrixUnitaire("1,999").ok).toBe(false);
  });
});

describe("RG-10 / ADR-0002 valorisation au CMP", () => {
  it("scénario de la spec : 10 à 50 MAD + 10 à 60 MAD → 20 au CMP de 55 MAD", () => {
    const avant = { quantiteTotale: d("10"), valeurTotale: d("500") };

    const apres = appliquerEntree(avant, d("10"), d("60"));

    expect(apres.quantiteTotale.toString()).toBe("20");
    expect(coutMoyen(apres).toString()).toBe("55");
  });

  it("première entrée : le CMP vaut le prix d'achat", () => {
    const apres = appliquerEntree(
      { quantiteTotale: d("0"), valeurTotale: d("0") },
      d("2.5"),
      d("12.40"),
    );

    expect(coutMoyen(apres).toString()).toBe("12.4");
  });

  it("aucune dérive d'arrondi sur des entrées répétées (valeur exacte conservée)", () => {
    let v = { quantiteTotale: d("0"), valeurTotale: d("0") };
    for (let i = 0; i < 3; i++) v = appliquerEntree(v, d("1"), d("10.01"));

    expect(v.valeurTotale.toString()).toBe("30.03");
    expect(formaterMontant(coutMoyen(v))).toBe("10,01 MAD");
  });

  it("CMP nul sans stock", () => {
    expect(coutMoyen({ quantiteTotale: d("0"), valeurTotale: d("0") }).toString()).toBe("0");
  });

  it("formate pour l'affichage (arrondi uniquement ici)", () => {
    expect(formaterMontant(d("55.555"))).toBe("55,56 MAD");
    expect(formaterQuantite(d("2.500"))).toBe("2,5");
  });
});

describe("affichage des quantités avec l'unité", () => {
  it.each([
    ["1", "PIECE", "1 pièce"],
    ["20", "PIECE", "20 pièces"],
    ["1.5", "METRE", "1,5 mètre"],
    ["2", "LOT", "2 lots"],
    ["3", "KG", "3 kg"],
    ["2.25", "LITRE", "2,25 litres"],
  ] as const)("%s %s → %s", (q, unite, attendu) => {
    expect(formaterQuantiteUnite(d(q), unite)).toBe(attendu);
  });
});
