"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  type FormEvent,
  type ReactNode,
} from "react";
import { MessageFormulaire } from "@/components/message-formulaire";
import { LIBELLES_UNITE, type ArticleSelectionnable } from "@/domain/article";
import type { Lieu } from "@/domain/lieu";
import { COMMENTAIRE_MAX } from "@/domain/mouvement";
import { ETAT_INITIAL, type EtatFormulaire } from "@/server/actions/etat";

export type DonneesSaisie = {
  articles: ArticleSelectionnable[];
  lieux: Pick<Lieu, "id" | "nom">[];
  /**
   * Clé d'idempotence générée par le serveur à chaque rendu de la page : après un succès,
   * la page est revalidée et fournit une nouvelle clé ; un rejeu de la même saisie réutilise l'ancienne.
   */
  idempotencyKey: string;
};

type Props = DonneesSaisie & {
  action: (etat: EtatFormulaire, formData: FormData) => Promise<EtatFormulaire>;
  /** Champ(s) de lieu : un seul pour une entrée ou une sortie, deux pour un transfert. */
  champsLieu: { name: string; libelle: string }[];
  libelleBouton: string;
  /** Champs propres au type de mouvement (prix d'achat, motif…), affichés après la quantité. */
  children?: ReactNode;
};

/**
 * Formulaire commun aux mouvements (entrée, sortie, transfert) : article, lieu(x), quantité, commentaire.
 * Envoi sans réinitialisation automatique (comportement par défaut de <form action>) :
 * après une erreur, le gérant garde sa saisie ; le formulaire n'est vidé qu'après un succès.
 */
export function FormulaireMouvement(props: Props) {
  const [etat, action, enCours] = useActionState(props.action, ETAT_INITIAL);
  const formulaire = useRef<HTMLFormElement>(null);

  const envoyer = (evenement: FormEvent<HTMLFormElement>) => {
    evenement.preventDefault();
    const donnees = new FormData(evenement.currentTarget);
    startTransition(() => action(donnees));
  };

  useEffect(() => {
    if (etat.statut === "succes") formulaire.current?.reset();
  }, [etat]);

  return (
    <form ref={formulaire} onSubmit={envoyer} className="max-w-xl space-y-3">
      <input type="hidden" name="idempotencyKey" value={props.idempotencyKey} />
      <label className="block space-y-1 text-sm">
        <span>Article</span>
        <select name="articleId" required defaultValue="" className="champ w-full">
          <option value="" disabled>
            Choisir un article
          </option>
          {props.articles.map((a) => (
            <option key={a.id} value={a.id}>
              {a.reference} — {a.designation} ({LIBELLES_UNITE[a.unite]})
            </option>
          ))}
        </select>
      </label>
      {props.champsLieu.map((champ) => (
        <label key={champ.name} className="block space-y-1 text-sm">
          <span>{champ.libelle}</span>
          <select name={champ.name} required defaultValue="" className="champ w-full">
            <option value="" disabled>
              Choisir un lieu
            </option>
            {props.lieux.map((l) => (
              <option key={l.id} value={l.id}>
                {l.nom}
              </option>
            ))}
          </select>
        </label>
      ))}
      <div className="flex flex-wrap gap-3">
        <label className="block flex-1 space-y-1 text-sm">
          <span>Quantité</span>
          <input
            name="quantite"
            required
            inputMode="decimal"
            placeholder="ex. 10 ou 2,5"
            className="champ w-full"
          />
        </label>
        {props.children}
      </div>
      <label className="block space-y-1 text-sm">
        <span>Commentaire (facultatif)</span>
        <input name="commentaire" maxLength={COMMENTAIRE_MAX} className="champ w-full" />
      </label>
      <button className="bouton" disabled={enCours}>
        {props.libelleBouton}
      </button>
      <MessageFormulaire etat={etat} />
    </form>
  );
}
