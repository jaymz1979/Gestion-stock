"use client";

import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { MessageFormulaire } from "@/components/message-formulaire";
import { seConnecterAction } from "@/server/actions/auth";
import { ETAT_INITIAL } from "@/server/actions/etat";

export function FormulaireConnexion() {
  const [etat, action, enCours] = useActionState(seConnecterAction, ETAT_INITIAL);
  const depuis = useSearchParams().get("depuis") ?? "";
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="depuis" value={depuis} />
      <label className="block space-y-1 text-sm">
        <span>Identifiant</span>
        <input name="identifiant" required autoComplete="username" className="champ w-full" />
      </label>
      <label className="block space-y-1 text-sm">
        <span>Mot de passe</span>
        <input
          name="motDePasse"
          type="password"
          required
          autoComplete="current-password"
          className="champ w-full"
        />
      </label>
      <button className="bouton w-full" disabled={enCours}>
        Se connecter
      </button>
      <MessageFormulaire etat={etat} />
    </form>
  );
}
