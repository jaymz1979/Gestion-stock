"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/server/db/client";
import { archiverArticle, creerArticle, modifierArticle } from "@/server/services/article-service";
import { champ, versEtat, type EtatFormulaire } from "./etat";

// ⚠️ Authentification à ajouter avec US-10 (voir docs/architecture/architecture-v1.md §8).

const lireArticle = (formData: FormData) => ({
  reference: champ(formData, "reference"),
  designation: champ(formData, "designation"),
  categorie: champ(formData, "categorie"),
  unite: champ(formData, "unite"),
});

export async function creerArticleAction(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const resultat = await creerArticle(getDb(), lireArticle(formData));
  if (resultat.ok) revalidatePath("/articles");
  return versEtat(resultat, "Article créé");
}

export async function modifierArticleAction(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const id = champ(formData, "id") ?? "";
  const resultat = await modifierArticle(getDb(), id, lireArticle(formData));
  if (resultat.ok) revalidatePath("/articles");
  return versEtat(resultat, "Article modifié");
}

export async function archiverArticleAction(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const resultat = await archiverArticle(getDb(), champ(formData, "id") ?? "");
  if (resultat.ok) revalidatePath("/articles");
  return versEtat(resultat, "Article archivé");
}
