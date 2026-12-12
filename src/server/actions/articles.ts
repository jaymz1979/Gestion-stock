"use server";

import { archiverArticle, creerArticle, modifierArticle } from "@/server/services/article-service";
import { actionProtegee } from "./action-protegee.server";
import { champ } from "./etat";

const lireArticle = (formData: FormData) => ({
  reference: champ(formData, "reference"),
  designation: champ(formData, "designation"),
  categorie: champ(formData, "categorie"),
  unite: champ(formData, "unite"),
  version: champ(formData, "version"),
});

export const creerArticleAction = actionProtegee({
  nom: "creer_article",
  executer: (db, formData) => creerArticle(db, lireArticle(formData)),
  messageSucces: "Article créé",
  revalider: "/articles",
});

export const modifierArticleAction = actionProtegee({
  nom: "modifier_article",
  executer: (db, formData) => modifierArticle(db, champ(formData, "id"), lireArticle(formData)),
  messageSucces: "Article modifié",
  revalider: "/articles",
});

export const archiverArticleAction = actionProtegee({
  nom: "archiver_article",
  executer: (db, formData) => archiverArticle(db, champ(formData, "id")),
  messageSucces: "Article archivé",
  revalider: "/articles",
});
