"use server";

import { creerLieu, desactiverLieu, renommerLieu } from "@/server/services/lieu-service";
import { actionProtegee } from "./action-protegee.server";
import { champ } from "./etat";

export const creerLieuAction = actionProtegee({
  nom: "creer_lieu",
  executer: (db, formData) => creerLieu(db, { nom: champ(formData, "nom") }),
  messageSucces: "Lieu créé",
  revalider: "/lieux",
});

export const renommerLieuAction = actionProtegee({
  nom: "renommer_lieu",
  executer: (db, formData) => renommerLieu(db, champ(formData, "id"), champ(formData, "nom")),
  messageSucces: "Lieu renommé",
  revalider: "/lieux",
});

export const desactiverLieuAction = actionProtegee({
  nom: "desactiver_lieu",
  executer: (db, formData) => desactiverLieu(db, champ(formData, "id")),
  messageSucces: "Lieu désactivé",
  revalider: "/lieux",
});
