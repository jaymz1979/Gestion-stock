import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const DOSSIER = "src/server/actions";
const EXCEPTIONS = new Set(["auth.ts"]); // connexion / déconnexion : accessibles sans session

/** Garde-fou d'architecture : toute action exportée passe par actionProtegee(). */
describe("Server Actions", () => {
  const fichiers = readdirSync(DOSSIER).filter(
    (f) => !EXCEPTIONS.has(f) && readFileSync(join(DOSSIER, f), "utf8").startsWith('"use server"'),
  );

  it("au moins un fichier d'actions est contrôlé", () => {
    expect(fichiers.length).toBeGreaterThan(0);
  });

  it.each(fichiers)("%s : chaque export est construit avec actionProtegee()", (fichier) => {
    const source = readFileSync(join(DOSSIER, fichier), "utf8");
    const exports = [...source.matchAll(/^export (?:async function|const|function) (\w+)/gm)];
    const protegees = [...source.matchAll(/^export const (\w+) = actionProtegee\(/gm)];

    expect(exports.length).toBeGreaterThan(0);
    expect(protegees.map((m) => m[1])).toEqual(exports.map((m) => m[1]));
  });
});
