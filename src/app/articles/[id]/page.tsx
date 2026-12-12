import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { exigerSession } from "@/server/auth/dal";
import { getDb } from "@/server/db/client";
import { trouverArticle } from "@/server/services/article-service";
import { FormulaireModificationArticle } from "../formulaires";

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
  if (!z.uuid().safeParse(id).success) notFound();
  const article = await trouverArticle(getDb(), id);
  if (!article) notFound();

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
        />
      )}
    </section>
  );
}
