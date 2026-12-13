import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, posix, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

const DOSSIERS = ["src/app", "src/components"];
const INTERDIT = "src/server/db";

function fichiersSource(dossier: string): string[] {
  return readdirSync(dossier, { recursive: true, encoding: "utf8" })
    .filter((f) => /\.(ts|tsx|js|jsx|mjs)$/.test(f))
    .map((f) => join(dossier, f));
}

/** Spécifiants importés : import/export … from, import "…", import(…), require(…). */
function specifiants(source: string): string[] {
  const motif = /(?:\bfrom\s*|\bimport\s*|\bimport\s*\(\s*|\brequire\s*\(\s*)["'`]([^"'`]+)["'`]/g;
  return [...source.matchAll(motif)].map((m) => m[1]);
}

/** Chemin du module importé, relatif à la racine du dépôt (format POSIX). */
function cible(fichier: string, specifiant: string): string {
  if (specifiant.startsWith("@/")) return posix.join("src", specifiant.slice(2));
  if (specifiant.startsWith(".")) {
    return relative(".", join(dirname(fichier), specifiant))
      .split(sep)
      .join("/");
  }
  return specifiant;
}

function importsInterdits(fichier: string, source: string): string[] {
  return specifiants(source).filter((s) => {
    const c = cible(fichier, s);
    return c === INTERDIT || c.startsWith(`${INTERDIT}/`);
  });
}

/** Garde-fou d'architecture (docs/stack.md) : aucune page ni composant n'importe server/db. */
describe("Règle de dépendance : app et components n'importent pas server/db", () => {
  it("détecte toutes les formes d'import", () => {
    const f = "src/app/(application)/stock/page.tsx";
    expect(importsInterdits(f, 'import { getDb } from "@/server/db/client";')).toHaveLength(1);
    expect(importsInterdits(f, 'import type { Db } from "@/server/db";')).toHaveLength(1);
    expect(importsInterdits(f, 'export { getDb } from "@/server/db/client";')).toHaveLength(1);
    expect(importsInterdits(f, 'const m = await import("@/server/db/client");')).toHaveLength(1);
    expect(importsInterdits(f, 'import "../../../server/db/schema";')).toHaveLength(1);
    expect(importsInterdits(f, 'import { x } from "../../../server/services/stock";')).toEqual([]);
    expect(importsInterdits(f, 'import { x } from "@/server/dbx";')).toEqual([]);
  });

  const fichiers = DOSSIERS.flatMap(fichiersSource);

  it("au moins un fichier est contrôlé", () => {
    expect(fichiers.length).toBeGreaterThan(0);
  });

  it.each(fichiers)("%s", (fichier) => {
    expect(importsInterdits(fichier, readFileSync(fichier, "utf8"))).toEqual([]);
  });
});
