import Decimal from "decimal.js";
import { describe, expect, it } from "vitest";
import { lireDecimal, validerPrixUnitaire, validerQuantite } from "@/domain/quantite";
import {
  annulerEntree,
  annulerSortie,
  appliquerEntree,
  appliquerSortie,
  coutMoyen,
  formaterMontant,
  formaterQuantite,
  formaterQuantiteUnite,
  ecartDeRepartition,
  repartirAuCentime,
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
    expect(formaterMontant(coutMoyen(v))).toBe("10,01\u00A0MAD");
  });

  it("CMP nul sans stock", () => {
    expect(coutMoyen({ quantiteTotale: d("0"), valeurTotale: d("0") }).toString()).toBe("0");
  });

  it("formate pour l'affichage (arrondi uniquement ici)", () => {
    expect(formaterMontant(d("55.555"))).toBe("55,56\u00A0MAD");
    expect(formaterQuantite(d("2.500"))).toBe("2,5");
  });
});

/** Espace insécable (U+00A0) : séparateur de milliers et avant l'unité. Écrit « _ » dans les attendus. */
const insecables = (texte: string) => texte.replaceAll("_", "\u00A0");

describe("séparateur de milliers (espace insécable U+00A0)", () => {
  it.each([
    ["0", "0,00_MAD"],
    ["999.99", "999,99_MAD"],
    ["999.995", "1_000,00_MAD"],
    ["1000", "1_000,00_MAD"],
    ["25826.2", "25_826,20_MAD"],
    ["100000", "100_000,00_MAD"],
    ["1234567.891", "1_234_567,89_MAD"],
    ["-0.001", "0,00_MAD"],
    ["-950", "-950,00_MAD"],
    ["-1234.5", "-1_234,50_MAD"],
    ["-1234567", "-1_234_567,00_MAD"],
  ])("montant %s → %s", (montant, attendu) => {
    expect(formaterMontant(d(montant))).toBe(insecables(attendu));
  });

  it.each([
    ["0", "0"],
    ["999", "999"],
    ["1000", "1_000"],
    ["1250", "1_250"],
    ["1234567", "1_234_567"],
    ["1234.567", "1_234,567"],
    ["1234.5678", "1_234,568"],
    ["0.125", "0,125"],
    ["1000.500", "1_000,5"],
    ["-1500", "-1_500"],
    ["1e21", "1_000_000_000_000_000_000_000"],
  ])("quantité %s → %s", (quantite, attendu) => {
    expect(formaterQuantite(d(quantite))).toBe(insecables(attendu));
  });

  it("aucune espace ordinaire (pas de coupure de ligne entre chiffres ni avant l'unité)", () => {
    expect(formaterMontant(d("1234567.89"))).not.toMatch(/ /);
    expect(formaterQuantiteUnite(d("1250"), "PIECE")).not.toMatch(/ /);
  });
});

describe("affichage des quantités avec l'unité", () => {
  it.each([
    ["1", "PIECE", "1_pièce"],
    ["20", "PIECE", "20_pièces"],
    ["1.5", "METRE", "1,5_mètre"],
    ["2", "LOT", "2_lots"],
    ["3", "KG", "3_kg"],
    ["2.25", "LITRE", "2,25_litres"],
    ["1250", "PIECE", "1_250_pièces"],
    ["1250.125", "METRE", "1_250,125_mètres"],
  ] as const)("%s %s → %s", (q, unite, attendu) => {
    expect(formaterQuantiteUnite(d(q), unite)).toBe(insecables(attendu));
  });
});

describe("répartition au centime (affichage du tableau de bord)", () => {
  const somme = (valeurs: Decimal[]) => valeurs.reduce((t, v) => t.plus(v), d("0"));

  it("la somme des parts affichées égale le total affiché (pas d’écart d’un centime)", () => {
    const parts = [d("662.928"), d("1482.188"), d("2448.784")];

    const arrondis = repartirAuCentime(parts, d("4593.9"));

    expect(arrondis.map((a) => a.toFixed(2))).toEqual(["662.93", "1482.19", "2448.78"]);
    expect(somme(arrondis).toFixed(2)).toBe("4593.90");
  });

  it("tiers : 10 / 3 × 3 → 3,34 + 3,33 + 3,33", () => {
    const tiers = d("10").dividedBy(3);

    const arrondis = repartirAuCentime([tiers, tiers, tiers], d("10"));

    expect(arrondis.map((a) => a.toFixed(2))).toEqual(["3.34", "3.33", "3.33"]);
  });

  it("parts déjà rondes inchangées ; liste vide", () => {
    expect(repartirAuCentime([d("1.5"), d("2.25")], d("3.75")).map((a) => a.toString())).toEqual([
      "1.5",
      "2.25",
    ]);
    expect(repartirAuCentime([], d("0"))).toEqual([]);
  });
});

describe("écart de répartition (détection d'incohérence)", () => {
  it("nul pour des données cohérentes, mesuré sinon", () => {
    expect(ecartDeRepartition([d("6"), d("4")], d("10")).toString()).toBe("0");
    expect(ecartDeRepartition([d("6.009"), d("4.009")], d("10")).toString()).toBe("0.018");
  });
});

describe("RG-13 sortie valorisée au CMP", () => {
  const stockDe = (q: string, v: string) => ({ quantiteTotale: d(q), valeurTotale: d(v) });

  it("scénario de la spec : 20 pièces au CMP de 55, sortie de 3 → 17 pièces, CMP inchangé", () => {
    const { apres, valeurSortie } = appliquerSortie(stockDe("20", "1100"), d("3"));

    expect(valeurSortie.toString()).toBe("165");
    expect(apres.quantiteTotale.toString()).toBe("17");
    expect(coutMoyen(apres).toString()).toBe("55");
  });

  it("sortie du stock exact : quantité et valeur à zéro, sans résidu", () => {
    const { apres, valeurSortie } = appliquerSortie(stockDe("3", "100"), d("3"));

    expect(apres).toEqual({ quantiteTotale: d("0"), valeurTotale: d("0") });
    expect(valeurSortie.toString()).toBe("100");
  });

  it("CMP non rond (100 / 3) : valeur sortie arrondie à 4 décimales, retirée telle quelle", () => {
    const { apres, valeurSortie } = appliquerSortie(stockDe("3", "100"), d("1"));

    expect(valeurSortie.toString()).toBe("33.3333");
    expect(apres.valeurTotale.toString()).toBe("66.6667");
  });

  it("refuse une sortie supérieure au stock (précondition garantie par le domaine)", () => {
    expect(() => appliquerSortie(stockDe("2", "100"), d("3"))).toThrow(
      "Sortie impossible : 3 demandés pour 2 en stock",
    );
  });

  it("des sorties successives vident exactement la valeur (somme des sorties = valeur initiale)", () => {
    let v = stockDe("3", "100");
    let sorti = d("0");
    for (let i = 0; i < 3; i++) {
      const r = appliquerSortie(v, d("1"));
      sorti = sorti.plus(r.valeurSortie);
      v = r.apres;
    }

    expect(sorti.toString()).toBe("100");
    expect(v.valeurTotale.toString()).toBe("0");
  });
});

describe("US-06 valorisation des annulations (ADR-0002)", () => {
  const v = (q: string, val: string) => ({ quantiteTotale: d(q), valeurTotale: d(val) });

  it("annulation d'une entrée non consommée : retour exact à l'état d'avant (RG-21)", () => {
    // 10 à 50 puis 10 à 60 → 20 pour 1100 ; annuler la 2e entrée → 10 pour 500, CMP 50
    const { apres, valeurRetiree } = annulerEntree(v("20", "1100"), d("10"), d("60"));

    expect(apres).toEqual(v("10", "500"));
    expect(valeurRetiree.toString()).toBe("600");
  });

  it("annulation de la seule entrée : quantité et valeur à zéro", () => {
    expect(annulerEntree(v("10", "500"), d("10"), d("50")).apres).toEqual(v("0", "0"));
  });

  it("une valeur à retirer supérieure à la valeur présente est une violation d'invariant (RG-21)", () => {
    // Possible uniquement si une sortie a eu lieu depuis l'entrée, ce que le service refuse en amont
    expect(() => annulerEntree(v("10", "200"), d("8"), d("30"))).toThrow(RangeError);
  });

  it("refuse d'annuler plus que le stock total (précondition)", () => {
    expect(() => annulerEntree(v("2", "100"), d("3"), d("50"))).toThrow(RangeError);
  });

  it("annulation d'une sortie : la valeur enregistrée sur la sortie est restituée, CMP rétabli", () => {
    // 20 pour 1100 (CMP 55), sortie de 3 (−165) → 17 pour 935 ; annulation → 20 pour 1100
    expect(annulerSortie(v("17", "935"), d("3"), d("165"))).toEqual(v("20", "1100"));
  });
});
