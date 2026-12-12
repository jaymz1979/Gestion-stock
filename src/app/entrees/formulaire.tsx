"use client";

import { startTransition, useActionState, useEffect, useRef, type FormEvent } from "react";
import { MessageFormulaire } from "@/components/message-formulaire";
import { LIBELLES_UNITE, type Article } from "@/domain/article";
import type { Lieu } from "@/domain/lieu";
import { COMMENTAIRE_MAX } from "@/domain/mouvement";
import { ETAT_INITIAL } from "@/server/actions/etat";
import { enregistrerEntreeAction } from "@/server/actions/mouvements";

type Props = {
  articles: Pick<Article, "id" | "reference" | "designation" | "unite">[];
  lieux: Pick<Lieu, "id" | "nom">[];
  /**
   * Clé d'idempotence générée par le serveur à chaque rendu de la page : après un succès,
   * la page est revalidée et fournit une nouvelle clé ; un rejeu de la même saisie réutilise l'ancienne.
   */
  idempotencyKey: string;
};

export function FormulaireEntree({ articles, lieux, idempotencyKey }: Props) {
  const [etat, action, enCours] = useActionState(enregistrerEntreeAction, ETAT_INITIAL);
  const formulaire = useRef<HTMLFormElement>(null);

  // Envoi sans réinitialisation automatique (comportement par défaut de <form action>) :
  // après une erreur, le gérant garde sa saisie pour la corriger.
  const envoyer = (evenement: FormEvent<HTMLFormElement>) => {
    evenement.preventDefault();
    const donnees = new FormData(evenement.currentTarget);
    startTransition(() => action(donnees));
  };

  // Le formulaire n'est vidé qu'après un succès.
  useEffect(() => {
    if (etat.statut === "succes") formulaire.current?.reset();
  }, [etat]);

  return (
    <form ref={formulaire} onSubmit={envoyer} className="max-w-xl space-y-3">
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
      <label className="block space-y-1 text-sm">
        <span>Article</span>
        <select name="articleId" required defaultValue="" className="champ w-full">
          <option value="" disabled>
            Choisir un article
          </option>
          {articles.map((a) => (
            <option key={a.id} value={a.id}>
              {a.reference} — {a.designation} ({LIBELLES_UNITE[a.unite]})
            </option>
          ))}
        </select>
      </label>
      <label className="block space-y-1 text-sm">
        <span>Lieu de réception</span>
        <select name="lieuId" required defaultValue="" className="champ w-full">
          <option value="" disabled>
            Choisir un lieu
          </option>
          {lieux.map((l) => (
            <option key={l.id} value={l.id}>
              {l.nom}
            </option>
          ))}
        </select>
      </label>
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
        <label className="block flex-1 space-y-1 text-sm">
          <span>Prix d&apos;achat unitaire (MAD)</span>
          <input
            name="prixUnitaire"
            required
            inputMode="decimal"
            placeholder="ex. 12,50"
            className="champ w-full"
          />
        </label>
      </div>
      <label className="block space-y-1 text-sm">
        <span>Commentaire (facultatif)</span>
        <input name="commentaire" maxLength={COMMENTAIRE_MAX} className="champ w-full" />
      </label>
      <button className="bouton" disabled={enCours}>
        Enregistrer l&apos;entrée
      </button>
      <MessageFormulaire etat={etat} />
    </form>
  );
}
