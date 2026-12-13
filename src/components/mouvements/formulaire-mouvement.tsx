"use client";

import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { MessageFormulaire } from "@/components/message-formulaire";
import { Bouton } from "@/components/ui/bouton";
import { Champ, ChampListe, ChampTexte } from "@/components/ui/champ";
import { LIBELLES_UNITE, type ArticleSelectionnable } from "@/domain/article";
import type { Lieu } from "@/domain/lieu";
import { COMMENTAIRE_MAX } from "@/domain/mouvement";
import { useEnvoiFormulaire } from "@/components/use-envoi-formulaire";
import type { EtatFormulaire } from "@/server/actions/etat";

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
  /** Icône décorative du bouton d'enregistrement. */
  icone: LucideIcon;
  /** Champs propres au type de mouvement (prix d'achat, motif…), affichés après la quantité. */
  children?: ReactNode;
};

/**
 * Formulaire commun aux mouvements (entrée, sortie, transfert) : article, lieu(x), quantité, commentaire.
 * Après une erreur, le gérant garde sa saisie ; le formulaire n'est vidé qu'après un succès.
 */
export function FormulaireMouvement(props: Props) {
  const { etat, enCours, formulaire, envoyer } = useEnvoiFormulaire(props.action, {
    viderApresSucces: true,
  });

  return (
    <form
      ref={formulaire}
      onSubmit={envoyer}
      className="max-w-2xl space-y-4 rounded-xl border border-trait bg-surface p-4 shadow-carte sm:p-6"
    >
      <input type="hidden" name="idempotencyKey" value={props.idempotencyKey} />
      <Champ libelle="Article">
        <ChampListe name="articleId" required defaultValue="">
          <option value="" disabled>
            Choisir un article
          </option>
          {props.articles.map((a) => (
            <option key={a.id} value={a.id}>
              {a.reference} — {a.designation} ({LIBELLES_UNITE[a.unite]})
            </option>
          ))}
        </ChampListe>
      </Champ>
      <div className="grid gap-4 sm:grid-cols-2">
        {props.champsLieu.map((champ) => (
          <Champ key={champ.name} libelle={champ.libelle}>
            <ChampListe name={champ.name} required defaultValue="">
              <option value="" disabled>
                Choisir un lieu
              </option>
              {props.lieux.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.nom}
                </option>
              ))}
            </ChampListe>
          </Champ>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Champ libelle="Quantité">
          <ChampTexte
            name="quantite"
            required
            inputMode="decimal"
            placeholder="ex. 10 ou 2,5"
            className="tabular-nums"
          />
        </Champ>
        {props.children}
      </div>
      <Champ libelle="Commentaire (facultatif)">
        <ChampTexte name="commentaire" maxLength={COMMENTAIRE_MAX} />
      </Champ>
      <Bouton icone={props.icone} disabled={enCours} className="w-full sm:w-auto">
        {props.libelleBouton}
      </Bouton>
      <MessageFormulaire etat={etat} />
    </form>
  );
}
