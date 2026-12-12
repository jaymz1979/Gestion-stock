/** État renvoyé aux formulaires (useActionState). */
export type EtatFormulaire = { statut: "inactif" | "succes" | "erreur"; message?: string };

export const ETAT_INITIAL: EtatFormulaire = { statut: "inactif" };

export const champ = (formData: FormData, nom: string) => {
  const valeur = formData.get(nom);
  return typeof valeur === "string" ? valeur : undefined;
};
