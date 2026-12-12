import bcrypt from "bcryptjs";
import { SignJWT } from "jose";
import { describe, expect, it } from "vitest";
import { lireConfigAuth } from "@/server/auth/config";
import { destinationSure, verifierIdentifiants } from "@/server/auth/identifiants";
import { creerJeton, DUREE_INACTIVITE_SECONDES, verifierJeton } from "@/server/auth/session";

const SECRET = "s".repeat(32);
const hashMotDePasse = bcrypt.hashSync("bon-mot-de-passe", 4);
const config = { identifiant: "gerant", hashMotDePasse };

describe("US-10 session", () => {
  it("vérifie un jeton qu'elle a émis", async () => {
    const jeton = await creerJeton({ identifiant: "gerant" }, SECRET);

    expect(await verifierJeton(jeton, SECRET)).toEqual({ identifiant: "gerant" });
  });

  it("rejette un jeton signé avec un autre secret", async () => {
    const jeton = await creerJeton({ identifiant: "gerant" }, "x".repeat(32));

    expect(await verifierJeton(jeton, SECRET)).toBeNull();
  });

  it("rejette un jeton expiré (RG-35)", async () => {
    const ilYaPlusDe8h = Math.floor(Date.now() / 1000) - DUREE_INACTIVITE_SECONDES - 60;
    const jeton = await new SignJWT({ sub: "gerant" })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt(ilYaPlusDe8h)
      .setExpirationTime(ilYaPlusDe8h + DUREE_INACTIVITE_SECONDES)
      .sign(new TextEncoder().encode(SECRET));

    expect(await verifierJeton(jeton, SECRET)).toBeNull();
  });

  it.each([undefined, "", "pas-un-jeton"])(
    "rejette un jeton absent ou invalide (%s)",
    async (j) => {
      expect(await verifierJeton(j, SECRET)).toBeNull();
    },
  );
});

describe("US-10 identifiants", () => {
  it("accepte le bon identifiant (sans tenir compte de la casse) et le bon mot de passe", async () => {
    expect(await verifierIdentifiants(" Gerant ", "bon-mot-de-passe", config)).toBe(true);
  });

  it.each([
    ["mauvais mot de passe", "gerant", "faux"],
    ["mauvais identifiant", "intrus", "bon-mot-de-passe"],
    ["champs vides", "", ""],
  ])("refuse : %s", async (_cas, identifiant, motDePasse) => {
    expect(await verifierIdentifiants(identifiant, motDePasse, config)).toBe(false);
  });
});

describe("US-10 redirection après connexion", () => {
  it.each([
    ["/lieux", "/lieux"],
    ["/articles?q=vis", "/articles?q=vis"],
    [undefined, "/articles"],
    ["https://evil.example", "/articles"],
    ["//evil.example", "/articles"],
    ["/\\evil.example", "/articles"],
  ])("%s → %s", (depuis, attendu) => {
    expect(destinationSure(depuis)).toBe(attendu);
  });
});

describe("US-10 configuration", () => {
  const valide = {
    AUTH_SECRET: SECRET,
    AUTH_IDENTIFIANT: "gerant",
    AUTH_MOT_DE_PASSE_HASH_B64: Buffer.from(hashMotDePasse).toString("base64"),
  };

  it("décode le hash bcrypt", () => {
    expect(lireConfigAuth(valide).hashMotDePasse).toBe(hashMotDePasse);
  });

  it.each([
    ["secret trop court", { ...valide, AUTH_SECRET: "court" }],
    ["identifiant manquant", { ...valide, AUTH_IDENTIFIANT: undefined }],
    [
      "hash invalide",
      { ...valide, AUTH_MOT_DE_PASSE_HASH_B64: Buffer.from("x").toString("base64") },
    ],
  ])("échoue explicitement : %s", (_cas, env) => {
    expect(() => lireConfigAuth(env)).toThrow();
  });
});
