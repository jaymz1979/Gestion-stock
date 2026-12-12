"use server";

import { PAGE_CONNEXION } from "@/server/auth/routes";
import { redirect } from "next/navigation";
import { fermerSession, ouvrirSession } from "@/server/auth/dal";
import { configAuth } from "@/server/auth/config";
import { destinationSure, verifierIdentifiants } from "@/server/auth/identifiants";
import { champ, type EtatFormulaire } from "./etat";

const MESSAGE_ECHEC = "Identifiant ou mot de passe incorrect";

/** US-10 : le message d'échec ne dit pas lequel des deux champs est faux. */
export async function seConnecterAction(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const identifiant = champ(formData, "identifiant") ?? "";
  const motDePasse = champ(formData, "motDePasse") ?? "";
  const config = configAuth();

  if (!(await verifierIdentifiants(identifiant, motDePasse, config))) {
    console.warn(JSON.stringify({ evenement: "connexion_refusee" }));
    return { statut: "erreur", message: MESSAGE_ECHEC };
  }

  await ouvrirSession({ identifiant: config.identifiant });
  redirect(destinationSure(champ(formData, "depuis")));
}

export async function seDeconnecterAction(): Promise<void> {
  await fermerSession();
  redirect(PAGE_CONNEXION);
}
