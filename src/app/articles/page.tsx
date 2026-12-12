import Link from "next/link";
import { Suspense } from "react";
import { LIBELLES_CATEGORIE, LIBELLES_UNITE } from "@/domain/article";
import { exigerSession } from "@/server/auth/dal";
import { getDb } from "@/server/db/client";
import { rechercherArticles } from "@/server/services/article-service";
import { BoutonArchiver, FormulaireNouvelArticle } from "./formulaires";

export default function PageArticles({ searchParams }: PageProps<"/articles">) {
  return (
    <section className="space-y-6">
      <h1 className="text-xl font-semibold">Catalogue d&apos;articles</h1>
      <FormulaireNouvelArticle />
      <Suspense fallback={<p className="text-sm opacity-60">Chargement…</p>}>
        <Catalogue searchParams={searchParams} />
      </Suspense>
    </section>
  );
}

async function Catalogue({ searchParams }: Pick<PageProps<"/articles">, "searchParams">) {
  await exigerSession();
  const { q, archives } = await searchParams;
  const texte = typeof q === "string" ? q : "";
  const inclureArchives = archives === "1";
  const articles = await rechercherArticles(getDb(), { texte, inclureArchives });

  return (
    <div className="space-y-4">
      <form className="flex flex-wrap items-center gap-2" role="search">
        <input
          name="q"
          defaultValue={texte}
          placeholder="Rechercher (référence ou désignation)"
          aria-label="Rechercher un article"
          className="champ w-72"
        />
        <label className="flex items-center gap-1 text-sm">
          <input type="checkbox" name="archives" value="1" defaultChecked={inclureArchives} />
          Inclure les archivés
        </label>
        <button className="bouton-secondaire">Rechercher</button>
      </form>

      {articles.length === 0 ? (
        <p className="text-sm opacity-70">Aucun article trouvé.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-black/10 dark:border-white/15">
              <tr>
                <th className="py-2 pr-3">Référence</th>
                <th className="py-2 pr-3">Désignation</th>
                <th className="py-2 pr-3">Catégorie</th>
                <th className="py-2 pr-3">Unité</th>
                <th className="py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-black/10 dark:divide-white/15">
              {articles.map((a) => (
                <tr key={a.id} className={a.archive ? "opacity-50" : ""}>
                  <td className="py-2 pr-3 font-mono">{a.reference}</td>
                  <td className="py-2 pr-3">
                    <Link href={`/articles/${a.id}`} className="hover:underline">
                      {a.designation}
                    </Link>
                  </td>
                  <td className="py-2 pr-3">{LIBELLES_CATEGORIE[a.categorie]}</td>
                  <td className="py-2 pr-3">{LIBELLES_UNITE[a.unite]}</td>
                  <td className="py-2">
                    {a.archive ? (
                      <span className="text-xs">archivé</span>
                    ) : (
                      <BoutonArchiver id={a.id} />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
