"use client";

import { useState } from "react";
import { MessageFormulaire } from "@/components/message-formulaire";
import { useEnvoiFormulaire } from "@/components/use-envoi-formulaire";
import { annulerMouvementAction } from "@/server/actions/mouvements";

/**
 * US-06 : annulation en deux temps (action non réversible par l'utilisateur : une annulation
 * ne peut pas être annulée, RG-19). La clé d'idempotence vient du serveur.
 */
export function BoutonAnnuler(props: { mouvementId: string; idempotencyKey: string }) {
  const [confirmation, setConfirmation] = useState(false);
  const { etat, enCours, formulaire, envoyer } = useEnvoiFormulaire(annulerMouvementAction, {
    viderApresSucces: false,
  });

  if (etat.statut === "succes") return <MessageFormulaire etat={etat} />;
  if (!confirmation) {
    return (
      <button type="button" className="text-xs underline" onClick={() => setConfirmation(true)}>
        Annuler ce mouvement…
      </button>
    );
  }
  return (
    <form ref={formulaire} onSubmit={envoyer} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="mouvementId" value={props.mouvementId} />
      <input type="hidden" name="idempotencyKey" value={props.idempotencyKey} />
      <span className="text-xs">Le stock sera corrigé par un mouvement inverse. Confirmer ?</span>
      <button className="bouton text-xs" disabled={enCours}>
        Confirmer l&apos;annulation
      </button>
      <button type="button" className="text-xs underline" onClick={() => setConfirmation(false)}>
        Garder
      </button>
      <MessageFormulaire etat={etat} />
    </form>
  );
}
