"use client";

import { startTransition, useActionState, useEffect, useRef, type FormEvent } from "react";
import { ETAT_INITIAL, type EtatFormulaire } from "@/server/actions/etat";

type Action = (etat: EtatFormulaire, formData: FormData) => Promise<EtatFormulaire>;

/**
 * Envoi d'un formulaire **sans** la réinitialisation automatique de <form action> (React 19) :
 * après une erreur, l'utilisateur garde sa saisie pour la corriger.
 * `viderApresSucces` : vide le formulaire après un succès (saisies successives de mouvements).
 */
export function useEnvoiFormulaire(action: Action, options: { viderApresSucces: boolean }) {
  const [etat, executer, enCours] = useActionState(action, ETAT_INITIAL);
  const formulaire = useRef<HTMLFormElement>(null);

  const envoyer = (evenement: FormEvent<HTMLFormElement>) => {
    evenement.preventDefault();
    const donnees = new FormData(evenement.currentTarget);
    startTransition(() => executer(donnees));
  };

  const { viderApresSucces } = options;
  useEffect(() => {
    if (viderApresSucces && etat.statut === "succes") formulaire.current?.reset();
  }, [etat, viderApresSucces]);

  return { etat, enCours, formulaire, envoyer };
}
