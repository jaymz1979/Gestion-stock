"use server";

import Decimal from "decimal.js";
import { formaterMontant, formaterQuantite } from "@/domain/valorisation";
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
    `Entrée enregistrée. Stock dans ce lieu : ${formaterQuantite(new Decimal(r.stockLieu))} · ` +
    `stock total : ${formaterQuantite(new Decimal(r.quantiteTotale))} · ` +
    `coût moyen : ${formaterMontant(new Decimal(r.coutMoyen))}`,
  revalider: "/entrees",
});
