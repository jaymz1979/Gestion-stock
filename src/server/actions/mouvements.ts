"use server";

import Decimal from "decimal.js";
import { formaterMontant, formaterQuantiteUnite } from "@/domain/valorisation";
import { enregistrerEntree } from "@/server/services/mouvement-service";
import { actionProtegee } from "./action-protegee.server";
import { champ } from "./etat";

export const enregistrerEntreeAction = actionProtegee({
  nom: "enregistrer_entree",
  executer: (db, formData) =>
    enregistrerEntree(db, {
      articleId: champ(formData, "articleId"),
      lieuId: champ(formData, "lieuId"),
      quantite: champ(formData, "quantite"),
      prixUnitaire: champ(formData, "prixUnitaire"),
      commentaire: champ(formData, "commentaire"),
      idempotencyKey: champ(formData, "idempotencyKey"),
    }),
  messageSucces: (r) =>
    `Entrée enregistrée. Stock dans ce lieu : ${formaterQuantiteUnite(new Decimal(r.stockLieu), r.unite)} · ` +
    `stock total : ${formaterQuantiteUnite(new Decimal(r.quantiteTotale), r.unite)} · ` +
    `coût moyen : ${formaterMontant(new Decimal(r.coutMoyen))}`,
  revalider: "/entrees",
});
