import { randomUUID } from "node:crypto";
import { LienTexte } from "@/components/ui/lien-texte";
import type { ReactNode } from "react";
import { Encart } from "@/components/ui/encart";
import { exigerSession } from "@/server/auth/dal";
import { getDb } from "@/server/db/client";
import { listerArticlesSelectionnables } from "@/server/services/article-service";
import { listerLieux } from "@/server/services/lieu-service";
import type { DonneesSaisie } from "./formulaire-mouvement";

/**
 * Chargement commun aux pages de saisie de mouvement : session, articles actifs, lieux actifs
 * et nouvelle clé d'idempotence. Affiche un message si la saisie est impossible.
 */
export async function SaisieMouvement(props: {
  verbe: string;
  /** Nombre de lieux actifs nécessaires (2 pour un transfert). */
  lieuxMinimum?: number;
  formulaire: (donnees: DonneesSaisie) => ReactNode;
}) {
  await exigerSession();
  const db = getDb();
  const [articles, lieux] = await Promise.all([listerArticlesSelectionnables(db), listerLieux(db)]);

  const lieuxMinimum = props.lieuxMinimum ?? 1;
  if (articles.length === 0 || lieux.length < lieuxMinimum) {
    return (
      <Encart>
        <p>
          Créez d&apos;abord au moins un article et{" "}
          {lieuxMinimum > 1 ? `${lieuxMinimum} lieux actifs` : "un lieu actif"} pour {props.verbe}.
        </p>
        <p className="flex flex-wrap gap-x-4">
          <LienTexte href="/articles">Articles</LienTexte>
          <LienTexte href="/lieux">Lieux</LienTexte>
        </p>
      </Encart>
    );
  }
  return props.formulaire({ articles, lieux, idempotencyKey: randomUUID() });
}
