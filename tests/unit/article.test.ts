import { describe, expect, it } from "vitest";
import { creerArticleSchema, echapperLike, uniteEstEntiere } from "@/domain/article";

describe("domaine article", () => {
  it("normalise la référence et la désignation (espaces)", () => {
    const article = creerArticleSchema.parse({
      reference: " VIS-4x40 ",
      designation: "  Vis bois  ",
      categorie: "QUINCAILLERIE",
      unite: "LOT",
    });

    expect(article.reference).toBe("VIS-4x40");
    expect(article.designation).toBe("Vis bois");
  });

  it.each([
    ["PIECE", true],
    ["LOT", true],
    ["METRE", false],
    ["KG", false],
    ["LITRE", false],
  ] as const)("l'unité %s est entière : %s (RG-09)", (unite, attendu) => {
    expect(uniteEstEntiere(unite)).toBe(attendu);
  });

  it("échappe les jokers LIKE", () => {
    expect(echapperLike("50%_a\\b")).toBe("50\\%\\_a\\\\b");
  });
});
