import Boxes from "lucide-react/icons/boxes";
import Plus from "lucide-react/icons/plus";
import Search from "lucide-react/icons/search";
import Link from "next/link";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { Bouton } from "@/components/ui/bouton";
import { Carte } from "@/components/ui/carte";
import { CaseACocher, ChampTexte } from "@/components/ui/champ";
import { EntetePage } from "@/components/ui/entete-page";
import { Tableau } from "@/components/ui/tableau";
import { Chargement, TexteDoux } from "@/components/ui/texte";
import { LIBELLES_CATEGORIE, LIBELLES_UNITE, type Article } from "@/domain/article";
import { exigerSession } from "@/server/auth/dal";
import { getDb } from "@/server/db/client";
import { rechercherArticles } from "@/server/services/article-service";
import { BoutonArchiver, FormulaireNouvelArticle } from "./formulaires";

export default function PageArticles({ searchParams }: PageProps<"/articles">) {
  return (
    <div className="space-y-6">
      <EntetePage
        titre="Catalogue d'articles"
        icone={Boxes}
        description="Références, catégories et unités de vente."
      />
      <Carte titre="Nouvel article" icone={Plus}>
        <FormulaireNouvelArticle />
      </Carte>
      <Suspense fallback={<Chargement />}>
        <Catalogue searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Catalogue({ searchParams }: Pick<PageProps<"/articles">, "searchParams">) {
  await exigerSession();
  const { q, archives } = await searchParams;
  const texte = typeof q === "string" ? q : "";
  const inclureArchives = archives === "1";
  const articles = await rechercherArticles(getDb(), { texte, inclureArchives });

  return (
    <section aria-labelledby="titre-catalogue" className="space-y-4">
      <h2 id="titre-catalogue" className="font-titre text-xl font-bold">
        Articles
      </h2>
      <form
        role="search"
        aria-label="Rechercher dans le catalogue"
        className="flex flex-wrap items-center gap-2 rounded-xl border border-trait bg-surface p-3 shadow-carte"
      >
        <ChampTexte
          icone={Search}
          type="search"
          name="q"
          defaultValue={texte}
          placeholder="Référence ou désignation"
          aria-label="Rechercher un article"
          className="flex-[1_1_16rem]"
        />
        <CaseACocher
          name="archives"
          value="1"
          defaultChecked={inclureArchives}
          libelle="Inclure les archivés"
          className="px-1"
        />
        <Bouton variante="secondaire" icone={Search}>
          Rechercher
        </Bouton>
      </form>

      {articles.length === 0 ? (
        <TexteDoux>Aucun article trouvé.</TexteDoux>
      ) : (
        <>
          <ul className="space-y-3 sm:hidden">
            {articles.map((a) => (
              <li key={a.id} className="rounded-xl border border-trait bg-surface p-4 shadow-carte">
                <p className="font-mono text-sm text-texte-doux">{a.reference}</p>
                <LienArticle article={a} />
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="flex flex-wrap gap-1.5">
                    <Badge ton="miel">{LIBELLES_CATEGORIE[a.categorie]}</Badge>
                    <Badge>{LIBELLES_UNITE[a.unite]}</Badge>
                  </span>
                  <ActionArticle article={a} />
                </div>
              </li>
            ))}
          </ul>
          <div className="hidden sm:block">
            <Tableau libelle="Catalogue">
              <thead>
                <tr>
                  <th>Référence</th>
                  <th>Désignation</th>
                  <th>Catégorie</th>
                  <th>Unité</th>
                  <th>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {articles.map((a) => (
                  <tr key={a.id} className={a.archive ? "bg-surface-creuse" : undefined}>
                    <td className="font-mono text-sm whitespace-nowrap">{a.reference}</td>
                    <td>
                      <LienArticle article={a} />
                    </td>
                    <td>{LIBELLES_CATEGORIE[a.categorie]}</td>
                    <td>{LIBELLES_UNITE[a.unite]}</td>
                    <td className="text-right">
                      <ActionArticle article={a} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </Tableau>
          </div>
        </>
      )}
    </section>
  );
}

function LienArticle({ article }: { article: Article }) {
  return (
    <Link
      href={`/articles/${article.id}`}
      className="font-semibold text-primaire underline-offset-4 hover:underline"
    >
      {article.designation}
    </Link>
  );
}

function ActionArticle({ article }: { article: Article }) {
  return article.archive ? (
    <Badge>Archivé</Badge>
  ) : (
    <BoutonArchiver id={article.id} designation={article.designation} />
  );
}
