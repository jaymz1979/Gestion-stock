"use server";

import { revalidatePath } from "next/cache";
import { exigerSession } from "@/server/auth/dal";
import { getDb } from "@/server/db/client";
import { archiverArticle, creerArticle, modifierArticle } from "@/server/services/article-service";
import { champ, versEtat, type EtatFormulaire } from "./etat";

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
  await exigerSession();
  const resultat = await creerArticle(getDb(), lireArticle(formData));
  if (resultat.ok) revalidatePath("/articles");
  return versEtat(resultat, "Article créé");
}

export async function modifierArticleAction(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  await exigerSession();
  const id = champ(formData, "id") ?? "";
  const resultat = await modifierArticle(getDb(), id, lireArticle(formData));
  if (resultat.ok) revalidatePath("/articles");
  return versEtat(resultat, "Article modifié");
}

export async function archiverArticleAction(
  _etat: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  await exigerSession();
  const resultat = await archiverArticle(getDb(), champ(formData, "id") ?? "");
  if (resultat.ok) revalidatePath("/articles");
  return versEtat(resultat, "Article archivé");
}
