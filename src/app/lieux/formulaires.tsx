"use client";

import { useActionState } from "react";
import { MessageFormulaire } from "@/components/message-formulaire";
import { NOM_LIEU_MAX } from "@/domain/lieu";
import { creerLieuAction, desactiverLieuAction, renommerLieuAction } from "@/server/actions/lieux";
import { ETAT_INITIAL } from "@/server/actions/etat";

export function FormulaireNouveauLieu() {
  const [etat, action, enCours] = useActionState(creerLieuAction, ETAT_INITIAL);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input
        name="nom"
        required
        maxLength={NOM_LIEU_MAX}
        placeholder="Nom du lieu (ex. Dépôt Nord)"
        aria-label="Nom du lieu"
        className="champ w-64"
      />
      <button className="bouton" disabled={enCours}>
        Ajouter
      </button>
      <MessageFormulaire etat={etat} />
    </form>
  );
}

export function ActionsLieu({ id, nom }: { id: string; nom: string }) {
  const [etatRenommage, renommer, renommageEnCours] = useActionState(
    renommerLieuAction,
    ETAT_INITIAL,
  );
  const [etatDesactivation, desactiver, desactivationEnCours] = useActionState(
    desactiverLieuAction,
    ETAT_INITIAL,
  );
  return (
    <div className="flex flex-wrap items-center gap-2">
      <form action={renommer} className="flex items-center gap-2">
        <input type="hidden" name="id" value={id} />
        <input
          name="nom"
          defaultValue={nom}
          required
          maxLength={NOM_LIEU_MAX}
          aria-label={`Nouveau nom pour ${nom}`}
          className="champ w-48"
        />
        <button className="bouton-secondaire" disabled={renommageEnCours}>
          Renommer
        </button>
      </form>
      <form action={desactiver}>
        <input type="hidden" name="id" value={id} />
        <button className="bouton-secondaire" disabled={desactivationEnCours}>
          Désactiver
        </button>
      </form>
      <MessageFormulaire etat={etatRenommage} />
      <MessageFormulaire etat={etatDesactivation} />
    </div>
  );
}
