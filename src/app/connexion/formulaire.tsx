"use client";

import LogIn from "lucide-react/icons/log-in";
import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { MessageFormulaire } from "@/components/message-formulaire";
import { Bouton } from "@/components/ui/bouton";
import { Champ, ChampTexte } from "@/components/ui/champ";
import { seConnecterAction } from "@/server/actions/auth";
import { ETAT_INITIAL } from "@/server/actions/etat";

export function FormulaireConnexion() {
  const [etat, action, enCours] = useActionState(seConnecterAction, ETAT_INITIAL);
  const depuis = useSearchParams().get("depuis") ?? "";
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="depuis" value={depuis} />
      <Champ libelle="Identifiant">
        <ChampTexte name="identifiant" required autoComplete="username" />
      </Champ>
      <Champ libelle="Mot de passe">
        <ChampTexte name="motDePasse" type="password" required autoComplete="current-password" />
      </Champ>
      <Bouton icone={LogIn} pleineLargeur disabled={enCours}>
        Se connecter
      </Bouton>
      <MessageFormulaire etat={etat} />
    </form>
  );
}
