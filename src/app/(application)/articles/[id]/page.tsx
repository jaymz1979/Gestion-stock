import Bell from "lucide-react/icons/bell";
import Pencil from "lucide-react/icons/pencil";
import Tag from "lucide-react/icons/tag";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { Carte } from "@/components/ui/carte";
import { Encart } from "@/components/ui/encart";
import { EntetePage } from "@/components/ui/entete-page";
import { Chargement } from "@/components/ui/texte";
import { LIBELLES_CATEGORIE } from "@/domain/article";
import { exigerSession } from "@/server/auth/dal";
import { getDb } from "@/server/db/client";
import { trouverArticle } from "@/server/services/article-service";
import { lireSeuils } from "@/server/services/seuils-service";
import { FormulaireModificationArticle } from "../formulaires";
import { FormulaireSeuils } from "./seuils";

export default function PageArticle({ params }: PageProps<"/articles/[id]">) {
  return (
    <Suspense fallback={<Chargement />}>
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
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-texte-doux">{article.reference}</span>
          <Badge ton="miel">{LIBELLES_CATEGORIE[article.categorie]}</Badge>
          {article.archive && <Badge>Archivé</Badge>}
        </p>
        <EntetePage titre={article.designation} icone={Tag} />
      </div>
      {article.archive ? (
        <Encart>Cet article est archivé : il ne peut plus être modifié.</Encart>
      ) : (
        <>
          <Carte titre="Fiche article" icone={Pencil}>
            <FormulaireModificationArticle
              id={article.id}
              designation={article.designation}
              categorie={article.categorie}
              unite={article.unite}
              version={article.version}
            />
          </Carte>
          <Carte titre="Seuils d'alerte par lieu" icone={Bell}>
            <FormulaireSeuils articleId={article.id} unite={article.unite} seuils={seuils} />
          </Carte>
        </>
      )}
    </div>
  );
}
