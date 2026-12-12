"use server";

import Decimal from "decimal.js";
import type { MouvementEnregistre } from "@/domain/mouvement";
import { formaterMontant, formaterQuantiteUnite } from "@/domain/valorisation";
import { enregistrerEntree } from "@/server/services/mouvements/entree";
import { enregistrerSortie } from "@/server/services/mouvements/sortie";
import { actionProtegee } from "./action-protegee.server";
import { champ } from "./etat";

const champsCommuns = (formData: FormData) => ({
  articleId: champ(formData, "articleId"),
  lieuId: champ(formData, "lieuId"),
  quantite: champ(formData, "quantite"),
  commentaire: champ(formData, "commentaire"),
  idempotencyKey: champ(formData, "idempotencyKey"),
});

const quantite = (valeur: string, r: MouvementEnregistre) =>
  formaterQuantiteUnite(new Decimal(valeur), r.unite);

const etatDuStock = (r: MouvementEnregistre) =>
  `Stock dans ce lieu : ${quantite(r.stockLieu, r)} · stock total : ${quantite(r.quantiteTotale, r)}`;

export const enregistrerEntreeAction = actionProtegee({
  nom: "enregistrer_entree",
  executer: (db, formData) =>
    enregistrerEntree(db, {
      ...champsCommuns(formData),
      prixUnitaire: champ(formData, "prixUnitaire"),
    }),
  messageSucces: (r) =>
    `Entrée enregistrée. ${etatDuStock(r)} · coût moyen : ${formaterMontant(new Decimal(r.coutMoyen))}`,
  revalider: "/entrees",
});

export const enregistrerSortieAction = actionProtegee({
  nom: "enregistrer_sortie",
  executer: (db, formData) =>
    enregistrerSortie(db, { ...champsCommuns(formData), motif: champ(formData, "motif") }),
  messageSucces: (r) =>
    `Sortie enregistrée. ${etatDuStock(r)} · valeur sortie : ${formaterMontant(new Decimal(r.valeur))}`,
  revalider: "/sorties",
});
