import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, posix, relative, sep } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

/**
 * Garde-fou d'architecture (ADR-0005, docs/stack.md « Couches et règle de dépendance ») :
 * applique le tableau des imports interdits à tout `src/`. Les imports sont extraits par le
 * compilateur TypeScript (commentaires et chaînes ignorés), puis résolus (alias `@/`, relatifs).
 * Contrôle des imports directs uniquement (pas transitif, voir docs/dette.md).
 */

type Module =
  | "app"
  | "components"
  | "server/actions"
  | "server/lectures"
  | "server/services"
  | "server/db"
  | "server/auth"
  | "domain";

const MODULES: Module[] = [
  "app",
  "components",
  "server/actions",
  "server/lectures",
  "server/services",
  "server/db",
  "server/auth",
  "domain",
];

/** Tableau de docs/stack.md : modules internes interdits pour chaque module. */
const INTERDITS: Partial<Record<Module, Module[]>> = {
  app: ["server/db", "server/services"],
  components: ["server/db", "server/services"],
  "server/actions": ["app", "components", "server/lectures"],
  "server/lectures": ["app", "components", "server/actions"],
  "server/services": ["app", "components", "server/actions", "server/lectures"],
  "server/db": ["app", "components"],
  "server/auth": ["app", "components"],
};
/** Le domaine fonctionne en liste blanche : ces paquets et lui-même, rien d'autre. */
const PAQUETS_DOMAINE = new Set(["zod", "decimal.js"]);

const PAQUET_NU = /^(?:node:)?(?:@[a-z0-9][\w.-]*\/)?[a-z0-9][\w.-]*(?:\/[\w./-]*)?$/;

function moduleDe(chemin: string): Module | undefined {
  return MODULES.find((m) => {
    const p = `src/${m}`;
    return chemin === p || chemin.startsWith(`${p}/`) || chemin.startsWith(`${p}.`);
  });
}

function nomPaquet(specifiant: string): string {
  const parties = specifiant.replace(/^node:/, "").split("/");
  return specifiant.startsWith("@") ? parties.slice(0, 2).join("/") : parties[0];
}

/** Spécifiants importés : statique, type, export … from, effet de bord, import(), require(). */
function specifiants(source: string): string[] {
  return ts.preProcessFile(source, true, true).importedFiles.map((f) => f.fileName);
}

type Cible = { interne: string } | { paquet: string } | { inconnu: true };

function resoudre(fichier: string, specifiant: string): Cible {
  if (specifiant.startsWith("@/")) return { interne: posix.join("src", specifiant.slice(2)) };
  if (specifiant.startsWith(".")) {
    return {
      interne: relative(".", join(dirname(fichier), specifiant))
        .split(sep)
        .join("/"),
    };
  }
  if (PAQUET_NU.test(specifiant)) return { paquet: nomPaquet(specifiant) };
  return { inconnu: true };
}

function violations(fichier: string, source: string): string[] {
  const origine = moduleDe(fichier);
  return specifiants(source).filter((s) => {
    const cible = resoudre(fichier, s);
    if ("inconnu" in cible) return true; // échec par défaut : alias non géré
    if (origine === "domain") {
      return "paquet" in cible
        ? !PAQUETS_DOMAINE.has(cible.paquet)
        : moduleDe(cible.interne) !== "domain";
    }
    if (!origine || "paquet" in cible) return false;
    const destination = moduleDe(cible.interne);
    return destination !== undefined && (INTERDITS[origine] ?? []).includes(destination);
  });
}

function fichiersSource(dossier: string): string[] {
  return readdirSync(dossier, { recursive: true, encoding: "utf8" })
    .filter((f) => /\.(ts|tsx|js|jsx|mjs)$/.test(f))
    .map((f) => join(dossier, f).split(sep).join("/"));
}

describe("Règle de dépendance (ADR-0005) : tableau des imports de docs/stack.md", () => {
  describe("détection des imports", () => {
    const page = "src/app/(application)/stock/page.tsx";
    const detecte = (source: string) => violations(page, source);

    it.each([
      ["import nommé", 'import { getDb } from "@/server/db/client";'],
      ["import type", 'import type { Db } from "@/server/db/client";'],
      ["export … from", 'export { getDb } from "@/server/db/client";'],
      ["export *", 'export * from "@/server/db/client";'],
      ["effet de bord", 'import "@/server/db/schema";'],
      ["import() dynamique", 'const m = await import("@/server/db/client");'],
      ["import() avec commentaire", 'await import(/* commentaire */ "@/server/db/client");'],
      ["require()", 'const m = require("@/server/db/client");'],
      ["require() avec commentaire", 'const m = require(/* c */ "@/server/db/client");'],
      ["chemin relatif", 'import "../../../server/db/schema";'],
      ["service depuis app", 'import { x } from "@/server/services/stock-service";'],
      ["alias inconnu (échec par défaut)", 'import { x } from "~/server/db";'],
    ])("détecte : %s", (_, source) => {
      expect(detecte(source)).toHaveLength(1);
    });

    it.each([
      ["commentaire", '// import { getDb } from "@/server/db/client";'],
      ["bloc de commentaire", '/* import "@/server/db/client"; */'],
      ["chaîne", "const s = \"import { getDb } from '@/server/db/client'\";"],
      ["préfixe homonyme", 'import { x } from "@/server/dbx";'],
      ["lecture autorisée", 'import { listerLieux } from "@/server/lectures";'],
      ["paquet npm", 'import { Suspense } from "react";'],
    ])("ignore : %s", (_, source) => {
      expect(detecte(source)).toEqual([]);
    });

    // Limite connue de ts.preProcessFile (scanner lexical, sans JSX) : un texte JSX qui imite un
    // import est signalé. Faux positif sans risque (le test échoue, aucun contournement).
    it("texte JSX imitant un import : signalé (faux positif sûr)", () => {
      expect(detecte('const e = <p>import x from "@/server/db"</p>;')).toHaveLength(1);
    });

    it("applique le tableau aux couches serveur", () => {
      const imp = (s: string) => `import { x } from "${s}";`;
      expect(violations("src/server/db/client.ts", imp("@/app/page"))).toHaveLength(1);
      expect(violations("src/server/auth/dal.ts", imp("@/components/x"))).toHaveLength(1);
      expect(violations("src/server/services/a.ts", imp("@/server/actions/a"))).toHaveLength(1);
      expect(violations("src/server/services/a.ts", imp("@/server/lectures"))).toHaveLength(1);
      expect(violations("src/server/actions/a.ts", imp("../lectures"))).toHaveLength(1);
      expect(violations("src/server/lectures.ts", imp("./actions/a"))).toHaveLength(1);
      expect(violations("src/server/services/a.ts", imp("@/server/db/client"))).toEqual([]);
      expect(violations("src/server/lectures.ts", imp("@/server/services/a"))).toEqual([]);
    });

    it("le domaine n'importe que zod, decimal.js et lui-même", () => {
      const imp = (s: string) => `import { x } from "${s}";`;
      const f = "src/domain/stock.ts";
      expect(violations(f, imp("zod"))).toEqual([]);
      expect(violations(f, imp("decimal.js"))).toEqual([]);
      expect(violations(f, imp("./lieu"))).toEqual([]);
      expect(violations(f, imp("@/domain/lieu"))).toEqual([]);
      expect(violations(f, imp("drizzle-orm"))).toHaveLength(1);
      expect(violations(f, imp("next/navigation"))).toHaveLength(1);
      expect(violations(f, imp("@/server/db/schema"))).toHaveLength(1);
      expect(violations(f, imp("../components/ui/x"))).toHaveLength(1);
    });
  });

  const fichiers = fichiersSource("src");

  it("chaque couche du tableau a des fichiers contrôlés", () => {
    const couverts = new Set(fichiers.map(moduleDe).filter((m) => m !== undefined));
    expect(couverts).toEqual(new Set(MODULES));
  });

  it("src/server/lectures.ts importe server-only", () => {
    expect(specifiants(readFileSync("src/server/lectures.ts", "utf8"))).toContain("server-only");
  });

  it.each(fichiers)("%s", (fichier) => {
    expect(violations(fichier, readFileSync(fichier, "utf8"))).toEqual([]);
  });
});
