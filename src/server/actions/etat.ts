import type { Resultat } from "@/domain/resultat";

/** État renvoyé aux formulaires (useActionState). */
export type EtatFormulaire = { statut: "inactif" | "succes" | "erreur"; message?: string };

export const ETAT_INITIAL: EtatFormulaire = { statut: "inactif" };

export function versEtat<T>(resultat: Resultat<T>, messageSucces: string): EtatFormulaire {
  return resultat.ok
    ? { statut: "succes", message: messageSucces }
    : { statut: "erreur", message: resultat.erreur.message };
}

export const champ = (formData: FormData, nom: string) => {
  const valeur = formData.get(nom);
  return typeof valeur === "string" ? valeur : undefined;
};
