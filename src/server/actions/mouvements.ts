"use server";

import Decimal from "decimal.js";
import { redirect } from "next/navigation";
import type { MouvementEnregistre } from "@/domain/mouvement";
import { formaterMontant, formaterQuantiteUnite } from "@/domain/valorisation";
import { annulerMouvement } from "@/server/services/mouvements/annulation";
import { enregistrerEntree } from "@/server/services/mouvements/entree";
import { enregistrerSortie } from "@/server/services/mouvements/sortie";
import { enregistrerTransfert } from "@/server/services/mouvements/transfert";
import { actionProtegee } from "./action-protegee.server";
import { champ } from "./etat";

const champsCommuns = (formData: FormData) => ({
  articleId: champ(formData, "articleId"),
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
      lieuId: champ(formData, "lieuId"),
      prixUnitaire: champ(formData, "prixUnitaire"),
    }),
  messageSucces: (r) =>
    `Entrée enregistrée. ${etatDuStock(r)} · coût moyen : ${formaterMontant(new Decimal(r.coutMoyen))}`,
  revalider: "/entrees",
});

export const enregistrerSortieAction = actionProtegee({
  nom: "enregistrer_sortie",
  executer: (db, formData) =>
    enregistrerSortie(db, {
      ...champsCommuns(formData),
      lieuId: champ(formData, "lieuId"),
      motif: champ(formData, "motif"),
    }),
  messageSucces: (r) =>
    `Sortie enregistrée. ${etatDuStock(r)} · valeur sortie : ${formaterMontant(new Decimal(r.valeur))}`,
  revalider: "/sorties",
});

export const enregistrerTransfertAction = actionProtegee({
  nom: "enregistrer_transfert",
  executer: (db, formData) =>
    enregistrerTransfert(db, {
      ...champsCommuns(formData),
      lieuSourceId: champ(formData, "lieuSourceId"),
      lieuDestId: champ(formData, "lieuDestId"),
    }),
  messageSucces: (r) => {
    const q = (v: string) => formaterQuantiteUnite(new Decimal(v), r.unite);
    return (
      `Transfert enregistré. ${r.depart.nom} : ${q(r.depart.stock)} · ` +
      `${r.arrivee.nom} : ${q(r.arrivee.stock)} · stock total inchangé : ${q(r.quantiteTotale)}`
    );
  },
  revalider: "/transferts",
});

/**
 * Après une annulation, le mouvement n'est plus annulable : la carte (et son bouton) change.
 * On redirige donc vers la vue de traçabilité (mouvement + annulation), qui confirme l'opération.
 */
export const annulerMouvementAction = actionProtegee({
  nom: "annuler_mouvement",
  executer: async (db, formData) => {
    const mouvementId = champ(formData, "mouvementId");
    const resultat = await annulerMouvement(db, {
      mouvementId,
      idempotencyKey: champ(formData, "idempotencyKey"),
    });
    if (resultat.ok) redirect(`/historique?mouvement=${mouvementId}&annule=1`);
    return resultat;
  },
  // Jamais affiché : un succès redirige vers la vue de traçabilité, qui porte la confirmation.
  messageSucces: "Annulation enregistrée",
  revalider: "/historique",
});
