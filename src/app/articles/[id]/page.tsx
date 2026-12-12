import { notFound } from "next/navigation";
import { Suspense } from "react";
import { exigerSession } from "@/server/auth/dal";
import { getDb } from "@/server/db/client";
import { trouverArticle } from "@/server/services/article-service";
import { lireSeuils } from "@/server/services/seuils-service";
import { FormulaireModificationArticle } from "../formulaires";
import { FormulaireSeuils } from "./seuils";

export default function PageArticle({ params }: PageProps<"/articles/[id]">) {
  return (
    <Suspense fallback={<p className="text-sm opacity-60">Chargement…</p>}>
      <EditionArticle params={params} />
    </Suspense>
  );
}

async function EditionArticle({ params }: Pick<PageProps<"/articles/[id]">, "params">) {
  await exigerSession();
  const { id } = await params;
  const db = getDb();
  const article = await trouverArticle(db, id);
  if (!article) notFound();
  const seuils = article.archive ? [] : await lireSeuils(db, article.id);

  return (
    <section className="space-y-4">
      <h1 className="text-xl font-semibold">
        <span className="font-mono">{article.reference}</span> — {article.designation}
      </h1>
      {article.archive ? (
        <p className="text-sm">Cet article est archivé : il ne peut plus être modifié.</p>
      ) : (
        <FormulaireModificationArticle
          id={article.id}
          designation={article.designation}
          categorie={article.categorie}
          unite={article.unite}
          version={article.version}
        />
      )}
      {!article.archive && (
        <div className="space-y-3 pt-4">
          <h2 className="font-semibold">Seuils d&apos;alerte par lieu</h2>
          <FormulaireSeuils articleId={article.id} unite={article.unite} seuils={seuils} />
        </div>
      )}
    </section>
  );
}
