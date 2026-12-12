import { randomUUID } from "node:crypto";
import { Suspense } from "react";
import { exigerSession } from "@/server/auth/dal";
import { getDb } from "@/server/db/client";
import { listerArticlesSelectionnables } from "@/server/services/article-service";
import { listerLieux } from "@/server/services/lieu-service";
import { FormulaireEntree } from "./formulaire";

export default function PageEntrees() {
  return (
    <section className="space-y-6">
      <h1 className="text-xl font-semibold">Entrée en stock</h1>
      <Suspense fallback={<p className="text-sm opacity-60">Chargement…</p>}>
        <Saisie />
      </Suspense>
    </section>
  );
}

async function Saisie() {
  await exigerSession();
  const db = getDb();
  const [articles, lieux] = await Promise.all([listerArticlesSelectionnables(db), listerLieux(db)]);

  if (articles.length === 0 || lieux.length === 0) {
    return (
      <p className="text-sm opacity-70">
        Créez d&apos;abord au moins un article et un lieu actif pour enregistrer une entrée.
      </p>
    );
  }
  return <FormulaireEntree articles={articles} lieux={lieux} idempotencyKey={randomUUID()} />;
}
