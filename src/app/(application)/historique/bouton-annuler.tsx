"use client";

import Undo2 from "lucide-react/icons/undo-2";
import { useState } from "react";
import { MessageFormulaire } from "@/components/message-formulaire";
import { Bouton } from "@/components/ui/bouton";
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
      <Bouton
        type="button"
        variante="discret"
        taille="compacte"
        icone={Undo2}
        className="-ml-3"
        onClick={() => setConfirmation(true)}
      >
        Annuler ce mouvement…
      </Bouton>
    );
  }
  return (
    <form
      ref={formulaire}
      onSubmit={envoyer}
      className="space-y-3 rounded-lg border border-danger/40 bg-danger-fond p-3"
    >
      <input type="hidden" name="mouvementId" value={props.mouvementId} />
      <input type="hidden" name="idempotencyKey" value={props.idempotencyKey} />
      <p className="font-semibold text-danger">
        Le stock sera corrigé par un mouvement inverse. Confirmer ?
      </p>
      <div className="flex flex-wrap gap-2">
        <Bouton variante="danger" taille="compacte" icone={Undo2} disabled={enCours}>
          Confirmer l&apos;annulation
        </Bouton>
        <Bouton
          type="button"
          variante="secondaire"
          taille="compacte"
          onClick={() => setConfirmation(false)}
        >
          Garder
        </Bouton>
      </div>
      <MessageFormulaire etat={etat} />
    </form>
  );
}
