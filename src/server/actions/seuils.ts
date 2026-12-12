"use server";

import { definirSeuils } from "@/server/services/seuils-service";
import { actionProtegee } from "./action-protegee.server";
import { champ } from "./etat";

const PREFIXE_SEUIL = "seuil:";

/** Champs « seuil:<identifiant du lieu> » du formulaire de la fiche article. */
const lireSeuils = (formData: FormData) =>
  [...formData.keys()]
    .filter((cle) => cle.startsWith(PREFIXE_SEUIL))
    .map((cle) => ({ lieuId: cle.slice(PREFIXE_SEUIL.length), seuil: champ(formData, cle) }));

export const definirSeuilsAction = actionProtegee({
  nom: "definir_seuils",
  executer: (db, formData) =>
    definirSeuils(db, { articleId: champ(formData, "articleId"), seuils: lireSeuils(formData) }),
  messageSucces: "Seuils enregistrés",
  revalider: "/articles",
});
